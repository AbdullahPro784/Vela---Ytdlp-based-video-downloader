use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{mpsc, Mutex, watch};
use tauri::{AppHandle, Emitter};
use tauri_plugin_notification::NotificationExt;

use crate::db::Database;
use crate::models::{DownloadItem, DownloadStatus, ProgressPayload, ConsoleLogPayload, AppSettings};
use crate::ytdlp::YtDlpService;
use regex::Regex;

fn parse_hms_seconds(s: &str) -> Option<f64> {
    let clean = s.trim().trim_start_matches('*');
    if clean.is_empty() || clean.eq_ignore_ascii_case("inf") {
        return None;
    }
    let parts: Vec<&str> = clean.split(':').collect();
    match parts.len() {
        1 => parts[0].parse::<f64>().ok(),
        2 => {
            let m: f64 = parts[0].parse().ok()?;
            let sec: f64 = parts[1].parse().ok()?;
            Some(m * 60.0 + sec)
        }
        3 => {
            let h: f64 = parts[0].parse().ok()?;
            let m: f64 = parts[1].parse().ok()?;
            let sec: f64 = parts[2].parse().ok()?;
            Some(h * 3600.0 + m * 60.0 + sec)
        }
        _ => None,
    }
}

fn is_auxiliary_file(path: &str) -> bool {
    let lower = path.trim().to_lowercase();
    [
        ".vtt", ".srt", ".ass", ".ssa", ".ttml", ".srv1", ".srv2", ".srv3", ".lrc",
        ".webp", ".jpg", ".jpeg", ".png", ".info.json", ".description",
    ]
    .iter()
    .any(|ext| lower.ends_with(ext))
}

