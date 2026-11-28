use rusqlite::{params, Connection, Result};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use crate::models::{AppSettings, ConfigProfile, DownloadItem, DownloadOptions, DownloadStatus, Subscription};

#[derive(Clone)]
pub struct Database {
    conn: Arc<Mutex<Connection>>,
    pub db_path: PathBuf,
}

impl Database {
    pub fn init() -> Result<Self> {
        let app_dir = dirs::data_local_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("Vela");
        std::fs::create_dir_all(&app_dir).ok();

        let db_path = app_dir.join("vela.db");
        let conn = Connection::open(&db_path)?;

        let db = Self {
            conn: Arc::new(Mutex::new(conn)),
            db_path,
        };

        db.create_tables()?;
        db.seed_defaults()?;

        Ok(db)
    }

    fn create_tables(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();

        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS downloads (
                id TEXT PRIMARY KEY,
                url TEXT NOT NULL,
                title TEXT NOT NULL,
                uploader TEXT,
                duration REAL,
                thumbnail TEXT,
                status TEXT NOT NULL,
                progress REAL NOT NULL DEFAULT 0.0,
                speed TEXT,
                eta TEXT,
                downloaded_bytes INTEGER NOT NULL DEFAULT 0,
                total_bytes INTEGER,
                file_path TEXT,
                format_id TEXT,
                ext TEXT NOT NULL,
                error TEXT,
                created_at TEXT NOT NULL,
                completed_at TEXT,
                options_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS profiles (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                icon TEXT,
                options_json TEXT NOT NULL,
                is_default INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS subscriptions (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                url TEXT NOT NULL,
                profile_id TEXT,
                target_folder TEXT,
                check_interval_minutes INTEGER NOT NULL DEFAULT 360,
                last_checked TEXT,
                downloaded_count INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS download_archive (
                subscription_id TEXT NOT NULL,
                video_id TEXT NOT NULL,
                downloaded_at TEXT NOT NULL,
                PRIMARY KEY (subscription_id, video_id)
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                download_id TEXT,
                level TEXT NOT NULL,
                message TEXT NOT NULL,
                timestamp TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_downloads_status ON downloads(status);
            CREATE INDEX IF NOT EXISTS idx_downloads_created ON downloads(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp DESC);
            "
        )?;

        Ok(())
    }

    fn seed_defaults(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();

        // Check if profiles exist
        let count: i64 = conn.query_row("SELECT count(*) FROM profiles", [], |r| r.get(0))?;
        if count == 0 {
            let default_profiles = vec![
                (
                    "default-video",
                    "Best Quality (MP4)",
                    "Download highest resolution video and audio, remux to MP4",
                    "film",
                    DownloadOptions {
                        mode: crate::models::DownloadMode::VideoAudio,
                        quality: Some("best".into()),
                        container: Some("mp4".into()),
                        embed_thumbnail: true,
                        embed_metadata: true,
                        embed_chapters: true,
                        ..Default::default()
                    },
                    1,
                ),
                (
                    "archive-4k-mkv",
                    "4K Master Archive (MKV)",
                    "Preserves maximum bitrate, AV1/VP9 codecs, chapters and subtitles in MKV container",
                    "archive",
                    DownloadOptions {
                        mode: crate::models::DownloadMode::VideoAudio,
                        quality: Some("2160".into()),
                        container: Some("mkv".into()),
                        embed_subs: true,
                        embed_thumbnail: true,
                        embed_metadata: true,
                        embed_chapters: true,
                        ..Default::default()
                    },
                    0,
                ),
                (
                    "editor-ready",
                    "Premiere-Ready (H.264 / AAC)",
                    "Strictly H.264 video and AAC audio in MP4 for seamless NLE editing compatibility",
                    "scissors",
                    DownloadOptions {
                        mode: crate::models::DownloadMode::VideoAudio,
                        quality: Some("1080".into()),
                        video_codec: Some("h264".into()),
                        container: Some("mp4".into()),
                        embed_metadata: true,
                        ..Default::default()
                    },
                    0,
                ),
                (
                    "music-hi-res",
                    "High-Res Music (FLAC)",
                    "Lossless FLAC audio extraction with embedded high-resolution album art",
                    "music",
                    DownloadOptions {
                        mode: crate::models::DownloadMode::AudioOnly,
                        audio_format: Some("flac".into()),
                        embed_thumbnail: true,
                        embed_metadata: true,
                        ..Default::default()
                    },
                    0,
                ),
                (
                    "music-mp3-320",
                    "High Quality MP3 (320kbps)",
                    "Universal compatibility 320kbps CBR MP3 with full ID3v2 tag metadata",
                    "headphones",
                    DownloadOptions {
                        mode: crate::models::DownloadMode::AudioOnly,
                        audio_format: Some("mp3".into()),
                        audio_bitrate: Some("320k".into()),
                        embed_thumbnail: true,
                        embed_metadata: true,
                        ..Default::default()
                    },
                    0,
                ),
            ];

            for (id, name, desc, icon, opts, is_def) in default_profiles {
                let opts_json = serde_json::to_string(&opts).unwrap_or_default();
                conn.execute(
                    "INSERT INTO profiles (id, name, description, icon, options_json, is_default) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                    params![id, name, desc, icon, opts_json, is_def],
                )?;
            }
        }

        Ok(())
    }

    // Settings
    pub fn get_settings(&self) -> Result<AppSettings> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT key, value FROM settings")?;
        let rows = stmt.query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;

        let mut map = std::collections::HashMap::new();
        for r in rows {
            if let Ok((k, v)) = r {
                map.insert(k, v);
            }
        }

        let mut s = AppSettings::default();
        if let Some(v) = map.get("default_download_dir") {
            if v != "C:\\Downloads" || std::path::Path::new(v).exists() {
                s.default_download_dir = v.clone();
            }
        }
        if let Some(v) = map.get("theme") { s.theme = v.clone(); }
        if let Some(v) = map.get("accent_color") { s.accent_color = v.clone(); }
        if let Some(v) = map.get("max_concurrent_downloads") { s.max_concurrent_downloads = v.parse().unwrap_or(3); }
        if let Some(v) = map.get("default_filename_template") { s.default_filename_template = v.clone(); }
        if let Some(v) = map.get("clipboard_watcher") { s.clipboard_watcher = v == "true"; }
        if let Some(v) = map.get("minimize_to_tray") { s.minimize_to_tray = v == "true"; }
        if let Some(v) = map.get("post_queue_action") { s.post_queue_action = v.clone(); }
        if let Some(v) = map.get("custom_ytdlp_path") { s.custom_ytdlp_path = if v.is_empty() { None } else { Some(v.clone()) }; }
        if let Some(v) = map.get("custom_ffmpeg_path") { s.custom_ffmpeg_path = if v.is_empty() { None } else { Some(v.clone()) }; }
        if let Some(v) = map.get("pro_mode") { s.pro_mode = v == "true"; }
        if let Some(v) = map.get("default_profile_id") { s.default_profile_id = v.clone(); }
        if let Some(v) = map.get("speed_limit") { s.speed_limit = if v.is_empty() { None } else { Some(v.clone()) }; }
        if let Some(v) = map.get("default_proxy") { s.default_proxy = if v.is_empty() { None } else { Some(v.clone()) }; }
        if let Some(v) = map.get("default_browser_cookies") { s.default_browser_cookies = if v.is_empty() { None } else { Some(v.clone()) }; }
        if let Some(v) = map.get("default_mode") { if !v.is_empty() { s.default_mode = v.clone(); } }
        if let Some(v) = map.get("default_container") { if !v.is_empty() { s.default_container = v.clone(); } }
        if let Some(v) = map.get("default_video_codec") { if !v.is_empty() { s.default_video_codec = v.clone(); } }
        if let Some(v) = map.get("default_audio_format") { if !v.is_empty() { s.default_audio_format = v.clone(); } }
        if let Some(v) = map.get("default_audio_bitrate") { if !v.is_empty() { s.default_audio_bitrate = v.clone(); } }
        if let Some(v) = map.get("default_sponsorblock_categories") {
            s.default_sponsorblock_categories = serde_json::from_str(v).unwrap_or_default();
        }
        if let Some(v) = map.get("default_embed_subs") { s.default_embed_subs = v == "true"; }
        if let Some(v) = map.get("default_embed_metadata") { s.default_embed_metadata = v == "true"; }
        if let Some(v) = map.get("default_embed_thumbnail") { s.default_embed_thumbnail = v == "true"; }
        if let Some(v) = map.get("ip_version") { s.ip_version = if v.is_empty() { None } else { Some(v.clone()) }; }

        Ok(s)
    }

    pub fn save_settings(&self, s: &AppSettings) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let sb_json = serde_json::to_string(&s.default_sponsorblock_categories).unwrap_or_else(|_| "[]".to_string());
        let max_conc = s.max_concurrent_downloads.to_string();
        let items = [
            ("default_download_dir", s.default_download_dir.as_str()),
            ("theme", s.theme.as_str()),
            ("accent_color", s.accent_color.as_str()),
            ("max_concurrent_downloads", max_conc.as_str()),
            ("default_filename_template", s.default_filename_template.as_str()),
            ("clipboard_watcher", if s.clipboard_watcher { "true" } else { "false" }),
            ("minimize_to_tray", if s.minimize_to_tray { "true" } else { "false" }),
            ("post_queue_action", s.post_queue_action.as_str()),
            ("custom_ytdlp_path", s.custom_ytdlp_path.as_deref().unwrap_or("")),
            ("custom_ffmpeg_path", s.custom_ffmpeg_path.as_deref().unwrap_or("")),
            ("pro_mode", if s.pro_mode { "true" } else { "false" }),
            ("default_profile_id", s.default_profile_id.as_str()),
            ("speed_limit", s.speed_limit.as_deref().unwrap_or("")),
            ("default_proxy", s.default_proxy.as_deref().unwrap_or("")),
            ("default_browser_cookies", s.default_browser_cookies.as_deref().unwrap_or("")),
            ("default_mode", s.default_mode.as_str()),
            ("default_container", s.default_container.as_str()),
            ("default_video_codec", s.default_video_codec.as_str()),
            ("default_audio_format", s.default_audio_format.as_str()),
            ("default_audio_bitrate", s.default_audio_bitrate.as_str()),
            ("default_sponsorblock_categories", sb_json.as_str()),
            ("default_embed_subs", if s.default_embed_subs { "true" } else { "false" }),
            ("default_embed_metadata", if s.default_embed_metadata { "true" } else { "false" }),
            ("default_embed_thumbnail", if s.default_embed_thumbnail { "true" } else { "false" }),
            ("ip_version", s.ip_version.as_deref().unwrap_or("")),
        ];

        for (k, v) in items {
            conn.execute(
                "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2",
                params![k, v],
            )?;
        }
        Ok(())
    }

    // Downloads
    pub fn insert_download(&self, item: &DownloadItem) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let opts_json = serde_json::to_string(&item.options).unwrap_or_default();
        let status_str = serde_json::to_string(&item.status).unwrap_or_default().trim_matches('"').to_string();

        conn.execute(
            "INSERT INTO downloads (id, url, title, uploader, duration, thumbnail, status, progress, speed, eta, downloaded_bytes, total_bytes, file_path, format_id, ext, error, created_at, completed_at, options_json)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)
             ON CONFLICT(id) DO UPDATE SET
             status = ?7, progress = ?8, speed = ?9, eta = ?10, downloaded_bytes = ?11, total_bytes = ?12, file_path = ?13, error = ?16, completed_at = ?18",
            params![
                item.id,
                item.url,
                item.title,
                item.uploader,
                item.duration,
                item.thumbnail,
                status_str,
                item.progress,
                item.speed,
                item.eta,
                item.downloaded_bytes as i64,
                item.total_bytes.map(|b| b as i64),
                item.file_path,
                item.format_id,
                item.ext,
                item.error,
                item.created_at,
                item.completed_at,
                opts_json
            ],
        )?;
        Ok(())
    }

