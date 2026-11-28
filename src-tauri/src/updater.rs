use std::path::{Path, PathBuf};
use tokio::process::Command;
use crate::models::BinaryStatus;
use crate::ytdlp::YtDlpService;

pub struct UpdaterService;

impl UpdaterService {
    fn find_bundled_ytdlp() -> Option<PathBuf> {
        if let Ok(exe_dir) = std::env::current_exe() {
            if let Some(dir) = exe_dir.parent() {
                let candidates = [
                    dir.join("binaries").join("yt-dlp.exe"),
                    dir.join("binaries").join("yt-dlp-x86_64-pc-windows-msvc.exe"),
                    dir.join("yt-dlp.exe"),
                    dir.join("yt-dlp-x86_64-pc-windows-msvc.exe"),
                ];
                for cand in candidates {
                    if cand.exists() {
                        return Some(cand);
                    }
                }
            }
        }

        let dev_candidates = [
            PathBuf::from("src-tauri/binaries/yt-dlp.exe"),
            PathBuf::from("src-tauri/binaries/yt-dlp-x86_64-pc-windows-msvc.exe"),
            PathBuf::from("binaries/yt-dlp.exe"),
        ];
        for cand in dev_candidates {
            if cand.exists() {
                return Some(cand);
            }
        }

        None
    }

    pub async fn init_local_binaries() {
        if let Some(local_data) = dirs::data_local_dir() {
            let vela_bin = local_data.join("Vela").join("bin");
            let _ = std::fs::create_dir_all(&vela_bin);

            let local_ytdlp = vela_bin.join("yt-dlp.exe");
            if let Some(bundled) = Self::find_bundled_ytdlp() {
                if !local_ytdlp.exists() {
                    let _ = std::fs::copy(bundled, &local_ytdlp);
                } else {
                    // Compare versions so installer upgrades replace outdated local binaries
                    let (b_ok, b_ver) = Self::probe_version(&bundled, &["--version"]).await;
                    let (l_ok, l_ver) = Self::probe_version(&local_ytdlp, &["--version"]).await;
                    let should_replace = match (b_ok, b_ver, l_ok, l_ver) {
                        (true, Some(bv), true, Some(lv)) => bv > lv,
                        (true, _, false, _) => true,
                        _ => false,
                    };
                    if should_replace {
                        let _ = std::fs::copy(bundled, &local_ytdlp);
                    }
                }
            }
        }
    }

    pub async fn get_status(custom_ytdlp: Option<String>, custom_ffmpeg: Option<String>) -> BinaryStatus {
        let ytdlp_path = YtDlpService::find_binary("yt-dlp", custom_ytdlp);
        let ffmpeg_path = YtDlpService::find_binary_opt("ffmpeg", custom_ffmpeg.clone())
            .unwrap_or_else(|| PathBuf::from("ffmpeg"));
        let ffprobe_path = YtDlpService::find_binary_opt("ffprobe", None)
            .unwrap_or_else(|| PathBuf::from("ffprobe"));

        let (ytdlp_found, ytdlp_version) = Self::probe_version(&ytdlp_path, &["--version"]).await;
        let (ffmpeg_found, ffmpeg_version) = Self::probe_version(&ffmpeg_path, &["-version"]).await;
        let (ffprobe_found, ffprobe_version) = Self::probe_version(&ffprobe_path, &["-version"]).await;

        BinaryStatus {
            ytdlp_found,
            ytdlp_version,
            ytdlp_path: ytdlp_path.to_string_lossy().to_string(),
            ffmpeg_found,
            ffmpeg_version,
            ffmpeg_path: ffmpeg_path.to_string_lossy().to_string(),
            ffprobe_found,
            ffprobe_version,
            ffprobe_path: ffprobe_path.to_string_lossy().to_string(),
        }
    }

    async fn probe_version(path: &Path, args: &[&str]) -> (bool, Option<String>) {
        let mut cmd = Command::new(path);
        cmd.args(args);
        #[cfg(windows)]
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW

        match cmd.output().await {
            Ok(output) if output.status.success() => {
                let stdout = String::from_utf8_lossy(&output.stdout);
                let first_line = stdout.lines().next().map(|l| l.trim().to_string());
                (true, first_line)
            }
            _ => (false, None),
        }
    }

    pub async fn update_ytdlp(custom_path: Option<String>) -> Result<String, String> {
        let ytdlp_path = YtDlpService::find_binary("yt-dlp", custom_path);

        let mut cmd = Command::new(&ytdlp_path);
        cmd.arg("-U");
        #[cfg(windows)]
        cmd.creation_flags(0x08000000);

        let output = cmd.output().await.map_err(|e| format!("Failed to run update: {}", e))?;
        let stdout = String::from_utf8_lossy(&output.stdout);
        let stderr = String::from_utf8_lossy(&output.stderr);

        if output.status.success() {
            Ok(format!("{}\n{}", stdout.trim(), stderr.trim()))
        } else {
            Err(format!("Update failed:\n{}\n{}", stdout.trim(), stderr.trim()))
        }
    }
}
