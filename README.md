<p align="center">
  <img src="public/logo.png" width="180" height="180" alt="Vela Logo" style="border-radius: 28px; box-shadow: 0 16px 40px rgba(0,0,0,0.5);" />
</p>

<h1 align="center">Vela — Modern Native yt-dlp Desktop Downloader</h1>

<p align="center">
  <b>A high-performance, native Windows desktop media downloader powered by embedded yt-dlp and ffmpeg.</b><br />
  Engineered with Tauri v2, Rust, React 19, and Tailwind CSS v4. Clean, bloat-free, ultra-responsive, and ready for power users.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011%20(x64)-0078D6?style=flat-square&logo=windows" alt="Platform" />
  <img src="https://img.shields.io/badge/Framework-Tauri%20v2-24C8DB?style=flat-square&logo=tauri" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Core-Rust%202021-DEA584?style=flat-square&logo=rust" alt="Rust" />
  <img src="https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%206-61DAFB?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-38BDF8?style=flat-square&logo=tailwindcss" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Database-SQLite%203-003B57?style=flat-square&logo=sqlite" alt="SQLite" />
  <img src="https://img.shields.io/badge/Installer-Inno%20Setup%206-blue?style=flat-square" alt="Inno Setup 6" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="License" />
</p>

---

## 🖼️ Application Tour & Screenshots

<p align="center">
  <img src="docs/screenshots/01-downloader-main.png" alt="Vela Downloader Main View" width="100%" />
  <em>Main Downloader workspace with active multi-task queue, real-time speed, ETA, and preset selector.</em>
</p>

<details open>
<summary><b>📸 Visual Tour: Explore Vela's Interface & Features (Click to collapse/expand)</b></summary>
<br />

| Feature View | Screenshot Preview |
| :--- | :--- |
| **Format Inspector**<br />Select exact resolution (up to 8K), video codecs (`AV1`, `VP9`, `H.264`), audio formats (`MP3`, `FLAC`), and containers (`MP4`, `MKV`). | [![Format Inspector](docs/screenshots/02-format-inspector.png)](docs/screenshots/02-format-inspector.png) |
| **Media Library**<br />Offline grid browser with duration badges, file sizes, instant search, and integrated HTML5 media player. | [![Media Library](docs/screenshots/03-media-library.png)](docs/screenshots/03-media-library.png) |
| **Subscriptions Watcher**<br />Automated channel and playlist monitor with SQLite archive deduplication and scheduled polling. | [![Subscriptions Watcher](docs/screenshots/04-subscriptions.png)](docs/screenshots/04-subscriptions.png) |
| **Filename Template Builder**<br />Interactive token chips with live filename preview and concurrent queue worker controls. | [![Filename Builder](docs/screenshots/07-settings-template-builder.png)](docs/screenshots/07-settings-template-builder.png) |
| **Command Spotlight (`Ctrl + P`)**<br />Global fuzzy-search launcher to switch profiles, trigger actions, or paste URLs instantly. | [![Command Spotlight](docs/screenshots/08-command-spotlight.png)](docs/screenshots/08-command-spotlight.png) |
| **Embedded Terminal (`Ctrl + T`)**<br />Bottom slide-up terminal console to execute custom raw `yt-dlp` commands with colored output logs. | [![Embedded Terminal](docs/screenshots/09-embedded-terminal.png)](docs/screenshots/09-embedded-terminal.png) |
| **Batch URL Importer**<br />Paste multiple links at once or load `.txt` files directly into the active download queue. | [![Batch Import](docs/screenshots/10-batch-import.png)](docs/screenshots/10-batch-import.png) |
| **History & Console Logs**<br />Searchable download history table with live stdout/stderr console streams. | [![History & Logs](docs/screenshots/05-history-logs.png)](docs/screenshots/05-history-logs.png) |
| **Preferences & Settings**<br />Categorized preferences for themes, accent colors, rate limits, SponsorBlock, and browser cookie sync. | [![Settings](docs/screenshots/06-settings-general.png)](docs/screenshots/06-settings-general.png) |

