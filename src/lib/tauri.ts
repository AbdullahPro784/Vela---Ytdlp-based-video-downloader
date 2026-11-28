import {
  DownloadItem,
  VideoMetadata,
  ConfigProfile,
  Subscription,
  AppSettings,
  BinaryStatus,
  ConsoleLogPayload,
  ProgressPayload,
} from '../types';

export const isTauri = (): boolean => {
  return typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
};

// Tauri IPC wrapper with fallback for development and web preview
export async function invokeCommand<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<T>(cmd, args);
    } catch (err) {
      console.error(`Tauri invoke error for [${cmd}]:`, err);
      throw err;
    }
  }

  // Graceful browser mock fallback
  return getMockResponse<T>(cmd, args);
}

export async function listenToEvent<T>(
  event: string,
  handler: (payload: T) => void
): Promise<() => void> {
  if (isTauri()) {
    try {
      const { listen } = await import('@tauri-apps/api/event');
      const unlisten = await listen<T>(event, (e) => handler(e.payload));
      return unlisten;
    } catch (err) {
      console.warn(`Could not attach Tauri listener for [${event}]:`, err);
    }
  }

  // Fallback no-op unlistener for web dev
  const customHandler = (e: Event) => {
    const custom = e as CustomEvent<T>;
    handler(custom.detail);
  };
  window.addEventListener(`mock_${event}`, customHandler);
  return () => window.removeEventListener(`mock_${event}`, customHandler);
}

const thumb1 = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%236366f1"/><stop offset="100%" stop-color="%238b5cf6"/></linearGradient></defs><rect width="320" height="180" fill="url(%23g1)"/><circle cx="160" cy="85" r="28" fill="white" fill-opacity="0.2"/><polygon points="152,73 174,85 152,97" fill="white"/><text x="160" y="145" fill="white" font-family="system-ui, sans-serif" font-size="13" font-weight="600" text-anchor="middle">Rick Astley - Never Gonna Give You Up</text></svg>`;

const thumb2 = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%2306b6d4"/><stop offset="100%" stop-color="%233b82f6"/></linearGradient></defs><rect width="320" height="180" fill="url(%23g2)"/><circle cx="160" cy="85" r="28" fill="white" fill-opacity="0.2"/><polygon points="152,73 174,85 152,97" fill="white"/><text x="160" y="145" fill="white" font-family="system-ui, sans-serif" font-size="13" font-weight="600" text-anchor="middle">PSY - GANGNAM STYLE</text></svg>`;

const thumb3 = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><linearGradient id="g3" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%2310b981"/><stop offset="100%" stop-color="%23059669"/></linearGradient></defs><rect width="320" height="180" fill="url(%23g3)"/><circle cx="160" cy="85" r="28" fill="white" fill-opacity="0.2"/><polygon points="152,73 174,85 152,97" fill="white"/><text x="160" y="145" fill="white" font-family="system-ui, sans-serif" font-size="13" font-weight="600" text-anchor="middle">Veritasium - The Math Problem</text></svg>`;

const thumb4 = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><linearGradient id="g4" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%23ec4899"/><stop offset="100%" stop-color="%23f43f5e"/></linearGradient></defs><rect width="320" height="180" fill="url(%23g4)"/><circle cx="160" cy="85" r="28" fill="white" fill-opacity="0.2"/><polygon points="152,73 174,85 152,97" fill="white"/><text x="160" y="145" fill="white" font-family="system-ui, sans-serif" font-size="13" font-weight="600" text-anchor="middle">Lofi Hip Hop - Beats to Relax/Study</text></svg>`;

