use chrono::{DateTime, Days, NaiveDate};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};

pub(super) const RETENTION_DAYS: u16 = 90;
const MAX_ROWS_PER_DAY: usize = 1024;
const MAX_CONNECTIONS: usize = 32_768;

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "lowercase")]
pub enum AppTrafficRoute {
    Proxy,
    Direct,
    Rejected,
    Unknown,
}

#[derive(Clone, Debug, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct AppTrafficRow {
    pub app_id: String,
    pub name: String,
    pub path: Option<String>,
    pub route: AppTrafficRoute,
    pub upload: u64,
    pub download: u64,
    pub active_connections: u32,
    pub upload_rate: u64,
    pub download_rate: u64,
    pub last_seen_at: i64,
}

#[derive(Default, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct AppTrafficDay {
    pub date: String,
    pub upload: u64,
    pub download: u64,
    pub proxy_upload: u64,
    pub proxy_download: u64,
    pub direct_upload: u64,
    pub direct_download: u64,
}

#[derive(Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct AppTrafficReport {
    pub first_at: Option<i64>,
    pub last_sample_at: Option<i64>,
    pub retention_days: u16,
    pub days: u16,
    pub collecting: bool,
    pub process_mode: String,
    pub storage_error: Option<String>,
    pub rows: Vec<AppTrafficRow>,
    pub daily: Vec<AppTrafficDay>,
    pub sampled_upload: u64,
    pub sampled_download: u64,
    pub observed_upload: u64,
    pub observed_download: u64,
    pub unattributed_upload: u64,
    pub unattributed_download: u64,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct StoredRow {
    app_id: String,
    name: String,
    path: Option<String>,
    route: AppTrafficRoute,
    upload: u64,
    download: u64,
    last_seen_at: i64,
}

