export type DownloadMode = 'video_audio' | 'video_only' | 'audio_only';

export type DownloadStatus =
  | 'queued'
  | 'fetching_info'
  | 'downloading'
  | 'paused'
  | 'post_processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface DownloadOptions {
  mode: DownloadMode;
  quality?: string;
  fps?: string;
  video_codec?: string;
  container?: string;
  audio_format?: string;
  audio_bitrate?: string;
  output_dir?: string;
  filename_template?: string;
  trim_start?: string;
  trim_end?: string;
  export_gif?: boolean;
  sponsorblock_remove?: string[];
  sponsorblock_mark?: string[];
  browser_cookies?: string;
  embed_subs?: boolean;
  sub_langs?: string;
  embed_thumbnail?: boolean;
  embed_metadata?: boolean;
  embed_chapters?: boolean;
  rate_limit?: string;
  proxy?: string;
  custom_args?: string;
  raw_format?: string;
}

export interface DownloadItem {
  id: string;
  url: string;
  title: string;
  uploader?: string;
  duration?: number;
  thumbnail?: string;
  status: DownloadStatus;
  progress: number;
  speed?: string;
  eta?: string;
  downloaded_bytes: number;
  total_bytes?: number;
  file_path?: string;
  format_id?: string;
  ext: string;
  error?: string;
  created_at: string;
  completed_at?: string;
  options: DownloadOptions;
}

export interface FormatOption {
  format_id: string;
  ext: string;
  resolution?: string;
  fps?: number;
  vcodec?: string;
  acodec?: string;
  filesize?: number;
  tbr?: number;
  note?: string;
  is_video: boolean;
  is_audio: boolean;
}

export interface PlaylistEntry {
  id: string;
  title: string;
  url: string;
  duration?: number;
  thumbnail?: string;
  index: number;
}

export interface VideoMetadata {
  id: string;
  title: string;
  uploader?: string;
  duration?: number;
  thumbnail?: string;
  description?: string;
  upload_date?: string;
  webpage_url: string;
  formats: FormatOption[];
  is_playlist: boolean;
  playlist_count?: number;
  playlist_entries?: PlaylistEntry[];
}

export interface ConfigProfile {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  options: DownloadOptions;
  is_default: boolean;
}

export interface Subscription {
  id: string;
  name: string;
  url: string;
  profile_id?: string;
  target_folder?: string;
  check_interval_minutes: number;
  last_checked?: string;
  downloaded_count: number;
  is_active: boolean;
  created_at: string;
}

export interface AppSettings {
  default_download_dir: string;
  theme: string;
  accent_color: string;
  max_concurrent_downloads: number;
  default_filename_template: string;
  clipboard_watcher: boolean;
  minimize_to_tray: boolean;
  post_queue_action: string;
  custom_ytdlp_path?: string;
  custom_ffmpeg_path?: string;
  pro_mode: boolean;
  default_profile_id: string;
  speed_limit?: string;
  default_proxy?: string;
  default_browser_cookies?: string;
  default_mode: string;
  default_container: string;
  default_video_codec: string;
  default_audio_format: string;
  default_audio_bitrate: string;
  default_sponsorblock_categories: string[];
  default_embed_subs: boolean;
  default_embed_metadata: boolean;
  default_embed_thumbnail: boolean;
  ip_version?: string;
}

export interface BinaryStatus {
  ytdlp_found: boolean;
  ytdlp_version?: string;
  ytdlp_path: string;
  ffmpeg_found: boolean;
  ffmpeg_version?: string;
  ffmpeg_path: string;
  ffprobe_found: boolean;
  ffprobe_version?: string;
  ffprobe_path: string;
}

export interface ConsoleLogPayload {
  download_id?: string;
  level: string;
  message: string;
  timestamp: string;
}

export interface ProgressPayload {
  id: string;
  status: DownloadStatus;
  progress: number;
  speed?: string;
  eta?: string;
  downloaded_bytes: number;
  total_bytes?: number;
  file_path?: string;
  message?: string;
}
