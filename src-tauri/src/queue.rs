use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{mpsc, Mutex, watch};
use tauri::{AppHandle, Emitter};

use crate::db::Database;
use crate::models::{DownloadItem, DownloadStatus, ProgressPayload, ConsoleLogPayload, AppSettings};
use crate::ytdlp::YtDlpService;
use regex::Regex;

pub struct QueueManager {
    app: AppHandle,
    db: Database,
    items: Arc<Mutex<HashMap<String, DownloadItem>>>,
    cancels: Arc<Mutex<HashMap<String, watch::Sender<bool>>>>,
    active_count: Arc<Mutex<usize>>,
    notify_tx: mpsc::Sender<()>,
}

impl QueueManager {
    pub fn new(app: AppHandle, db: Database) -> Self {
        let (notify_tx, mut notify_rx) = mpsc::channel::<()>(100);
        let items = Arc::new(Mutex::new(HashMap::<String, DownloadItem>::new()));
        let cancels = Arc::new(Mutex::new(HashMap::<String, watch::Sender<bool>>::new()));
        let active_count = Arc::new(Mutex::new(0usize));

        let app_worker = app.clone();
        let db_worker = db.clone();
        let items_worker = items.clone();
        let cancels_worker = cancels.clone();
        let active_worker = active_count.clone();
        let notify_tx_worker = notify_tx.clone();

        // Background queue scheduler loop
        tauri::async_runtime::spawn(async move {
            while notify_rx.recv().await.is_some() {
                let settings = db_worker.get_settings().unwrap_or_default();
                let max_concurrent = settings.max_concurrent_downloads.max(1);

                loop {
                    let mut active = active_worker.lock().await;
                    if *active >= max_concurrent {
                        break;
                    }

                    let mut items = items_worker.lock().await;
                    let mut next_id = None;

                    for (id, it) in items.iter() {
                        if it.status == DownloadStatus::Queued {
                            next_id = Some(id.clone());
                            break;
                        }
                    }

                    if let Some(id) = next_id {
                        if let Some(it) = items.get_mut(&id) {
                            it.status = DownloadStatus::Downloading;
                        }
                        *active += 1;
                        let item_clone = items.get(&id).cloned().unwrap();
                        drop(items);
                        drop(active);

                        let (cancel_tx, cancel_rx) = watch::channel(false);
                        {
                            let mut cancels = cancels_worker.lock().await;
                            cancels.insert(id.clone(), cancel_tx);
                        }

                        let app_task = app_worker.clone();
                        let db_task = db_worker.clone();
                        let items_task = items_worker.clone();
                        let cancels_task = cancels_worker.clone();
                        let active_task = active_worker.clone();
                        let notify_task = notify_tx_worker.clone();
                        let settings_task = settings.clone();

                        tauri::async_runtime::spawn(async move {
                            Self::run_download(app_task.clone(), db_task.clone(), item_clone, cancel_rx, settings_task).await;

                            {
                                let mut cancels = cancels_task.lock().await;
                                cancels.remove(&id);
                            }
                            {
                                let mut active = active_task.lock().await;
                                if *active > 0 {
                                    *active -= 1;
                                }
                            }
                            {
                                let mut items = items_task.lock().await;
                                items.remove(&id);
                            }

                            // Trigger next item in queue
                            let _ = notify_task.try_send(());
                            Self::check_post_queue_action(&db_task, &items_task, &active_task).await;
                        });
                    } else {
                        break;
                    }
                }
            }
        });

        let notify_tx_init = notify_tx.clone();
        let items_init = items.clone();
        let db_init = db.clone();
        tauri::async_runtime::spawn(async move {
            if let Ok(downloads) = db_init.list_downloads(100) {
                let mut map = items_init.lock().await;
                let mut has_queued = false;
                for it in downloads {
                    if it.status == DownloadStatus::Queued {
                        map.insert(it.id.clone(), it);
                        has_queued = true;
                    }
                }
                if has_queued {
                    let _ = notify_tx_init.try_send(());
                }
            }
        });

        Self {
            app,
            db,
            items,
            cancels,
            active_count,
            notify_tx,
        }
    }

