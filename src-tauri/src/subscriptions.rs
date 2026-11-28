use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use crate::db::Database;
use crate::models::{DownloadItem, DownloadMode, DownloadOptions, DownloadStatus};
use crate::queue::QueueManager;
use crate::ytdlp::YtDlpService;

pub struct SubscriptionWatcher;

impl SubscriptionWatcher {
    pub async fn check_all(app: AppHandle, db: Database, qm: Arc<QueueManager>) -> Result<usize, String> {
        Self::check_subs(app, db, qm, true).await
    }

    pub async fn check_due(app: AppHandle, db: Database, qm: Arc<QueueManager>) -> Result<usize, String> {
        Self::check_subs(app, db, qm, false).await
    }

    async fn check_subs(app: AppHandle, db: Database, qm: Arc<QueueManager>, force: bool) -> Result<usize, String> {
        let subs = db.list_subscriptions().map_err(|e| e.to_string())?;
        let settings = db.get_settings().unwrap_or_default();
        let ytdlp_svc = YtDlpService::new(settings.custom_ytdlp_path.clone(), settings.custom_ffmpeg_path.clone());
        let profiles = db.list_profiles().unwrap_or_default();

        let mut total_new = 0;

        for mut sub in subs {
            if !sub.is_active {
                continue;
            }

            if !force {
                if let Some(ref last) = sub.last_checked {
                    if let Ok(last_dt) = chrono::DateTime::parse_from_rfc3339(last) {
                        let elapsed_mins = chrono::Local::now().signed_duration_since(last_dt).num_minutes();
                        if elapsed_mins < sub.check_interval_minutes {
                            continue;
                        }
                    }
                }
            }

            // Fetch playlist / channel recent entries
            if let Ok(meta) = ytdlp_svc.fetch_metadata(&sub.url, &settings).await {
                if let Some(entries) = meta.playlist_entries {
                    // Check up to 10 latest videos
                    for entry in entries.iter().take(10) {
                        let is_archived = db.is_video_archived(&sub.id, &entry.id).unwrap_or(false);
                        if !is_archived {
                            // Find linked profile options or default, preserving subscription target_folder
                            let mut opts = sub.profile_id.as_ref()
                                .and_then(|pid| profiles.iter().find(|p| p.id == *pid))
                                .map(|p| p.options.clone())
                                .unwrap_or_else(|| DownloadOptions {
                                    mode: DownloadMode::VideoAudio,
                                    quality: Some("best".into()),
                                    container: Some("mp4".into()),
                                    output_dir: sub.target_folder.clone(),
                                    embed_thumbnail: true,
                                    embed_metadata: true,
                                    ..Default::default()
                                });
                            if sub.target_folder.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false) {
                                opts.output_dir = sub.target_folder.clone();
                            }

                            let dl_id = format!("sub-{}-{}", sub.id, entry.id);
                            let dl_item = DownloadItem {
                                id: dl_id,
                                url: entry.url.clone(),
                                title: entry.title.clone(),
                                uploader: Some(sub.name.clone()),
                                duration: entry.duration,
                                thumbnail: entry.thumbnail.clone(),
                                status: DownloadStatus::Queued,
                                progress: 0.0,
                                speed: None,
                                eta: None,
                                downloaded_bytes: 0,
                                total_bytes: None,
                                file_path: None,
                                format_id: None,
                                ext: opts.container.clone().unwrap_or_else(|| "mp4".into()),
                                error: None,
                                created_at: chrono::Local::now().to_rfc3339(),
                                completed_at: None,
                                options: opts,
                            };

                            let _ = qm.add_item(dl_item).await;
                            let _ = db.mark_video_archived(&sub.id, &entry.id);
                            total_new += 1;
                        }
                    }
                }
            }

            sub.last_checked = Some(chrono::Local::now().to_rfc3339());
            let _ = db.save_subscription(&sub);
        }

        let _ = app.emit("subscriptions_updated", total_new);
        Ok(total_new)
    }
}
