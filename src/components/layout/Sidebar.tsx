import React from 'react';
import {
  DownloadCloud,
  FolderOpen,
  Rss,
  History,
  Settings,
  Terminal,
  Search,
  Zap,
  SlidersHorizontal,
  Layers,
  ChevronRight,
  Disc,
} from 'lucide-react';
import { useVelaStore, ActiveView } from '../../store/useVelaStore';

export const Sidebar: React.FC = () => {
  const {
    activeView,
    setActiveView,
    downloads,
    setSpotlightOpen,
    isTerminalOpen,
    setTerminalOpen,
    profiles,
    selectedProfileId,
    setSelectedProfileId,
    settings,
    binaryStatus,
  } = useVelaStore();

  const activeCount = downloads.filter(
    (d) => d.status === 'downloading' || d.status === 'queued' || d.status === 'post_processing'
  ).length;

  const currentProfile = profiles.find((p) => p.id === selectedProfileId);

  const navItems: { id: ActiveView; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'downloader',
      label: 'Downloader',
      icon: <DownloadCloud className="w-4 h-4" />,
      badge: activeCount > 0 ? activeCount : undefined,
    },
    {
      id: 'library',
      label: 'Media Library',
      icon: <FolderOpen className="w-4 h-4" />,
    },
    {
      id: 'subscriptions',
      label: 'Subscriptions',
      icon: <Rss className="w-4 h-4" />,
    },
    {
      id: 'history',
      label: 'History & Logs',
      icon: <History className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  return (
    <aside className="w-64 flex flex-col bg-neutral-900/80 backdrop-blur-xl border-r border-white/5 select-none shrink-0 h-full">
      {/* Brand & App Info */}
      <div className="p-4 flex items-center justify-between border-b border-white/5">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 rounded-xl overflow-hidden p-[1px] bg-gradient-to-tr from-indigo-500/50 via-purple-500/50 to-cyan-400/50 shadow-lg shadow-indigo-500/25 shrink-0">
            <img src="./logo.png" alt="Vela Logo" className="w-full h-full object-cover rounded-[11px]" />
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <span className="font-bold text-sm tracking-tight text-white">Vela</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-neutral-400">Desktop Downloader</p>
          </div>
        </div>

        {/* Binary Engine Status Pill */}
        <div
          title={
            binaryStatus?.ytdlp_found
              ? `yt-dlp ${binaryStatus.ytdlp_version || 'Ready'}`
              : 'yt-dlp missing'
          }
          className="flex items-center space-x-1.5 px-2 py-1 rounded-full bg-neutral-800/80 border border-white/5"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              binaryStatus?.ytdlp_found ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50' : 'bg-amber-400'
            }`}
          />
          <span className="text-[10px] text-neutral-400 font-mono">yt-dlp</span>
        </div>
      </div>

      {/* Spotlight quick trigger */}
      <div className="px-3 pt-3">
        <button
          onClick={() => setSpotlightOpen(true)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-950/60 border border-white/5 text-neutral-400 hover:text-white hover:border-white/10 hover:bg-neutral-900 transition-all text-xs group"
        >
          <span className="flex items-center space-x-2">
            <Search className="w-3.5 h-3.5 text-neutral-400 group-hover:text-indigo-400 transition-colors" />
            <span>Spotlight search...</span>
          </span>
          <kbd className="px-1.5 py-0.5 rounded bg-neutral-800/80 border border-white/5 text-[10px] font-mono text-neutral-400">
            Ctrl+P
          </kbd>
        </button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 px-3 pb-1">
          Menu
        </div>
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all group ${
                isActive
                  ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 shadow-sm shadow-indigo-500/10'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <span
                  className={isActive ? 'text-indigo-400' : 'text-neutral-400 group-hover:text-neutral-300'}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-500 text-white font-semibold text-[10px] animate-pulse">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Profile Quick Switcher */}
      <div className="p-3 border-t border-white/5 bg-neutral-950/40">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 px-1 mb-1.5 flex items-center justify-between">
          <span>Active Preset</span>
          <Layers className="w-3 h-3 text-neutral-400" />
        </div>
        <div className="relative">
          <select
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            className="w-full appearance-none bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500/60 transition-colors pr-7 cursor-pointer"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id} className="bg-neutral-900 text-neutral-200">
                {p.name}
              </option>
            ))}
          </select>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none rotate-90" />
        </div>
        {currentProfile?.description && (
          <p className="text-[10px] text-neutral-400 px-1 mt-1 truncate" title={currentProfile.description}>
            {currentProfile.description}
          </p>
        )}
      </div>

      {/* Footer controls: Terminal toggle & Pro mode */}
      <div className="p-3 border-t border-white/5 flex items-center justify-between bg-neutral-950/70 text-xs">
        <button
          onClick={() => setTerminalOpen(!isTerminalOpen)}
          className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono transition-all ${
            isTerminalOpen
              ? 'bg-neutral-800 text-indigo-400 border-indigo-500/40'
              : 'text-neutral-400 hover:text-white border-white/5 hover:border-white/10 hover:bg-neutral-900'
          }`}
          title="Toggle Embedded Terminal (Ctrl+T)"
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Console</span>
        </button>

        <div className="flex items-center space-x-1 text-[11px] text-neutral-400 font-mono">
          <span>v1.0.0</span>
        </div>
      </div>
    </aside>
  );
};
