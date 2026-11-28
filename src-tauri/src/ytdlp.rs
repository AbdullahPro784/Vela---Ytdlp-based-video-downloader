use std::path::{Path, PathBuf};
use tokio::process::Command;
use crate::models::{
    AppSettings, DownloadItem, DownloadMode, FormatOption,
    PlaylistEntry, VideoMetadata,
};

pub struct YtDlpService {
    pub ytdlp_path: PathBuf,
    pub ffmpeg_path: Option<PathBuf>,
}

impl YtDlpService {
    pub fn new(custom_ytdlp: Option<String>, custom_ffmpeg: Option<String>) -> Self {
        let ytdlp_path = Self::find_binary("yt-dlp", custom_ytdlp);
        let ffmpeg_path = Self::find_binary_opt("ffmpeg", custom_ffmpeg);

        Self {
            ytdlp_path,
            ffmpeg_path,
        }
    }

    pub fn find_binary(name: &str, custom: Option<String>) -> PathBuf {
        Self::find_binary_opt(name, custom).unwrap_or_else(|| PathBuf::from(name))
    }

    pub fn find_binary_opt(name: &str, custom: Option<String>) -> Option<PathBuf> {
        if let Some(c) = custom {
            let trimmed = c.trim();
            if !trimmed.is_empty() {
                let p = PathBuf::from(trimmed);
                if p.exists() {
                    return Some(p);
                }
            }
        }

        // Check local appdata %LOCALAPPDATA%/Vela/bin/
        if let Some(local_data) = dirs::data_local_dir() {
            let p = local_data.join("Vela").join("bin").join(format!("{}.exe", name));
            if p.exists() {
                return Some(p);
            }
        }

        // Check sidecar binary in current exe dir or bundled relative
        if let Ok(exe_dir) = std::env::current_exe() {
            if let Some(dir) = exe_dir.parent() {
                let candidates = [
                    dir.join(format!("{}.exe", name)),
                    dir.join(format!("{}-x86_64-pc-windows-msvc.exe", name)),
                    dir.join("binaries").join(format!("{}.exe", name)),
                    dir.join("binaries").join(format!("{}-x86_64-pc-windows-msvc.exe", name)),
                ];
                for cand in candidates {
                    if cand.exists() {
                        return Some(cand);
                    }
                }
            }
        }

        // Check relative from workspace (for dev mode)
        let dev_candidates = [
            PathBuf::from(format!("src-tauri/binaries/{}.exe", name)),
            PathBuf::from(format!("src-tauri/binaries/{}-x86_64-pc-windows-msvc.exe", name)),
            PathBuf::from(format!("binaries/{}.exe", name)),
        ];
        for cand in dev_candidates {
            if cand.exists() {
                return Some(cand);
            }
        }

        // Check system WinGet links or PATH
        if let Some(local_app) = dirs::data_local_dir() {
            let winget_path = local_app.join("Microsoft").join("WinGet").join("Links").join(format!("{}.exe", name));
            if winget_path.exists() {
                return Some(winget_path);
            }
        }

        None
    }