pub struct QueueManager {
    app: AppHandle,
    db: Database,
    items: Arc<Mutex<HashMap<String, DownloadItem>>>,
    cancels: Arc<Mutex<HashMap<String, watch::Sender<bool>>>>,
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
        let app_init = app.clone();
        tauri::async_runtime::spawn(async move {
            if let Ok(downloads) = db_init.list_downloads(100) {
                let mut map = items_init.lock().await;
                let mut has_queued = false;
                for mut it in downloads {
                    if it.status == DownloadStatus::Downloading || it.status == DownloadStatus::PostProcessing {
                        // Interrupted by previous app exit — mark paused so user can resume or wait
                        it.status = DownloadStatus::Paused;
                        let _ = db_init.update_download_progress(
                            &it.id,
                            &DownloadStatus::Paused,
                            it.progress,
                            None,
                            None,
                            it.downloaded_bytes,
                            it.total_bytes,
                            it.file_path.as_deref(),
                            None,
                        );
                        let _ = app_init.emit("download_progress", ProgressPayload {
                            id: it.id.clone(),
                            status: DownloadStatus::Paused,
                            progress: it.progress,
                            speed: None,
                            eta: None,
                            downloaded_bytes: it.downloaded_bytes,
                            total_bytes: it.total_bytes,
                            file_path: it.file_path.clone(),
                            message: Some("Paused on restart".into()),
                        });
                    } else if it.status == DownloadStatus::Queued {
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
            notify_tx,
        }
    }

    pub async fn add_item(&self, item: DownloadItem) -> Result<(), String> {
        self.db.insert_download(&item).map_err(|e| e.to_string())?;

        let mut items = self.items.lock().await;
        items.insert(item.id.clone(), item.clone());
        drop(items);

        self.emit_progress(&item.id, DownloadStatus::Queued, 0.0, None, None, 0, None, None, None).await;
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
            self.emit_progress(id, DownloadStatus::Paused, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.clone(), Some("Paused".into())).await;
        } else if let Ok(Some(it)) = self.db.get_download(id) {
            let _ = self.db.update_download_progress(id, &DownloadStatus::Paused, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.as_deref(), None);
            self.emit_progress(id, DownloadStatus::Paused, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.clone(), Some("Paused".into())).await;
        }

        let _ = self.notify_tx.try_send(());
        Ok(())
    }

    pub async fn resume_item(&self, id: &str) -> Result<(), String> {
        let mut items = self.items.lock().await;
        if let Some(it) = items.get_mut(id) {
            if it.status == DownloadStatus::Paused || it.status == DownloadStatus::Failed || it.status == DownloadStatus::Cancelled {
                if it.status == DownloadStatus::Failed || it.status == DownloadStatus::Cancelled {
                    it.progress = 0.0;
                    it.downloaded_bytes = 0;
                }
                it.status = DownloadStatus::Queued;
                it.error = None;
                let _ = self.db.update_download_progress(id, &DownloadStatus::Queued, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.as_deref(), None);
                self.emit_progress(id, DownloadStatus::Queued, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.clone(), Some("Queued".into())).await;
            }
        } else if let Ok(Some(mut it)) = self.db.get_download(id) {
            if it.status == DownloadStatus::Failed || it.status == DownloadStatus::Cancelled {
                it.progress = 0.0;
                it.downloaded_bytes = 0;
            }
            it.status = DownloadStatus::Queued;
            it.error = None;
            let prog = it.progress;
            let dl_b = it.downloaded_bytes;
            let tot_b = it.total_bytes;
            let fp = it.file_path.clone();
            items.insert(id.to_string(), it);
            let _ = self.db.update_download_progress(id, &DownloadStatus::Queued, prog, None, None, dl_b, tot_b, fp.as_deref(), None);
            self.emit_progress(id, DownloadStatus::Queued, prog, None, None, dl_b, tot_b, fp, Some("Queued".into())).await;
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
            self.emit_progress(id, DownloadStatus::Cancelled, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.clone(), Some("Cancelled".into())).await;
        } else if let Ok(Some(it)) = self.db.get_download(id) {
            let _ = self.db.update_download_progress(id, &DownloadStatus::Cancelled, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.as_deref(), Some("Cancelled by user"));
            self.emit_progress(id, DownloadStatus::Cancelled, it.progress, None, None, it.downloaded_bytes, it.total_bytes, it.file_path.clone(), Some("Cancelled".into())).await;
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
        let out_dir = item
            .options
            .output_dir
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&settings.default_download_dir);
        let _ = std::fs::create_dir_all(out_dir);

        let ytdlp_svc = YtDlpService::new(settings.custom_ytdlp_path.clone(), settings.custom_ffmpeg_path.clone());
        let args = ytdlp_svc.build_args(&item, &settings);

        let _ = db.insert_log(Some(&id), "info", &format!("$ yt-dlp {}", args.join(" ")));
        let _ = db.update_download_progress(&id, &DownloadStatus::Downloading, 0.0, None, None, 0, None, None, None);
        let _ = app.emit("download_progress", ProgressPayload {
            id: id.clone(),
            status: DownloadStatus::Downloading,
            progress: 0.0,
            speed: None,
            eta: None,
            downloaded_bytes: 0,
            total_bytes: None,
            file_path: None,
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
                    file_path: None,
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
        let formats_regex = Regex::new(r"\[info\]\s+\S+:\s+Downloading\s+\d+\s+format\(s\):\s+(.+)").unwrap();
        let dest_regex = Regex::new(r"\[(?:download|ExtractAudio|VideoRemuxer|Merger)\]\s+Destination:\s+(.+)").unwrap();
        let merger_into_regex = Regex::new(r#"\[Merger\]\s+Merging formats into\s+"(.+)""#).unwrap();
        let already_regex = Regex::new(r"\[download\]\s+(.+)\s+has already been downloaded").unwrap();
        let ffmpeg_time_regex = Regex::new(r"time=(\d+:\d+:\d+(?:\.\d+)?)").unwrap();

        // Expected clip duration if trimming is active, for live ffmpeg trim progress
        let clip_duration_secs: Option<f64> = {
            let s = item.options.trim_start.as_deref().and_then(parse_hms_seconds).unwrap_or(0.0);
            let e = item.options.trim_end.as_deref().and_then(parse_hms_seconds).or(item.duration);
            match e {
                Some(end_s) if end_s > s => Some(end_s - s),
                _ => None,
            }
        };

        let mut detected_file_path: Option<String> = None;
        let mut current_progress = 0.0f32;
        let mut current_speed: Option<String> = None;
        let mut current_eta: Option<String> = None;
        let mut downloaded_bytes = 0u64;
        let mut total_bytes: Option<u64> = None;
        let mut completed_streams_downloaded = 0u64;
        let mut last_stream_downloaded = 0u64;
        let mut completed_streams_total = 0u64;
        let mut last_stream_total = 0u64;
        let mut total_streams: usize = 1;
        let mut current_stream_idx: usize = 0;
        let mut current_dest_is_aux = false;
        let mut error_line: Option<String> = None;
        let mut last_warn_line: Option<String> = None;

        let mut stdout_done = false;
        let mut stderr_done = false;

        while !(stdout_done && stderr_done) {
            tokio::select! {
                _ = cancel_rx.changed() => {
                    if *cancel_rx.borrow() {
                        let _ = child.kill().await;
                        let _ = db.insert_log(Some(&id), "warn", "Download process killed by user");
                        return;
                    }
                }
                line_res = stdout_reader.next_line(), if !stdout_done => {
                    match line_res {
                        Ok(Some(line)) => {
                            let trimmed = line.trim();
                            let level = if trimmed.contains("ERROR:") { "error" } else { "info" };
                            let _ = db.insert_log(Some(&id), level, &line);
                            let _ = app.emit("download_log", ConsoleLogPayload {
                                download_id: Some(id.clone()),
                                level: level.into(),
                                message: line.clone(),
                                timestamp: chrono::Local::now().to_rfc3339(),
                            });

                            if trimmed.contains("ERROR:") {
                                error_line = Some(trimmed.to_string());
                            }

                            if let Some(after_move) = line.strip_prefix("VELA_FILEPATH:") {
                                let clean_fp = after_move.trim().trim_matches('"').to_string();
                                if !clean_fp.is_empty() {
                                    detected_file_path = Some(clean_fp);
                                }
                            } else if let Some(caps) = formats_regex.captures(&line) {
                                if caps[1].contains('+') {
                                    total_streams = 2;
                                } else {
                                    total_streams = 1;
                                }
                            } else if line.starts_with("VELA_PROGRESS:") && !current_dest_is_aux {
                                let parts: Vec<&str> = line.trim_start_matches("VELA_PROGRESS:").split('|').collect();
                                if parts.len() >= 5 {
                                    let pct_digits: String = parts[0].chars().filter(|c| c.is_ascii_digit() || *c == '.').collect();
                                    let stream_pct = pct_digits.parse::<f32>().ok().map(|p| p.clamp(0.0, 100.0));
                                    if let Some(p) = stream_pct {
                                        let scaled = if total_streams >= 2 {
                                            if current_stream_idx <= 1 {
                                                p * 0.70
                                            } else {
                                                70.0 + p * 0.25
                                            }
                                        } else {
                                            p
                                        };
                                        if scaled >= current_progress {
                                            current_progress = scaled;
                                        }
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
                                        last_stream_downloaded = dl;
                                        downloaded_bytes = completed_streams_downloaded + dl;
                                    }
                                    if let Ok(tot) = parts[4].trim().parse::<u64>() {
                                        last_stream_total = tot;
                                        total_bytes = Some(completed_streams_total + tot);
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
                                        file_path: None,
                                        message: None,
                                    });
                                }
                            } else if let Some(caps) = fallback_regex.captures(&line) {
                                if !current_dest_is_aux {
                                    let pct_digits: String = caps[1].chars().filter(|c| c.is_ascii_digit() || *c == '.').collect();
                                    if let Ok(p) = pct_digits.parse::<f32>() {
                                        let scaled = if total_streams >= 2 {
                                            if current_stream_idx <= 1 { p * 0.70 } else { 70.0 + p * 0.25 }
                                        } else {
                                            p
                                        };
                                        if scaled >= current_progress {
                                            current_progress = scaled.clamp(0.0, 100.0);
                                        }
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
                                            file_path: None,
                                            message: None,
                                        });
                                    }
                                }
                            } else if let Some(caps) = generic_pct_regex.captures(&line) {
                                if !current_dest_is_aux {
                                    let pct_digits: String = caps[1].chars().filter(|c| c.is_ascii_digit() || *c == '.').collect();
                                    if let Ok(p) = pct_digits.parse::<f32>() {
                                        let scaled = if total_streams >= 2 {
                                            if current_stream_idx <= 1 { p * 0.70 } else { 70.0 + p * 0.25 }
                                        } else {
                                            p
                                        };
                                        if scaled >= current_progress {
                                            current_progress = scaled.clamp(0.0, 100.0);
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
                                            file_path: None,
                                            message: None,
                                        });
                                    }
                                }
                            } else if line.contains("[Merger]") || line.contains("[ExtractAudio]") || line.contains("[EmbedSubtitle]") || line.contains("[Fixup") || line.contains("[ModifyChapters]") || line.contains("[EmbedThumbnail]") || line.contains("[VideoRemuxer]") {
                                if current_progress < 99.0 {
                                    current_progress = 99.0;
                                }
                                let _ = db.update_download_progress(&id, &DownloadStatus::PostProcessing, 99.0, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), None);
                                let _ = app.emit("download_progress", ProgressPayload {
                                    id: id.clone(),
                                    status: DownloadStatus::PostProcessing,
                                    progress: 99.0,
                                    speed: None,
                                    eta: None,
                                    downloaded_bytes,
                                    total_bytes,
                                    file_path: None,
                                    message: Some("Processing media & metadata...".into()),
                                });
                            }

                            if let Some(caps) = merger_into_regex.captures(&line) {
                                detected_file_path = Some(caps[1].trim().to_string());
                            } else if let Some(caps) = dest_regex.captures(&line) {
                                let dest = caps[1].trim().trim_matches('"').to_string();
                                if is_auxiliary_file(&dest) {
                                    current_dest_is_aux = true;
                                } else {
                                    current_dest_is_aux = false;
                                    if line.contains("[download]") {
                                        if current_stream_idx >= 1 {
                                            completed_streams_downloaded += last_stream_downloaded;
                                            completed_streams_total += last_stream_total;
                                            last_stream_downloaded = 0;
                                            last_stream_total = 0;
                                        }
                                        current_stream_idx += 1;
                                    }
                                    detected_file_path = Some(dest);
                                }
                            } else if let Some(caps) = already_regex.captures(&line) {
                                let dest = caps[1].trim().trim_matches('"').to_string();
                                if !is_auxiliary_file(&dest) {
                                    detected_file_path = Some(dest);
                                }
                            }
                        }
                        Ok(None) | Err(_) => {
                            stdout_done = true;
                        }
                    }
                }
                err_res = stderr_reader.next_line(), if !stderr_done => {
                    match err_res {
                        Ok(Some(line)) => {
                            let trimmed = line.trim();
                            // Parse ffmpeg live progress during trimmed downloads
                            if let (Some(total_clip), Some(caps)) = (clip_duration_secs, ffmpeg_time_regex.captures(&line)) {
                                if let Some(elapsed) = parse_hms_seconds(&caps[1]) {
                                    let pct = ((elapsed / total_clip) * 95.0).clamp(0.0, 95.0) as f32;
                                    if pct > current_progress {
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
                                            file_path: None,
                                            message: None,
                                        });
                                    }
                                }
                            }

                            let is_error = trimmed.contains("ERROR:");
                            if is_error {
                                error_line = Some(trimmed.to_string());
                            } else if !trimmed.is_empty()
                                && !trimmed.starts_with("frame=")
                                && !trimmed.contains("DeprecationWarning")
                                && !trimmed.contains("Deprecated Feature")
                            {
                                last_warn_line = Some(trimmed.to_string());
                            }

                            // Avoid spamming logs DB with thousands of ffmpeg frame= ticks
                            if !trimmed.starts_with("frame=") {
                                let lvl = if is_error { "error" } else { "warn" };
                                let _ = db.insert_log(Some(&id), lvl, &line);
                                let _ = app.emit("download_log", ConsoleLogPayload {
                                    download_id: Some(id.clone()),
                                    level: lvl.into(),
                                    message: line,
                                    timestamp: chrono::Local::now().to_rfc3339(),
                                });
                            }
                        }
                        Ok(None) | Err(_) => {
                            stderr_done = true;
                        }
                    }
                }
            }
        }

        let status = match child.wait().await {
            Ok(s) => s,
            Err(e) => {
                let err_msg = format!("Process wait error: {}", e);
                let _ = db.update_download_progress(&id, &DownloadStatus::Failed, current_progress, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), Some(&err_msg));
                let _ = app.emit("download_progress", ProgressPayload {
                    id: id.clone(),
                    status: DownloadStatus::Failed,
                    progress: current_progress,
                    speed: None,
                    eta: None,
                    downloaded_bytes,
                    total_bytes,
                    file_path: None,
                    message: Some(err_msg),
                });
                return;
            }
        };

        // Respect pause/cancel triggers that occurred right before exit
        if *cancel_rx.borrow() {
            return;
        }

        if status.success() {
            // GIF post-processing if requested
            if item.options.export_gif {
                if let (Some(ref fp), Some(ref ffmpeg)) = (detected_file_path.clone(), &ytdlp_svc.ffmpeg_path) {
                    let p = Path::new(fp);
                    if p.exists() {
                        let _ = db.update_download_progress(&id, &DownloadStatus::PostProcessing, 99.0, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), None);
                        let _ = app.emit("download_progress", ProgressPayload {
                            id: id.clone(),
                            status: DownloadStatus::PostProcessing,
                            progress: 99.0,
                            speed: None,
                            eta: None,
                            downloaded_bytes,
                            total_bytes,
                            file_path: None,
                            message: Some("Exporting animated GIF...".into()),
                        });
                        let gif_path = p.with_extension("gif");
                        let mut gif_cmd = Command::new(ffmpeg);
                        gif_cmd.arg("-i").arg(fp)
                            .arg("-vf").arg("fps=15,scale=480:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse")
                            .arg("-y")
                            .arg(&gif_path);
                        #[cfg(windows)]
                        gif_cmd.creation_flags(0x08000000);
                        if let Ok(out) = gif_cmd.output().await {
                            if out.status.success() && gif_path.exists() {
                                detected_file_path = Some(gif_path.to_string_lossy().to_string());
                            } else {
                                let _ = db.insert_log(Some(&id), "warn", &format!("GIF export failed: {}", String::from_utf8_lossy(&out.stderr)));
                            }
                        }
                    }
                }
            }

            if let Some(ref fp) = detected_file_path {
                if let Ok(meta) = std::fs::metadata(fp) {
                    if meta.len() > 0 {
                        downloaded_bytes = meta.len();
                        total_bytes = Some(meta.len());
                    }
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
                file_path: detected_file_path.clone(),
                message: Some("Download completed successfully".into()),
            });
            let _ = db.insert_log(Some(&id), "info", "Download completed successfully");
            let _ = app.notification()
                .builder()
                .title("Vela — Download Complete")
                .body(&item.title)
                .show();
        } else {
            let err_msg = error_line
                .or(last_warn_line)
                .unwrap_or_else(|| format!("Process exited with status code: {:?}", status.code()));
            let _ = db.update_download_progress(&id, &DownloadStatus::Failed, current_progress, None, None, downloaded_bytes, total_bytes, detected_file_path.as_deref(), Some(&err_msg));
            let _ = app.emit("download_progress", ProgressPayload {
                id: id.clone(),
                status: DownloadStatus::Failed,
                progress: current_progress,
                speed: None,
                eta: None,
                downloaded_bytes,
                total_bytes,
                file_path: detected_file_path.clone(),
                message: Some(err_msg.clone()),
            });
            let _ = db.insert_log(Some(&id), "error", &err_msg);
            let _ = app.notification()
                .builder()
                .title("Vela — Download Failed")
                .body(&format!("{}: {}", item.title, err_msg))
                .show();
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
        file_path: Option<String>,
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
            file_path,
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_hms_seconds() {
        assert_eq!(parse_hms_seconds("45"), Some(45.0));
        assert_eq!(parse_hms_seconds("01:30"), Some(90.0));
        assert_eq!(parse_hms_seconds("01:02:03.5"), Some(3723.5));
        assert_eq!(parse_hms_seconds("*00:10"), Some(10.0));
        assert_eq!(parse_hms_seconds("inf"), None);
        assert_eq!(parse_hms_seconds(""), None);
    }

    #[test]
    fn test_is_auxiliary_file() {
        assert!(is_auxiliary_file("C:\\Downloads\\Video.en.vtt"));
        assert!(is_auxiliary_file("Video.webp"));
        assert!(is_auxiliary_file("meta.info.json"));
        assert!(!is_auxiliary_file("Video [id].mp4"));
        assert!(!is_auxiliary_file("Audio [id].mp3"));
    }
}
