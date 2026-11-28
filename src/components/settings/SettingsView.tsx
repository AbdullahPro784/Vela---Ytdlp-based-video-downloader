import React, { useState, useEffect } from 'react';
import {
  Settings,
  Palette,
  Sliders,
  Shield,
  Globe,
  Cpu,
  Keyboard,
  RefreshCw,
  CheckCircle2,
  FolderOpen,
  Flame,
  Check,
  Plus,
  Trash2,
  Layers,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { FilenameTemplateBuilder } from './FilenameTemplateBuilder';
import { AppSettings, ConfigProfile, DownloadMode } from '../../types';
import { invokeCommand, isTauri } from '../../lib/tauri';

export const SettingsView: React.FC = () => {
  const {
    settings,
    saveSettings,
    binaryStatus,
    updateYtDlp,
    profiles,
    saveProfile,
    deleteProfile,
    selectedProfileId,
    setSelectedProfileId,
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

  // Profile Creator State
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileMode, setNewProfileMode] = useState<DownloadMode>('video_audio');
  const [newProfileQuality, setNewProfileQuality] = useState('1080');
  const [newProfileContainer, setNewProfileContainer] = useState('mp4');
  const [newProfileAudioFmt, setNewProfileAudioFmt] = useState('flac');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = (newSettings?: Partial<AppSettings>) => {
    const updated = { ...form, ...newSettings };
    setForm(updated);
    saveSettings(updated);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handlePickFolder = async () => {
    if (!isTauri()) return;
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({ directory: true, multiple: false });
      if (typeof selected === 'string' && selected) {
        handleSave({ default_download_dir: selected });
      }
    } catch (e) {
      console.error('Folder picker error:', e);
    }
  };

  const handlePickFile = async (
    field: 'custom_ytdlp_path' | 'custom_ffmpeg_path' | 'default_browser_cookies',
    filterName: string,
    extensions: string[]
  ) => {
    if (!isTauri()) return;
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({
        multiple: false,
        filters: [{ name: filterName, extensions }],
      });
      if (typeof selected === 'string' && selected) {
        handleSave({ [field]: selected });
        if (field !== 'default_browser_cookies') {
          const status = await invokeCommand<any>('get_binary_status');
          useVelaStore.setState({ binaryStatus: status });
        }
      }
    } catch (e) {
      console.error('File picker error:', e);
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    const prof: ConfigProfile = {
      id: `custom-${Date.now()}`,
      name: newProfileName.trim(),
      description:
        newProfileMode === 'audio_only'
          ? `Audio Only (${newProfileAudioFmt.toUpperCase()})`
          : `${newProfileQuality === 'best' ? 'Best' : `${newProfileQuality}p`} (${newProfileContainer.toUpperCase()})`,
      icon: newProfileMode === 'audio_only' ? 'music' : 'film',
      is_default: false,
      options: {
        mode: newProfileMode,
        quality: newProfileQuality === 'best' ? undefined : newProfileQuality,
        container: newProfileContainer,
        audio_format: newProfileAudioFmt,
        audio_bitrate: form.default_audio_bitrate || '320k',
        embed_subs: form.default_embed_subs,
        embed_metadata: form.default_embed_metadata,
        embed_thumbnail: form.default_embed_thumbnail,
        embed_chapters: true,
        sponsorblock_remove: form.default_sponsorblock_categories,
        sponsorblock_mark: [],
      },
    };
    await saveProfile(prof);
    setNewProfileName('');
    setSelectedProfileId(prof.id);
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
                <button
                  type="button"
                  onClick={handlePickFolder}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium border border-white/5 shrink-0 transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Browse</span>
                </button>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1.5">
                  <label className="text-neutral-400">Default Mode</label>
                  <select
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                    value={form.default_mode || 'video_audio'}
                    onChange={(e) => handleSave({ default_mode: e.target.value })}
                  >
                    <option value="video_audio">Video + Audio</option>
                    <option value="video_only">Video Only</option>
                    <option value="audio_only">Audio Only</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-neutral-400">Default Video Container</label>
                  <select
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                    value={form.default_container || 'mp4'}
                    onChange={(e) => handleSave({ default_container: e.target.value })}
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
                    value={form.default_video_codec || 'any'}
                    onChange={(e) => handleSave({ default_video_codec: e.target.value })}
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
                    value={form.default_audio_format || 'mp3'}
                    onChange={(e) => handleSave({ default_audio_format: e.target.value })}
                  >
                    <option value="mp3">MP3 (Universal)</option>
                    <option value="flac">FLAC (Lossless Master)</option>
                    <option value="m4a">M4A (Apple AAC)</option>
                    <option value="opus">Opus</option>
                    <option value="wav">WAV (Uncompressed)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-neutral-400">Default Audio Bitrate</label>
                  <select
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                    value={form.default_audio_bitrate || '320k'}
                    onChange={(e) => handleSave({ default_audio_bitrate: e.target.value })}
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

            {/* Configuration Profiles Manager */}
            <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-white flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  <span>Configuration Profiles (Presets)</span>
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Switch active presets or create reusable custom download presets.
                </p>
              </div>

              <div className="space-y-2">
                {profiles.map((prof) => {
                  const isSelected = prof.id === selectedProfileId;
                  return (
                    <div
                      key={prof.id}
                      className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-all ${
                        isSelected
                          ? 'bg-indigo-500/10 border-indigo-500/30'
                          : 'bg-neutral-950 border-white/5'
                      }`}
                    >
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-white truncate">{prof.name}</span>
                          {prof.is_default && (
                            <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400">
                              Built-in
                            </span>
                          )}
                        </div>
                        {prof.description && (
                          <p className="text-[11px] text-neutral-400 truncate mt-0.5">{prof.description}</p>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProfileId(prof.id);
                            handleSave({ default_profile_id: prof.id });
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
                          }`}
                        >
                          {isSelected ? 'Active' : 'Activate'}
                        </button>
                        {!prof.is_default && (
                          <button
                            type="button"
                            onClick={() => deleteProfile(prof.id)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                            title="Delete custom profile"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Create Custom Preset */}
              <form onSubmit={handleCreateProfile} className="pt-3 border-t border-white/5 space-y-3 text-xs">
                <div className="text-[11px] font-semibold text-neutral-300">Create New Preset</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="Preset name (e.g. 1080p MP4)"
                    className="sm:col-span-2 bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white placeholder-neutral-400"
                  />
                  <select
                    value={newProfileMode}
                    onChange={(e) => setNewProfileMode(e.target.value as DownloadMode)}
                    className="bg-neutral-950 border border-white/10 rounded-xl px-2.5 py-2 text-white"
                  >
                    <option value="video_audio">Video + Audio</option>
                    <option value="video_only">Video Only</option>
                    <option value="audio_only">Audio Only</option>
                  </select>
                  {newProfileMode === 'audio_only' ? (
                    <select
                      value={newProfileAudioFmt}
                      onChange={(e) => setNewProfileAudioFmt(e.target.value)}
                      className="bg-neutral-950 border border-white/10 rounded-xl px-2.5 py-2 text-white"
                    >
                      <option value="mp3">MP3</option>
                      <option value="flac">FLAC</option>
                      <option value="m4a">M4A</option>
                      <option value="opus">Opus</option>
                      <option value="wav">WAV</option>
                    </select>
                  ) : (
                    <div className="flex space-x-1.5">
                      <select
                        value={newProfileQuality}
                        onChange={(e) => setNewProfileQuality(e.target.value)}
                        className="flex-1 bg-neutral-950 border border-white/10 rounded-xl px-2 py-2 text-white"
                      >
                        <option value="best">Best</option>
                        <option value="2160">4K</option>
                        <option value="1440">1440p</option>
                        <option value="1080">1080p</option>
                        <option value="720">720p</option>
                      </select>
                      <select
                        value={newProfileContainer}
                        onChange={(e) => setNewProfileContainer(e.target.value)}
                        className="bg-neutral-950 border border-white/10 rounded-xl px-2 py-2 text-white"
                      >
                        <option value="mp4">MP4</option>
                        <option value="mkv">MKV</option>
                        <option value="webm">WebM</option>
                      </select>
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!newProfileName.trim()}
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Preset</span>
                </button>
              </form>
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
                  const activeCategories = form.default_sponsorblock_categories || [];
                  const checked = activeCategories.includes(item.id);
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
                          const next = e.target.checked
                            ? [...activeCategories, item.id]
                            : activeCategories.filter((c) => c !== item.id);
                          handleSave({ default_sponsorblock_categories: next });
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
                  <input
                    type="checkbox"
                    checked={form.default_embed_subs}
                    onChange={(e) => handleSave({ default_embed_subs: e.target.checked })}
                    className="rounded border-white/10 text-indigo-600 focus:ring-0"
                  />
                  <span>Automatically download &amp; embed subtitles into MP4/MKV files</span>
                </label>
                <label className="flex items-center space-x-2 text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.default_embed_metadata}
                    onChange={(e) => handleSave({ default_embed_metadata: e.target.checked })}
                    className="rounded border-white/10 text-indigo-600 focus:ring-0"
                  />
                  <span>Embed chapter marks &amp; video metadata</span>
                </label>
                <label className="flex items-center space-x-2 text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.default_embed_thumbnail}
                    onChange={(e) => handleSave({ default_embed_thumbnail: e.target.checked })}
                    className="rounded border-white/10 text-indigo-600 focus:ring-0"
                  />
                  <span>Embed video thumbnail as cover / audio album art</span>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <label className="text-neutral-400">IP Protocol Preference</label>
                  <select
                    value={form.ip_version || 'auto'}
                    onChange={(e) => handleSave({ ip_version: e.target.value === 'auto' ? undefined : e.target.value })}
                    className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="auto">Automatic (System Default)</option>
                    <option value="4">Force IPv4 (Recommended for YouTube)</option>
                    <option value="6">Force IPv6</option>
                  </select>
                </div>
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
                <label className="text-neutral-400">Cookie Source (Age-restricted / Members / Bot Verification)</label>
                <div className="flex items-center space-x-2">
                  <select
                    value={
                      !form.default_browser_cookies
                        ? 'none'
                        : ['chrome', 'edge', 'firefox', 'brave', 'opera'].includes(form.default_browser_cookies)
                        ? form.default_browser_cookies
                        : 'custom'
                    }
                    onChange={(e) => {
                      if (e.target.value === 'custom') {
                        handlePickFile('default_browser_cookies', 'Cookies TXT', ['txt']);
                      } else {
                        handleSave({
                          default_browser_cookies: e.target.value === 'none' ? undefined : e.target.value,
                        });
                      }
                    }}
                    className="flex-1 bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="none">None (Public Access)</option>
                    <option value="firefox">Mozilla Firefox (Recommended)</option>
                    <option value="chrome">Google Chrome</option>
                    <option value="edge">Microsoft Edge</option>
                    <option value="brave">Brave</option>
                    <option value="opera">Opera</option>
                    {form.default_browser_cookies &&
                      !['chrome', 'edge', 'firefox', 'brave', 'opera'].includes(form.default_browser_cookies) && (
                        <option value="custom">File: {form.default_browser_cookies}</option>
                      )}
                  </select>
                  <button
                    type="button"
                    onClick={() => handlePickFile('default_browser_cookies', 'Cookies TXT', ['txt'])}
                    className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium border border-white/5 shrink-0"
                  >
                    Import cookies.txt
                  </button>
                </div>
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
                <div className="p-3 rounded-xl bg-neutral-950 border border-white/10 font-mono text-[11px] text-neutral-200 whitespace-pre-wrap">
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

              {/* Custom Binary Path Overrides */}
              <div className="pt-3 border-t border-white/5 space-y-3 text-xs">
                <div className="text-[11px] font-semibold text-neutral-300">Custom Binary Overrides (Optional)</div>
                <div className="space-y-1">
                  <label className="text-[11px] text-neutral-400">Custom yt-dlp.exe Path</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={form.custom_ytdlp_path || ''}
                      onChange={(e) => setForm({ ...form, custom_ytdlp_path: e.target.value })}
                      onBlur={() => handleSave()}
                      placeholder="Leave empty to use bundled yt-dlp"
                      className="flex-1 bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handlePickFile('custom_ytdlp_path', 'Executables', ['exe'])}
                      className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-white/5 shrink-0"
                    >
                      Browse
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-neutral-400">Custom ffmpeg.exe Path</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={form.custom_ffmpeg_path || ''}
                      onChange={(e) => setForm({ ...form, custom_ffmpeg_path: e.target.value })}
                      onBlur={() => handleSave()}
                      placeholder="Leave empty to use bundled ffmpeg"
                      className="flex-1 bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handlePickFile('custom_ffmpeg_path', 'Executables', ['exe'])}
                      className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-white/5 shrink-0"
                    >
                      Browse
                    </button>
                  </div>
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
                { key: 'Ctrl + ,', desc: 'Open Vela Settings' },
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