    fn resolve_ffmpeg_location(&self) -> Option<String> {
        let ffmpeg = self.ffmpeg_path.as_ref()?;
        let loc = if ffmpeg.is_file() {
            ffmpeg.clone()
        } else if let Some(parent) = ffmpeg.parent() {
            if !parent.as_os_str().is_empty() {
                parent.to_path_buf()
            } else {
                ffmpeg.clone()
            }
        } else {
            ffmpeg.clone()
        };
        let loc_str = if let Ok(abs) = loc.canonicalize() {
            abs.to_string_lossy().to_string().trim_start_matches(r"\\?\").to_string()
        } else {
            loc.to_string_lossy().to_string()
        };
        if loc_str.is_empty() { None } else { Some(loc_str) }
    }

    fn push_cookie_arg(args: &mut Vec<String>, source: &str) {
        let trimmed = source.trim();
        if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("none") {
            return;
        }
        let b_lower = trimmed.to_lowercase();
        if ["chrome", "edge", "firefox", "brave", "opera", "vivaldi", "safari"].contains(&b_lower.as_str()) {
            args.push("--cookies-from-browser".into());
            args.push(b_lower);
        } else if Path::new(trimmed).exists() {
            args.push("--cookies".into());
            args.push(trimmed.to_string());
        }
    }

    fn sanitize_template(tpl: &str) -> String {
        let t = tpl.trim();
        if t.is_empty() {
            return "%(title)s [%(id)s].%(ext)s".to_string();
        }
        // Ensure .%(ext)s is at the very end so ffmpeg / container detection never breaks
        if let Some(idx) = t.find(".%(ext)s") {
            let tail = &t[idx + ".%(ext)s".len()..];
            if !tail.trim().is_empty() {
                let without = format!("{}{}", &t[..idx], tail);
                return format!("{}.%(ext)s", without.trim());
            }
            return t.to_string();
        }
        format!("{}.%(ext)s", t)
    }

    pub async fn fetch_metadata(&self, url: &str, settings: &AppSettings) -> Result<VideoMetadata, String> {
        let mut cmd = Command::new(&self.ytdlp_path);
        let mut meta_args: Vec<String> = vec![
            "-J".into(),
            "--flat-playlist".into(),
            "--no-warnings".into(),
        ];

        if let Some(loc_str) = self.resolve_ffmpeg_location() {
            meta_args.push("--ffmpeg-location".into());
            meta_args.push(loc_str);
        }

        if let Some(ref proxy) = settings.default_proxy {
            if !proxy.trim().is_empty() {
                meta_args.push("--proxy".into());
                meta_args.push(proxy.trim().to_string());
            }
        }

        if let Some(ref cookies) = settings.default_browser_cookies {
            Self::push_cookie_arg(&mut meta_args, cookies);
        }

        if let Some(ref ip_ver) = settings.ip_version {
            if ip_ver == "4" {
                meta_args.push("--force-ipv4".into());
            } else if ip_ver == "6" {
                meta_args.push("--force-ipv6".into());
            }
        }

        meta_args.push(url.to_string());
        cmd.args(&meta_args);

        // Prevent opening console window on Windows
        #[cfg(windows)]
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW

        let output = cmd.output().await.map_err(|e| format!("Failed to run yt-dlp: {}", e))?;
        if !output.status.success() {
            let err_raw = String::from_utf8_lossy(&output.stderr);
            let cleaned: Vec<&str> = err_raw
                .lines()
                .filter(|l| !l.contains("Deprecated Feature") && !l.contains("DeprecationWarning"))
                .collect();
            let err_msg = if cleaned.is_empty() {
                err_raw.trim().to_string()
            } else {
                cleaned.join("\n").trim().to_string()
            };
            return Err(format!("yt-dlp error: {}", err_msg));
        }

        let json_str = String::from_utf8_lossy(&output.stdout);
        let val: serde_json::Value = serde_json::from_str(&json_str)
            .map_err(|e| format!("Failed to parse metadata JSON: {}", e))?;

        let is_playlist = val.get("_type").and_then(|v| v.as_str()) == Some("playlist");

        if is_playlist {
            let id = val.get("id").and_then(|v| v.as_str()).unwrap_or("playlist").to_string();
            let title = val.get("title").and_then(|v| v.as_str()).unwrap_or("Untitled Playlist").to_string();
            let uploader = val.get("uploader").or_else(|| val.get("channel")).and_then(|v| v.as_str()).map(|s| s.to_string());
            let entries = val.get("entries").and_then(|v| v.as_array());

            let mut playlist_entries = Vec::new();
            if let Some(arr) = entries {
                for (idx, entry) in arr.iter().enumerate() {
                    let eid = entry.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
                    let etitle = entry.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
                    let eurl = entry.get("url").and_then(|v| v.as_str())
                        .or_else(|| entry.get("webpage_url").and_then(|v| v.as_str()))
                        .unwrap_or(&url)
                        .to_string();
                    let edur = entry.get("duration").and_then(|v| v.as_f64());
                    let ethumb = entry.get("thumbnails").and_then(|t| t.as_array()).and_then(|a| a.last()).and_then(|t| t.get("url")).and_then(|u| u.as_str()).map(|s| s.to_string());

                    playlist_entries.push(PlaylistEntry {
                        id: eid,
                        title: etitle,
                        url: eurl,
                        duration: edur,
                        thumbnail: ethumb,
                        index: idx + 1,
                    });
                }
            }

            return Ok(VideoMetadata {
                id,
                title,
                uploader,
                duration: None,
                thumbnail: playlist_entries.first().and_then(|e| e.thumbnail.clone()),
                description: val.get("description").and_then(|v| v.as_str()).map(|s| s.to_string()),
                upload_date: None,
                webpage_url: url.to_string(),
                formats: Vec::new(),
                is_playlist: true,
                playlist_count: Some(playlist_entries.len()),
                playlist_entries: Some(playlist_entries),
            });
        }

        // Single media item
        let id = val.get("id").and_then(|v| v.as_str()).unwrap_or("unknown").to_string();
        let title = val.get("title").and_then(|v| v.as_str()).unwrap_or("Untitled").to_string();
        let uploader = val.get("uploader").or_else(|| val.get("channel")).and_then(|v| v.as_str()).map(|s| s.to_string());
        let duration = val.get("duration").and_then(|v| v.as_f64());
        let thumbnail = val.get("thumbnail").and_then(|v| v.as_str()).map(|s| s.to_string());
        let description = val.get("description").and_then(|v| v.as_str()).map(|s| s.to_string());
        let upload_date = val.get("upload_date").and_then(|v| v.as_str()).map(|s| s.to_string());
        let webpage_url = val.get("webpage_url").and_then(|v| v.as_str()).unwrap_or(url).to_string();

        let mut formats = Vec::new();
        if let Some(raw_formats) = val.get("formats").and_then(|v| v.as_array()) {
            for fmt in raw_formats {
                let format_id = fmt.get("format_id").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let ext = fmt.get("ext").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let resolution = fmt.get("resolution").and_then(|v| v.as_str())
                    .or_else(|| fmt.get("format_note").and_then(|v| v.as_str()))
                    .map(|s| s.to_string());
                let fps = fmt.get("fps").and_then(|v| v.as_f64());
                let vcodec = fmt.get("vcodec").and_then(|v| v.as_str()).map(|s| s.to_string());
                let acodec = fmt.get("acodec").and_then(|v| v.as_str()).map(|s| s.to_string());
                let filesize = fmt.get("filesize").or_else(|| fmt.get("filesize_approx")).and_then(|v| v.as_u64());
                let tbr = fmt.get("tbr").and_then(|v| v.as_f64());
                let note = fmt.get("format_note").and_then(|v| v.as_str()).map(|s| s.to_string());

                let has_video = vcodec.as_deref().map(|c| c != "none").unwrap_or(false);
                let has_audio = acodec.as_deref().map(|c| c != "none").unwrap_or(false);

                formats.push(FormatOption {
                    format_id,
                    ext,
                    resolution,
                    fps,
                    vcodec,
                    acodec,
                    filesize,
                    tbr,
                    note,
                    is_video: has_video,
                    is_audio: has_audio,
                });
            }
        }

        Ok(VideoMetadata {
            id,
            title,
            uploader,
            duration,
            thumbnail,
            description,
            upload_date,
            webpage_url,
            formats,
            is_playlist: false,
            playlist_count: None,
            playlist_entries: None,
        })
    }

    pub fn split_shell_args(input: &str) -> Vec<String> {
        let mut args = Vec::new();
        let mut current = String::new();
        let mut in_quotes: Option<char> = None;

        for ch in input.chars() {
            match in_quotes {
                Some(q) => {
                    if ch == q {
                        in_quotes = None;
                    } else {
                        current.push(ch);
                    }
                }
                None => {
                    if ch == '"' || ch == '\'' {
                        in_quotes = Some(ch);
                    } else if ch.is_whitespace() {
                        if !current.is_empty() {
                            args.push(std::mem::take(&mut current));
                        }
                    } else {
                        current.push(ch);
                    }
                }
            }
        }
        if !current.is_empty() {
            args.push(current);
        }
        args
    }

    pub fn build_args(&self, item: &DownloadItem, settings: &AppSettings) -> Vec<String> {
        let opts = &item.options;
        let mut args = Vec::new();

        // Target output folder and template (falling back to global Settings)
        let out_dir = opts
            .output_dir
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&settings.default_download_dir);
        let raw_template = opts
            .filename_template
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&settings.default_filename_template);
        let safe_template = Self::sanitize_template(raw_template);
        let out_path = Path::new(out_dir).join(&safe_template);
        args.push("-o".into());
        args.push(out_path.to_string_lossy().to_string());

