use std::path::{Path, PathBuf};
use tokio::process::Command;
use crate::models::{
    DownloadItem, DownloadMode, FormatOption,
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
            let p = PathBuf::from(&c);
            if p.exists() {
                return Some(p);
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

    pub async fn fetch_metadata(&self, url: &str) -> Result<VideoMetadata, String> {
        let mut cmd = Command::new(&self.ytdlp_path);
        cmd.arg("-J")
            .arg("--flat-playlist")
            .arg("--no-warnings")
            .arg("--extractor-args").arg("youtube:player_client=android,web,mweb")
            .arg(url);

        if let Some(ref ffmpeg) = self.ffmpeg_path {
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
            if !loc_str.is_empty() {
                cmd.arg("--ffmpeg-location").arg(loc_str);
            }
        }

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

    pub fn build_args(&self, item: &DownloadItem, default_dir: &str) -> Vec<String> {
        let opts = &item.options;
        let mut args = Vec::new();

        // Target output folder and template
        let out_dir = opts.output_dir.clone().unwrap_or_else(|| default_dir.to_string());
        let template = opts.filename_template.clone().unwrap_or_else(|| "%(title)s [%(id)s].%(ext)s".to_string());
        let out_path = format!("{}/{}", out_dir.trim_end_matches(['/', '\\']), template);
        args.push("-o".into());
        args.push(out_path);

        // FFmpeg location
        if let Some(ref ffmpeg) = self.ffmpeg_path {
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
            if !loc_str.is_empty() {
                args.push("--ffmpeg-location".into());
                args.push(loc_str);
            }
        }

        // Standard flags for robustness, bot avoidance, and progress stream
        args.push("--newline".into());
        args.push("--no-colors".into());
        args.push("--no-warnings".into());
        args.push("--extractor-args".into());
        args.push("youtube:player_client=android,web,mweb".into());
        args.push("--progress-template".into());
        args.push("download:VELA_PROGRESS:%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s".into());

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
                    let audio_fmt = opts.audio_format.as_deref().unwrap_or("mp3");
                    args.push("--audio-format".into());
                    args.push(audio_fmt.into());

                    if let Some(ref bitrate) = opts.audio_bitrate {
                        if bitrate != "best" {
                            args.push("--audio-quality".into());
                            args.push(bitrate.into());
                        }
                    }
                }
                DownloadMode::VideoOnly => {
                    let quality = opts.quality.as_deref().unwrap_or("best");
                    let mut specific_video = String::new();

                    if quality != "best" {
                        specific_video.push_str(&format!("bestvideo[height<={}]", quality));
                    } else {
                        specific_video.push_str("bestvideo");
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

                    let format_filter = format!("{}/{}{}bestvideo/best", specific_video, height_fallback, "");
                    args.push("-f".into());
                    args.push(format_filter);

                    if let Some(ref container) = opts.container {
                        args.push("--remux-video".into());
                        args.push(container.into());
                    }
                }
                DownloadMode::VideoAudio => {
                    let quality = opts.quality.as_deref().unwrap_or("best");
                    let mut specific_video = String::new();

                    if quality != "best" {
                        specific_video.push_str(&format!("bestvideo[height<={}]", quality));
                    } else {
                        specific_video.push_str("bestvideo");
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

                    let container = opts.container.as_deref().unwrap_or("mp4");
                    args.push("--merge-output-format".into());
                    args.push(container.into());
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
            let s_val = if s_raw.is_empty() { "0" } else { s_raw };
            let e_raw = opts.trim_end.as_deref().unwrap_or("").trim();
            let e_val = if e_raw.is_empty() { "inf" } else { e_raw };
            let s_clean = s_val.trim_start_matches('*');
            let e_clean = e_val.trim_start_matches('*');
            args.push("--download-sections".into());
            args.push(format!("*{}-{}", s_clean, e_clean));
            args.push("--force-keyframes-at-cuts".into());
        }

        // Browser Cookies
        if let Some(ref browser) = opts.browser_cookies {
            let b_lower = browser.to_lowercase();
            if ["chrome", "edge", "firefox", "brave", "opera", "vivaldi", "safari"].contains(&b_lower.as_str()) {
                args.push("--cookies-from-browser".into());
                args.push(b_lower);
            } else if Path::new(browser).exists() {
                args.push("--cookies".into());
                args.push(browser.into());
            }
        }

        // Subtitles
        if opts.embed_subs {
            args.push("--write-subs".into());
            args.push("--write-auto-subs".into());
            args.push("--embed-subs".into());
            if let Some(ref langs) = opts.sub_langs {
                args.push("--sub-langs".into());
                args.push(langs.into());
            }
        }

        // Chapters & Metadata
        if opts.embed_metadata {
            args.push("--embed-metadata".into());
        }
        if opts.embed_chapters {
            args.push("--embed-chapters".into());
        }
        if opts.embed_thumbnail {
            args.push("--embed-thumbnail".into());
        }

        // Rate limit
        if let Some(ref limit) = opts.rate_limit {
            if !limit.trim().is_empty() {
                args.push("--limit-rate".into());
                args.push(limit.trim().into());
            }
        }

        // Proxy
        if let Some(ref proxy) = opts.proxy {
            if !proxy.trim().is_empty() {
                args.push("--proxy".into());
                args.push(proxy.trim().into());
            }
        }

        // Custom CLI flags (Pro Mode)
        if let Some(ref custom) = opts.custom_args {
            for arg in custom.split_whitespace() {
                if !arg.is_empty() {
                    args.push(arg.into());
                }
            }
        }

        // Target URL
        args.push(item.url.clone());

        args
    }
}
