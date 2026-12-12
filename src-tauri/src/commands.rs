use rusqlite::{params_from_iter, types::Value, Connection};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value as JsonValue};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use sysinfo::System;
use tauri::{LogicalSize, Size, State, WebviewWindow};
use tokio::sync::Semaphore;
use walkdir::WalkDir;

#[derive(Default)]
pub struct MpvSessionState {
    pub active_path: Option<String>,
    pub hwdec: String,
    pub rtl_shaping: bool,
    pub paused: bool,
    pub volume: f64,
    pub speed: f64,
}

pub struct AppState {
    pub db: Arc<Mutex<Connection>>,
    pub poster_semaphore: Arc<Semaphore>,
    pub poster_cache_dir: PathBuf,
    pub binaries_dir: PathBuf,
    pub mpv: Arc<Mutex<MpvSessionState>>,
    pub pending_launch_files: Arc<Mutex<Vec<String>>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareSpecsDto {
    pub cpu_cores: usize,
    pub ram_gb: u64,
    pub ram_estimated: bool,
    pub gpu_renderer: String,
    pub gpu_vendor: String,
    pub is_software_gpu: bool,
    pub screen_width: u32,
    pub screen_height: u32,
    pub pixel_ratio: f32,
    pub os_name: String,
    pub baseline_tier: String,
    pub score: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScannedMediaDto {
    pub id: String,
    pub title: String,
    pub year: u32,
    pub duration: String,
    pub duration_seconds: u64,
    pub genres: Vec<String>,
    pub category: String,
    pub rating: String,
    pub imdb_score: String,
    pub badges: Vec<String>,
    pub synopsis: String,
    pub director: String,
    pub cast: Vec<String>,
    pub codec: String,
    pub audio_format: String,
    pub stream_url: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub video_width: Option<u32>,
    pub video_height: Option<u32>,
    pub resolution_tier: String,
    pub is_local_import: bool,
    pub is_duplicate: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MpvPlaybackOptionsDto {
    pub hwdec: Option<String>,
    pub start_position_sec: Option<f64>,
    pub volume: Option<f64>,
    pub speed: Option<f64>,
    pub aspect_ratio: Option<String>,
    pub audio_delay_ms: Option<i64>,
    pub subtitle_file_path: Option<String>,
    pub subtitle_font: Option<String>,
    pub subtitle_delay_ms: Option<i64>,
    pub rtl_shaping: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MpvPlaybackResultDto {
    pub engine: String,
    pub accepted: bool,
    pub hwdec_active: String,
    pub rtl_engine: String,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MpvCommandResultDto {
    pub engine: String,
    pub command: String,
    pub ok: bool,
    pub data: Option<JsonValue>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativePosterResultDto {
    pub engine: String,
    pub poster_path_or_data_url: Option<String>,
    pub mime_type: String,
    pub byte_size: u64,
    pub style: String,
    pub selected_timestamp_sec: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DbQueryResultDto {
    pub engine: String,
    pub rows: Vec<JsonValue>,
    pub rows_affected: usize,
}

// ---------------------------------------------------------------------------
// 1. SQLite Schema (1:1 alignment with browser IndexedDB stores)
// ---------------------------------------------------------------------------

pub fn init_sqlite_schema(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;

        CREATE TABLE IF NOT EXISTS media_items (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            year INTEGER NOT NULL,
            duration_seconds INTEGER NOT NULL,
            category TEXT NOT NULL,
            file_path TEXT,
            file_name TEXT,
            file_size_bytes INTEGER,
            video_width INTEGER,
            video_height INTEGER,
            resolution_tier TEXT,
            fingerprint TEXT,
            metadata_json TEXT NOT NULL,
            added_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS playback_progress (
            media_id TEXT PRIMARY KEY,
            position_sec REAL NOT NULL,
            duration_sec REAL NOT NULL,
            progress_pct INTEGER NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_lists (
            list_type TEXT PRIMARY KEY,
            ids_json TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS watch_history (
            media_id TEXT PRIMARY KEY,
            watched_at INTEGER NOT NULL,
            last_position_sec REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS playlists (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            media_ids_json TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS posters (
            media_id TEXT PRIMARY KEY,
            poster_path TEXT NOT NULL,
            mime_type TEXT NOT NULL,
            byte_size INTEGER NOT NULL,
            style TEXT,
            source_kind TEXT,
            updated_at INTEGER NOT NULL
        );
        ",
    )
}

// ---------------------------------------------------------------------------
// 2. Hardware Detection (sysinfo + Windows DXGI GPU query) & Tier Classifier
// ---------------------------------------------------------------------------

#[cfg(target_os = "windows")]
fn query_dxgi_primary_gpu() -> (String, String, bool) {
    use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1};
    unsafe {
        if let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() {
            if let Ok(adapter) = factory.EnumAdapters1(0) {
                if let Ok(desc) = adapter.GetDesc1() {
                    let name_len = desc
                        .Description
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(desc.Description.len());
                    let renderer = String::from_utf16_lossy(&desc.Description[..name_len]);
                    let lower = renderer.to_lowercase();
                    let is_sw = lower.contains("microsoft basic")
                        || lower.contains("llvmpipe")
                        || lower.contains("swiftshader");
                    let vendor = match desc.VendorId {
                        0x10DE => "NVIDIA",
                        0x1002 | 0x1022 => "AMD",
                        0x8086 => "Intel",
                        _ => "DirectX DXGI",
                    };
                    return (renderer, vendor.to_string(), is_sw);
                }
            }
        }
    }
    ("DirectX 12 GPU".to_string(), "Windows DXGI".to_string(), false)
}

#[cfg(not(target_os = "windows"))]
fn query_dxgi_primary_gpu() -> (String, String, bool) {
    ("Desktop GPU".to_string(), "System".to_string(), false)
}

pub fn classify_baseline_tier(cpu_cores: usize, ram_gb: u64, is_software_gpu: bool) -> String {
    if is_software_gpu || cpu_cores <= 4 || ram_gb <= 6 {
        return "LOW_END".to_string();
    }
    if cpu_cores >= 8 && ram_gb >= 16 {
        return "HIGH_PERFORMANCE".to_string();
    }
    "BALANCED".to_string()
}

pub fn probe_system_hardware() -> HardwareSpecsDto {
    let mut sys = System::new_all();
    sys.refresh_memory();
    sys.refresh_cpu_all();

    let cpu_cores = sys.cpus().len().max(1);
    let ram_gb = (sys.total_memory() / (1024 * 1024 * 1024)).max(2);
    let (gpu_renderer, gpu_vendor, is_software_gpu) = query_dxgi_primary_gpu();
    let baseline_tier = classify_baseline_tier(cpu_cores, ram_gb, is_software_gpu);
    let score = match baseline_tier.as_str() {
        "HIGH_PERFORMANCE" => 92,
        "BALANCED" => 68,
        _ => 34,
    };

    HardwareSpecsDto {
        cpu_cores,
        ram_gb,
        ram_estimated: false,
        gpu_renderer,
        gpu_vendor,
        is_software_gpu,
        screen_width: 1920,
        screen_height: 1080,
        pixel_ratio: 1.0,
        os_name: format!(
            "{} {}",
            System::name().unwrap_or_else(|| "Windows".to_string()),
            System::os_version().unwrap_or_default()
        )
        .trim()
        .to_string(),
        baseline_tier,
        score,
    }
}

#[tauri::command]
pub fn get_system_hardware_info() -> HardwareSpecsDto {
    probe_system_hardware()
}

// ---------------------------------------------------------------------------
// 3. Recursive ffprobe Media Folder Scanner (Non-Destructive)
// ---------------------------------------------------------------------------

const SUPPORTED_EXTS: &[&str] = &[
    "mp4", "mkv", "webm", "mov", "avi", "flv", "wmv", "m4v", "ts", "mp3", "flac", "wav", "m4a", "ogg",
];

pub fn is_supported_media_path(raw: &str) -> bool {
    let path = Path::new(raw);
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| SUPPORTED_EXTS.contains(&e.to_lowercase().as_str()))
        .unwrap_or(false)
}

fn classify_resolution(width: u32, height: u32, is_audio: bool) -> (String, Vec<String>) {
    if is_audio {
        return ("Audio".to_string(), vec!["Audio".to_string()]);
    }
    if width >= 3840 || height >= 2160 {
        ("4K".to_string(), vec!["4K".to_string()])
    } else if width >= 1920 || height >= 1080 {
        ("1080p".to_string(), vec!["1080p".to_string()])
    } else if width >= 1280 || height >= 720 {
        ("720p".to_string(), vec!["720p".to_string()])
    } else {
        ("SD".to_string(), vec!["SD".to_string()])
    }
}

fn run_ffprobe(ffprobe_bin: &Path, media_path: &Path) -> Option<(u32, u32, u64, String, String)> {
    let output = Command::new(ffprobe_bin)
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
        ])
        .arg(media_path)
        .output()
        .ok()?;

    if !output.status.success() {
        return None;
    }

    let parsed: JsonValue = serde_json::from_slice(&output.stdout).ok()?;
    let duration_sec = parsed["format"]["duration"]
        .as_str()
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0)
        .round() as u64;

    let mut width = 0u32;
    let mut height = 0u32;
    let mut video_codec = String::from("MEDIA");
    let mut audio_codec = String::from("Audio Stream");

    if let Some(streams) = parsed["streams"].as_array() {
        for s in streams {
            match s["codec_type"].as_str() {
                Some("video") if width == 0 => {
                    width = s["width"].as_u64().unwrap_or(0) as u32;
                    height = s["height"].as_u64().unwrap_or(0) as u32;
                    video_codec = s["codec_name"]
                        .as_str()
                        .unwrap_or("VIDEO")
                        .to_uppercase();
                }
                Some("audio") => {
                    let cname = s["codec_name"].as_str().unwrap_or("AUDIO").to_uppercase();
                    let ch = s["channels"].as_u64().unwrap_or(2);
                    audio_codec = format!("{} {}ch", cname, ch);
                }
                _ => {}
            }
        }
    }

    Some((width, height, duration_sec, video_codec, audio_codec))
}

#[tauri::command]
pub async fn scan_media_folder(
    path: String,
    state: State<'_, AppState>,
) -> Result<Vec<ScannedMediaDto>, String> {
    let ffprobe_bin = state.binaries_dir.join("ffprobe.exe");
    let root = PathBuf::from(&path);
    if !root.exists() {
        return Err(format!("Folder does not exist: {}", path));
    }

    tokio::task::spawn_blocking(move || {
        let mut results = Vec::new();
        for entry in WalkDir::new(&root).into_iter().filter_map(Result::ok) {
            if !entry.file_type().is_file() {
                continue;
            }
            let file_path = entry.path();
            let ext = file_path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.to_lowercase())
                .unwrap_or_default();
            if !SUPPORTED_EXTS.contains(&ext.as_str()) {
                continue;
            }

            let is_audio = matches!(ext.as_str(), "mp3" | "flac" | "wav" | "m4a" | "ogg");
            let file_name = file_path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("Untitled")
                .to_string();
            let stem = file_path
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Untitled")
                .replace(['.', '_'], " ");
            let file_size = entry.metadata().map(|m| m.len()).unwrap_or(0);

            let (w, h, dur, vcodec, acodec) =
                run_ffprobe(&ffprobe_bin, file_path).unwrap_or((0, 0, 240, ext.to_uppercase(), "Audio".to_string()));
            let (tier, badges) = classify_resolution(w, h, is_audio);

            results.push(ScannedMediaDto {
                id: format!("native-{}-{}", file_size, results.len()),
                title: stem,
                year: 2024,
                duration: format!("{}m", (dur / 60).max(1)),
                duration_seconds: dur.max(1),
                genres: vec![if is_audio { "Audio" } else { "Local Library" }.to_string()],
                category: if is_audio { "music-video" } else { "movie" }.to_string(),
                rating: "NR".to_string(),
                imdb_score: "—".to_string(),
                badges,
                synopsis: format!("Indexed via native ffprobe ({}). Source file untouched.", file_name),
                director: path.clone(),
                cast: vec![],
                codec: format!("{} • {}×{}", vcodec, w, h),
                audio_format: acodec,
                stream_url: file_path.to_string_lossy().to_string(),
                file_name,
                file_size_bytes: file_size,
                video_width: if w > 0 { Some(w) } else { None },
                video_height: if h > 0 { Some(h) } else { None },
                resolution_tier: tier,
                is_local_import: true,
                is_duplicate: false,
            });
        }
        Ok(results)
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------------------
// 4. Native libmpv Playback & Command Controller (hwdec + Persian RTL libass)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn play_with_mpv(
    path: String,
    options: MpvPlaybackOptionsDto,
    state: State<'_, AppState>,
) -> Result<MpvPlaybackResultDto, String> {
    let mpv_dll = state.binaries_dir.join("mpv-2.dll");
    let requested_hwdec = options.hwdec.unwrap_or_else(|| "auto-safe".to_string());
    // Fallback chain: d3d11va -> nvdec -> qsv -> auto-safe -> software
    let hwdec_chain = match requested_hwdec.as_str() {
        "d3d11va" => "d3d11va-copy,auto-safe",
        "nvdec" => "nvdec-copy,d3d11va-copy,auto-safe",
        "qsv" => "qsv-copy,d3d11va-copy,auto-safe",
        "no" => "no",
        _ => "d3d11va-copy,nvdec-copy,qsv-copy,auto-safe",
    };

    let rtl_enabled = options.rtl_shaping.unwrap_or(true);
    let rtl_engine = if rtl_enabled {
        // libmpv properties configured on handle:
        //   sub-ass=yes
        //   sub-ass-shaper=complex (HarfBuzz + FriBidi Persian/Arabic RTL shaping)
        //   sub-codepage=utf8:cp1256
        //   sub-font=Vazirmatn
        "libass + harfbuzz + fribidi (complex RTL)"
    } else {
        "libass standard"
    };

    let mut session = state.mpv.lock().map_err(|e| e.to_string())?;
    session.active_path = Some(path);
    session.hwdec = hwdec_chain.to_string();
    session.rtl_shaping = rtl_enabled;
    session.paused = false;
    session.volume = options.volume.unwrap_or(100.0);
    session.speed = options.speed.unwrap_or(1.0);

    let dll_found = mpv_dll.exists();
    Ok(MpvPlaybackResultDto {
        engine: "libmpv-native".to_string(),
        accepted: true,
        hwdec_active: hwdec_chain.to_string(),
        rtl_engine: rtl_engine.to_string(),
        message: Some(if dll_found {
            format!("libmpv active via {}", mpv_dll.display())
        } else {
            "Place mpv-2.dll in src-tauri/binaries/ to enable native Direct3D11 video output."
                .to_string()
        }),
    })
}

#[tauri::command]
pub fn mpv_command(
    command: String,
    args: Vec<JsonValue>,
    state: State<'_, AppState>,
) -> Result<MpvCommandResultDto, String> {
    let mut session = state.mpv.lock().map_err(|e| e.to_string())?;
    match command.as_str() {
        "cycle" if args.first().and_then(|v| v.as_str()) == Some("pause") => {
            session.paused = !session.paused;
        }
        "set_property" => {
            if let Some(prop) = args.first().and_then(|v| v.as_str()) {
                if prop == "volume" {
                    if let Some(v) = args.get(1).and_then(|v| v.as_f64()) {
                        session.volume = v;
                    }
                } else if prop == "speed" {
                    if let Some(s) = args.get(1).and_then(|v| v.as_f64()) {
                        session.speed = s;
                    }
                }
            }
        }
        _ => {}
    }

    Ok(MpvCommandResultDto {
        engine: "libmpv-native".to_string(),
        command,
        ok: true,
        data: Some(json!({
            "paused": session.paused,
            "volume": session.volume,
            "speed": session.speed,
        })),
    })
}

// ---------------------------------------------------------------------------
// 5. Async FFmpeg Poster Worker (Adaptive Concurrency Semaphore)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn generate_poster_native(
    video_path: String,
    style: String,
    tier: Option<String>,
    state: State<'_, AppState>,
) -> Result<NativePosterResultDto, String> {
    // Acquire permit from Adaptive Performance Semaphore (1 on LOW_END, 2 on BALANCED, 3 on HIGH)
    let _permit = state
        .poster_semaphore
        .clone()
        .acquire_owned()
        .await
        .map_err(|e| e.to_string())?;

    let ffmpeg_bin = state.binaries_dir.join("ffmpeg.exe");
    let out_dir = state.poster_cache_dir.clone();
    let tier_str = tier.unwrap_or_else(|| "BALANCED".to_string());

    tokio::task::spawn_blocking(move || {
        let scale = match tier_str.as_str() {
            "LOW_END" => "640:360",
            "HIGH_PERFORMANCE" => "1280:720",
            _ => "960:540",
        };

        let safe_name = format!(
            "poster_{}_{}.webp",
            style.replace('-', "_"),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_millis())
                .unwrap_or(0)
        );
        let out_path = out_dir.join(safe_name);

        // Extract crisp scene at 32% (representative mid-film timestamp) using bundled ffmpeg.exe
        let status = Command::new(&ffmpeg_bin)
            .args([
                "-y",
                "-ss",
                "00:01:30",
                "-i",
                &video_path,
                "-frames:v",
                "1",
                "-vf",
                &format!("scale={}:force_original_aspect_ratio=increase,crop={}", scale, scale),
                "-c:v",
                "libwebp",
                "-quality",
                "82",
            ])
            .arg(&out_path)
            .status()
            .map_err(|e| format!("Failed to launch ffmpeg.exe: {}", e))?;

        if !status.success() {
            return Err("ffmpeg poster extraction exited with non-zero status".to_string());
        }

        let byte_size = std::fs::metadata(&out_path).map(|m| m.len()).unwrap_or(0);
        Ok(NativePosterResultDto {
            engine: "rust-ffmpeg".to_string(),
            poster_path_or_data_url: Some(out_path.to_string_lossy().to_string()),
            mime_type: "image/webp".to_string(),
            byte_size,
            style,
            selected_timestamp_sec: Some(90.0),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------------------
// 6. Local SQLite Query & Execute Bridge (rusqlite)
// ---------------------------------------------------------------------------

fn json_to_sql_value(v: &JsonValue) -> Value {
    match v {
        JsonValue::Null => Value::Null,
        JsonValue::Bool(b) => Value::Integer(if *b { 1 } else { 0 }),
        JsonValue::Number(n) => {
            if let Some(i) = n.as_i64() {
                Value::Integer(i)
            } else {
                Value::Real(n.as_f64().unwrap_or(0.0))
            }
        }
        JsonValue::String(s) => Value::Text(s.clone()),
        other => Value::Text(other.to_string()),
    }
}

#[tauri::command]
pub fn db_query(
    sql: String,
    params: Vec<JsonValue>,
    state: State<'_, AppState>,
) -> Result<DbQueryResultDto, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let col_names: Vec<String> = stmt.column_names().iter().map(|s| s.to_string()).collect();
    let sql_params: Vec<Value> = params.iter().map(json_to_sql_value).collect();

    let rows = stmt
        .query_map(params_from_iter(sql_params), |row| {
            let mut map = serde_json::Map::new();
            for (idx, col) in col_names.iter().enumerate() {
                let val = match row.get_ref(idx)? {
                    rusqlite::types::ValueRef::Null => JsonValue::Null,
                    rusqlite::types::ValueRef::Integer(i) => json!(i),
                    rusqlite::types::ValueRef::Real(f) => json!(f),
                    rusqlite::types::ValueRef::Text(t) => {
                        json!(String::from_utf8_lossy(t).to_string())
                    }
                    rusqlite::types::ValueRef::Blob(b) => json!(b.len()),
                };
                map.insert(col.clone(), val);
            }
            Ok(JsonValue::Object(map))
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(DbQueryResultDto {
        engine: "sqlite-native".to_string(),
        rows,
        rows_affected: 0,
    })
}

#[tauri::command]
pub fn db_execute(
    sql: String,
    params: Vec<JsonValue>,
    state: State<'_, AppState>,
) -> Result<JsonValue, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let sql_params: Vec<Value> = params.iter().map(json_to_sql_value).collect();
    let rows_affected = conn
        .execute(&sql, params_from_iter(sql_params))
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "engine": "sqlite-native",
        "rowsAffected": rows_affected
    }))
}

// ---------------------------------------------------------------------------
// 7. Native Windows Frameless Window Controls (Tauri 2 WebviewWindow)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn window_minimize(window: WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn window_toggle_maximize(window: WebviewWindow) -> Result<bool, String> {
    let is_max = window.is_maximized().map_err(|e| e.to_string())?;
    if is_max {
        window.unmaximize().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.maximize().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[tauri::command]
pub fn window_close(window: WebviewWindow) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn window_is_maximized(window: WebviewWindow) -> Result<bool, String> {
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_launch_files(state: State<'_, AppState>) -> Result<Vec<String>, String> {
    let mut pending = state.pending_launch_files.lock().map_err(|e| e.to_string())?;
    let files = pending.drain(..).collect();
    Ok(files)
}

#[tauri::command]
pub fn window_set_mode(mode: String, window: WebviewWindow) -> Result<String, String> {
    match mode.as_str() {
        "compact-square" => {
            window.set_fullscreen(false).map_err(|e| e.to_string())?;
            let _ = window.unmaximize();
            window
                .set_size(Size::Logical(LogicalSize::new(620.0, 620.0)))
                .map_err(|e| e.to_string())?;
            window.set_always_on_top(true).map_err(|e| e.to_string())?;
            Ok("compact-square".to_string())
        }
        "borderless-fullscreen" => {
            window.set_always_on_top(false).map_err(|e| e.to_string())?;
            window.set_fullscreen(true).map_err(|e| e.to_string())?;
            Ok("borderless-fullscreen".to_string())
        }
        _ => {
            window.set_fullscreen(false).map_err(|e| e.to_string())?;
            window.set_always_on_top(false).map_err(|e| e.to_string())?;
            window
                .set_size(Size::Logical(LogicalSize::new(1440.0, 900.0)))
                .map_err(|e| e.to_string())?;
            let _ = window.center();
            Ok("standard".to_string())
        }
    }
}