    pub fn update_download_progress(&self, id: &str, status: &DownloadStatus, progress: f32, speed: Option<&str>, eta: Option<&str>, downloaded: u64, total: Option<u64>, file_path: Option<&str>, error: Option<&str>) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let status_str = serde_json::to_string(status).unwrap_or_default().trim_matches('"').to_string();
        let now = chrono::Local::now().to_rfc3339();
        let completed_at = if *status == DownloadStatus::Completed { Some(now) } else { None };

        conn.execute(
            "UPDATE downloads SET
                status = ?2,
                progress = ?3,
                speed = ?4,
                eta = ?5,
                downloaded_bytes = ?6,
                total_bytes = COALESCE(?7, total_bytes),
                file_path = COALESCE(?8, file_path),
                error = ?9,
                completed_at = COALESCE(?10, completed_at)
             WHERE id = ?1",
            params![
                id,
                status_str,
                progress,
                speed,
                eta,
                downloaded as i64,
                total.map(|b| b as i64),
                file_path,
                error,
                completed_at,
            ],
        )?;
        Ok(())
    }

    pub fn get_download(&self, id: &str) -> Result<Option<DownloadItem>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, url, title, uploader, duration, thumbnail, status, progress, speed, eta, downloaded_bytes, total_bytes, file_path, format_id, ext, error, created_at, completed_at, options_json
             FROM downloads WHERE id = ?1"
        )?;

        let mut rows = stmt.query(params![id])?;
        if let Some(row) = rows.next()? {
            let status_str: String = row.get(6)?;
            let status: DownloadStatus = serde_json::from_str(&format!("\"{}\"", status_str)).unwrap_or(DownloadStatus::Failed);
            let opts_json: String = row.get(18)?;
            let options: DownloadOptions = serde_json::from_str(&opts_json).unwrap_or_default();
            let downloaded: i64 = row.get(10)?;
            let total: Option<i64> = row.get(11)?;

            Ok(Some(DownloadItem {
                id: row.get(0)?,
                url: row.get(1)?,
                title: row.get(2)?,
                uploader: row.get(3)?,
                duration: row.get(4)?,
                thumbnail: row.get(5)?,
                status,
                progress: row.get(7)?,
                speed: row.get(8)?,
                eta: row.get(9)?,
                downloaded_bytes: downloaded as u64,
                total_bytes: total.map(|t| t as u64),
                file_path: row.get(12)?,
                format_id: row.get(13)?,
                ext: row.get(14)?,
                error: row.get(15)?,
                created_at: row.get(16)?,
                completed_at: row.get(17)?,
                options,
            }))
        } else {
            Ok(None)
        }
    }

    pub fn list_downloads(&self, limit: i64) -> Result<Vec<DownloadItem>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, url, title, uploader, duration, thumbnail, status, progress, speed, eta, downloaded_bytes, total_bytes, file_path, format_id, ext, error, created_at, completed_at, options_json
             FROM downloads ORDER BY created_at DESC LIMIT ?1"
        )?;

        let rows = stmt.query_map(params![limit], |row| {
            let status_str: String = row.get(6)?;
            let status: DownloadStatus = serde_json::from_str(&format!("\"{}\"", status_str)).unwrap_or(DownloadStatus::Failed);
            let opts_json: String = row.get(18)?;
            let options: DownloadOptions = serde_json::from_str(&opts_json).unwrap_or_default();
            let downloaded: i64 = row.get(10)?;
            let total: Option<i64> = row.get(11)?;

            Ok(DownloadItem {
                id: row.get(0)?,
                url: row.get(1)?,
                title: row.get(2)?,
                uploader: row.get(3)?,
                duration: row.get(4)?,
                thumbnail: row.get(5)?,
                status,
                progress: row.get(7)?,
                speed: row.get(8)?,
                eta: row.get(9)?,
                downloaded_bytes: downloaded as u64,
                total_bytes: total.map(|t| t as u64),
                file_path: row.get(12)?,
                format_id: row.get(13)?,
                ext: row.get(14)?,
                error: row.get(15)?,
                created_at: row.get(16)?,
                completed_at: row.get(17)?,
                options,
            })
        })?;

        let mut items = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                items.push(item);
            }
        }
        Ok(items)
    }

    pub fn delete_download(&self, id: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM downloads WHERE id = ?1", params![id])?;
        conn.execute("DELETE FROM logs WHERE download_id = ?1", params![id])?;
        Ok(())
    }

    pub fn clear_history(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM downloads WHERE status IN ('completed', 'failed', 'cancelled')", [])?;
        conn.execute("DELETE FROM logs", [])?;
        Ok(())
    }

    // Profiles
    pub fn list_profiles(&self) -> Result<Vec<ConfigProfile>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT id, name, description, icon, options_json, is_default FROM profiles ORDER BY is_default DESC, name ASC")?;
        let rows = stmt.query_map([], |row| {
            let opts_json: String = row.get(4)?;
            let options: DownloadOptions = serde_json::from_str(&opts_json).unwrap_or_default();
            let is_default: i64 = row.get(5)?;
            Ok(ConfigProfile {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                icon: row.get(3)?,
                options,
                is_default: is_default == 1,
            })
        })?;

        let mut items = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                items.push(item);
            }
        }
        Ok(items)
    }

    pub fn save_profile(&self, profile: &ConfigProfile) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let opts_json = serde_json::to_string(&profile.options).unwrap_or_default();
        let is_default = if profile.is_default { 1 } else { 0 };

        if profile.is_default {
            conn.execute("UPDATE profiles SET is_default = 0", [])?;
        }

        conn.execute(
            "INSERT INTO profiles (id, name, description, icon, options_json, is_default)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET name = ?2, description = ?3, icon = ?4, options_json = ?5, is_default = ?6",
            params![profile.id, profile.name, profile.description, profile.icon, opts_json, is_default],
        )?;
        Ok(())
    }

    pub fn delete_profile(&self, id: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM profiles WHERE id = ?1", params![id])?;
        Ok(())
    }

    // Subscriptions
    pub fn list_subscriptions(&self) -> Result<Vec<Subscription>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, name, url, profile_id, target_folder, check_interval_minutes, last_checked, downloaded_count, is_active, created_at
             FROM subscriptions ORDER BY created_at DESC"
        )?;

        let rows = stmt.query_map([], |row| {
            let is_active: i64 = row.get(8)?;
            Ok(Subscription {
                id: row.get(0)?,
                name: row.get(1)?,
                url: row.get(2)?,
                profile_id: row.get(3)?,
                target_folder: row.get(4)?,
                check_interval_minutes: row.get(5)?,
                last_checked: row.get(6)?,
                downloaded_count: row.get(7)?,
                is_active: is_active == 1,
                created_at: row.get(9)?,
            })
        })?;

        let mut items = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                items.push(item);
            }
        }
        Ok(items)
    }

    pub fn save_subscription(&self, sub: &Subscription) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let is_active = if sub.is_active { 1 } else { 0 };
        conn.execute(
            "INSERT INTO subscriptions (id, name, url, profile_id, target_folder, check_interval_minutes, last_checked, downloaded_count, is_active, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(id) DO UPDATE SET name = ?2, url = ?3, profile_id = ?4, target_folder = ?5, check_interval_minutes = ?6, last_checked = ?7, downloaded_count = ?8, is_active = ?9",
            params![
                sub.id,
                sub.name,
                sub.url,
                sub.profile_id,
                sub.target_folder,
                sub.check_interval_minutes,
                sub.last_checked,
                sub.downloaded_count,
                is_active,
                sub.created_at,
            ],
        )?;
        Ok(())
    }

    pub fn delete_subscription(&self, id: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM subscriptions WHERE id = ?1", params![id])?;
        conn.execute("DELETE FROM download_archive WHERE subscription_id = ?1", params![id])?;
        Ok(())
    }

    pub fn is_video_archived(&self, sub_id: &str, video_id: &str) -> Result<bool> {
        let conn = self.conn.lock().unwrap();
        let count: i64 = conn.query_row(
            "SELECT count(*) FROM download_archive WHERE subscription_id = ?1 AND video_id = ?2",
            params![sub_id, video_id],
            |r| r.get(0),
        )?;
        Ok(count > 0)
    }

    pub fn mark_video_archived(&self, sub_id: &str, video_id: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Local::now().to_rfc3339();
        conn.execute(
            "INSERT OR IGNORE INTO download_archive (subscription_id, video_id, downloaded_at) VALUES (?1, ?2, ?3)",
            params![sub_id, video_id, now],
        )?;
        conn.execute(
            "UPDATE subscriptions SET downloaded_count = downloaded_count + 1 WHERE id = ?1",
            params![sub_id],
        )?;
        Ok(())
    }

    // Logs
    pub fn insert_log(&self, download_id: Option<&str>, level: &str, message: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Local::now().to_rfc3339();
        conn.execute(
            "INSERT INTO logs (download_id, level, message, timestamp) VALUES (?1, ?2, ?3, ?4)",
            params![download_id, level, message, now],
        )?;
        Ok(())
    }

    pub fn get_logs(&self, download_id: Option<&str>, limit: i64) -> Result<Vec<crate::models::ConsoleLogPayload>> {
        let conn = self.conn.lock().unwrap();
        let mut items = Vec::new();
        if let Some(did) = download_id {
            let mut stmt = conn.prepare(
                "SELECT download_id, level, message, timestamp FROM logs WHERE download_id = ?1 ORDER BY id DESC LIMIT ?2",
            )?;
            let rows = stmt.query_map(params![did, limit], |row| {
                Ok(crate::models::ConsoleLogPayload {
                    download_id: row.get(0)?,
                    level: row.get(1)?,
                    message: row.get(2)?,
                    timestamp: row.get(3)?,
                })
            })?;
            for r in rows {
                if let Ok(it) = r { items.push(it); }
            }
        } else {
            let mut stmt = conn.prepare(
                "SELECT download_id, level, message, timestamp FROM logs ORDER BY id DESC LIMIT ?1",
            )?;
            let rows = stmt.query_map(params![limit], |row| {
                Ok(crate::models::ConsoleLogPayload {
                    download_id: row.get(0)?,
                    level: row.get(1)?,
                    message: row.get(2)?,
                    timestamp: row.get(3)?,
                })
            })?;
            for r in rows {
                if let Ok(it) = r { items.push(it); }
            }
        }
        Ok(items)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_get_logs_queries_cleanly() {
        let conn = Connection::open_in_memory().unwrap();
        let db = Database {
            conn: Arc::new(Mutex::new(conn)),
            db_path: PathBuf::from(":memory:"),
        };
        db.create_tables().unwrap();
        db.insert_log(Some("dl-1"), "info", "started").unwrap();
        db.insert_log(None, "warn", "general warn").unwrap();

        let all = db.get_logs(None, 50).unwrap();
        assert_eq!(all.len(), 2);

        let filtered = db.get_logs(Some("dl-1"), 50).unwrap();
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].message, "started");
    }
}