impl StoredRow {
    fn view(&self) -> AppTrafficRow {
        AppTrafficRow {
            app_id: self.app_id.clone(),
            name: self.name.clone(),
            path: self.path.clone(),
            route: self.route,
            upload: self.upload,
            download: self.download,
            active_connections: 0,
            upload_rate: 0,
            download_rate: 0,
            last_seen_at: self.last_seen_at,
        }
    }
}

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct StoredDay {
    rows: BTreeMap<String, StoredRow>,
    observed_upload: u64,
    observed_download: u64,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct History {
    pub version: u8,
    first_at: Option<i64>,
    days: BTreeMap<String, StoredDay>,
}

impl Default for History {
    fn default() -> Self {
        Self {
            version: 1,
            first_at: None,
            days: BTreeMap::new(),
        }
    }
}

pub(super) struct ConnectionSample {
    pub id: String,
    pub start: String,
    pub process: String,
    pub path: String,
    pub inner: bool,
    pub route: AppTrafficRoute,
    pub upload: u64,
    pub download: u64,
}

pub(super) struct Sample {
    pub upload: u64,
    pub download: u64,
    pub connections: Vec<ConnectionSample>,
}

struct Cursor {
    upload: u64,
    download: u64,
}

#[derive(Default)]
pub(super) struct TrafficModel {
    pub history: History,
    pub collecting: bool,
    pub revision: u64,
    last_sample_at: Option<i64>,
    generation: Option<u64>,
    totals: Option<(u64, u64)>,
    cursors: HashMap<String, Cursor>,
    live: BTreeMap<String, AppTrafficRow>,
}

fn row_key(app_id: &str, route: AppTrafficRoute) -> String {
    format!("{app_id}\0{route:?}")
}

fn app_row(connection: &ConnectionSample, now: i64) -> StoredRow {
    let path = connection.path.trim();
    let (app_id, name, path) = if !path.is_empty() {
        let identity = if cfg!(windows) {
            path.to_lowercase()
        } else {
            path.to_owned()
        };
        let name = path.rsplit(['/', '\\']).next().unwrap_or(path).to_owned();
        (format!("path:{identity}"), name, Some(path.to_owned()))
    } else if !connection.process.trim().is_empty() {
        let name = connection.process.trim().to_owned();
        (format!("process:{name}"), name, None)
    } else {
        ("unknown".to_owned(), "Unidentified application".to_owned(), None)
    };
    StoredRow {
        app_id,
        name,
        path,
        route: connection.route,
        upload: 0,
        download: 0,
        last_seen_at: now,
    }
}

pub(super) fn classify_route(leaf: Option<&str>, proxy_types: &HashMap<String, String>) -> AppTrafficRoute {
    let Some(leaf) = leaf else {
        return AppTrafficRoute::Unknown;
    };
    let Some(adapter) = proxy_types.get(leaf).map(String::as_str).or(match leaf {
        "DIRECT" | "REJECT" | "REJECT-DROP" => Some(leaf),
        _ => None,
    }) else {
        return AppTrafficRoute::Unknown;
    };
    match adapter.to_ascii_lowercase().as_str() {
        "direct" => AppTrafficRoute::Direct,
        "reject" | "rejectdrop" | "reject-drop" => AppTrafficRoute::Rejected,
        "shadowsocks" | "shadowsocksr" | "snell" | "socks5" | "http" | "vmess" | "vless" | "trojan" | "hysteria"
        | "hysteria2" | "wireguard" | "tuic" | "ssh" | "mieru" | "masque" | "anytls" | "sudoku" | "trusttunnel"
        | "openvpn" | "tailscale" | "gostrelay" | "shadowquic" => AppTrafficRoute::Proxy,
        _ => AppTrafficRoute::Unknown,
    }
}

fn cutoff(today: &str, days: u16) -> String {
    NaiveDate::parse_from_str(today, "%Y-%m-%d")
        .ok()
        .and_then(|day| day.checked_sub_days(Days::new(u64::from(days.saturating_sub(1)))))
        .map_or_else(|| today.to_owned(), |day| day.to_string())
}

impl TrafficModel {
    pub fn ingest(&mut self, sample: Sample, date: &str, now: i64, generation: u64) {
        let baseline = self.generation != Some(generation) || self.last_sample_at.is_none();
        if baseline {
            self.cursors.clear();
            self.totals = None;
        }
        let elapsed = self
            .last_sample_at
            .map_or(0, |previous| now.saturating_sub(previous).max(0) as u64);
        let previous_at = self.last_sample_at.unwrap_or(now);
        self.history.first_at.get_or_insert(now);
        self.generation = Some(generation);
        self.collecting = true;
        self.live.clear();

        let keep_from = cutoff(date, RETENTION_DAYS);
        self.history.days.retain(|day, _| day >= &keep_from);
        if !self.history.days.contains_key(date) && self.history.days.len() >= usize::from(RETENTION_DAYS) {
            self.history.days.pop_first();
        }
        let day = self.history.days.entry(date.to_owned()).or_default();
        if let Some((previous_up, previous_down)) = self.totals {
            day.observed_upload = day
                .observed_upload
                .saturating_add(sample.upload.saturating_sub(previous_up));
            day.observed_download = day
                .observed_download
                .saturating_add(sample.download.saturating_sub(previous_down));
        }
        self.totals = Some((sample.upload, sample.download));
        let mut next_cursors = HashMap::new();
        for connection in sample
            .connections
            .into_iter()
            .filter(|connection| !connection.inner)
            .take(MAX_CONNECTIONS)
        {
            if connection.id.is_empty() {
                continue;
            }
            let connection_key = format!("{}\0{}", connection.id, connection.start);
            if next_cursors.contains_key(&connection_key) {
                continue;
            }
            let previous = self.cursors.get(&connection_key);
            let new_since_previous = !baseline
                && DateTime::parse_from_rfc3339(&connection.start)
                    .is_ok_and(|start| start.timestamp_millis() >= previous_at);
            let (upload, download) = match previous {
                Some(previous) => (
                    connection.upload.saturating_sub(previous.upload),
                    connection.download.saturating_sub(previous.download),
                ),
                None if new_since_previous => (connection.upload, connection.download),
                None => (0, 0),
            };
            next_cursors.insert(
                connection_key,
                Cursor {
                    upload: connection.upload,
                    download: connection.download,
                },
            );
            let mut row = app_row(&connection, now);
            let mut key = row_key(&row.app_id, row.route);
            if !day.rows.contains_key(&key) && day.rows.len() >= MAX_ROWS_PER_DAY {
                row.app_id = "overflow".to_owned();
                row.name = "Other applications (daily limit)".to_owned();
                row.path = None;
                key = row_key(&row.app_id, row.route);
            }
            let live = self.live.entry(key.clone()).or_insert_with(|| row.view());
            live.active_connections = live.active_connections.saturating_add(1);
            if elapsed > 0 && !baseline {
                live.upload_rate = live.upload_rate.saturating_add(upload.saturating_mul(1000) / elapsed);
                live.download_rate = live
                    .download_rate
                    .saturating_add(download.saturating_mul(1000) / elapsed);
            }
            let row = day.rows.entry(key).or_insert(row);
            row.upload = row.upload.saturating_add(upload);
            row.download = row.download.saturating_add(download);
            row.last_seen_at = now;
        }
        self.cursors = next_cursors;
        self.last_sample_at = Some(now);
        self.revision = self.revision.wrapping_add(1);
    }

    pub fn report(&self, days: u16, date: &str, now: i64, storage_error: Option<String>) -> AppTrafficReport {
        let days = days.clamp(1, RETENTION_DAYS);
        let keep_from = cutoff(date, days);
        let collecting = self.collecting && self.last_sample_at.is_some_and(|last| now.saturating_sub(last) < 5000);
        let mut rows: BTreeMap<String, AppTrafficRow> = BTreeMap::new();
        let mut daily = Vec::new();
        let mut observed_upload = 0_u64;
        let mut observed_download = 0_u64;
        for (date, day) in self.history.days.range(keep_from..=date.to_owned()) {
            observed_upload = observed_upload.saturating_add(day.observed_upload);
            observed_download = observed_download.saturating_add(day.observed_download);
            let mut summary = AppTrafficDay {
                date: date.clone(),
                ..Default::default()
            };
            for (key, stored) in &day.rows {
                summary.upload = summary.upload.saturating_add(stored.upload);
                summary.download = summary.download.saturating_add(stored.download);
                match stored.route {
                    AppTrafficRoute::Proxy => {
                        summary.proxy_upload = summary.proxy_upload.saturating_add(stored.upload);
                        summary.proxy_download = summary.proxy_download.saturating_add(stored.download);
                    }
                    AppTrafficRoute::Direct => {
                        summary.direct_upload = summary.direct_upload.saturating_add(stored.upload);
                        summary.direct_download = summary.direct_download.saturating_add(stored.download);
                    }
                    _ => {}
                }
                if let Some(row) = rows.get_mut(key) {
                    row.upload = row.upload.saturating_add(stored.upload);
                    row.download = row.download.saturating_add(stored.download);
                    row.last_seen_at = row.last_seen_at.max(stored.last_seen_at);
                } else {
                    rows.insert(key.clone(), stored.view());
                }
            }
            daily.push(summary);
        }
        if collecting {
            for (key, current) in &self.live {
                let row = rows.entry(key.clone()).or_insert_with(|| current.clone());
                row.active_connections = current.active_connections;
                row.upload_rate = current.upload_rate;
                row.download_rate = current.download_rate;
            }
        }
        let mut rows: Vec<_> = rows.into_values().collect();
        rows.sort_by_key(|row| std::cmp::Reverse(row.upload.saturating_add(row.download)));
        let sampled_upload = rows.iter().fold(0_u64, |total, row| total.saturating_add(row.upload));
        let sampled_download = rows.iter().fold(0_u64, |total, row| total.saturating_add(row.download));
        AppTrafficReport {
            first_at: self.history.first_at,
            last_sample_at: self.last_sample_at,
            retention_days: RETENTION_DAYS,
            days,
            collecting,
            process_mode: "unknown".to_owned(),
            storage_error,
            rows,
            daily,
            sampled_upload,
            sampled_download,
            observed_upload,
            observed_download,
            unattributed_upload: observed_upload.saturating_sub(sampled_upload),
            unattributed_download: observed_download.saturating_sub(sampled_download),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{AppTrafficRoute, ConnectionSample, HashMap, Sample, TrafficModel, classify_route};

    fn sample(id: &str, start: &str, upload: u64, inner: bool) -> Sample {
        Sample {
            upload,
            download: 0,
            connections: vec![ConnectionSample {
                id: id.to_owned(),
                start: start.to_owned(),
                process: "browser.exe".to_owned(),
                path: "C:\\Browser\\browser.exe".to_owned(),
                inner,
                route: AppTrafficRoute::Proxy,
                upload,
                download: 0,
            }],
        }
    }

    #[test]
    fn baselines_reconnects_and_core_restarts_do_not_recount_counters() {
        let mut model = TrafficModel::default();
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 100, false), "2026-11-28", 1000, 1);
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 130, false), "2026-11-28", 2000, 1);
        model.collecting = false;
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 160, false), "2026-11-28", 5000, 1);
        model.ingest(sample("b", "2026-11-28T00:00:00Z", 900, false), "2026-11-28", 6000, 2);
        model.ingest(sample("b", "2026-11-28T00:00:00Z", 910, false), "2026-11-28", 7000, 2);
        assert_eq!(model.report(1, "2026-11-28", 7000, None).sampled_upload, 70);
    }

    #[test]
    fn history_survives_restart_without_recounting_and_cross_day_uses_only_delta()
    -> Result<(), Box<dyn std::error::Error>> {
        let mut model = TrafficModel::default();
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 100, false), "2026-11-28", 1000, 1);
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 130, false), "2026-11-28", 2000, 1);
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 150, false), "2026-11-29", 3000, 1);
        assert_eq!(model.report(1, "2026-11-29", 3000, None).sampled_upload, 20);
        let persisted = serde_json::to_string(&model.history)?;
        let mut restored = TrafficModel {
            history: serde_json::from_str(&persisted)?,
            ..Default::default()
        };
        restored.ingest(sample("a", "2026-11-28T00:00:00Z", 200, false), "2026-11-29", 4000, 1);
        restored.ingest(sample("a", "2026-11-28T00:00:00Z", 205, false), "2026-11-29", 5000, 1);
        assert_eq!(restored.report(7, "2026-11-29", 5000, None).sampled_upload, 55);
        assert_eq!(
            restored.report(7, "2026-11-29", 5000, None).rows[0].active_connections,
            1
        );
        assert_eq!(restored.report(7, "2026-11-29", 5000, None).rows[0].upload_rate, 5);
        Ok(())
    }

    #[test]
    fn inner_trackers_are_excluded_and_custom_direct_names_use_adapter_types() {
        let types = HashMap::from([
            ("Local route".to_owned(), "Direct".to_owned()),
            ("Tokyo".to_owned(), "Vless".to_owned()),
        ]);
        assert_eq!(classify_route(Some("Local route"), &types), AppTrafficRoute::Direct);
        assert_eq!(classify_route(Some("Tokyo"), &types), AppTrafficRoute::Proxy);
        assert_eq!(classify_route(Some("Vless"), &types), AppTrafficRoute::Unknown);
        assert_eq!(
            classify_route(Some("Unresolved group"), &types),
            AppTrafficRoute::Unknown
        );
        let mut model = TrafficModel::default();
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 100, true), "2026-11-28", 1000, 1);
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 200, true), "2026-11-28", 2000, 1);
        assert!(model.report(1, "2026-11-28", 2000, None).rows.is_empty());
    }

    #[test]
    fn moving_local_date_backwards_preserves_previously_saved_days() {
        let mut model = TrafficModel::default();
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 100, false), "2026-11-29", 1000, 1);
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 200, false), "2026-11-29", 2000, 1);
        model.ingest(sample("a", "2026-11-28T00:00:00Z", 250, false), "2026-11-28", 3000, 1);
        assert_eq!(model.report(1, "2026-11-28", 3000, None).sampled_upload, 50);
        assert_eq!(model.report(2, "2026-11-29", 3000, None).sampled_upload, 150);
    }
}
