use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct DownloadItem {
    pub id: String,
    pub url: String,
    pub title: String,
    pub uploader: Option<String>,
    pub duration: Option<f64>,
    pub thumbnail: Option<String>,
    pub status: DownloadStatus,
    pub progress: f32,
    pub speed: Option<String>,
    pub eta: Option<String>,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub file_path: Option<String>,
    pub format_id: Option<String>,
    pub ext: String,
    pub error: Option<String>,
    pub created_at: String,
    pub completed_at: Option<String>,
    pub options: DownloadOptions,
}

impl Default for DownloadItem {
    fn default() -> Self {
        Self {
            id: String::new(),
            url: String::new(),
            title: String::new(),
            uploader: None,
            duration: None,
            thumbnail: None,
            status: DownloadStatus::Queued,
            progress: 0.0,
            speed: None,
            eta: None,
            downloaded_bytes: 0,
            total_bytes: None,
            file_path: None,
            format_id: None,
            ext: "mp4".to_string(),
            error: None,
            created_at: String::new(),
            completed_at: None,
            options: DownloadOptions::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum DownloadStatus {
    Queued,
    FetchingInfo,
    Downloading,
    Paused,
    PostProcessing,
    Completed,
    Failed,
    Cancelled,
}

impl Default for DownloadStatus {
    fn default() -> Self {
        DownloadStatus::Queued
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct DownloadOptions {
    pub mode: DownloadMode, // VideoAudio, VideoOnly, AudioOnly
    pub quality: Option<String>, // "best", "2160", "1440", "1080", "720", etc.
    pub fps: Option<String>, // "any", "60", "30"
    pub video_codec: Option<String>, // "any", "h264", "vp9", "av1"
    pub container: Option<String>, // "mp4", "mkv", "webm"
    pub audio_format: Option<String>, // "mp3", "m4a", "flac", "opus", "wav"
    pub audio_bitrate: Option<String>, // "320k", "256k", "192k", "128k", "best"
    pub output_dir: Option<String>,
    pub filename_template: Option<String>,
    pub trim_start: Option<String>, // e.g. "00:01:15"
    pub trim_end: Option<String>,   // e.g. "00:02:45"
    pub export_gif: bool,
    pub sponsorblock_remove: Vec<String>, // ["sponsor", "intro", "outro", "selfpromo", "filler"]
    pub sponsorblock_mark: Vec<String>,
    pub browser_cookies: Option<String>, // "chrome", "edge", "firefox", "brave", "opera", or file path
    pub embed_subs: bool,
    pub sub_langs: Option<String>, // "en,all"
    pub embed_thumbnail: bool,
    pub embed_metadata: bool,
    pub embed_chapters: bool,
    pub rate_limit: Option<String>, // e.g. "5M"
    pub proxy: Option<String>,
    pub custom_args: Option<String>, // Raw CLI flags
    pub raw_format: Option<String>,  // Pro mode -f string
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "snake_case")]
pub enum DownloadMode {
    #[default]
    VideoAudio,
    VideoOnly,
    AudioOnly,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProgressPayload {
    pub id: String,
    pub status: DownloadStatus,
    pub progress: f32,
    pub speed: Option<String>,
    pub eta: Option<String>,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub file_path: Option<String>,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConsoleLogPayload {
    pub download_id: Option<String>,
    pub level: String, // "info", "warn", "error", "debug"
    pub message: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoMetadata {
    pub id: String,
    pub title: String,
    pub uploader: Option<String>,
    pub duration: Option<f64>,
    pub thumbnail: Option<String>,
    pub description: Option<String>,
    pub upload_date: Option<String>,
    pub webpage_url: String,
    pub formats: Vec<FormatOption>,
    pub is_playlist: bool,
    pub playlist_count: Option<usize>,
    pub playlist_entries: Option<Vec<PlaylistEntry>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlaylistEntry {
    pub id: String,
    pub title: String,
    pub url: String,
    pub duration: Option<f64>,
    pub thumbnail: Option<String>,
    pub index: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FormatOption {
    pub format_id: String,
    pub ext: String,
    pub resolution: Option<String>,
    pub fps: Option<f64>,
    pub vcodec: Option<String>,
    pub acodec: Option<String>,
    pub filesize: Option<u64>,
    pub tbr: Option<f64>,
    pub note: Option<String>,
    pub is_video: bool,
    pub is_audio: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConfigProfile {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub icon: Option<String>,
    pub options: DownloadOptions,
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Subscription {
    pub id: String,
    pub name: String,
    pub url: String,
    pub profile_id: Option<String>,
    pub target_folder: Option<String>,
    pub check_interval_minutes: i64,
    pub last_checked: Option<String>,
    pub downloaded_count: i64,
    pub is_active: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct AppSettings {
    pub default_download_dir: String,
    pub theme: String, // "dark", "light", "system"
    pub accent_color: String, // "indigo", "emerald", "rose", "amber", "cyan", "monochrome"
    pub max_concurrent_downloads: usize,
    pub default_filename_template: String,
    pub clipboard_watcher: bool,
    pub minimize_to_tray: bool,
    pub post_queue_action: String, // "none", "sleep", "shutdown"
    pub custom_ytdlp_path: Option<String>,
    pub custom_ffmpeg_path: Option<String>,
    pub pro_mode: bool,
    pub default_profile_id: String,
    pub speed_limit: Option<String>,
    pub default_proxy: Option<String>,
    pub default_browser_cookies: Option<String>,
    pub default_mode: String,
    pub default_container: String,
    pub default_video_codec: String,
    pub default_audio_format: String,
    pub default_audio_bitrate: String,
    pub default_sponsorblock_categories: Vec<String>,
    pub default_embed_subs: bool,
    pub default_embed_metadata: bool,
    pub default_embed_thumbnail: bool,
    pub ip_version: Option<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        let default_dir = dirs::download_dir()
            .or_else(dirs::home_dir)
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|| "C:\\Downloads".to_string());

        Self {
            default_download_dir: default_dir,
            theme: "dark".to_string(),
            accent_color: "indigo".to_string(),
            max_concurrent_downloads: 3,
            default_filename_template: "%(title)s [%(id)s].%(ext)s".to_string(),
            clipboard_watcher: true,
            minimize_to_tray: false,
            post_queue_action: "none".to_string(),
            custom_ytdlp_path: None,
            custom_ffmpeg_path: None,
            pro_mode: false,
            default_profile_id: "default-video".to_string(),
            speed_limit: None,
            default_proxy: None,
            default_browser_cookies: None,
            default_mode: "video_audio".to_string(),
            default_container: "mp4".to_string(),
            default_video_codec: "any".to_string(),
            default_audio_format: "mp3".to_string(),
            default_audio_bitrate: "320k".to_string(),
            default_sponsorblock_categories: Vec::new(),
            default_embed_subs: false,
            default_embed_metadata: true,
            default_embed_thumbnail: true,
            ip_version: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BinaryStatus {
    pub ytdlp_found: bool,
    pub ytdlp_version: Option<String>,
    pub ytdlp_path: String,
    pub ffmpeg_found: bool,
    pub ffmpeg_version: Option<String>,
    pub ffmpeg_path: String,
    pub ffprobe_found: bool,
    pub ffprobe_version: Option<String>,
    pub ffprobe_path: String,
}
