import React, { useState } from 'react';
import {
  Download,
  Scissors,
  Check,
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
} from 'lucide-react';
import { VideoMetadata, DownloadOptions, DownloadMode } from '../../types';
import { useVelaStore } from '../../store/useVelaStore';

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
    settings,
    addDownload,
  } = useVelaStore();

  const currentProfile = profiles.find((p) => p.id === selectedProfileId);

  // Initial options derived from profile or defaults
  const [mode, setMode] = useState<DownloadMode>(currentProfile?.options.mode || 'video_audio');
  const [quality, setQuality] = useState<string>(currentProfile?.options.quality || 'best');
  const [codec, setCodec] = useState<string>(currentProfile?.options.video_codec || 'any');
  const [container, setContainer] = useState<string>(currentProfile?.options.container || 'mp4');
  const [audioFormat, setAudioFormat] = useState<string>(currentProfile?.options.audio_format || 'mp3');
  const [audioBitrate, setAudioBitrate] = useState<string>(currentProfile?.options.audio_bitrate || '320k');

  // Trimming
  const [enableTrim, setEnableTrim] = useState(false);
  const [trimStart, setTrimStart] = useState('00:00:00');
  const [trimEnd, setTrimEnd] = useState('');
  const [exportGif, setExportGif] = useState(false);

  // Extras
  const [embedSubs, setEmbedSubs] = useState(currentProfile?.options.embed_subs ?? true);
  const [embedThumb, setEmbedThumb] = useState(currentProfile?.options.embed_thumbnail ?? true);
  const [embedMetadata, setEmbedMetadata] = useState(currentProfile?.options.embed_metadata ?? true);
  const [sponsorblock, setSponsorblock] = useState<string[]>(['sponsor', 'intro', 'outro']);
  const [browserCookies, setBrowserCookies] = useState<string>('none');
  const [customFolder, setCustomFolder] = useState<string>('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [rawFormat, setRawFormat] = useState('');
  const [customArgs, setCustomArgs] = useState('');

  const formatDuration = (sec?: number) => {
    if (!sec) return 'Unknown';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleStartDownload = () => {
    const opts: DownloadOptions = {
      mode,
      quality: quality === 'best' ? undefined : quality,
      video_codec: codec === 'any' ? undefined : codec,
      container,
      audio_format: audioFormat,
      audio_bitrate: audioBitrate,
      output_dir: customFolder.trim() ? customFolder.trim() : undefined,
      trim_start: enableTrim ? trimStart : undefined,
      trim_end: enableTrim ? trimEnd : undefined,
      export_gif: exportGif,
      sponsorblock_remove: sponsorblock,
      sponsorblock_mark: [],
      browser_cookies: browserCookies === 'none' ? undefined : browserCookies,
      embed_subs: embedSubs,
      embed_thumbnail: embedThumb,
      embed_metadata: embedMetadata,
      embed_chapters: true,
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

      {/* Mode Tabs */}
      <div className="flex items-center p-1 rounded-xl bg-neutral-950/60 border border-white/5 max-w-md">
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

            {/* Audio Profile */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-400">Audio Stream</label>
              <select
                disabled
                className="w-full bg-neutral-950/60 border border-white/5 rounded-lg px-3 py-2 text-xs text-neutral-400 opacity-80"
              >
                <option>Highest Bitrate (AAC/Opus)</option>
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
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[10px] text-neutral-400">Start Time (HH:MM:SS)</label>
              <input
                type="text"
                value={trimStart}
                onChange={(e) => setTrimStart(e.target.value)}
                placeholder="00:01:15"
                className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-neutral-400">End Time (HH:MM:SS)</label>
              <input
                type="text"
                value={trimEnd}
                onChange={(e) => setTrimEnd(e.target.value)}
                placeholder="00:02:30"
                className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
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

            {/* Browser Cookie Sync */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-400">Cookie Source (Age-restricted / Members)</label>
                <select
                  value={browserCookies}
                  onChange={(e) => setBrowserCookies(e.target.value)}
                  className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200"
                >
                  <option value="none">None (Standard Public)</option>
                  <option value="chrome">Google Chrome</option>
                  <option value="edge">Microsoft Edge</option>
                  <option value="firefox">Mozilla Firefox</option>
                  <option value="brave">Brave Browser</option>
                  <option value="opera">Opera</option>
                </select>
              </div>

              {/* Custom Folder Override */}
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-400">Custom Destination Folder</label>
                <input
                  type="text"
                  value={customFolder}
                  onChange={(e) => setCustomFolder(e.target.value)}
                  placeholder="Defaults to Settings path"
                  className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 placeholder-neutral-400"
                />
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
            className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-semibold text-xs transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/50"
          >
            <Download className="w-4 h-4" />
            <span>Download Media</span>
          </button>
        </div>
      </div>
    </div>
  );
};