// In-memory mock store for web preview
const mockState: {
  downloads: DownloadItem[];
  profiles: ConfigProfile[];
  subscriptions: Subscription[];
  settings: AppSettings;
  logs: ConsoleLogPayload[];
} = {
  downloads: [
    {
      id: 'demo-1',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      title: 'Rick Astley - Never Gonna Give You Up (Official Music Video)',
      uploader: 'Rick Astley',
      duration: 213,
      thumbnail: thumb1,
      status: 'completed' as const,
      progress: 100,
      downloaded_bytes: 54200000,
      total_bytes: 54200000,
      file_path: 'C:\\Users\\User\\Downloads\\Never_Gonna_Give_You_Up.mp4',
      format_id: '137+140',
      ext: 'mp4',
      created_at: new Date(Date.now() - 3600000).toISOString(),
      completed_at: new Date().toISOString(),
      options: {
        mode: 'video_audio' as const,
        quality: '1080',
        container: 'mp4',
        embed_thumbnail: true,
        embed_metadata: true,
      },
    },
    {
      id: 'demo-2',
      url: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
      title: 'PSY - GANGNAM STYLE(강남스타일) M/V',
      uploader: 'officialpsy',
      duration: 252,
      thumbnail: thumb2,
      status: 'downloading' as const,
      progress: 68.4,
      speed: '14.2 MB/s',
      eta: '00:08',
      downloaded_bytes: 84000000,
      total_bytes: 124000000,
      file_path: 'C:\\Users\\User\\Downloads\\Gangnam_Style.mp4',
      format_id: '313+140',
      ext: 'mp4',
      created_at: new Date().toISOString(),
      options: {
        mode: 'video_audio' as const,
        quality: '2160',
        container: 'mp4',
        sponsorblock_remove: ['sponsor', 'intro'],
      },
    },
    {
      id: 'demo-3',
      url: 'https://www.youtube.com/watch?v=094y1Z2wpJg',
      title: 'Veritasium - The Simplest Math Problem No One Can Solve',
      uploader: 'Veritasium',
      duration: 1324,
      thumbnail: thumb3,
      status: 'completed' as const,
      progress: 100,
      downloaded_bytes: 358600000,
      total_bytes: 358600000,
      file_path: 'C:\\Users\\User\\Videos\\Veritasium_3x_plus_1.mkv',
      format_id: '313+140',
      ext: 'mkv',
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      completed_at: new Date(Date.now() - 86400000 * 2 + 120000).toISOString(),
      options: {
        mode: 'video_audio' as const,
        quality: '2160',
        container: 'mkv',
        embed_subs: true,
        embed_thumbnail: true,
      },
    },
    {
      id: 'demo-4',
      url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
      title: 'Lofi Girl - Synthwave Radio - Chill Beats to Relax/Game to',
      uploader: 'Lofi Girl',
      duration: 3600,
      thumbnail: thumb4,
      status: 'completed' as const,
      progress: 100,
      downloaded_bytes: 142000000,
      total_bytes: 142000000,
      file_path: 'C:\\Users\\User\\Music\\Lofi_Synthwave.flac',
      format_id: 'ba',
      ext: 'flac',
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      completed_at: new Date(Date.now() - 86400000 * 3 + 45000).toISOString(),
      options: {
        mode: 'audio_only' as const,
        audio_format: 'flac',
        embed_thumbnail: true,
      },
    },
  ],
  profiles: [
    {
      id: 'default-video',
      name: 'Best Quality (MP4)',
      description: 'Download highest resolution video and audio, remux to MP4',
      icon: 'film',
      options: {
        mode: 'video_audio' as const,
        quality: 'best',
        container: 'mp4',
        embed_thumbnail: true,
        embed_metadata: true,
        embed_chapters: true,
      },
      is_default: true,
    },
    {
      id: 'archive-4k-mkv',
      name: '4K Master Archive (MKV)',
      description: 'Preserves maximum bitrate, AV1/VP9 codecs, chapters and subtitles',
      icon: 'archive',
      options: {
        mode: 'video_audio' as const,
        quality: '2160',
        container: 'mkv',
        embed_subs: true,
        embed_thumbnail: true,
        embed_metadata: true,
        embed_chapters: true,
      },
      is_default: false,
    },
    {
      id: 'editor-ready',
      name: 'Premiere-Ready (H.264 / AAC)',
      description: 'Strictly H.264 video and AAC audio in MP4 for seamless NLE editing',
      icon: 'scissors',
      options: {
        mode: 'video_audio' as const,
        quality: '1080',
        video_codec: 'h264',
        container: 'mp4',
        embed_metadata: true,
      },
      is_default: false,
    },
    {
      id: 'music-hi-res',
      name: 'High-Res Music (FLAC)',
      description: 'Lossless FLAC audio extraction with embedded album art',
      icon: 'music',
      options: {
        mode: 'audio_only' as const,
        audio_format: 'flac',
        embed_thumbnail: true,
        embed_metadata: true,
      },
      is_default: false,
    },
    {
      id: 'music-mp3-320',
      name: 'High Quality MP3 (320kbps)',
      description: 'Universal compatibility 320kbps CBR MP3 with full ID3v2 tags',
      icon: 'headphones',
      options: {
        mode: 'audio_only' as const,
        audio_format: 'mp3',
        audio_bitrate: '320k',
        embed_thumbnail: true,
        embed_metadata: true,
      },
      is_default: false,
    },
  ],
  subscriptions: [
    {
      id: 'sub-mkbhd',
      name: 'Marques Brownlee',
      url: 'https://www.youtube.com/@mkbhd',
      profile_id: 'archive-4k-mkv',
      target_folder: 'C:\\Users\\User\\Videos\\MKBHD',
      check_interval_minutes: 360,
      last_checked: new Date(Date.now() - 7200000).toISOString(),
      downloaded_count: 14,
      is_active: true,
      created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
    },
    {
      id: 'sub-veritasium',
      name: 'Veritasium',
      url: 'https://www.youtube.com/@veritasium',
      profile_id: 'default-video',
      target_folder: 'C:\\Users\\User\\Videos\\Veritasium',
      check_interval_minutes: 720,
      last_checked: new Date(Date.now() - 14400000).toISOString(),
      downloaded_count: 8,
      is_active: true,
      created_at: new Date(Date.now() - 86400000 * 14).toISOString(),
    },
  ],
  settings: {
    default_download_dir: 'C:\\Users\\User\\Downloads',
    theme: 'dark',
    accent_color: 'indigo',
    max_concurrent_downloads: 3,
    default_filename_template: '%(title)s [%(id)s].%(ext)s',
    clipboard_watcher: true,
    minimize_to_tray: false,
    post_queue_action: 'none',
    custom_ytdlp_path: undefined,
    custom_ffmpeg_path: undefined,
    pro_mode: false,
    default_profile_id: 'default-video',
    speed_limit: undefined,
    default_proxy: undefined,
    default_browser_cookies: undefined,
    default_mode: 'video_audio',
    default_container: 'mp4',
    default_video_codec: 'any',
    default_audio_format: 'mp3',
    default_audio_bitrate: '320k',
    default_sponsorblock_categories: [],
    default_embed_subs: false,
    default_embed_metadata: true,
    default_embed_thumbnail: true,
    ip_version: undefined,
  },
  logs: [
    { level: 'info', message: '[system] Vela core initialized.', timestamp: new Date().toISOString() },
    { level: 'info', message: '[yt-dlp] Sidecar engine verified: yt-dlp 2026.06.20', timestamp: new Date().toISOString() },
    { level: 'info', message: '[ffmpeg] Hardware acceleration detected: NVENC / QSV ready', timestamp: new Date().toISOString() },
  ],
};