</details>

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Feature Comparison (Vela vs. Stacher 7)](#-feature-comparison-vela-vs-stacher-7)
- [Core Features Deep Dive](#-core-features-deep-dive)
  - [Smart URL Input & Format Inspector](#1-smart-url-input--format-inspector)
  - [Video Trimming, Clipping & GIF Exporter](#2-video-trimming-clipping--gif-exporter)
  - [Multi-Task Concurrent Queue](#3-multi-task-concurrent-queue)
  - [Multiple Configuration Profiles](#4-multiple-configuration-profiles)
  - [Automated Subscriptions Watcher](#5-automated-subscriptions-watcher)
  - [Built-in Media Library & HTML5 Player](#6-built-in-media-library--html5-player)
  - [SponsorBlock & Browser Cookie Sync](#7-sponsorblock--browser-cookie-sync)
  - [Visual Filename Template Builder](#8-visual-filename-template-builder)
  - [Command Spotlight & Embedded Terminal](#9-command-spotlight--embedded-terminal)
- [Keyboard Shortcuts Cheatsheet](#-keyboard-shortcuts-cheatsheet)
- [Settings & Preferences Reference](#-settings--preferences-reference)
- [Project Structure](#-project-structure)
- [Building & Packaging](#-building--packaging)
  - [Prerequisites](#prerequisites)
  - [Local Development](#local-development)
  - [Compiling Standalone Release Binary](#compiling-standalone-release-binary)
  - [Compiling the Windows Installer (Inno Setup)](#compiling-the-windows-installer-inno-setup)
- [Troubleshooting & FAQ](#-troubleshooting--faq)
- [License](#-license)

---

## ⚡ Overview

**Vela** is designed from the ground up to replace outdated, bloated media downloaders. By pairing a high-throughput **Rust backend** with **native Windows WebView2**, Vela starts in under 200ms, consumes less than 60MB of RAM, and delivers real-time download streaming with zero UI stutter.

### Why Vela?
- **Zero Bloat, Native Performance:** No heavy Electron runtimes. Powered by Tauri v2 and native Win32/WebView2 APIs.
- **Embedded & Auto-Updating Sidecars:** Pre-bundled with `yt-dlp.exe`, `ffmpeg.exe`, and `ffprobe.exe`. Copies `yt-dlp` to writable `%LOCALAPPDATA%/Vela/bin/` so one-click in-place updates (`yt-dlp -U`) work without administrative privileges.
- **Persistent SQLite Engine:** Download history, custom presets, channel subscriptions, and deduplication archives are stored in local SQLite databases for instant retrieval and offline browsing.
- **Stacher 7 Parity + Upgrades:** Built with full format inspection, trimming, GIF export, concurrent task workers, SponsorBlock filtering, browser cookie extraction, and spotlight command search.

---

## 🏗️ Architecture & Tech Stack

```mermaid
flowchart TD
    subgraph Frontend["Frontend (React 19 + Vite 6 + Tailwind CSS v4)"]
        UI["Modern Desktop UI (Linear / Raycast Aesthetic)"]
        Store["Zustand Reactive Store (Queue, History, Profiles, Settings)"]
        Spotlight["Command Spotlight (Ctrl + P)"]
        TerminalUI["Embedded CLI Terminal (Ctrl + T)"]
    end

    subgraph IPC["IPC Layer (Tauri v2 Events & Commands)"]
        Events["Deterministic Progress Stream (VELA_PROGRESS)"]
        Commands["Typed Rust Commands (Invoke / Listen)"]
    end

    subgraph Backend["Backend (Rust 2021)"]
        QM["QueueManager (Async Tokio Worker Pool)"]
        DB["SQLite 3 Database (rusqlite)"]
        SubWatcher["SubscriptionWatcher (Background Poller)"]
        Updater["UpdaterService (yt-dlp -U & Path Resolver)"]
        Sys["SystemService (Explorer Reveal & Process Runner)"]
    end

    subgraph Sidecars["Embedded Binaries (%LOCALAPPDATA%/Vela/bin/)"]
        YTDLP["yt-dlp.exe (Media Extraction Engine)"]
        FFMPEG["ffmpeg.exe (Muxing, Trimming, Audio Transcoding)"]
        FFPROBE["ffprobe.exe (Media Stream Inspector)"]
    end

    UI --> Store
    Store <--> Commands
    Events --> Store
    Commands <--> Backend
    QM --> DB
    QM --> Sidecars
    SubWatcher --> DB
    SubWatcher --> Sidecars
    Updater --> Sidecars
```

---

## 📊 Feature Comparison: Vela vs. Stacher 7

| Capability | Stacher 7 | **Vela** |
| :--- | :---: | :---: |
| **Runtime Architecture** | Python / Electron (~250MB+ RAM) | **Tauri v2 + Rust (<60MB RAM)** |
| **Startup Latency** | ~3–5 seconds | **< 200 milliseconds** |
| **Format Inspection** | Basic video / audio toggle | **Full `yt-dlp -J` metadata parsing (8K/4K/1440p/1080p/Codecs)** |
| **Video Codec Control** | Auto only | **AV1, VP9, H.264 / AVC (Editor-Ready for Premiere/DaVinci)** |
| **Audio Extraction** | MP3 / M4A | **MP3 (320k), FLAC (Lossless), M4A, Opus, WAV** |
| **Concurrent Multi-Queue** | Sequential / Basic queue | **1 to 5 Concurrent Workers with Pause/Resume/Cancel/Retry** |
| **Video Trimming & Clipping** | Manual timestamp inputs | **Visual Slider + Timestamps + One-Click GIF Exporter** |
| **Command Spotlight** | `Ctrl + Space` | **Global `Ctrl + P` Fuzzy Spotlight Command Modal** |
| **Embedded Terminal** | None | **`Ctrl + T` Interactive yt-dlp Console with Colored Logs** |
| **SponsorBlock Integration** | Basic sponsor skipping | **Granular: Sponsors, Intros, Outros, Self-Promo, Filler** |
| **Browser Cookie Sync** | Manual file import only | **1-Click Sync from Chrome, Edge, Firefox, Brave, Opera** |
| **Subscriptions Engine** | None | **Automated Watcher with SQLite Archive Deduplication** |
| **Media Library & Player** | External player launch | **Embedded HTML5 Media Player + File Explorer Integration** |
| **Visual Filename Builder** | Raw string editing | **Clickable Tokens (`{title}`, `{uploader}`, etc.) with Live Preview** |
| **Post-Queue Automation** | None | **Do Nothing, Sleep PC, or Shutdown PC** |
| **Distribution** | Incomplete zip installer | **Inno Setup 6 Installer (`x64compatible`) + Desktop Shortcuts** |

---

## 🚀 Core Features Deep Dive

### 1. Smart URL Input & Format Inspector

<p align="center">
  <img src="docs/screenshots/02-format-inspector.png" alt="Format Inspector" width="90%" />
</p>

- **Single & Batch Link Input:** Paste single video URLs, multi-line links, or import batch lists directly from `.txt` files.
- **Clipboard Watcher:** Automatically detects copied YouTube, Vimeo, TikTok, Twitter/X, and Twitch links, presenting a non-intrusive quick-import banner.
- **Granular Format Inspector (`yt-dlp -J`):**
  - **Modes:** `Video + Audio` (merged), `Video Only`, `Audio Only`.
  - **Video Resolutions:** 8K (4320p), 4K (2160p), 1440p, 1080p, 720p, 480p, or Best Available.
  - **Video Codecs:** `H.264 / AVC` (broadest editing compatibility), `AV1` (cutting-edge compression), `VP9` (high-res web video).
  - **Video Containers:** `MP4`, `MKV`, `WebM`.
  - **Audio Formats & Bitrates:** `MP3` (up to 320kbps), `FLAC` (24-bit lossless), `M4A / AAC`, `Opus`, `WAV`.
- **Playlist Checklist Modal:** Automatically detects playlists or channel URLs, fetching all entries with thumbnail previews and supporting custom range selectors (e.g. `1-10, 15, 20-25`).

---

### 2. Video Trimming, Clipping & GIF Exporter
- **Segment Downloading:** Enter start (`HH:MM:SS`) and end timestamps or adjust the visual slider to download only the desired segment via `--download-sections`.
- **One-Click GIF Exporter:** Toggle the GIF export switch to transcode the trimmed segment into an optimized animated GIF with high-quality color palettes.

---

### 3. Multi-Task Concurrent Queue

<p align="center">
  <img src="docs/screenshots/01-downloader-main.png" alt="Multi-Task Concurrent Queue" width="90%" />
</p>

- **Async Worker Pool:** Configurable concurrency (1 to 5 downloads simultaneously) driven by an asynchronous Tokio channel queue.
- **Deterministic Progress Stream:** Real-time percentage, download speed (`MB/s`), total size, ETA, and post-processing stages (`Muxing streams...`, `Embedding chapters...`).
- **Granular Item Controls:** Pause, Resume, Cancel, Retry, Open File, Reveal in File Explorer, and View Full Console Logs per download.

---

### 4. Multiple Configuration Profiles
- Save, edit, and switch between named configuration presets:
  - 🌟 **Best Quality:** Best Video + Best Audio muxed into MP4.
  - 📦 **4K Archive (MKV):** Highest resolution VP9/AV1 stream preserved in an MKV container.
  - 🎬 **Premiere-Ready (H.264 MP4):** Enforces H.264 video codec and AAC audio for smooth editing in Adobe Premiere, DaVinci Resolve, or Final Cut.
  - 🎵 **High-Res Music (FLAC):** Lossless audio extraction with embedded album artwork and metadata.
  - ⚡ **Quick MP3 (320k):** High-speed 320 kbps MP3 conversion with ID3 tags.
- Switch active profiles instantly via the header dropdown or the `Ctrl + P` Command Spotlight.

---

### 5. Automated Subscriptions Watcher

<p align="center">
  <img src="docs/screenshots/04-subscriptions.png" alt="Subscriptions Watcher" width="90%" />
</p>

- Subscribe to YouTube channels or playlists with a linked Configuration Profile, target destination folder, and automated polling interval (e.g., every 1h, 6h, 24h, or on app launch).
- Uses SQLite `--download-archive` indexing so previously downloaded video IDs are tracked and never duplicated.

---

### 6. Built-in Media Library & HTML5 Player

<p align="center">
  <img src="docs/screenshots/03-media-library.png" alt="Media Library" width="90%" />
</p>

- Searchable, sortable grid and list views of all completed media items.
- Filter by media type (`Video` / `Audio`), uploader, or download date.
- Instant embedded HTML5 media playback modal inside Vela, with one-click buttons to open the file in external media players (VLC, MPC-HC) or reveal in Windows Explorer.

---

### 7. SponsorBlock & Browser Cookie Sync
- **SponsorBlock Integration:** Automatically mark or strip unwanted video segments:
  - Sponsor segments (`--sponsorblock-remove sponsor`)
  - Intro animations & Outros
  - Self-promotion & intermission fillers
- **Browser Cookie Sync:** Seamlessly pull session cookies directly from installed browsers (`Chrome`, `Edge`, `Firefox`, `Brave`, `Opera`) via `--cookies-from-browser` for downloading private, unlisted, age-restricted, or member-only videos. Also supports manual `cookies.txt` imports.

---

### 8. Visual Filename Template Builder

<p align="center">
  <img src="docs/screenshots/07-settings-template-builder.png" alt="Filename Template Builder" width="90%" />
</p>

- Interactive token chips: `{title}`, `{uploader}`, `{resolution}`, `{upload_date}`, `{id}`, `{playlist_index}`, `{ext}`.
- Real-time live filename preview showing exactly how downloaded files will be formatted on disk.

---

### 9. Command Spotlight & Embedded Terminal

<p align="center">
  <img src="docs/screenshots/08-command-spotlight.png" alt="Command Spotlight" width="48%" />
  <img src="docs/screenshots/09-embedded-terminal.png" alt="Embedded Terminal" width="48%" />
</p>

- **Command Spotlight (`Ctrl + P`):** Fast fuzzy-search palette to switch profiles, navigate views, trigger clipboard paste, check subscriptions, or toggle settings.
- **Embedded Terminal (`Ctrl + T`):** Slide-up console allowing power users to execute custom `yt-dlp` commands with real-time colored log output.

---

## ⌨️ Keyboard Shortcuts Cheatsheet

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| `Ctrl + P` | **Command Spotlight** | Global fuzzy search palette for profiles, navigation, and actions |
| `Ctrl + T` | **Embedded Terminal** | Toggle the bottom interactive CLI terminal |
| `Ctrl + V` | **Quick Paste** | Paste URL from clipboard and inspect metadata |
| `Ctrl + ,` | **Open Settings** | Navigate directly to the Settings & Preferences view |
| `ESC` | **Dismiss Modal** | Close dialogs, media player, format inspector, or spotlight |

---

## ⚙️ Settings & Preferences Reference

<p align="center">
  <img src="docs/screenshots/06-settings-general.png" alt="Settings General View" width="90%" />
</p>

Vela organizes all configuration into 7 tabs:

1. **General:** Default download directory (with native Windows folder picker), Theme selection (`Dark`, `Light`, `System`), Accent Color palette (`Indigo`, `Emerald`, `Rose`, `Amber`, `Monochrome`), System Tray minimization, and Clipboard Watcher toggle.
2. **Downloads:** Max concurrent downloads slider (1–5), retry count on network failure, conflict handling (Rename, Overwrite, Skip), and SQLite archive deduplication toggle.
3. **Formats & Quality:** Default download mode, preferred video codec (`H.264`, `AV1`, `VP9`), preferred container (`MP4`, `MKV`, `WebM`), default audio format (`MP3`, `FLAC`, `M4A`, `Opus`, `WAV`), and audio bitrate.
4. **Post-Processing:** SponsorBlock category toggles, embed subtitles (languages and auto-generated options), embed chapters, embed thumbnail covers, and custom post-download shell hook scripts.
5. **Network & Auth:** Download rate limiter (e.g. `5M`), HTTP/SOCKS5 proxy URL, IPv4/IPv6 preference, custom User-Agent, and browser cookie sync source.
6. **Binaries & Updates:** Status indicators for `yt-dlp`, `ffmpeg`, and `ffprobe`, version display, "Check for Updates" one-click updater (`yt-dlp -U`), and custom binary path overrides.
7. **Hotkeys:** Comprehensive keyboard shortcuts reference and cheatsheet.

---

## 📁 Project Structure

```text
Vela/
├── dist-installer/              # Compiled Windows Inno Setup installer
│   └── Vela-Setup-1.0.0-x64.exe # Standalone 64-bit installer (~137 MB)
├── docs/
│   └── screenshots/             # 10 UI application tour screenshots
│       ├── 01-downloader-main.png
│       ├── 02-format-inspector.png
│       ├── 03-media-library.png
│       ├── 04-subscriptions.png
│       ├── 05-history-logs.png
│       ├── 06-settings-general.png
│       ├── 07-settings-template-builder.png
│       ├── 08-command-spotlight.png
│       ├── 09-embedded-terminal.png
│       └── 10-batch-import.png
├── installer/
│   └── vela.iss                 # Inno Setup 6 compilation script
├── public/
│   ├── logo.png                 # High-resolution 3D app icon & logo
│   └── favicon.ico              # Multi-resolution icon
├── src/                         # Frontend React 19 + TypeScript source
│   ├── components/
│   │   ├── downloader/          # URL input, format inspector, cards, dialogs
│   │   ├── history/             # Download history & console logs
│   │   ├── layout/              # Sidebar navigation & app header
│   │   ├── library/             # Media library browser & HTML5 player modal
│   │   ├── settings/            # Settings tabs & filename template builder
│   │   ├── spotlight/           # Ctrl + P fuzzy search spotlight modal
│   │   ├── subscriptions/       # Channel watcher & feed dialogs
│   │   └── terminal/            # Ctrl + T interactive yt-dlp console
│   ├── lib/
│   │   └── tauri.ts             # Typed IPC bridge with browser simulation
│   ├── store/
│   │   └── useVelaStore.ts      # Reactive Zustand store (queue, state, IPC events)
│   ├── types/
│   │   └── index.ts             # TypeScript definitions & data models
│   ├── App.tsx                  # Root view switcher
│   ├── index.css                # Tailwind CSS v4 design tokens & themes
│   └── main.tsx                 # React DOM mount point
├── src-tauri/                   # Rust Tauri v2 backend
│   ├── binaries/                # Bundled sidecars (yt-dlp, ffmpeg, ffprobe)
│   ├── capabilities/
│   │   └── default.json         # Tauri permissions & window access
│   ├── icons/                   # Windows multi-resolution ICO & PNG icons
│   ├── src/
│   │   ├── db.rs                # SQLite schema, migrations & persistence
│   │   ├── lib.rs               # Tauri application builder & IPC command handlers
│   │   ├── main.rs              # Windows entry point
│   │   ├── models.rs            # Rust data structures & serde models
│   │   ├── queue.rs             # Async concurrent download queue worker pool
│   │   ├── subscriptions.rs     # Channel/playlist watcher & polling loop
│   │   ├── system.rs            # Native explorer reveal, file launch, CLI runner
│   │   ├── updater.rs           # Local appdata sidecar manager & yt-dlp -U
│   │   └── ytdlp.rs             # CLI argument builder & metadata parser
│   ├── Cargo.toml               # Rust dependencies (tokio, rusqlite, tauri v2)
│   └── tauri.conf.json          # Tauri configuration & embedded assets
├── package.json                 # Node dependencies (React 19, Tailwind v4, Zustand)
├── tsconfig.json                # TypeScript compiler configuration
└── vite.config.ts               # Vite 6 bundling configuration (base: "./")
```

---

## 🛠️ Building & Packaging

### Prerequisites
1. **Node.js** (v18.0 or newer): [nodejs.org](https://nodejs.org/)
2. **Rust & Cargo** (v1.78 or newer): [rustup.rs](https://rustup.rs/)
3. **Visual Studio C++ Build Tools** (Windows MSVC toolchain): [visualstudio.microsoft.com](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
4. **Inno Setup 6** (for compiling the installer): [jrsoftware.org/isdl.php](https://jrsoftware.org/isdl.php)

### Local Development
```powershell
# 1. Clone repository and navigate to workspace
cd "c:\Users\User\Desktop\Web Apps\Vela"

# 2. Install frontend dependencies
npm install

# 3. Launch Vite frontend development server
npm run dev

# 4. Or launch the full desktop application in Tauri development mode
npm run tauri dev
```

### Compiling Standalone Release Binary
```powershell
# Build frontend assets into dist/
npm run build

# Compile release binary with embedded assets
Set-Location src-tauri
cargo build --release
Set-Location ..

# The standalone executable is located at:
# src-tauri/target/release/Vela.exe
```

### Compiling the Windows Installer (Inno Setup)
```powershell
# Run the Inno Setup compiler on the configuration script
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" "installer\vela.iss"

# Output installer:
# dist-installer\Vela-Setup-1.0.0-x64.exe
```

---

## ❓ Troubleshooting & FAQ

### Q: Why does the app fail with *"Hmm... can't reach this page"*?
> **Answer:** This occurs when a debug binary was compiled with an active `devUrl` pointing to `localhost:1420` while Vite was not running. The production configuration embeds the frontend assets directly via `frontendDist: "../dist"` with `base: "./"`, eliminating reliance on local ports. Always use the compiled release binary or installer.

### Q: Can yt-dlp self-update without administrator privileges?
> **Answer:** Yes! On first launch, Vela copies `yt-dlp.exe` into `%LOCALAPPDATA%\Vela\bin\`. Because this directory is owned by the current Windows user, clicking **"Check for Updates"** in Settings runs `yt-dlp -U` in-place cleanly without UAC prompts.

### Q: How do I download age-restricted or private videos?
> **Answer:** Navigate to **Settings > Network & Auth > Browser Cookies** and choose your primary browser (`Chrome`, `Edge`, `Firefox`, `Brave`, or `Opera`). Vela will pull authenticated session cookies to access restricted content.

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.

---

<p align="center">
  <b>Vela</b> — Crafted with precision for high-performance desktop media workflows.
</p>
