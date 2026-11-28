import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  DownloadCloud,
  FolderOpen,
  Rss,
  History,
  Settings,
  Terminal,
  Layers,
  Flame,
  Sun,
  Moon,
  Trash2,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { useVelaStore, ActiveView } from '../../store/useVelaStore';

interface ActionItem {
  id: string;
  category: 'Navigation' | 'Profiles' | 'Actions' | 'Settings';
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandSpotlight: React.FC = () => {
  const {
    isSpotlightOpen,
    setSpotlightOpen,
    setActiveView,
    profiles,
    setSelectedProfileId,
    settings,
    saveSettings,
    clearHistory,
    setTerminalOpen,
    inspectUrl,
  } = useVelaStore();

  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSpotlightOpen) {
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isSpotlightOpen]);

  // Global Ctrl+P, Ctrl+T, Ctrl+,, Ctrl+V (when outside inputs) & Escape listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setSpotlightOpen(!isSpotlightOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        useVelaStore.getState().setTerminalOpen(!useVelaStore.getState().isTerminalOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setActiveView('settings');
        setSpotlightOpen(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !inEditable && !isSpotlightOpen) {
        navigator.clipboard?.readText().then((text) => {
          const t = text.trim();
          if (t.startsWith('http://') || t.startsWith('https://')) {
            setActiveView('downloader');
            inspectUrl(t);
          }
        }).catch(() => {});
      } else if (e.key === 'Escape' && isSpotlightOpen) {
        setSpotlightOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSpotlightOpen, setSpotlightOpen, setActiveView, inspectUrl]);

  // Construct actions list
  const actions: ActionItem[] = [
    // Views
    {
      id: 'view-downloader',
      category: 'Navigation',
      title: 'Go to Downloader',
      subtitle: 'Main URL input & active download queue',
      icon: <DownloadCloud className="w-4 h-4 text-indigo-400" />,
      action: () => {
        setActiveView('downloader');
        setSpotlightOpen(false);
      },
    },
    {
      id: 'view-library',
      category: 'Navigation',
      title: 'Go to Media Library',
      subtitle: 'Browse & play downloaded videos and audio',
      icon: <FolderOpen className="w-4 h-4 text-emerald-400" />,
      action: () => {
        setActiveView('library');
        setSpotlightOpen(false);
      },
    },
    {
      id: 'view-subscriptions',
      category: 'Navigation',
      title: 'Go to Subscriptions',
      subtitle: 'Automated channel & playlist watchers',
      icon: <Rss className="w-4 h-4 text-amber-400" />,
      action: () => {
        setActiveView('subscriptions');
        setSpotlightOpen(false);
      },
    },
    {
      id: 'view-history',
      category: 'Navigation',
      title: 'Go to History & Logs',
      subtitle: 'Past downloads & full yt-dlp console logs',
      icon: <History className="w-4 h-4 text-cyan-400" />,
      action: () => {
        setActiveView('history');
        setSpotlightOpen(false);
      },
    },
    {
      id: 'view-settings',
      category: 'Navigation',
      title: 'Go to Settings',
      subtitle: 'Configure directories, SponsorBlock, cookies & paths',
      icon: <Settings className="w-4 h-4 text-neutral-400" />,
      action: () => {
        setActiveView('settings');
        setSpotlightOpen(false);
      },
    },

    // Profiles
    ...profiles.map((p) => ({
      id: `profile-${p.id}`,
      category: 'Profiles' as const,
      title: `Switch Profile: ${p.name}`,
      subtitle: p.description || 'Download configuration preset',
      icon: <Layers className="w-4 h-4 text-indigo-400" />,
      action: () => {
        setSelectedProfileId(p.id);
        setSpotlightOpen(false);
      },
    })),

    // Actions
    {
      id: 'action-terminal',
      category: 'Actions',
      title: 'Toggle Embedded Terminal',
      subtitle: 'Run custom yt-dlp commands directly (Ctrl+T)',
      icon: <Terminal className="w-4 h-4 text-purple-400" />,
      action: () => {
        setTerminalOpen(!useVelaStore.getState().isTerminalOpen);
        setSpotlightOpen(false);
      },
    },
    {
      id: 'action-clear-history',
      category: 'Actions',
      title: 'Clear Download History',
      subtitle: 'Remove completed and cancelled items',
      icon: <Trash2 className="w-4 h-4 text-rose-400" />,
      action: () => {
        clearHistory();
        setSpotlightOpen(false);
      },
    },
    {
      id: 'action-toggle-pro',
      category: 'Settings',
      title: `Toggle Pro Mode (${settings.pro_mode ? 'Currently ON' : 'Currently OFF'})`,
      subtitle: 'Reveal raw format strings and custom CLI flags',
      icon: <Flame className="w-4 h-4 text-amber-400" />,
      action: () => {
        saveSettings({ ...settings, pro_mode: !settings.pro_mode });
        setSpotlightOpen(false);
      },
    },
    {
      id: 'action-toggle-theme',
      category: 'Settings',
      title: `Switch Theme to ${settings.theme === 'dark' ? 'Light' : 'Dark'} Mode`,
      subtitle: 'Toggle interface visual mode',
      icon: settings.theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />,
      action: () => {
        saveSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' });
        setSpotlightOpen(false);
      },
    },
  ];

  // If user pasted a URL directly in spotlight
  const isUrl = search.startsWith('http://') || search.startsWith('https://');
  if (isUrl) {
    actions.unshift({
      id: 'url-inspect',
      category: 'Actions',
      title: `Inspect URL: ${search}`,
      subtitle: 'Fetch metadata and configure download',
      icon: <ExternalLink className="w-4 h-4 text-emerald-400" />,
      action: () => {
        setActiveView('downloader');
        inspectUrl(search);
        setSpotlightOpen(false);
      },
    });
  }

  const filtered = actions.filter(
    (a) =>
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.subtitle?.toLowerCase().includes(search.toLowerCase()) ||
      a.category.toLowerCase().includes(search.toLowerCase())
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filtered.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filtered.length) % (filtered.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].action();
      }
    }
  };

  if (!isSpotlightOpen) return null;

  return (
    <div
      onClick={() => setSpotlightOpen(false)}
      className="fixed inset-0 bg-neutral-950/80 backdrop-blur-sm z-50 flex items-start justify-center pt-24 px-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl shadow-black/80 overflow-hidden flex flex-col max-h-[500px]"
      >
        {/* Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-white/10 space-x-3 bg-neutral-950/40">
          <Search className="w-5 h-5 text-neutral-400" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, profile, or paste URL..."
            className="w-full bg-transparent text-sm text-neutral-100 placeholder-neutral-400 focus:outline-none"
          />
          <kbd className="px-2 py-0.5 rounded bg-neutral-800 border border-white/10 text-[10px] font-mono text-neutral-400">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-neutral-400">
              No matching commands or actions found
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => item.action()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-indigo-600/20 text-white border border-indigo-500/30 shadow-sm'
                      : 'text-neutral-300 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="flex items-center space-x-3 truncate">
                    <div className="p-1.5 rounded-lg bg-neutral-800 border border-white/5 shrink-0">
                      {item.icon}
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-medium truncate">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-neutral-400 truncate">{item.subtitle}</div>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 px-2 py-0.5 rounded bg-neutral-800/60 border border-white/5 shrink-0">
                    {item.category}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2 border-t border-white/5 bg-neutral-950/60 flex items-center justify-between text-[11px] text-neutral-400">
          <div className="flex items-center space-x-3">
            <span>↑↓ to navigate</span>
            <span>↵ to select</span>
            <span>ESC to close</span>
          </div>
          <span className="font-mono text-[10px]">Vela Quick Command</span>
        </div>
      </div>
    </div>
  );
};