    pub async fn add_item(&self, item: DownloadItem) -> Result<(), String> {
        self.db.insert_download(&item).map_err(|e| e.to_string())?;

        let mut items = self.items.lock().await;
        items.insert(item.id.clone(), item.clone());
        drop(items);

        self.emit_progress(&item.id, DownloadStatus::Queued, 0.0, None, None, 0, None, None).await;
        let _ = self.notify_tx.try_send(());
        Ok(())
    }

    pub async fn pause_item(&self, id: &str) -> Result<(), String> {
        let cancels = self.cancels.lock().await;
        if let Some(tx) = cancels.get(id) {
            let _ = tx.send(true);
        }
        drop(cancels);

        let mut items = self.items.lock().await;
        if let Some(it) = items.get_mut(id) {
            it.status = DownloadStatus::Paused;
            it.speed = None;
            it.eta = None;
            let _ = self.db.update_download_progress(id, &DownloadStatus::Paused, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.as_deref(), None);
            self.emit_progress(id, DownloadStatus::Paused, it.progress, None, None, it.downloaded_bytes, it.total_bytes, Some("Paused".into())).await;
        }

        let _ = self.notify_tx.try_send(());
        Ok(())
    }

    pub async fn resume_item(&self, id: &str) -> Result<(), String> {
        let mut items = self.items.lock().await;
        if let Some(it) = items.get_mut(id) {
            if it.status == DownloadStatus::Paused || it.status == DownloadStatus::Failed || it.status == DownloadStatus::Cancelled {
                it.status = DownloadStatus::Queued;
                it.error = None;
                let _ = self.db.update_download_progress(id, &DownloadStatus::Queued, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.as_deref(), None);
                self.emit_progress(id, DownloadStatus::Queued, it.progress, None, None, it.downloaded_bytes, it.total_bytes, Some("Queued".into())).await;
            }
        }
        drop(items);

        let _ = self.notify_tx.try_send(());
        Ok(())
    }

    pub async fn cancel_item(&self, id: &str) -> Result<(), String> {
        let cancels = self.cancels.lock().await;
        if let Some(tx) = cancels.get(id) {
            let _ = tx.send(true);
        }
        drop(cancels);

        let mut items = self.items.lock().await;
        if let Some(it) = items.get_mut(id) {
            it.status = DownloadStatus::Cancelled;
            it.speed = None;
            it.eta = None;
            let _ = self.db.update_download_progress(id, &DownloadStatus::Cancelled, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.as_deref(), Some("Cancelled by user"));
            self.emit_progress(id, DownloadStatus::Cancelled, it.progress, None, None, it.downloaded_bytes, it.total_bytes, Some("Cancelled".into())).await;
        }

        let _ = self.notify_tx.try_send(());
        Ok(())
    }

    pub async fn remove_item(&self, id: &str) -> Result<(), String> {
        let _ = self.cancel_item(id).await;
        let mut items = self.items.lock().await;
        items.remove(id);
        drop(items);
        self.db.delete_download(id).map_err(|e| e.to_string())?;
        let _ = self.app.emit("download_removed", id);
        Ok(())
    }

    pub async fn retry_item(&self, id: &str) -> Result<(), String> {
        self.resume_item(id).await
    }