        // FFmpeg location
        if let Some(loc_str) = self.resolve_ffmpeg_location() {
            args.push("--ffmpeg-location".into());
            args.push(loc_str);
        }

        // Standard flags for robustness, progress stream, and exact final filepath detection
        args.push("--newline".into());
        args.push("--no-colors".into());
        args.push("--no-warnings".into());
        args.push("--no-simulate".into());
        args.push("--no-quiet".into());
        args.push("--progress-template".into());
        args.push("download:VELA_PROGRESS:%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s".into());
        args.push("--print".into());
        args.push("after_move:VELA_FILEPATH:%(filepath)s".into());

        // Track active format/container to safely apply post-processing flags
        let mut target_container = opts.container.as_deref().unwrap_or(&settings.default_container).to_lowercase();
        if target_container.is_empty() {
            target_container = "mp4".to_string();
        }
        let target_audio_fmt = opts.audio_format.as_deref().unwrap_or(&settings.default_audio_format).to_lowercase();

        // Mode & Format selection
        if let Some(ref raw_fmt) = opts.raw_format {
            if !raw_fmt.trim().is_empty() {
                args.push("-f".into());
                args.push(raw_fmt.trim().to_string());
            }
        } else {
            match opts.mode {
                DownloadMode::AudioOnly => {
                    args.push("-x".into());
                    let audio_fmt = if target_audio_fmt.is_empty() { "mp3" } else { target_audio_fmt.as_str() };
                    args.push("--audio-format".into());
                    args.push(audio_fmt.into());

                    let bitrate = opts.audio_bitrate.as_deref().unwrap_or(&settings.default_audio_bitrate);
                    if !bitrate.is_empty() && bitrate != "best" {
                        args.push("--audio-quality".into());
                        args.push(bitrate.into());
                    }
                }
                DownloadMode::VideoOnly => {
                    let quality = opts.quality.as_deref().unwrap_or("best");
                    let mut specific_video = if quality != "best" {
                        format!("bestvideo[height<={}]", quality)
                    } else {
                        "bestvideo".to_string()
                    };

                    if let Some(ref fps) = opts.fps {
                        if fps == "60" || fps == "30" {
                            specific_video.push_str(&format!("[fps<={}]", fps));
                        }
                    }

                    if let Some(ref codec) = opts.video_codec {
                        match codec.to_lowercase().as_str() {
                            "h264" => specific_video.push_str("[vcodec^=avc1]"),
                            "vp9" => specific_video.push_str("[vcodec^=vp09]"),
                            "av1" => specific_video.push_str("[vcodec^=av01]"),
                            _ => {}
                        }
                    }

                    let height_fallback = if quality != "best" {
                        format!("bestvideo[height<={}]/", quality)
                    } else {
                        String::new()
                    };

                    let format_filter = format!("{}/{}bestvideo/best", specific_video, height_fallback);
                    args.push("-f".into());
                    args.push(format_filter);

                    args.push("--remux-video".into());
                    args.push(target_container.clone());
                }
                DownloadMode::VideoAudio => {
                    let quality = opts.quality.as_deref().unwrap_or("best");
                    let mut specific_video = if quality != "best" {
                        format!("bestvideo[height<={}]", quality)
                    } else {
                        "bestvideo".to_string()
                    };

                    if let Some(ref fps) = opts.fps {
                        if fps == "60" || fps == "30" {
                            specific_video.push_str(&format!("[fps<={}]", fps));
                        }
                    }

                    if let Some(ref codec) = opts.video_codec {
                        match codec.to_lowercase().as_str() {
                            "h264" => specific_video.push_str("[vcodec^=avc1]"),
                            "vp9" => specific_video.push_str("[vcodec^=vp09]"),
                            "av1" => specific_video.push_str("[vcodec^=av01]"),
                            _ => {}
                        }
                    }

                    let height_fallback = if quality != "best" {
                        format!("bestvideo[height<={}]+bestaudio/", quality)
                    } else {
                        String::new()
                    };

                    let format_filter = format!("{}+bestaudio/{}bestvideo+bestaudio/best", specific_video, height_fallback);
                    args.push("-f".into());
                    args.push(format_filter);

                    args.push("--merge-output-format".into());
                    args.push(target_container.clone());
                }
            }
        }

