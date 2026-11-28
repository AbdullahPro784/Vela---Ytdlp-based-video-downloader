import { create } from 'zustand';
import {
  DownloadItem,
  DownloadOptions,
  DownloadStatus,
  VideoMetadata,
  ConfigProfile,
  Subscription,
  AppSettings,
  BinaryStatus,
  ConsoleLogPayload,
  ProgressPayload,
} from '../types';
import { invokeCommand, listenToEvent } from '../lib/tauri';

export type ActiveView = 'downloader' | 'library' | 'subscriptions' | 'history' | 'settings';

interface VelaState {
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;

  downloads: DownloadItem[];
  profiles: ConfigProfile[];
  selectedProfileId: string;
  setSelectedProfileId: (id: string) => void;

  subscriptions: Subscription[];
  settings: AppSettings;
  binaryStatus: BinaryStatus | null;
  logs: ConsoleLogPayload[];

  isSpotlightOpen: boolean;
  setSpotlightOpen: (open: boolean) => void;
  isTerminalOpen: boolean;
  setTerminalOpen: (open: boolean) => void;

  clipboardUrl: string | null;
  setClipboardUrl: (url: string | null) => void;

  currentMetadata: VideoMetadata | null;
  isInspecting: boolean;
  inspectError: string | null;

  // Actions
  loadInitialData: () => Promise<void>;
  inspectUrl: (url: string) => Promise<VideoMetadata | null>;
  clearInspected: () => void;
  addDownload: (url: string, title: string, options: DownloadOptions, duration?: number, thumbnail?: string, uploader?: string) => Promise<void>;
  pauseDownload: (id: string) => Promise<void>;
  resumeDownload: (id: string) => Promise<void>;
  cancelDownload: (id: string) => Promise<void>;
  retryDownload: (id: string) => Promise<void>;
  removeDownload: (id: string) => Promise<void>;
  clearHistory: () => Promise<void>;
  revealFile: (path: string) => Promise<void>;
  openFile: (path: string) => Promise<void>;

  saveProfile: (profile: ConfigProfile) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;

  saveSubscription: (sub: Subscription) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  checkSubscriptions: () => Promise<number>;

  saveSettings: (settings: AppSettings) => Promise<void>;
  updateYtDlp: () => Promise<string>;
  runTerminalCommand: (commandStr: string) => Promise<string>;
  appendLog: (log: ConsoleLogPayload) => void;
  clearTerminalLogs: () => void;
}