    async fn run_download(
        app: AppHandle,
        db: Database,
        item: DownloadItem,
        mut cancel_rx: watch::Receiver<bool>,
        settings: AppSettings,
    ) {
        let id = item.id.clone();
        let out_dir = item.options.output_dir.clone().unwrap_or_else(|| settings.default_download_dir.clone());
        let _ = std::fs::create_dir_all(&out_dir);

        let ytdlp_svc = YtDlpService::new(settings.custom_ytdlp_path.clone(), settings.custom_ffmpeg_path.clone());
        let args = ytdlp_svc.build_args(&item, &settings.default_download_dir);

        let _ = db.update_download_progress(&id, &DownloadStatus::Downloading, 0.0, None, None, 0, None, None, None);
        let _ = app.emit("download_progress", ProgressPayload {
            id: id.clone(),
            status: DownloadStatus::Downloading,
            progress: 0.0,
            speed: None,
            eta: None,
            downloaded_bytes: 0,
            total_bytes: None,
            message: Some("Starting download...".into()),
        });

        let mut cmd = Command::new(&ytdlp_svc.ytdlp_path);
        cmd.args(&args)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        #[cfg(windows)]
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW

        let mut child = match cmd.spawn() {
            Ok(c) => c,
            Err(e) => {
                let err_msg = format!("Failed to spawn yt-dlp: {}", e);
                let _ = db.update_download_progress(&id, &DownloadStatus::Failed, 0.0, None, None, 0, None, None, Some(&err_msg));
                let _ = db.insert_log(Some(&id), "error", &err_msg);
                let _ = app.emit("download_progress", ProgressPayload {
                    id: id.clone(),
                    status: DownloadStatus::Failed,
                    progress: 0.0,
                    speed: None,
                    eta: None,
                    downloaded_bytes: 0,
                    total_bytes: None,
                    message: Some(err_msg),
                });
                return;
            }
        };

        let stdout = child.stdout.take().unwrap();
        let stderr = child.stderr.take().unwrap();
        let mut stdout_reader = BufReader::new(stdout).lines();
        let mut stderr_reader = BufReader::new(stderr).lines();

        let fallback_regex = Regex::new(r"\[download\]\s+(\d+(?:\.\d+)?)%\s+of\s+(?:~?\s*)(\S+)\s+at\s+(\S+)\s+ETA\s+(\S+)").unwrap();
        let generic_pct_regex = Regex::new(r"\[download\]\s+(\d+(?:\.\d+)?)%").unwrap();
        let dest_regex = Regex::new(r"\[(?:download|Merger)\]\s+Destination:\s+(.+)").unwrap();
        let already_regex = Regex::new(r"\[download\]\s+(.+)\s+has already been downloaded").unwrap();

        let mut detected_file_path: Option<String> = None;
        let mut current_progress = 0.0f32;
        let mut current_speed: Option<String> = None;
        let mut current_eta: Option<String> = None;
        let mut downloaded_bytes = 0u64;
        let mut total_bytes: Option<u64> = None;
        let mut last_error_line: Option<String> = None;

        loop {
            tokio::select! {
                _ = cancel_rx.changed() => {
                    if *cancel_rx.borrow() {
                        let _ = child.kill().await;
                        let _ = db.insert_log(Some(&id), "warn", "Download process killed by user");
                        return;
                    }
                }
                line_res = stdout_reader.next_line() => {
                    match line_res {
                        Ok(Some(line)) => {
                            let _ = db.insert_log(Some(&id), "info", &line);
                            let _ = app.emit("download_log", ConsoleLogPayload {
                                download_id: Some(id.clone()),
                                level: "info".into(),
                                message: line.clone(),
                                timestamp: chrono::Local::now().to_rfc3339(),
                            });

                            if line.starts_with("VELA_PROGRESS:") {
                                let parts: Vec<&str> = line.trim_start_matches("VELA_PROGRESS:").split('|').collect();
                                if parts.len() >= 5 {
                                    let pct_digits: String = parts[0].chars().filter(|c| c.is_ascii_digit() || *c == '.').collect();
                                    if let Ok(pct) = pct_digits.parse::<f32>() {
                                        current_progress = pct;
                                    }
                                    let spd = parts[1].trim();
                                    if !spd.is_empty() && spd != "NA" {
                                        current_speed = Some(spd.to_string());
                                    }
                                    let eta = parts[2].trim();
                                    if !eta.is_empty() && eta != "NA" {
                                        current_eta = Some(eta.to_string());
                                    }
                                    if let Ok(dl) = parts[3].trim().parse::<u64>() {
                                        downloaded_bytes = dl;
                                    }
                                    if let Ok(tot) = parts[4].trim().parse::<u64>() {
                                        total_bytes = Some(tot);
                                    }

                                    let _ = db.update_download_progress(&id, &DownloadStatus::Downloading, current_progress, current_speed.as_deref(), current_eta.as_deref(), downloaded_bytes, total_bytes, detected_file_path.as_deref(), None);
                                    let _ = app.emit("download_progress", ProgressPayload {
                                        id: id.clone(),
                                        status: DownloadStatus::Downloading,
                                        progress: current_progress,
                                        speed: current_speed.clone(),
                                        eta: current_eta.clone(),
                                        downloaded_bytes,
                                        total_bytes,
                                        message: None,
                                    });
                                }
                            } else if let Some(caps) = fallback_regex.captures(&line) {
                                let pct_digits: String = caps[1].chars().filter(|c| c.is_ascii_digit() || *c == '.').collect();
                                if let Ok(pct) = pct_digits.parse::<f32>() {
                                    current_progress = pct;
                                    current_speed = Some(caps[3].to_string());
                                    current_eta = Some(caps[4].to_string());

                                    let _ = db.update_download_progress(&id, &DownloadStatus::Downloading, current_progress, current_speed.as_deref(), current_eta.as_deref(), downloaded_bytes, total_bytes, detected_file_path.as_deref(), None);
                                    let _ = app.emit("download_progress", ProgressPayload {
                                        id: id.clone(),
                                        status: DownloadStatus::Downloading,
                                        progress: current_progress,
                                        speed: current_speed.clone(),
                                        eta: current_eta.clone(),
                                        downloaded_bytes,
                                        total_bytes,
                                        message: None,
                                    });
                                }
                            } else if let Some(caps) = generic_pct_regex.captures(&line) {
                                let pct_digits: String = caps[1].chars().filter(|c| c.is_ascii_digit() || *c == '.').collect();
                                if let Ok(pct) = pct_digits.parse::<f32>() {
                                    current_progress = pct;
                                    let _ = db.update_download_progress(&id, &DownloadStatus::Downloading, current_progress, current_speed.as_deref(), current_eta.as_deref(), downloaded_bytes, total_bytes, detected_file_path.as_deref(), None);
                                    let _ = app.emit("download_progress", ProgressPayload {
                                        id: id.clone(),
                                        status: DownloadStatus::Downloading,
                                        progress: current_progress,
                                        speed: current_speed.clone(),
                                        eta: current_eta.clone(),
                                        downloaded_bytes,
                                        total_bytes,
                                        message: None,
                                    });
                                }
                            } else if line.contains("[Merger]") || line.contains("[ExtractAudio]") || line.contains("[EmbedSubtitle]") || line.contains("[Fixup") {
                                let _ = db.update_download_progress(&id, &DownloadStatus::PostProcessing, 99.0, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), None);
                                let _ = app.emit("download_progress", ProgressPayload {
                                    id: id.clone(),
                                    status: DownloadStatus::PostProcessing,
                                    progress: 99.0,
                                    speed: None,
                                    eta: None,
                                    downloaded_bytes,
                                    total_bytes,
                                    message: Some("Processing media & metadata...".into()),
                                });
                            }

                            if let Some(caps) = dest_regex.captures(&line) {
                                detected_file_path = Some(caps[1].trim().to_string());
                            } else if let Some(caps) = already_regex.captures(&line) {
                                detected_file_path = Some(caps[1].trim().to_string());
                            }
                        }
                        Ok(None) => break,
                        Err(_) => break,
                    }
                }
                err_res = stderr_reader.next_line() => {
                    match err_res {
                        Ok(Some(line)) => {
                            let trimmed = line.trim();
                            if !trimmed.is_empty()
                                && !trimmed.contains("DeprecationWarning")
                                && !trimmed.contains("Deprecated Feature")
                            {
                                last_error_line = Some(trimmed.to_string());
                            }
                            let _ = db.insert_log(Some(&id), "warn", &line);
                            let _ = app.emit("download_log", ConsoleLogPayload {
                                download_id: Some(id.clone()),
                                level: "warn".into(),
                                message: line,
                                timestamp: chrono::Local::now().to_rfc3339(),
                            });
                        }
                        Ok(None) => {}
                        Err(_) => {}
                    }
                }
            }
        }

