use std::path::Path;
use std::process::Stdio;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tauri::{AppHandle, Emitter};
use crate::models::ConsoleLogPayload;
use crate::ytdlp::YtDlpService;

pub struct SystemService;

impl SystemService {
    pub fn reveal_in_explorer(path: &str) -> Result<(), String> {
        let p = Path::new(path);
        if !p.exists() {
            // If file itself doesn't exist yet, open parent directory if possible
            if let Some(parent) = p.parent() {
                if parent.exists() {
                    let _ = std::process::Command::new("explorer.exe")
                        .arg(parent)
                        .spawn();
                    return Ok(());
                }
            }
            return Err("File or folder does not exist".into());
        }

        let mut cmd = std::process::Command::new("explorer.exe");
        cmd.arg("/select,").arg(p);
        cmd.spawn().map_err(|e| format!("Failed to open Explorer: {}", e))?;
        Ok(())
    }

    pub fn open_file(path: &str) -> Result<(), String> {
        let p = Path::new(path);
        if !p.exists() {
            return Err("File does not exist".into());
        }

        let mut cmd = std::process::Command::new("cmd.exe");
        cmd.arg("/c").arg("start").arg("").arg(p);
        cmd.spawn().map_err(|e| format!("Failed to open file: {}", e))?;
        Ok(())
    }

    pub async fn run_terminal_command(
        app: AppHandle,
        cmd_args: Vec<String>,
        custom_ytdlp: Option<String>,
        custom_ffmpeg: Option<String>,
    ) -> Result<String, String> {
        let ytdlp_svc = YtDlpService::new(custom_ytdlp, custom_ffmpeg);
        let mut cmd = Command::new(&ytdlp_svc.ytdlp_path);
        cmd.args(&cmd_args)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        if let Some(ref ffmpeg) = ytdlp_svc.ffmpeg_path {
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

        #[cfg(windows)]
        cmd.creation_flags(0x08000000);

        let mut child = cmd.spawn().map_err(|e| format!("Failed to spawn command: {}", e))?;
        let stdout = child.stdout.take().unwrap();
        let stderr = child.stderr.take().unwrap();

        let mut stdout_reader = BufReader::new(stdout).lines();
        let mut stderr_reader = BufReader::new(stderr).lines();

        let app_clone = app.clone();
        tauri::async_runtime::spawn(async move {
            while let Ok(Some(line)) = stdout_reader.next_line().await {
                let _ = app_clone.emit("terminal_output", ConsoleLogPayload {
                    download_id: None,
                    level: "info".into(),
                    message: line,
                    timestamp: chrono::Local::now().to_rfc3339(),
                });
            }
        });

        let app_clone2 = app.clone();
        tauri::async_runtime::spawn(async move {
            while let Ok(Some(line)) = stderr_reader.next_line().await {
                let _ = app_clone2.emit("terminal_output", ConsoleLogPayload {
                    download_id: None,
                    level: "warn".into(),
                    message: line,
                    timestamp: chrono::Local::now().to_rfc3339(),
                });
            }
        });

        let status = child.wait().await.map_err(|e| e.to_string())?;
        if status.success() {
            Ok("Command executed successfully".into())
        } else {
            Err(format!("Command exited with status: {:?}", status.code()))
        }
    }
}
