use std::sync::Arc;
use tauri::{AppHandle, Manager, State, WindowEvent};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

pub mod db;
pub mod models;
pub mod queue;
pub mod subscriptions;
pub mod system;
pub mod updater;
pub mod ytdlp;

use db::Database;
use models::{AppSettings, BinaryStatus, ConfigProfile, ConsoleLogPayload, DownloadItem, Subscription, VideoMetadata};
use queue::QueueManager;
use subscriptions::SubscriptionWatcher;
use system::SystemService;
use updater::UpdaterService;
use ytdlp::YtDlpService;

pub struct AppState {
    pub db: Database,
    pub queue: Arc<QueueManager>,
}

// IPC Commands
#[tauri::command]
async fn fetch_metadata(url: String, state: State<'_, AppState>) -> Result<VideoMetadata, String> {
    let settings = state.db.get_settings().unwrap_or_default();
    let svc = YtDlpService::new(settings.custom_ytdlp_path.clone(), settings.custom_ffmpeg_path.clone());
    svc.fetch_metadata(&url, &settings).await
}

#[tauri::command]
async fn add_download(item: DownloadItem, state: State<'_, AppState>) -> Result<(), String> {
    state.queue.add_item(item).await
}

#[tauri::command]
async fn pause_download(id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.queue.pause_item(&id).await
}

#[tauri::command]
async fn resume_download(id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.queue.resume_item(&id).await
}

#[tauri::command]
async fn cancel_download(id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.queue.cancel_item(&id).await
}

#[tauri::command]
async fn retry_download(id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.queue.retry_item(&id).await
}

#[tauri::command]
async fn remove_download(id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.queue.remove_item(&id).await
}

#[tauri::command]
fn get_downloads(limit: Option<i64>, state: State<'_, AppState>) -> Result<Vec<DownloadItem>, String> {
    state.db.list_downloads(limit.unwrap_or(100)).map_err(|e| e.to_string())
}

#[tauri::command]
fn clear_history(state: State<'_, AppState>) -> Result<(), String> {
    state.db.clear_history().map_err(|e| e.to_string())
}

#[tauri::command]
fn get_profiles(state: State<'_, AppState>) -> Result<Vec<ConfigProfile>, String> {
    state.db.list_profiles().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_profile(profile: ConfigProfile, state: State<'_, AppState>) -> Result<(), String> {
    state.db.save_profile(&profile).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_profile(id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.db.delete_profile(&id).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_subscriptions(state: State<'_, AppState>) -> Result<Vec<Subscription>, String> {
    state.db.list_subscriptions().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_subscription(subscription: Subscription, state: State<'_, AppState>) -> Result<(), String> {
    state.db.save_subscription(&subscription).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_subscription(id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.db.delete_subscription(&id).map_err(|e| e.to_string())
}

#[tauri::command]
async fn check_subscriptions(app: AppHandle, state: State<'_, AppState>) -> Result<usize, String> {
    SubscriptionWatcher::check_all(app, state.db.clone(), state.queue.clone()).await
}

#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    state.db.get_settings().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_settings(settings: AppSettings, state: State<'_, AppState>) -> Result<(), String> {
    state.db.save_settings(&settings).map_err(|e| e.to_string())
}

#[tauri::command]
async fn get_binary_status(state: State<'_, AppState>) -> Result<BinaryStatus, String> {
    let settings = state.db.get_settings().unwrap_or_default();
    Ok(UpdaterService::get_status(settings.custom_ytdlp_path, settings.custom_ffmpeg_path).await)
}

#[tauri::command]
async fn update_ytdlp(state: State<'_, AppState>) -> Result<String, String> {
    let settings = state.db.get_settings().unwrap_or_default();
    UpdaterService::update_ytdlp(settings.custom_ytdlp_path).await
}

#[tauri::command]
fn reveal_in_explorer(path: String) -> Result<(), String> {
    SystemService::reveal_in_explorer(&path)
}

#[tauri::command]
fn open_file(path: String) -> Result<(), String> {
    SystemService::open_file(&path)
}

#[tauri::command]
async fn run_terminal_command(args: Vec<String>, app: AppHandle, state: State<'_, AppState>) -> Result<String, String> {
    let settings = state.db.get_settings().unwrap_or_default();
    SystemService::run_terminal_command(app, args, settings.custom_ytdlp_path, settings.custom_ffmpeg_path).await
}

#[tauri::command]
fn get_logs(download_id: Option<String>, limit: Option<i64>, state: State<'_, AppState>) -> Result<Vec<ConsoleLogPayload>, String> {
    state.db.get_logs(download_id.as_deref(), limit.unwrap_or(200)).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let handle = app.handle();
            let db = Database::init().expect("Failed to initialize SQLite database");

            // Ensure local AppData yt-dlp binary is synced/upgraded synchronously before serving IPC or starting queue
            tauri::async_runtime::block_on(UpdaterService::init_local_binaries());

            let queue = Arc::new(QueueManager::new(handle.clone(), db.clone()));

            // Setup System Tray icon and menu
            if let (Ok(show_i), Ok(quit_i)) = (
                MenuItem::with_id(handle, "show", "Open Vela", true, None::<&str>),
                MenuItem::with_id(handle, "quit", "Quit Vela", true, None::<&str>),
            ) {
                if let Ok(menu) = Menu::with_items(handle, &[&show_i, &quit_i]) {
                    let mut tray_builder = TrayIconBuilder::new()
                        .menu(&menu)
                        .tooltip("Vela — Modern Desktop Downloader")
                        .on_menu_event(|app, event| match event.id.as_ref() {
                            "show" => {
                                if let Some(w) = app.get_webview_window("main") {
                                    let _ = w.show();
                                    let _ = w.set_focus();
                                }
                            }
                            "quit" => {
                                app.exit(0);
                            }
                            _ => {}
                        })
                        .on_tray_icon_event(|tray, event| {
                            if let TrayIconEvent::Click {
                                button: MouseButton::Left,
                                button_state: MouseButtonState::Up,
                                ..
                            } = event
                            {
                                let app = tray.app_handle();
                                if let Some(w) = app.get_webview_window("main") {
                                    let _ = w.show();
                                    let _ = w.set_focus();
                                }
                            }
                        });
                    if let Some(icon) = app.default_window_icon() {
                        tray_builder = tray_builder.icon(icon.clone());
                    }
                    let _ = tray_builder.build(handle);
                }
            }

            // Start subscription watcher background loop (checks every 10 mins for due subscriptions)
            let app_clone = handle.clone();
            let db_clone = db.clone();
            let queue_clone = queue.clone();
            tauri::async_runtime::spawn(async move {
                let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(600));
                loop {
                    interval.tick().await;
                    let _ = SubscriptionWatcher::check_due(app_clone.clone(), db_clone.clone(), queue_clone.clone()).await;
                }
            });

            app.manage(AppState { db, queue });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                if let Some(state) = app.try_state::<AppState>() {
                    if let Ok(settings) = state.db.get_settings() {
                        if settings.minimize_to_tray {
                            api.prevent_close();
                            let _ = window.hide();
                        }
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            fetch_metadata,
            add_download,
            pause_download,
            resume_download,
            cancel_download,
            retry_download,
            remove_download,
            get_downloads,
            clear_history,
            get_profiles,
            save_profile,
            delete_profile,
            get_subscriptions,
            save_subscription,
            delete_subscription,
            check_subscriptions,
            get_settings,
            save_settings,
            get_binary_status,
            update_ytdlp,
            reveal_in_explorer,
            open_file,
            run_terminal_command,
            get_logs,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Vela application");
}