        // SponsorBlock
        if !opts.sponsorblock_remove.is_empty() {
            args.push("--sponsorblock-remove".into());
            args.push(opts.sponsorblock_remove.join(","));
        }
        if !opts.sponsorblock_mark.is_empty() {
            args.push("--sponsorblock-mark".into());
            args.push(opts.sponsorblock_mark.join(","));
        }

        // Trimming / Clipping
        let has_trim_start = opts.trim_start.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false);
        let has_trim_end = opts.trim_end.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false);
        if has_trim_start || has_trim_end {
            let s_raw = opts.trim_start.as_deref().unwrap_or("").trim();
            let s_clean = if s_raw.is_empty() { "0" } else { s_raw.trim_start_matches('*') };
            let e_raw = opts.trim_end.as_deref().unwrap_or("").trim();
            let e_clean = if e_raw.is_empty() { "inf" } else { e_raw.trim_start_matches('*') };
            let is_trivial_start = s_clean == "0" || s_clean == "00:00" || s_clean == "00:00:00";
            if !(is_trivial_start && e_clean.eq_ignore_ascii_case("inf")) {
                args.push("--download-sections".into());
                args.push(format!("*{}-{}", s_clean, e_clean));
                args.push("--force-keyframes-at-cuts".into());
            }
        }

        // Browser / File Cookies (falling back to global Settings)
        if let Some(ref cookie_src) = opts.browser_cookies.as_deref().filter(|s| !s.trim().is_empty()).or(settings.default_browser_cookies.as_deref()) {
            Self::push_cookie_arg(&mut args, cookie_src);
        }

        // Subtitles (skip for audio-only)
        if opts.embed_subs && opts.mode != DownloadMode::AudioOnly {
            args.push("--write-subs".into());
            args.push("--write-auto-subs".into());
            args.push("--sub-format".into());
            args.push("srt/best".into());
            args.push("--embed-subs".into());
            if let Some(ref langs) = opts.sub_langs {
                if !langs.trim().is_empty() {
                    args.push("--sub-langs".into());
                    args.push(langs.trim().into());
                }
            }
        }

        // Chapters & Metadata & Thumbnails (guard formats that reject cover art like webm/wav)
        if opts.embed_metadata {
            args.push("--embed-metadata".into());
        }
        if opts.embed_chapters && opts.mode != DownloadMode::AudioOnly {
            args.push("--embed-chapters".into());
        }
        let thumb_supported = match opts.mode {
            DownloadMode::AudioOnly => target_audio_fmt != "wav",
            _ => target_container != "webm",
        };
        if opts.embed_thumbnail && thumb_supported {
            args.push("--embed-thumbnail".into());
        }

        // Rate limit (falling back to global Settings)
        if let Some(limit) = opts.rate_limit.as_deref().filter(|s| !s.trim().is_empty()).or(settings.speed_limit.as_deref()) {
            if !limit.trim().is_empty() {
                args.push("--limit-rate".into());
                args.push(limit.trim().into());
            }
        }

        // Proxy (falling back to global Settings)
        if let Some(proxy) = opts.proxy.as_deref().filter(|s| !s.trim().is_empty()).or(settings.default_proxy.as_deref()) {
            if !proxy.trim().is_empty() {
                args.push("--proxy".into());
                args.push(proxy.trim().into());
            }
        }

        // IPv4 / IPv6 preference
        if let Some(ref ip_ver) = settings.ip_version {
            if ip_ver == "4" {
                args.push("--force-ipv4".into());
            } else if ip_ver == "6" {
                args.push("--force-ipv6".into());
            }
        }

        // Custom CLI flags (Pro Mode)
        if let Some(ref custom) = opts.custom_args {
            for arg in Self::split_shell_args(custom) {
                args.push(arg);
            }
        }

        // Target URL
        args.push(item.url.clone());

        args
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{DownloadOptions, DownloadStatus};

    #[test]
    fn test_sanitize_template_keeps_ext_last() {
        assert_eq!(
            YtDlpService::sanitize_template("%(title)s [%(id)s].%(ext)s %(upload_date)s"),
            "%(title)s [%(id)s] %(upload_date)s.%(ext)s"
        );
        assert_eq!(
            YtDlpService::sanitize_template("%(title)s"),
            "%(title)s.%(ext)s"
        );
        assert_eq!(
            YtDlpService::sanitize_template(""),
            "%(title)s [%(id)s].%(ext)s"
        );
    }

    #[test]
    fn test_split_shell_args_quotes() {
        let parsed = YtDlpService::split_shell_args("-o \"C:\\My Videos\\%(title)s.%(ext)s\" --geo-bypass");
        assert_eq!(parsed, vec!["-o", "C:\\My Videos\\%(title)s.%(ext)s", "--geo-bypass"]);
    }

    #[test]
    fn test_build_args_trim_and_settings_fallback() {
        let svc = YtDlpService::new(None, None);
        let mut settings = AppSettings::default();
        settings.speed_limit = Some("5M".into());
        settings.ip_version = Some("4".into());

        let item = DownloadItem {
            id: "1".into(),
            url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ".into(),
            title: "Test".into(),
            status: DownloadStatus::Queued,
            options: DownloadOptions {
                mode: DownloadMode::VideoAudio,
                quality: Some("480".into()),
                fps: Some("60".into()),
                container: Some("mp4".into()),
                trim_start: Some("00:00:05".into()),
                trim_end: Some("00:00:15".into()),
                embed_thumbnail: true,
                embed_metadata: true,
                ..Default::default()
            },
            ..Default::default()
        };

        let args = svc.build_args(&item, &settings);
        assert!(args.contains(&"--download-sections".to_string()));
        assert!(args.contains(&"*00:00:05-00:00:15".to_string()));
        assert!(args.contains(&"--force-keyframes-at-cuts".to_string()));
        assert!(args.contains(&"--limit-rate".to_string()));
        assert!(args.contains(&"5M".to_string()));
        assert!(args.contains(&"--force-ipv4".to_string()));
        assert!(args.contains(&"after_move:VELA_FILEPATH:%(filepath)s".to_string()));
    }

    #[test]
    fn test_webm_skips_embed_thumbnail() {
        let svc = YtDlpService::new(None, None);
        let settings = AppSettings::default();
        let item = DownloadItem {
            id: "2".into(),
            url: "https://example.com/v".into(),
            title: "WebM".into(),
            options: DownloadOptions {
                mode: DownloadMode::VideoAudio,
                container: Some("webm".into()),
                embed_thumbnail: true,
                ..Default::default()
            },
            ..Default::default()
        };
        let args = svc.build_args(&item, &settings);
        assert!(!args.contains(&"--embed-thumbnail".to_string()));
    }
}
