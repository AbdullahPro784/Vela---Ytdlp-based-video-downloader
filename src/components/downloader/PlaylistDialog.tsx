import React, { useState } from 'react';
import {
  X,
  ListVideo,
  CheckSquare,
  Square,
  Download,
  Filter,
} from 'lucide-react';
import { VideoMetadata, PlaylistEntry, DownloadOptions } from '../../types';
import { useVelaStore } from '../../store/useVelaStore';

interface PlaylistDialogProps {
  metadata: VideoMetadata;
  isOpen: boolean;
  onClose: () => void;
}

export const PlaylistDialog: React.FC<PlaylistDialogProps> = ({
  metadata,
  isOpen,
  onClose,
}) => {
  const { addDownload, profiles, selectedProfileId, settings } = useVelaStore();
  const currentProfile = profiles.find((p) => p.id === selectedProfileId);

  const entries = metadata.playlist_entries || [];
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(entries.map((e) => e.id))
  );
  const [rangeInput, setRangeInput] = useState('');

  React.useEffect(() => {
    setSelectedIds(new Set((metadata.playlist_entries || []).map((e) => e.id)));
  }, [metadata.id, metadata.playlist_entries]);

  if (!isOpen) return null;

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(entries.map((e) => e.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  // Parse ranges like "1-5, 8, 10-12"
  const handleApplyRange = () => {
    if (!rangeInput.trim()) return;
    const parts = rangeInput.split(',').map((p) => p.trim());
    const next = new Set<string>();

    for (const part of parts) {
      if (part.includes('-')) {
        const [startStr, endStr] = part.split('-');
        const start = parseInt(startStr, 10);
        const end = parseInt(endStr, 10);
        if (!isNaN(start) && !isNaN(end)) {
          for (let i = start; i <= end; i++) {
            const entry = entries[i - 1];
            if (entry) next.add(entry.id);
          }
        }
      } else {
        const idx = parseInt(part, 10);
        if (!isNaN(idx)) {
          const entry = entries[idx - 1];
          if (entry) next.add(entry.id);
        }
      }
    }

    setSelectedIds(next);
  };

  const handleDownloadSelected = () => {
    const baseOpts: DownloadOptions = {
      mode: currentProfile?.options.mode || (settings.default_mode as DownloadOptions['mode']) || 'video_audio',
      quality: currentProfile?.options.quality || 'best',
      fps: currentProfile?.options.fps,
      video_codec: currentProfile?.options.video_codec || (settings.default_video_codec === 'any' ? undefined : settings.default_video_codec),
      container: currentProfile?.options.container || settings.default_container || 'mp4',
      audio_format: currentProfile?.options.audio_format || settings.default_audio_format || 'mp3',
      audio_bitrate: currentProfile?.options.audio_bitrate || settings.default_audio_bitrate || '320k',
      filename_template: settings.default_filename_template,
      export_gif: false,
      sponsorblock_remove: currentProfile?.options.sponsorblock_remove || settings.default_sponsorblock_categories || [],
      sponsorblock_mark: currentProfile?.options.sponsorblock_mark || [],
      browser_cookies: settings.default_browser_cookies,
      embed_subs: currentProfile?.options.embed_subs ?? settings.default_embed_subs ?? false,
      embed_thumbnail: currentProfile?.options.embed_thumbnail ?? settings.default_embed_thumbnail ?? true,
      embed_metadata: currentProfile?.options.embed_metadata ?? settings.default_embed_metadata ?? true,
      embed_chapters: currentProfile?.options.embed_chapters ?? true,
      rate_limit: settings.speed_limit,
      proxy: settings.default_proxy,
    };

    for (const entry of entries) {
      if (selectedIds.has(entry.id)) {
        addDownload(
          entry.url,
          entry.title,
          baseOpts,
          entry.duration,
          entry.thumbnail,
          metadata.uploader
        );
      }
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between bg-neutral-950/40">
          <div className="flex items-center space-x-2.5">
            <ListVideo className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="text-sm font-semibold text-white truncate max-w-md">
                {metadata.title}
              </h3>
              <p className="text-xs text-neutral-400">
                {selectedIds.size} of {entries.length} videos selected
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selection & Range Controls Bar */}
        <div className="px-5 py-3 border-b border-white/5 bg-neutral-950/20 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2">
            <button
              onClick={handleSelectAll}
              className="px-2.5 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors"
            >
              Select All
            </button>
            <button
              onClick={handleDeselectAll}
              className="px-2.5 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors"
            >
              Deselect All
            </button>
          </div>

          {/* Range picker */}
          <div className="flex items-center space-x-1.5">
            <input
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="e.g. 1-10, 15"
              className="w-28 bg-neutral-950 border border-white/10 rounded-md px-2 py-1 text-xs text-neutral-200 placeholder-neutral-400 font-mono"
            />
            <button
              onClick={handleApplyRange}
              className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors"
            >
              Apply Range
            </button>
          </div>
        </div>

        {/* Entries Checklist */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {entries.map((entry) => {
            const isChecked = selectedIds.has(entry.id);
            return (
              <div
                key={entry.id}
                onClick={() => toggleSelect(entry.id)}
                className={`flex items-center space-x-3 px-3 py-2 rounded-xl cursor-pointer transition-colors text-xs ${
                  isChecked
                    ? 'bg-indigo-600/10 border border-indigo-500/20 text-white'
                    : 'text-neutral-400 hover:bg-white/5 border border-transparent'
                }`}
              >
                <button
                  type="button"
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                    isChecked
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'border-white/20 bg-neutral-950'
                  }`}
                >
                  {isChecked && <CheckSquare className="w-3.5 h-3.5" />}
                </button>

                <span className="font-mono text-neutral-400 w-6 text-right shrink-0">
                  #{entry.index}
                </span>

                {entry.thumbnail && (
                  <img
                    src={entry.thumbnail}
                    alt=""
                    className="w-12 h-7 object-cover rounded bg-neutral-950 shrink-0"
                  />
                )}

                <span className="truncate flex-1 font-medium">{entry.title}</span>

                {entry.duration && (
                  <span className="font-mono text-[11px] text-neutral-400 shrink-0">
                    {Math.floor(entry.duration / 60)}:
                    {(Math.floor(entry.duration % 60)).toString().padStart(2, '0')}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/5 flex items-center justify-between bg-neutral-950/60">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-neutral-400 hover:text-white text-xs font-medium transition-colors"
          >
            Cancel
          </button>

          <button
            onClick={handleDownloadSelected}
            disabled={selectedIds.size === 0}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs shadow-lg shadow-indigo-600/30 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download {selectedIds.size} Selected</span>
          </button>
        </div>
      </div>
    </div>
  );
};
