import React from 'react';
import {
  Sun,
  Moon,
  Laptop,
  Palette,
  ClipboardPaste,
  ShieldCheck,
  Flame,
  Search,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';

export const Header: React.FC = () => {
  const {
    settings,
    saveSettings,
    clipboardUrl,
    setClipboardUrl,
    inspectUrl,
    setSpotlightOpen,
  } = useVelaStore();

  const handleToggleTheme = () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    saveSettings({ ...settings, theme: nextTheme });
  };

  const handlePasteClipboard = () => {
    if (clipboardUrl) {
      inspectUrl(clipboardUrl);
      setClipboardUrl(null);
    }
  };

  return (
    <header className="h-14 border-b border-white/5 bg-neutral-950/60 backdrop-blur-md px-6 flex items-center justify-between select-none z-10 shrink-0">
      {/* Clipboard detection quick banner */}
      <div className="flex items-center space-x-3">
        {clipboardUrl ? (
          <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs animate-in fade-in slide-in-from-top-1 duration-200">
            <ClipboardPaste className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="truncate max-w-xs font-mono text-[11px]">{clipboardUrl}</span>
            <button
              onClick={handlePasteClipboard}
              className="ml-1 px-2 py-0.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-[10px] transition-colors shadow-sm"
            >
              Inspect
            </button>
            <button
              onClick={() => setClipboardUrl(null)}
              className="text-neutral-400 hover:text-neutral-200 text-xs px-1"
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="flex items-center space-x-2 text-xs text-neutral-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Ready for URLs</span>
          </div>
        )}
      </div>

      {/* Right controls: Theme, Accent, Hotkeys */}
      <div className="flex items-center space-x-3">
        {/* Pro Mode badge */}
        {settings.pro_mode && (
          <span className="flex items-center space-x-1 px-2 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-semibold uppercase tracking-wider">
            <Flame className="w-3 h-3 fill-amber-400" />
            <span>Pro Mode Active</span>
          </span>
        )}

        {/* Theme toggle */}
        <button
          onClick={handleToggleTheme}
          title={`Switch to ${settings.theme === 'dark' ? 'Light' : 'Dark'} mode`}
          className="p-2 rounded-lg bg-neutral-900 border border-white/5 text-neutral-400 hover:text-white hover:border-white/10 transition-colors"
        >
          {settings.theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-400" />
          )}
        </button>

        {/* Spotlight Quick Button */}
        <button
          onClick={() => setSpotlightOpen(true)}
          className="p-2 rounded-lg bg-neutral-900 border border-white/5 text-neutral-400 hover:text-white hover:border-white/10 transition-colors flex items-center space-x-1.5 text-xs"
          title="Open Command Spotlight (Ctrl+P)"
        >
          <Search className="w-3.5 h-3.5" />
          <kbd className="text-[10px] font-mono text-neutral-400">Ctrl+P</kbd>
        </button>
      </div>
    </header>
  );
};
