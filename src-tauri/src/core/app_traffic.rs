mod model;

pub use model::AppTrafficReport;
use model::{ConnectionSample, History, Sample, TrafficModel, classify_route};

use crate::{
    core::{CoreManager, handle::Handle},
    process::AsyncHandler,
    utils::{dirs, help},
};
use anyhow::{Context as _, Result, bail};
use clash_verge_logging::{Type, logging};
use clash_verge_task::scheduled_task::{self, Next, ScheduledTask};
use parking_lot::Mutex;
use std::{
    collections::HashMap,
    sync::{
        LazyLock,
        atomic::{AtomicBool, Ordering},
    },
    time::Duration,
};
use tokio::time::{Instant, timeout};

const HISTORY_FILE: &str = "application-traffic-v1.json";
const MAX_HISTORY_BYTES: u64 = 64 * 1024 * 1024;
const SAVE_INTERVAL: Duration = Duration::from_secs(10);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Default)]
struct CollectorState {
    model: TrafficModel,
    proxy_types: HashMap<String, String>,
    proxy_generation: Option<u64>,
    last_proxy_refresh: Option<Instant>,
    persisted_revision: u64,
    last_save: Option<Instant>,
    storage_error: Option<String>,
    preserve_unreadable_file: bool,
}

#[derive(Default)]
struct Collector {
    started: AtomicBool,
    state: Mutex<CollectorState>,
    storage: tokio::sync::Mutex<()>,
}

static COLLECTOR: LazyLock<Collector> = LazyLock::new(Collector::default);

struct PollPolicy {
    due: Instant,
}

impl ScheduledTask for PollPolicy {
    type Input = ();
    type Work = ();
    type Output = ();

    fn on_input(&mut self, (): (), _: Instant) {}

    fn next(&mut self, now: Instant) -> Next<()> {
        if now < self.due {
            Next::At(self.due)
        } else {
            Next::Run(())
        }
    }

    fn finished(&mut self, (): (), result: std::thread::Result<()>, now: Instant) {
        if result.is_err() {
            logging!(warn, Type::System, "Application traffic sampling panicked");
        }
        self.due = now + Duration::from_secs(1);
    }
}

pub(crate) fn start() {
    if COLLECTOR.started.swap(true, Ordering::AcqRel) {
        return;
    }
    AsyncHandler::spawn(|| async {
        if let Err(error) = load_history().await {
            let mut state = COLLECTOR.state.lock();
            state.storage_error = Some(format!("History could not be loaded: {error:#}"));
            state.preserve_unreadable_file = true;
            drop(state);
            logging!(
                warn,
                Type::System,
                "Application traffic history could not be loaded: {error:#}"
            );
        }
        let (_, driver) = scheduled_task::new(PollPolicy { due: Instant::now() }, |()| sample_once());
        driver.await;
    });
}

async fn load_history() -> Result<()> {
    let _storage = COLLECTOR.storage.lock().await;
    let path = dirs::app_home_dir()?.join(HISTORY_FILE);
    let metadata = match tokio::fs::metadata(&path).await {
        Ok(metadata) => metadata,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(error.into()),
    };
    if metadata.len() > MAX_HISTORY_BYTES {
        bail!("history exceeds the 64 MiB limit");
    }
    let history: History = serde_json::from_slice(&tokio::fs::read(path).await?)?;
    if history.version != 1 {
        bail!("unsupported history version {}", history.version);
    }
    COLLECTOR.state.lock().model.history = history;
    Ok(())
}

async fn refresh_proxy_types(generation: u64) {
    let refresh = {
        let state = COLLECTOR.state.lock();
        state.proxy_generation != Some(generation)
            || state
                .last_proxy_refresh
                .is_none_or(|last| last.elapsed() >= Duration::from_secs(30))
    };
    if !refresh {
        return;
    }
    let response = timeout(REQUEST_TIMEOUT, Handle::mihomo().get_proxies()).await;
    let mut state = COLLECTOR.state.lock();
    if state.proxy_generation != Some(generation) {
        state.proxy_types.clear();
        state.proxy_generation = Some(generation);
    }
    state.last_proxy_refresh = Some(Instant::now());
    if let Ok(Ok(proxies)) = response {
        state.proxy_types = proxies
            .proxies
            .into_iter()
            .map(|(name, proxy)| (name, proxy.proxy_type.as_str().to_owned()))
            .collect();
    }
}

