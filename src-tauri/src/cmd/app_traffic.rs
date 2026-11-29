use super::CmdResult;
use crate::{
    config::Config,
    core::app_traffic::{self, AppTrafficReport},
};

#[tauri::command]
#[specta::specta]
pub async fn get_app_traffic(days: u16) -> CmdResult<AppTrafficReport> {
    let mut report = app_traffic::report(days);
    let runtime = Config::runtime().await;
    report.process_mode = runtime
        .latest_arc()
        .config
        .as_ref()
        .and_then(|config| config.get("find-process-mode"))
        .and_then(|value| value.as_str())
        .unwrap_or("strict")
        .to_owned();
    Ok(report)
}