function getMockResponse<T>(cmd: string, args?: Record<string, unknown>): T {
  switch (cmd) {
    case 'get_downloads':
      return mockState.downloads as unknown as T;
    case 'get_profiles':
      return mockState.profiles as unknown as T;
    case 'get_subscriptions':
      return mockState.subscriptions as unknown as T;
    case 'get_settings':
      return mockState.settings as unknown as T;
    case 'save_settings':
      if (args?.settings) {
        mockState.settings = { ...mockState.settings, ...(args.settings as AppSettings) };
      }
      return null as unknown as T;
    case 'get_binary_status':
      return {
        ytdlp_found: true,
        ytdlp_version: '2026.06.20',
        ytdlp_path: 'C:\\Users\\User\\Desktop\\Web Apps\\Vela\\src-tauri\\binaries\\yt-dlp.exe',
        ffmpeg_found: true,
        ffmpeg_version: 'ffmpeg version N-124279-g0f6ba39122-win64-gpl',
        ffmpeg_path: 'C:\\Users\\User\\Desktop\\Web Apps\\Vela\\src-tauri\\binaries\\ffmpeg.exe',
        ffprobe_found: true,
        ffprobe_version: 'ffprobe version N-124279-g0f6ba39122-win64-gpl',
        ffprobe_path: 'C:\\Users\\User\\Desktop\\Web Apps\\Vela\\src-tauri\\binaries\\ffprobe.exe',
      } as unknown as T;
    case 'fetch_metadata': {
      const url = (args?.url as string) || '';
      return {
        id: 'dQw4w9WgXcQ',
        title: 'Rick Astley - Never Gonna Give You Up (Official Music Video)',
        uploader: 'Rick Astley',
        duration: 213,
        thumbnail: thumb1,
        description: 'The official video for Never Gonna Give You Up by Rick Astley',
        upload_date: '20091025',
        webpage_url: url,
        is_playlist: false,
        formats: [
          { format_id: '313', ext: 'webm', resolution: '3840x2160', fps: 60, vcodec: 'vp9', acodec: 'none', filesize: 420000000, is_video: true, is_audio: false },
          { format_id: '271', ext: 'webm', resolution: '2560x1440', fps: 60, vcodec: 'vp9', acodec: 'none', filesize: 210000000, is_video: true, is_audio: false },
          { format_id: '137', ext: 'mp4', resolution: '1920x1080', fps: 30, vcodec: 'avc1.640028', acodec: 'none', filesize: 85000000, is_video: true, is_audio: false },
          { format_id: '136', ext: 'mp4', resolution: '1280x720', fps: 30, vcodec: 'avc1.4d401f', acodec: 'none', filesize: 45000000, is_video: true, is_audio: false },
          { format_id: '140', ext: 'm4a', resolution: 'audio only', vcodec: 'none', acodec: 'mp4a.40.2', filesize: 3400000, tbr: 128, is_video: false, is_audio: true },
          { format_id: '251', ext: 'webm', resolution: 'audio only', vcodec: 'none', acodec: 'opus', filesize: 3800000, tbr: 160, is_video: false, is_audio: true },
        ],
      } as unknown as T;
    }
    case 'get_logs':
      return mockState.logs as unknown as T;
    case 'update_ytdlp':
      return 'yt-dlp is up to date (2026.06.20)' as unknown as T;
    default:
      return null as unknown as T;
  }
}