        let status = match child.wait().await {
            Ok(s) => s,
            Err(e) => {
                let err_msg = format!("Process wait error: {}", e);
                let _ = db.update_download_progress(&id, &DownloadStatus::Failed, current_progress, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), Some(&err_msg));
                return;
            }
        };

        if status.success() {
            // GIF post-processing if requested
            if item.options.export_gif {
                if let (Some(ref fp), Some(ref ffmpeg)) = (&detected_file_path, &ytdlp_svc.ffmpeg_path) {
                    let p = Path::new(fp);
                    let gif_path = p.with_extension("gif");
                    let mut gif_cmd = Command::new(ffmpeg);
                    gif_cmd.arg("-i").arg(fp)
                        .arg("-vf").arg("fps=15,scale=480:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse")
                        .arg("-y")
                        .arg(&gif_path);
                    #[cfg(windows)]
                    gif_cmd.creation_flags(0x08000000);
                    let _ = gif_cmd.output().await;
                    detected_file_path = Some(gif_path.to_string_lossy().to_string());
                }
            }

            let _ = db.update_download_progress(&id, &DownloadStatus::Completed, 100.0, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), None);
            let _ = app.emit("download_progress", ProgressPayload {
                id: id.clone(),
                status: DownloadStatus::Completed,
                progress: 100.0,
                speed: None,
                eta: None,
                downloaded_bytes,
                total_bytes,
                message: Some("Download completed successfully".into()),
            });
            let _ = db.insert_log(Some(&id), "info", "Download completed successfully");
        } else {
            let err_msg = last_error_line.unwrap_or_else(|| {
                format!("Process exited with status code: {:?}", status.code())
            });
            let _ = db.update_download_progress(&id, &DownloadStatus::Failed, current_progress, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), Some(&err_msg));
            let _ = app.emit("download_progress", ProgressPayload {
                id: id.clone(),
                status: DownloadStatus::Failed,
                progress: current_progress,
                speed: None,
                eta: None,
                downloaded_bytes,
                total_bytes,
                message: Some(err_msg.clone()),
            });
            let _ = db.insert_log(Some(&id), "error", &err_msg);
        }
    }

    async fn emit_progress(
        &self,
        id: &str,
        status: DownloadStatus,
        progress: f32,
        speed: Option<String>,
        eta: Option<String>,
        downloaded: u64,
        total: Option<u64>,
        message: Option<String>,
    ) {
        let _ = self.app.emit("download_progress", ProgressPayload {
            id: id.to_string(),
            status,
            progress,
            speed,
            eta,
            downloaded_bytes: downloaded,
            total_bytes: total,
            message,
        });
    }

    async fn check_post_queue_action(
        db: &Database,
        items_lock: &Arc<Mutex<HashMap<String, DownloadItem>>>,
        active_lock: &Arc<Mutex<usize>>,
    ) {
        let active = active_lock.lock().await;
        if *active > 0 {
            return;
        }

        let items = items_lock.lock().await;
        let any_queued = items.values().any(|it| it.status == DownloadStatus::Queued);
        if any_queued {
            return;
        }

        let settings = db.get_settings().unwrap_or_default();
        match settings.post_queue_action.as_str() {
            "sleep" => {
                #[cfg(windows)]
                let _ = Command::new("rundll32.exe").arg("powrprof.dll,SetSuspendState").arg("0,1,0").spawn();
            }
            "shutdown" => {
                #[cfg(windows)]
                let _ = Command::new("shutdown.exe").arg("/s").arg("/t").arg("60").spawn();
            }
            _ => {}
        }
    }
}
