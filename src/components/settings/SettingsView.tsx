import React, { useState } from 'react';
import {
  Settings,
  Folder,
  Palette,
  Sliders,
  Shield,
  Globe,
  Cpu,
  Keyboard,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
  Flame,
  Check,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { FilenameTemplateBuilder } from './FilenameTemplateBuilder';
import { AppSettings } from '../../types';

export const SettingsView: React.FC = () => {
  const {
    settings,
    saveSettings,
    binaryStatus,
    updateYtDlp,
  } = useVelaStore();

  const [activeTab, setActiveTab] = useState<
    'general' | 'downloads' | 'formats' | 'post_processing' | 'network' | 'binaries' | 'hotkeys'
  >(() => {
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam && ['general', 'downloads', 'formats', 'post_processing', 'network', 'binaries', 'hotkeys'].includes(tabParam)) {
      return tabParam as any;
    }
    return 'general';
  });

  const [form, setForm] = useState<AppSettings>(settings);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Local state for SponsorBlock & Subtitles defaults
  const [sponsorblockCategories, setSponsorblockCategories] = useState<string[]>([
    'sponsor',
    'intro',
    'outro',
    'selfpromo',
    'filler',
  ]);

  const handleSave = (newSettings?: Partial<AppSettings>) => {
    const updated = { ...form, ...newSettings };
    setForm(updated);
    saveSettings(updated);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCheckUpdate = async () => {
    setIsUpdating(true);
    setUpdateMsg(null);
    try {
      const res = await updateYtDlp();
      setUpdateMsg(res);
    } catch (err: unknown) {
      setUpdateMsg(String(err));
    } finally {
      setIsUpdating(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: <Settings className="w-4 h-4" /> },
    { id: 'downloads', label: 'Downloads', icon: <Sliders className="w-4 h-4" /> },
    { id: 'formats', label: 'Formats & Quality', icon: <Palette className="w-4 h-4" /> },
    { id: 'post_processing', label: 'Post-Processing', icon: <Shield className="w-4 h-4" /> },
    { id: 'network', label: 'Network & Auth', icon: <Globe className="w-4 h-4" /> },
    { id: 'binaries', label: 'Binaries & Updates', icon: <Cpu className="w-4 h-4" /> },
    { id: 'hotkeys', label: 'Hotkeys', icon: <Keyboard className="w-4 h-4" /> },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Vela Settings</h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            Configure download paths, SponsorBlock filters, cookie sources, presets, and binary sidecars.
          </p>
        </div>

        {savedNotice && (
          <span className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-medium border border-emerald-500/20 animate-in fade-in">
            <Check className="w-3.5 h-3.5" />
            <span>Saved Preferences</span>
          </span>
        )}
      </div>

      {/* Tabs navigation bar */}
      <div className="flex items-center space-x-1 border-b border-white/5 overflow-x-auto pb-1 text-xs">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl transition-all shrink-0 font-medium ${
                isActive
                  ? 'bg-neutral-900 text-indigo-400 border border-white/10 shadow-sm'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="space-y-6">
        {/* 1. GENERAL */}
        {activeTab === 'general' && (
          <div className="space-y-5">
            {/* Download Folder */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-2">
              <label className="text-xs font-semibold text-white">Default Download Location</label>
              <p className="text-[11px] text-neutral-400">
                Where all media files will be saved by default unless overridden per download.
              </p>
              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="text"
                  value={form.default_download_dir}
                  onChange={(e) => setForm({ ...form, default_download_dir: e.target.value })}
                  onBlur={() => handleSave()}
                  className="flex-1 bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-neutral-200"
                />
              </div>
            </div>

            {/* Theme & Accent Color */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-white">Theme Mode</label>
                <p className="text-[11px] text-neutral-400">Select application visual interface style.</p>
                <div className="flex items-center space-x-3 pt-2">
                  {['dark', 'light', 'system'].map((th) => (
                    <button
                      key={th}
                      onClick={() => handleSave({ theme: th })}
                      className={`px-4 py-2 rounded-xl text-xs font-medium capitalize border transition-all ${
                        form.theme === th
                          ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40 shadow-sm'
                          : 'bg-neutral-950 text-neutral-400 border-white/5 hover:border-white/15'
                      }`}
                    >
                      {th}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent Color */}
              <div className="pt-3 border-t border-white/5">
                <label className="text-xs font-semibold text-white">Accent Palette</label>
                <div className="flex items-center space-x-3 pt-2">
                  {[
                    { id: 'indigo', color: 'bg-indigo-500' },
                    { id: 'emerald', color: 'bg-emerald-500' },
                    { id: 'rose', color: 'bg-rose-500' },
                    { id: 'amber', color: 'bg-amber-500' },
                    { id: 'cyan', color: 'bg-cyan-500' },
                    { id: 'monochrome', color: 'bg-neutral-300' },
                  ].map((acc) => (
                    <button
                      key={acc.id}
                      onClick={() => handleSave({ accent_color: acc.id })}
                      className={`w-7 h-7 rounded-full ${acc.color} transition-transform ${
                        form.accent_color === acc.id ? 'ring-2 ring-white ring-offset-2 ring-offset-neutral-950 scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                      title={acc.id}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Toggles */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-3">
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <div>
                  <span className="font-semibold text-white">Clipboard URL Watcher</span>
                  <p className="text-[11px] text-neutral-400">
                    Automatically detect media URLs copied to clipboard and display quick-action banner.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.clipboard_watcher}
                  onChange={(e) => handleSave({ clipboard_watcher: e.target.checked })}
                  className="rounded border-white/10 text-indigo-600 focus:ring-0 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between text-xs cursor-pointer pt-2 border-t border-white/5">
                <div>
                  <span className="font-semibold text-white">Minimize to System Tray</span>
                  <p className="text-[11px] text-neutral-400">
                    Keep Vela running quietly in the background notifications area when closing.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.minimize_to_tray}
                  onChange={(e) => handleSave({ minimize_to_tray: e.target.checked })}
                  className="rounded border-white/10 text-indigo-600 focus:ring-0 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between text-xs cursor-pointer pt-2 border-t border-white/5">
                <div>
                  <span className="font-semibold text-amber-400 flex items-center space-x-1.5">
                    <Flame className="w-3.5 h-3.5 fill-amber-400" />
                    <span>Pro Mode</span>
                  </span>
                  <p className="text-[11px] text-neutral-400">
                    Unlock raw yt-dlp format strings and custom CLI parameter inputs on all download cards.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.pro_mode}
                  onChange={(e) => handleSave({ pro_mode: e.target.checked })}
                  className="rounded border-white/10 text-indigo-600 focus:ring-0 w-4 h-4"
                />
              </label>
            </div>
          </div>
        )}

        {/* 2. DOWNLOADS */}
        {activeTab === 'downloads' && (
          <div className="space-y-5">
            {/* Max concurrent */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-2">
              <label className="text-xs font-semibold text-white">Max Concurrent Downloads</label>
              <p className="text-[11px] text-neutral-400">
                Number of downloads that can run simultaneously before queuing remaining items.
              </p>
              <div className="flex items-center space-x-3 pt-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    onClick={() => handleSave({ max_concurrent_downloads: num })}
                    className={`w-10 h-10 rounded-xl font-bold text-xs border transition-all ${
                      form.max_concurrent_downloads === num
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                        : 'bg-neutral-950 text-neutral-400 border-white/5 hover:border-white/15'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {/* Post-Queue Action */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-2">
              <label className="text-xs font-semibold text-white">Post-Queue Automation</label>
              <p className="text-[11px] text-neutral-400">
                Action to trigger when the entire download queue finishes downloading.
              </p>
              <div className="flex items-center space-x-3 pt-2">
                {[
                  { id: 'none', label: 'Do Nothing' },
                  { id: 'sleep', label: 'Sleep PC' },
                  { id: 'shutdown', label: 'Shutdown PC' },
                ].map((act) => (
                  <button
                    key={act.id}
                    onClick={() => handleSave({ post_queue_action: act.id })}
                    className={`px-4 py-2 rounded-xl text-xs font-medium border transition-all ${
                      form.post_queue_action === act.id
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-neutral-950 text-neutral-400 border-white/5'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filename Template Builder */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-3">
              <label className="text-xs font-semibold text-white">Default Filename Template</label>
              <FilenameTemplateBuilder
                value={form.default_filename_template}
                onChange={(val) => handleSave({ default_filename_template: val })}
              />
            </div>
          </div>
        )}

        {/* 3. FORMATS & QUALITY */}
        {activeTab === 'formats' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-4">
              <h3 className="text-xs font-semibold text-white">Default Format Settings</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <label className="text-neutral-400">Default Video Container</label>
                  <select
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                    defaultValue="mp4"
                  >
                    <option value="mp4">MP4 (Widely Compatible)</option>
                    <option value="mkv">MKV (Best for 4K / Subtitles)</option>
                    <option value="webm">WebM</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-neutral-400">Preferred Video Codec</label>
                  <select
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                    defaultValue="any"
                  >
                    <option value="any">Auto / Best Quality</option>
                    <option value="h264">H.264 / AVC (Editor Friendly)</option>
                    <option value="vp9">VP9 (YouTube Native)</option>
                    <option value="av1">AV1</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-neutral-400">Default Audio Extraction Format</label>
                  <select
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                    defaultValue="mp3"
                  >
                    <option value="mp3">MP3 (320kbps)</option>
                    <option value="flac">FLAC (Lossless Master)</option>
                    <option value="m4a">M4A (Apple AAC)</option>
                    <option value="opus">Opus</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-neutral-400">Default Audio Bitrate</label>
                  <select
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                    defaultValue="320k"
                  >
                    <option value="320k">320 kbps (Max)</option>
                    <option value="256k">256 kbps</option>
                    <option value="192k">192 kbps</option>
                    <option value="128k">128 kbps</option>
                    <option value="best">Original Source Bitrate</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. POST-PROCESSING (SponsorBlock, Subs) */}
        {activeTab === 'post_processing' && (
          <div className="space-y-5">
            {/* SponsorBlock */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-white flex items-center space-x-2">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>SponsorBlock Integration</span>
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Automatically cut or remove unwanted segments using community crowd-sourced timestamps.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 text-xs">
                {[
                  { id: 'sponsor', label: 'Sponsors & Paid Ads' },
                  { id: 'intro', label: 'Intermission / Intro Animation' },
                  { id: 'outro', label: 'Endcards / Outro' },
                  { id: 'selfpromo', label: 'Self-Promotion' },
                  { id: 'filler', label: 'Filler Tangents' },
                ].map((item) => {
                  const checked = sponsorblockCategories.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex items-center space-x-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                        checked
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                          : 'bg-neutral-950 border-white/5 text-neutral-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSponsorblockCategories([...sponsorblockCategories, item.id]);
                          } else {
                            setSponsorblockCategories(sponsorblockCategories.filter((c) => c !== item.id));
                          }
                        }}
                        className="rounded border-white/10 text-emerald-600 focus:ring-0"
                      />
                      <span className="text-[11px] font-medium">{item.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Subtitles & Metadata Embedding */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-3 text-xs">
              <h3 className="font-semibold text-white">Metadata & Subtitle Defaults</h3>

              <div className="space-y-2">
                <label className="flex items-center space-x-2 text-neutral-200 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded border-white/10 text-indigo-600 focus:ring-0" />
                  <span>Automatically embed subtitles into MP4/MKV files</span>
                </label>
                <label className="flex items-center space-x-2 text-neutral-200 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded border-white/10 text-indigo-600 focus:ring-0" />
                  <span>Embed chapter marks & video metadata</span>
                </label>
                <label className="flex items-center space-x-2 text-neutral-200 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded border-white/10 text-indigo-600 focus:ring-0" />
                  <span>Embed video thumbnail as audio album art</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* 5. NETWORK & AUTH */}
        {activeTab === 'network' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-4 text-xs">
              <h3 className="font-semibold text-white">Network & Proxy Settings</h3>

              <div className="space-y-1.5">
                <label className="text-neutral-400">Download Rate Limit (Speed Cap)</label>
                <input
                  type="text"
                  value={form.speed_limit || ''}
                  onChange={(e) => setForm({ ...form, speed_limit: e.target.value })}
                  onBlur={() => handleSave()}
                  placeholder="e.g. 5M, 500K (Leave empty for unlimited)"
                  className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-neutral-400">Custom Proxy (HTTP / SOCKS5)</label>
                <input
                  type="text"
                  value={form.default_proxy || ''}
                  onChange={(e) => setForm({ ...form, default_proxy: e.target.value })}
                  onBlur={() => handleSave()}
                  placeholder="socks5://127.0.0.1:1080 or http://proxy:8080"
                  className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-neutral-400">Browser Cookie Sync (Age-restricted / Members)</label>
                <select
                  value={form.default_browser_cookies || 'none'}
                  onChange={(e) => handleSave({ default_browser_cookies: e.target.value })}
                  className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                >
                  <option value="none">None (Public Access)</option>
                  <option value="chrome">Google Chrome</option>
                  <option value="edge">Microsoft Edge</option>
                  <option value="firefox">Mozilla Firefox</option>
                  <option value="brave">Brave</option>
                  <option value="opera">Opera</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* 6. BINARIES & UPDATES */}
        {activeTab === 'binaries' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-white">Embedded Binary Engine</h3>
                  <p className="text-[11px] text-neutral-400">
                    Vela bundles native yt-dlp, ffmpeg, and ffprobe with automatic self-updating.
                  </p>
                </div>

                <button
                  onClick={handleCheckUpdate}
                  disabled={isUpdating}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-all shadow-md"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
                  <span>{isUpdating ? 'Updating yt-dlp...' : 'Check for Updates'}</span>
                </button>
              </div>

              {updateMsg && (
                <div className="p-3 rounded-xl bg-neutral-950 border border-white/10 font-mono text-[11px] text-neutral-200">
                  {updateMsg}
                </div>
              )}

              {/* Status List */}
              <div className="space-y-2.5 text-xs">
                {/* yt-dlp */}
                <div className="p-3 rounded-xl bg-neutral-950 border border-white/5 flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-white">yt-dlp</span>
                      <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        {binaryStatus?.ytdlp_version || 'Ready'}
                      </span>
                    </div>
                    <p className="text-[10px] text-neutral-400 font-mono truncate max-w-lg mt-0.5">
                      {binaryStatus?.ytdlp_path}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>

                {/* ffmpeg */}
                <div className="p-3 rounded-xl bg-neutral-950 border border-white/5 flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-white">ffmpeg</span>
                      <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-neutral-800 text-neutral-300">
                        Remux & Transcode
                      </span>
                    </div>
                    <p className="text-[10px] text-neutral-400 font-mono truncate max-w-lg mt-0.5">
                      {binaryStatus?.ffmpeg_path}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>

                {/* ffprobe */}
                <div className="p-3 rounded-xl bg-neutral-950 border border-white/5 flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-white">ffprobe</span>
                      <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-neutral-800 text-neutral-300">
                        Stream Inspector
                      </span>
                    </div>
                    <p className="text-[10px] text-neutral-400 font-mono truncate max-w-lg mt-0.5">
                      {binaryStatus?.ffprobe_path}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 7. HOTKEYS */}
        {activeTab === 'hotkeys' && (
          <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-4">
            <h3 className="text-xs font-semibold text-white">Keyboard Shortcuts</h3>
            <div className="divide-y divide-white/5 text-xs">
              {[
                { key: 'Ctrl + P', desc: 'Open Command Spotlight (Fuzzy Switcher)' },
                { key: 'Ctrl + T', desc: 'Toggle Embedded yt-dlp Console Terminal' },
                { key: 'Ctrl + V', desc: 'Paste URL & Quick Inspect' },
                { key: 'ESC', desc: 'Close open dialogs & modals' },
              ].map((hk) => (
                <div key={hk.key} className="py-2.5 flex items-center justify-between">
                  <span className="text-neutral-300">{hk.desc}</span>
                  <kbd className="px-2.5 py-1 rounded-md bg-neutral-950 border border-white/10 font-mono text-[11px] text-neutral-300">
                    {hk.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