async fn sample_once() {
    if Handle::global().is_exiting() {
        COLLECTOR.state.lock().model.collecting = false;
        flush_and_log().await;
        return;
    }
    let Some(generation) = CoreManager::global().current_core_readiness_generation() else {
        COLLECTOR.state.lock().model.collecting = false;
        flush_if_due().await;
        return;
    };
    refresh_proxy_types(generation).await;
    let response = timeout(REQUEST_TIMEOUT, Handle::mihomo().get_connections()).await;
    match response {
        Ok(Ok(snapshot))
            if CoreManager::global().current_core_readiness_generation() == Some(generation)
                && !Handle::global().is_exiting() =>
        {
            let now = chrono::Local::now();
            let date = now.format("%Y-%m-%d").to_string();
            let mut state = COLLECTOR.state.lock();
            let connections = snapshot
                .connections
                .unwrap_or_default()
                .into_iter()
                .map(|connection| {
                    let route = classify_route(connection.chains.first().map(String::as_str), &state.proxy_types);
                    ConnectionSample {
                        id: connection.id,
                        start: connection.start,
                        inner: connection
                            .metadata
                            .connection_type
                            .as_str()
                            .eq_ignore_ascii_case("inner"),
                        process: connection.metadata.process,
                        path: connection.metadata.process_path,
                        route,
                        upload: connection.upload,
                        download: connection.download,
                    }
                })
                .collect();
            state.model.ingest(
                Sample {
                    upload: snapshot.upload_total,
                    download: snapshot.download_total,
                    connections,
                },
                &date,
                now.timestamp_millis(),
                generation,
            );
        }
        _ => COLLECTOR.state.lock().model.collecting = false,
    }
    flush_if_due().await;
}

async fn flush_if_due() {
    let due = COLLECTOR
        .state
        .lock()
        .last_save
        .is_none_or(|last| last.elapsed() >= SAVE_INTERVAL);
    if due {
        flush_and_log().await;
    }
}

async fn flush_and_log() {
    if let Err(error) = flush().await {
        logging!(
            warn,
            Type::System,
            "Application traffic history could not be saved: {error:#}"
        );
    }
}

pub(crate) async fn flush() -> Result<()> {
    let _storage = COLLECTOR.storage.lock().await;
    let pending = {
        let mut state = COLLECTOR.state.lock();
        state.last_save = Some(Instant::now());
        if state.preserve_unreadable_file || state.persisted_revision == state.model.revision {
            return Ok(());
        }
        (state.model.revision, serde_json::to_string(&state.model.history)?)
    };
    let result = async {
        if pending.1.len() as u64 > MAX_HISTORY_BYTES {
            bail!("history exceeds the 64 MiB limit");
        }
        let path = dirs::app_home_dir()?.join(HISTORY_FILE);
        // The existing writer accepts pre-serialized UTF-8 and atomically replaces the destination.
        help::save_yaml_str(&path, &pending.1, None)
            .await
            .context("persist application traffic")
    }
    .await;
    let mut state = COLLECTOR.state.lock();
    match &result {
        Ok(()) => {
            state.persisted_revision = pending.0;
            state.storage_error = None;
        }
        Err(error) => state.storage_error = Some(format!("History could not be saved: {error:#}")),
    }
    result
}

pub(crate) fn report(days: u16) -> AppTrafficReport {
    let now = chrono::Local::now();
    let state = COLLECTOR.state.lock();
    state.model.report(
        days,
        &now.format("%Y-%m-%d").to_string(),
        now.timestamp_millis(),
        state.storage_error.clone(),
    )
}