export const useVelaStore = create<VelaState>((set, get) => ({
  activeView: 'downloader',
  setActiveView: (view) => set({ activeView: view }),

  downloads: [],
  profiles: [],
  selectedProfileId: 'default-video',
  setSelectedProfileId: (id) => set({ selectedProfileId: id }),

  subscriptions: [],
  settings: {
    default_download_dir: 'C:\\Downloads',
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
  },
  binaryStatus: null,
  logs: [],

  isSpotlightOpen: false,
  setSpotlightOpen: (open) => set({ isSpotlightOpen: open }),
  isTerminalOpen: false,
  setTerminalOpen: (open) => set({ isTerminalOpen: open }),

  clipboardUrl: null,
  setClipboardUrl: (url) => set({ clipboardUrl: url }),

  currentMetadata: null,
  isInspecting: false,
  inspectError: null,

  loadInitialData: async () => {
    try {
      const [downloads, profiles, subscriptions, settings, binaryStatus, initialLogs] = await Promise.all([
        invokeCommand<DownloadItem[]>('get_downloads', { limit: 100 }),
        invokeCommand<ConfigProfile[]>('get_profiles'),
        invokeCommand<Subscription[]>('get_subscriptions'),
        invokeCommand<AppSettings>('get_settings'),
        invokeCommand<BinaryStatus>('get_binary_status'),
        invokeCommand<ConsoleLogPayload[]>('get_logs', { limit: 200 }),
      ]);

      const defaultProfile = profiles?.find((p) => p.is_default) || profiles?.[0];

      set({
        downloads: downloads || [],
        profiles: profiles || [],
        selectedProfileId: defaultProfile?.id || 'default-video',
        subscriptions: subscriptions || [],
        settings: settings || get().settings,
        binaryStatus,
        logs: initialLogs || [],
      });

      // Apply initial theme
      const currentTheme = settings?.theme || 'dark';
      const isDark =
        currentTheme === 'dark' ||
        (currentTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
        document.documentElement.setAttribute('data-theme', 'light');
      }
      document.documentElement.setAttribute('data-accent', settings?.accent_color || 'indigo');

      // Attach event listeners
      listenToEvent<ProgressPayload>('download_progress', (payload) => {
        set((state) => ({
          downloads: state.downloads.map((item) => {
            if (item.id === payload.id) {
              return {
                ...item,
                status: payload.status,
                progress: payload.progress,
                speed: payload.speed ?? item.speed,
                eta: payload.eta ?? item.eta,
                downloaded_bytes: payload.downloaded_bytes || item.downloaded_bytes,
                total_bytes: payload.total_bytes ?? item.total_bytes,
                error: payload.status === 'failed' ? payload.message : item.error,
              };
            }
            return item;
          }),
        }));
      });

      listenToEvent<ConsoleLogPayload>('download_log', (payload) => {
        get().appendLog(payload);
      });

      listenToEvent<ConsoleLogPayload>('terminal_output', (payload) => {
        get().appendLog(payload);
      });

      listenToEvent<string>('download_removed', (id) => {
        set((state) => ({
          downloads: state.downloads.filter((it) => it.id !== id),
        }));
      });

      // Periodic clipboard watcher
      if (settings?.clipboard_watcher) {
        setInterval(async () => {
          try {
            if (navigator.clipboard) {
              const text = await navigator.clipboard.readText();
              if (text && (text.includes('youtube.com') || text.includes('youtu.be') || text.includes('vimeo.com') || text.includes('tiktok.com') || text.includes('twitch.tv') || text.includes('twitter.com') || text.includes('x.com'))) {
                if (text !== get().clipboardUrl && text !== get().currentMetadata?.webpage_url) {
                  set({ clipboardUrl: text });
                }
              }
            }
          } catch {
            // Clipboard access might be blocked when unfocused
          }
        }, 2000);
      }
    } catch (e) {
      console.error('Failed to load initial data:', e);
    }
  },

  inspectUrl: async (url: string) => {
    if (!url.trim()) return null;
    set({ isInspecting: true, inspectError: null });
    try {
      const meta = await invokeCommand<VideoMetadata>('fetch_metadata', { url: url.trim() });
      set({ currentMetadata: meta, isInspecting: false });
      return meta;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ inspectError: msg, isInspecting: false });
      return null;
    }
  },

  clearInspected: () => {
    set({ currentMetadata: null, inspectError: null });
  },

  addDownload: async (url, title, options, duration, thumbnail, uploader) => {
    const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const ext = options.mode === 'audio_only' ? (options.audio_format || 'mp3') : (options.container || 'mp4');

    const newItem: DownloadItem = {
      id,
      url,
      title: title || url,
      uploader,
      duration,
      thumbnail,
      status: 'queued',
      progress: 0,
      downloaded_bytes: 0,
      ext,
      created_at: new Date().toISOString(),
      options,
    };

    set((state) => ({
      downloads: [newItem, ...state.downloads],
    }));

    try {
      await invokeCommand('add_download', { item: newItem });
    } catch (err: unknown) {
      console.error('Failed to queue download:', err);
      const errMsg = err instanceof Error ? err.message : String(err);
      set((state) => ({
        downloads: state.downloads.map((d) =>
          d.id === id ? { ...d, status: 'failed', error: `Queue error: ${errMsg}` } : d
        ),
      }));
    }
  },

  pauseDownload: async (id: string) => {
    try {
      await invokeCommand('pause_download', { id });
      set((state) => ({
        downloads: state.downloads.map((d) => (d.id === id ? { ...d, status: 'paused' } : d)),
      }));
    } catch (e) {
      console.error(e);
    }
  },

  resumeDownload: async (id: string) => {
    try {
      await invokeCommand('resume_download', { id });
      set((state) => ({
        downloads: state.downloads.map((d) => (d.id === id ? { ...d, status: 'queued' } : d)),
      }));
    } catch (e) {
      console.error(e);
    }
  },

  cancelDownload: async (id: string) => {
    try {
      await invokeCommand('cancel_download', { id });
      set((state) => ({
        downloads: state.downloads.map((d) => (d.id === id ? { ...d, status: 'cancelled' } : d)),
      }));
    } catch (e) {
      console.error(e);
    }
  },

  retryDownload: async (id: string) => {
    try {
      await invokeCommand('retry_download', { id });
      set((state) => ({
        downloads: state.downloads.map((d) => (d.id === id ? { ...d, status: 'queued', error: undefined } : d)),
      }));
    } catch (e) {
      console.error(e);
    }
  },

  removeDownload: async (id: string) => {
    try {
      await invokeCommand('remove_download', { id });
      set((state) => ({
        downloads: state.downloads.filter((d) => d.id !== id),
      }));
    } catch (e) {
      console.error(e);
    }
  },

  clearHistory: async () => {
    try {
      await invokeCommand('clear_history');
      set((state) => ({
        downloads: state.downloads.filter((d) => d.status === 'downloading' || d.status === 'queued' || d.status === 'post_processing'),
      }));
    } catch (e) {
      console.error(e);
    }
  },

  revealFile: async (path: string) => {
    try {
      await invokeCommand('reveal_in_explorer', { path });
    } catch (e) {
      console.error('Failed to reveal file:', e);
    }
  },

  openFile: async (path: string) => {
    try {
      await invokeCommand('open_file', { path });
    } catch (e) {
      console.error('Failed to open file:', e);
    }
  },

  saveProfile: async (profile: ConfigProfile) => {
    await invokeCommand('save_profile', { profile });
    const profiles = await invokeCommand<ConfigProfile[]>('get_profiles');
    set({ profiles });
  },

  deleteProfile: async (id: string) => {
    await invokeCommand('delete_profile', { id });
    const profiles = await invokeCommand<ConfigProfile[]>('get_profiles');
    set({ profiles });
  },

  saveSubscription: async (sub: Subscription) => {
    await invokeCommand('save_subscription', { subscription: sub });
    const subscriptions = await invokeCommand<Subscription[]>('get_subscriptions');
    set({ subscriptions });
  },

  deleteSubscription: async (id: string) => {
    await invokeCommand('delete_subscription', { id });
    const subscriptions = await invokeCommand<Subscription[]>('get_subscriptions');
    set({ subscriptions });
  },

  checkSubscriptions: async () => {
    const count = await invokeCommand<number>('check_subscriptions');
    const [downloads, subscriptions] = await Promise.all([
      invokeCommand<DownloadItem[]>('get_downloads', { limit: 100 }),
      invokeCommand<Subscription[]>('get_subscriptions'),
    ]);
    set({ downloads, subscriptions });
    return count;
  },

  saveSettings: async (settings: AppSettings) => {
    await invokeCommand('save_settings', { settings });
    set({ settings });

    // Apply theme and accent
    const isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
    document.documentElement.setAttribute('data-accent', settings.accent_color || 'indigo');
  },

  updateYtDlp: async () => {
    const res = await invokeCommand<string>('update_ytdlp');
    const binaryStatus = await invokeCommand<BinaryStatus>('get_binary_status');
    set({ binaryStatus });
    return res;
  },

  runTerminalCommand: async (cmdStr: string) => {
    const args = cmdStr.split(' ').filter(Boolean);
    return await invokeCommand<string>('run_terminal_command', { args });
  },

  appendLog: (log: ConsoleLogPayload) => {
    set((state) => ({
      logs: [log, ...state.logs.slice(0, 500)],
    }));
  },

  clearTerminalLogs: () => {
    set({ logs: [] });
  },
}));
