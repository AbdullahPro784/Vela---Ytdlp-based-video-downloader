import React, { useState, useEffect } from 'react';
import {
  Download,
  Scissors,
  Folder,
  Layers,
  Sparkles,
  Shield,
  Subtitles,
  FileText,
  Sliders,
  ChevronDown,
  Clock,
  User,
  Calendar,
  Image as ImageIcon,
  FolderOpen,
} from 'lucide-react';
import { VideoMetadata, DownloadOptions, DownloadMode } from '../../types';
import { useVelaStore } from '../../store/useVelaStore';
import { isTauri } from '../../lib/tauri';

function formatSecondsToHMS(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
}

function parseHMSToSeconds(val: string): number | null {
  const clean = val.trim();
  if (!clean) return null;
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => isNaN(n) || n < 0)) return null;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

interface FormatInspectorProps {
  metadata: VideoMetadata;
  onClose: () => void;
  onOpenPlaylist?: () => void;
}

export const FormatInspector: React.FC<FormatInspectorProps> = ({
  metadata,
  onClose,
  onOpenPlaylist,
}) => {
  const {
    profiles,
    selectedProfileId,
    setSelectedProfileId,
    settings,
    addDownload,
  } = useVelaStore();

  const currentProfile = profiles.find((p) => p.id === selectedProfileId);

  // Initial options derived from profile or settings defaults
  const [mode, setMode] = useState<DownloadMode>(
    currentProfile?.options.mode || (settings.default_mode as DownloadMode) || 'video_audio'
  );
  const [quality, setQuality] = useState<string>(currentProfile?.options.quality || 'best');
  const [fps, setFps] = useState<string>(currentProfile?.options.fps || 'any');
  const [codec, setCodec] = useState<string>(
    currentProfile?.options.video_codec || settings.default_video_codec || 'any'
  );
  const [container, setContainer] = useState<string>(
    currentProfile?.options.container || settings.default_container || 'mp4'
  );
  const [audioFormat, setAudioFormat] = useState<string>(
    currentProfile?.options.audio_format || settings.default_audio_format || 'mp3'
  );
  const [audioBitrate, setAudioBitrate] = useState<string>(
    currentProfile?.options.audio_bitrate || settings.default_audio_bitrate || '320k'
  );

  // Trimming
  const [enableTrim, setEnableTrim] = useState(false);
  const [trimStart, setTrimStart] = useState('00:00:00');
  const [trimEnd, setTrimEnd] = useState(
    metadata.duration ? formatSecondsToHMS(metadata.duration) : ''
  );
  const [exportGif, setExportGif] = useState(false);

  // Extras
  const [embedSubs, setEmbedSubs] = useState(
    currentProfile?.options.embed_subs ?? settings.default_embed_subs ?? false
  );
  const [embedThumb, setEmbedThumb] = useState(
    currentProfile?.options.embed_thumbnail ?? settings.default_embed_thumbnail ?? true
  );
  const [embedMetadata, setEmbedMetadata] = useState(
    currentProfile?.options.embed_metadata ?? settings.default_embed_metadata ?? true
  );
  const [sponsorblock, setSponsorblock] = useState<string[]>(
    currentProfile?.options.sponsorblock_remove ?? settings.default_sponsorblock_categories ?? []
  );
  const [browserCookies, setBrowserCookies] = useState<string>(
    currentProfile?.options.browser_cookies || settings.default_browser_cookies || 'none'
  );
  const [customFolder, setCustomFolder] = useState<string>(
    currentProfile?.options.output_dir || ''
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [rawFormat, setRawFormat] = useState(currentProfile?.options.raw_format || '');
  const [customArgs, setCustomArgs] = useState(currentProfile?.options.custom_args || '');

  // Sync inspector options when user switches profile or metadata changes
  useEffect(() => {
    const prof = profiles.find((p) => p.id === selectedProfileId);
    if (prof) {
      setMode(prof.options.mode || (settings.default_mode as DownloadMode) || 'video_audio');
      setQuality(prof.options.quality || 'best');
      setFps(prof.options.fps || 'any');
      setCodec(prof.options.video_codec || settings.default_video_codec || 'any');
      setContainer(prof.options.container || settings.default_container || 'mp4');
      setAudioFormat(prof.options.audio_format || settings.default_audio_format || 'mp3');
      setAudioBitrate(prof.options.audio_bitrate || settings.default_audio_bitrate || '320k');
      setEmbedSubs(prof.options.embed_subs ?? settings.default_embed_subs ?? false);
      setEmbedThumb(prof.options.embed_thumbnail ?? settings.default_embed_thumbnail ?? true);
      setEmbedMetadata(prof.options.embed_metadata ?? settings.default_embed_metadata ?? true);
      setSponsorblock(prof.options.sponsorblock_remove ?? settings.default_sponsorblock_categories ?? []);
      setBrowserCookies(prof.options.browser_cookies || settings.default_browser_cookies || 'none');
      setCustomFolder(prof.options.output_dir || '');
      setRawFormat(prof.options.raw_format || '');
      setCustomArgs(prof.options.custom_args || '');
    }
  }, [selectedProfileId, profiles, settings]);

  useEffect(() => {
    setTrimStart('00:00:00');
    setTrimEnd(metadata.duration ? formatSecondsToHMS(metadata.duration) : '');
    setEnableTrim(false);
    setExportGif(false);
  }, [metadata.id, metadata.duration]);

  const formatDuration = (sec?: number) => {
    if (!sec) return 'Unknown';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleBrowseFolder = async () => {
    if (!isTauri()) return;
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({ directory: true, multiple: false });
      if (typeof selected === 'string' && selected) {
        setCustomFolder(selected);
      }
    } catch (e) {
      console.error('Folder picker error:', e);
    }
  };

  const handleBrowseCookiesFile = async () => {
    if (!isTauri()) return;
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Cookies TXT', extensions: ['txt'] }],
      });
      if (typeof selected === 'string' && selected) {
        setBrowserCookies(selected);
      }
    } catch (e) {
      console.error('Cookies file picker error:', e);
    }
  };

  const trimStartSec = parseHMSToSeconds(trimStart) ?? 0;
  const trimEndSec = parseHMSToSeconds(trimEnd);
  const isTrimRangeInvalid =
    enableTrim && trimEndSec !== null && trimEndSec <= trimStartSec;

  const handleStartDownload = () => {
    if (isTrimRangeInvalid) return;

    const opts: DownloadOptions = {
      mode,
      quality: quality === 'best' ? undefined : quality,
      fps: fps === 'any' ? undefined : fps,
      video_codec: codec === 'any' ? undefined : codec,
      container,
      audio_format: audioFormat,
      audio_bitrate: audioBitrate,
      output_dir: customFolder.trim() ? customFolder.trim() : undefined,
      filename_template: settings.default_filename_template,
      trim_start: enableTrim ? trimStart.trim() || '00:00:00' : undefined,
      trim_end: enableTrim && trimEnd.trim() ? trimEnd.trim() : undefined,
      export_gif: enableTrim && exportGif,
      sponsorblock_remove: sponsorblock,
      sponsorblock_mark: [],
      browser_cookies: browserCookies === 'none' ? undefined : browserCookies,
      embed_subs: embedSubs,
      embed_thumbnail: embedThumb,
      embed_metadata: embedMetadata,
      embed_chapters: true,
      rate_limit: settings.speed_limit,
      proxy: settings.default_proxy,
      raw_format: rawFormat.trim() ? rawFormat.trim() : undefined,
      custom_args: customArgs.trim() ? customArgs.trim() : undefined,
    };

    addDownload(
      metadata.webpage_url,
      metadata.title,
      opts,
      metadata.duration,
      metadata.thumbnail,
      metadata.uploader
    );

    onClose();
  };

  const resolutions = [
    { label: 'Best Available', value: 'best' },
    { label: '8K Ultra HD (4320p)', value: '4320' },
    { label: '4K Ultra HD (2160p)', value: '2160' },
    { label: '2K Quad HD (1440p)', value: '1440' },
    { label: '1080p Full HD', value: '1080' },
    { label: '720p HD', value: '720' },
    { label: '480p Standard', value: '480' },
    { label: '360p Low', value: '360' },
  ];

  return (
    <div className="bg-neutral-900/90 border border-white/10 rounded-2xl p-5 shadow-2xl backdrop-blur-xl animate-in fade-in duration-200 space-y-5">
      {/* Media Header Card */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 border-b border-white/5 pb-4">
        {metadata.thumbnail ? (
          <img
            src={metadata.thumbnail}
            alt={metadata.title}
            className="w-32 h-20 object-cover rounded-xl border border-white/10 shadow-md shrink-0 bg-neutral-950"
          />
        ) : (
          <div className="w-32 h-20 bg-neutral-800 rounded-xl flex items-center justify-center shrink-0 border border-white/5">
            <ImageIcon className="w-6 h-6 text-neutral-400" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-white truncate" title={metadata.title}>
            {metadata.title}
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400 mt-1.5">
            {metadata.uploader && (
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-neutral-400" />
                <span>{metadata.uploader}</span>
              </span>
            )}
            {metadata.duration && (
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-neutral-400" />
                <span>{formatDuration(metadata.duration)}</span>
              </span>
            )}
            {metadata.upload_date && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                <span>{metadata.upload_date}</span>
              </span>
            )}
          </div>
        </div>

        {metadata.is_playlist && onOpenPlaylist && (
          <button
            onClick={onOpenPlaylist}
            className="px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/20 text-xs font-medium transition-colors shrink-0"
          >
            Playlist ({metadata.playlist_count || 0} items)
          </button>
        )}
      </div>

      {/* Mode Tabs + Profile Quick Override */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center p-1 rounded-xl bg-neutral-950/60 border border-white/5 max-w-md flex-1">
          <button
            onClick={() => setMode('video_audio')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
              mode === 'video_audio'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Video + Audio
          </button>
          <button
            onClick={() => setMode('video_only')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
              mode === 'video_only'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Video Only
          </button>
          <button
            onClick={() => setMode('audio_only')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
              mode === 'audio_only'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Audio Only
          </button>
        </div>

        {/* Profile quick switch */}
        <div className="flex items-center space-x-2 text-xs">
          <Layers className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <select
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            className="bg-neutral-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
            title="Configuration Profile"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Format Controls Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {mode !== 'audio_only' ? (
          <>
            {/* Resolution */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-400">Resolution</label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                {resolutions.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Container */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-400">Container</label>
              <select
                value={container}
                onChange={(e) => setContainer(e.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="mp4">MP4 (Universal)</option>
                <option value="mkv">MKV (Best for 4K/HDR)</option>
                <option value="webm">WebM</option>
              </select>
            </div>

            {/* Video Codec */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-400">Video Codec</label>
              <select
                value={codec}
                onChange={(e) => setCodec(e.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="any">Auto / Best</option>
                <option value="h264">H.264 / AVC (Editor-ready)</option>
                <option value="vp9">VP9</option>
                <option value="av1">AV1 (Ultra-efficient)</option>
              </select>
            </div>

            {/* FPS Preference */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-400">Frame Rate (FPS)</label>
              <select
                value={fps}
                onChange={(e) => setFps(e.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="any">Highest Available</option>
                <option value="60">Up to 60 fps</option>
                <option value="30">Up to 30 fps</option>
              </select>
            </div>
          </>
        ) : (
          <>
            {/* Audio Format */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-400">Audio Format</label>
              <select
                value={audioFormat}
                onChange={(e) => setAudioFormat(e.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="mp3">MP3 (Universal 320k)</option>
                <option value="flac">FLAC (Lossless Master)</option>
                <option value="m4a">M4A (Apple AAC)</option>
                <option value="opus">Opus (Modern High-Fidelity)</option>
                <option value="wav">WAV (Uncompressed PCM)</option>
              </select>
            </div>

            {/* Bitrate */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-400">Audio Bitrate</label>
              <select
                value={audioBitrate}
                onChange={(e) => setAudioBitrate(e.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="320k">320 kbps (High Fidelity)</option>
                <option value="256k">256 kbps (Standard)</option>
                <option value="192k">192 kbps</option>
                <option value="128k">128 kbps (Voice/Podcast)</option>
                <option value="best">Original Source Bitrate</option>
              </select>
            </div>
          </>
        )}
      </div>

      {/* Trimming & Clipping Bar */}
      <div className="p-3.5 rounded-xl bg-neutral-950/40 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <label className="flex items-center space-x-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={enableTrim}
              onChange={(e) => setEnableTrim(e.target.checked)}
              className="rounded border-white/10 text-indigo-600 focus:ring-0"
            />
            <Scissors className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-medium">Trim / Clip Video Section</span>
          </label>

          {enableTrim && (
            <label className="flex items-center space-x-1.5 text-xs text-neutral-400 hover:text-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={exportGif}
                onChange={(e) => setExportGif(e.target.checked)}
                className="rounded border-white/10 text-indigo-600 focus:ring-0"
              />
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Export as animated GIF</span>
            </label>
          )}
        </div>

        {enableTrim && (
          <div className="space-y-3 pt-1">
            {metadata.duration && metadata.duration > 1 && (
              <div className="space-y-2 px-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                  <span>Start: {trimStart || '00:00:00'}</span>
                  <span>End: {trimEnd || formatSecondsToHMS(metadata.duration)}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="range"
                    min={0}
                    max={Math.floor(metadata.duration)}
                    value={Math.min(trimStartSec, Math.floor(metadata.duration))}
                    onChange={(e) => setTrimStart(formatSecondsToHMS(Number(e.target.value)))}
                    className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    title="Adjust trim start time"
                  />
                  <input
                    type="range"
                    min={0}
                    max={Math.floor(metadata.duration)}
                    value={trimEndSec !== null ? Math.min(trimEndSec, Math.floor(metadata.duration)) : Math.floor(metadata.duration)}
                    onChange={(e) => setTrimEnd(formatSecondsToHMS(Number(e.target.value)))}
                    className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    title="Adjust trim end time"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] text-neutral-400">Start Time (HH:MM:SS or seconds)</label>
                <input
                  type="text"
                  value={trimStart}
                  onChange={(e) => setTrimStart(e.target.value)}
                  placeholder="00:00:00"
                  className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-neutral-400">End Time (HH:MM:SS or seconds)</label>
                <input
                  type="text"
                  value={trimEnd}
                  onChange={(e) => setTrimEnd(e.target.value)}
                  placeholder="00:02:30"
                  className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {isTrimRangeInvalid && (
              <div className="text-[11px] text-rose-400 font-medium">
                End time must be greater than Start time.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Advanced Drawer Toggle */}
      <div className="border-t border-white/5 pt-3">
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center space-x-1.5 text-xs text-neutral-400 hover:text-neutral-200 transition-colors"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Extra Enhancements (SponsorBlock, Cookies, Metadata)</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
        </button>

        {showAdvanced && (
          <div className="mt-3 p-3.5 rounded-xl bg-neutral-950/60 border border-white/5 space-y-3 animate-in fade-in duration-150">
            {/* Metadata & Subtitles Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-neutral-300">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={embedSubs}
                  onChange={(e) => setEmbedSubs(e.target.checked)}
                  className="rounded border-white/10 text-indigo-600 focus:ring-0"
                />
                <Subtitles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Embed Subtitles</span>
              </label>

              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={embedThumb}
                  onChange={(e) => setEmbedThumb(e.target.checked)}
                  className="rounded border-white/10 text-indigo-600 focus:ring-0"
                />
                <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
                <span>Embed Thumbnail</span>
              </label>

              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={embedMetadata}
                  onChange={(e) => setEmbedMetadata(e.target.checked)}
                  className="rounded border-white/10 text-indigo-600 focus:ring-0"
                />
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>Embed ID3 / Chapters</span>
              </label>
            </div>

            {/* Browser Cookie Sync & Custom Folder */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-400">Cookie Source (Age-restricted / Members / Bot Check)</label>
                <div className="flex items-center space-x-1.5">
                  <select
                    value={['none', 'chrome', 'edge', 'firefox', 'brave', 'opera'].includes(browserCookies) ? browserCookies : 'custom'}
                    onChange={(e) => {
                      if (e.target.value === 'custom') {
                        handleBrowseCookiesFile();
                      } else {
                        setBrowserCookies(e.target.value);
                      }
                    }}
                    className="flex-1 bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200"
                  >
                    <option value="none">None (Standard Public)</option>
                    <option value="firefox">Mozilla Firefox (Recommended)</option>
                    <option value="chrome">Google Chrome</option>
                    <option value="edge">Microsoft Edge</option>
                    <option value="brave">Brave Browser</option>
                    <option value="opera">Opera</option>
                    {!['none', 'chrome', 'edge', 'firefox', 'brave', 'opera'].includes(browserCookies) && (
                      <option value="custom">cookies.txt ({browserCookies.split(/[\\/]/).pop()})</option>
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={handleBrowseCookiesFile}
                    className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs border border-white/5 shrink-0"
                    title="Import cookies.txt file"
                  >
                    .txt
                  </button>
                </div>
              </div>

              {/* Custom Folder Override */}
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-400">Custom Destination Folder</label>
                <div className="flex items-center space-x-1.5">
                  <input
                    type="text"
                    value={customFolder}
                    onChange={(e) => setCustomFolder(e.target.value)}
                    placeholder={`Defaults to ${settings.default_download_dir}`}
                    className="flex-1 bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 placeholder-neutral-400"
                  />
                  <button
                    type="button"
                    onClick={handleBrowseFolder}
                    className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-white/5 shrink-0"
                    title="Choose folder"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Pro Mode CLI overrides */}
            {settings.pro_mode && (
              <div className="pt-2 border-t border-white/5 space-y-2">
                <div className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                  Pro Mode Overrides
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-neutral-400 font-mono">Raw -f Format String</label>
                    <input
                      type="text"
                      value={rawFormat}
                      onChange={(e) => setRawFormat(e.target.value)}
                      placeholder="e.g. bestvideo[height<=1080]+bestaudio/best"
                      className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-neutral-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-neutral-400 font-mono">Custom CLI Flags</label>
                    <input
                      type="text"
                      value={customArgs}
                      onChange={(e) => setCustomArgs(e.target.value)}
                      placeholder="e.g. --geo-bypass --concurrent-fragments 4"
                      className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-neutral-200"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-white/5">
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-neutral-400 hover:text-white text-xs font-medium transition-colors"
        >
          Cancel
        </button>

        <div className="flex items-center space-x-3">
          <button
            onClick={handleStartDownload}
            disabled={isTrimRangeInvalid}
            className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 disabled:opacity-50 text-white font-semibold text-xs transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/50"
          >
            <Download className="w-4 h-4" />
            <span>Download Media</span>
          </button>
        </div>
      </div>
    </div>
  );
};
