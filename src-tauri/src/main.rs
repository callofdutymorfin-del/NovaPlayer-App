// Prevents additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;

use commands::{
    classify_baseline_tier, init_sqlite_schema, is_supported_media_path, AppState, MpvSessionState,
};
use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::{Emitter, Manager};
use tokio::sync::Semaphore;

fn resolve_app_data_dir(app: &tauri::App) -> PathBuf {
    app.path()
        .app_local_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("NovaPlayer"))
}

fn collect_media_args<I>(args: I) -> Vec<String>
where
    I: IntoIterator<Item = String>,
{
    args.into_iter()
        .skip(1)
        .filter(|arg| !arg.starts_with('-') && is_supported_media_path(arg))
        .collect()
}

fn main() {
    let initial_launch_files = collect_media_args(std::env::args());

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            let incoming_files = collect_media_args(argv);
            if !incoming_files.is_empty() {
                if let Some(state) = app.try_state::<AppState>() {
                    if let Ok(mut pending) = state.pending_launch_files.lock() {
                        pending.extend(incoming_files.clone());
                    }
                }
                let _ = app.emit("nova://open-file", incoming_files);
            }
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .setup(move |app| {
            let data_dir = resolve_app_data_dir(app);
            std::fs::create_dir_all(&data_dir)?;

            let poster_cache_dir = data_dir.join("posters");
            std::fs::create_dir_all(&poster_cache_dir)?;

            let db_path = data_dir.join("novaplayer.sqlite3");
            let conn = Connection::open(&db_path)?;
            init_sqlite_schema(&conn)?;

            // Resolve bundled Windows native binaries (mpv-2.dll, ffmpeg.exe, ffprobe.exe)
            let resource_dir = app
                .path()
                .resource_dir()
                .unwrap_or_else(|_| PathBuf::from("."));
            let binaries_dir = resource_dir.join("binaries");

            // Probe baseline hardware once at boot to size the async poster worker semaphore:
            // LOW_END -> 1 concurrent ffmpeg job, BALANCED -> 2, HIGH_PERFORMANCE -> 3
            let hw = commands::probe_system_hardware();
            let baseline = classify_baseline_tier(hw.cpu_cores, hw.ram_gb, hw.is_software_gpu);
            let max_poster_jobs = match baseline.as_str() {
                "LOW_END" => 1,
                "HIGH_PERFORMANCE" => 3,
                _ => 2,
            };

            app.manage(AppState {
                db: Arc::new(Mutex::new(conn)),
                poster_semaphore: Arc::new(Semaphore::new(max_poster_jobs)),
                poster_cache_dir,
                binaries_dir,
                mpv: Arc::new(Mutex::new(MpvSessionState::default())),
                pending_launch_files: Arc::new(Mutex::new(initial_launch_files.clone())),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_system_hardware_info,
            commands::scan_media_folder,
            commands::play_with_mpv,
            commands::mpv_command,
            commands::generate_poster_native,
            commands::db_query,
            commands::db_execute,
            commands::get_launch_files,
            commands::window_minimize,
            commands::window_toggle_maximize,
            commands::window_close,
            commands::window_is_maximized,
            commands::window_set_mode,
        ])
        .run(tauri::generate_context!())
        .expect("error while running NovaPlayer Tauri 2 runtime");
}
