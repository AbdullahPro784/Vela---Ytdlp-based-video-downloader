import React, { useState } from 'react';
import {
  Link,
  Clipboard,
  Upload,
  ArrowRight,
  Sparkles,
  Layers,
  AlertCircle,
  Clock,
  Filter,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { FormatInspector } from './FormatInspector';
import { PlaylistDialog } from './PlaylistDialog';
import { BatchImportDialog } from './BatchImportDialog';
import { DownloadCard } from './DownloadCard';

export const DownloaderView: React.FC = () => {
  const {
    downloads,
    inspectUrl,
    currentMetadata,
    clearInspected,
    isInspecting,
    inspectError,
    profiles,
    selectedProfileId,
    setSelectedProfileId,
    settings,
  } = useVelaStore();

  const [inputUrl, setInputUrl] = useState('');
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const [isBatchOpen, setIsBatchOpen] = useState(() => {
    return new URLSearchParams(window.location.search).get('batch') === '1';
  });
  const [batchInitialUrls, setBatchInitialUrls] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');

  React.useEffect(() => {
    if (currentMetadata?.is_playlist) {
      setIsPlaylistOpen(true);
    }
  }, [currentMetadata]);

  const handleInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputUrl.trim();
    if (!raw) return;

    const lines = raw
      .split(/[\r\n\s]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http://') || u.startsWith('https://'));

    if (lines.length > 1) {
      setBatchInitialUrls(lines.join('\n'));
      setInputUrl('');
      setIsBatchOpen(true);
      return;
    }

    const meta = await inspectUrl(raw);
    if (meta?.is_playlist) {
      setIsPlaylistOpen(true);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const trimmed = text.trim();
        const lines = trimmed
          .split(/[\r\n\s]+/)
          .map((u) => u.trim())
          .filter((u) => u.startsWith('http://') || u.startsWith('https://'));
        if (lines.length > 1) {
          setBatchInitialUrls(lines.join('\n'));
          setIsBatchOpen(true);
        } else {
          setInputUrl(trimmed);
          const meta = await inspectUrl(trimmed);
          if (meta?.is_playlist) {
            setIsPlaylistOpen(true);
          }
        }
      }
    } catch {
      // Ignored
    }
  };

  // Filter downloads
  const filteredDownloads = downloads.filter((d) => {
    if (statusFilter === 'active') {
      return d.status === 'downloading' || d.status === 'queued' || d.status === 'post_processing';
    }
    if (statusFilter === 'completed') {
      return d.status === 'completed';
    }
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto w-full">
      {/* Hero URL Input Section */}
      <div className="space-y-3">
        <form onSubmit={handleInspect} className="relative">
          <div className="flex items-center bg-neutral-900 border border-white/10 rounded-2xl p-2 shadow-2xl focus-within:border-indigo-500/60 transition-all">
            <div className="pl-3 pr-2 text-neutral-400">
              <Link className="w-5 h-5 text-indigo-400" />
            </div>

            <input
              type="text"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="Paste media or playlist link (YouTube, Vimeo, Twitch, TikTok, Twitter...)"
              className="flex-1 bg-transparent text-sm text-white placeholder-neutral-400 focus:outline-none px-2"
            />

            <div className="flex items-center space-x-1.5 shrink-0 pr-1">
              <button
                type="button"
                onClick={handlePaste}
                className="px-2.5 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium flex items-center space-x-1.5 transition-colors border border-white/5"
                title="Paste from clipboard"
              >
                <Clipboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Paste</span>
              </button>

              <button
                type="button"
                onClick={() => setIsBatchOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium flex items-center space-x-1.5 transition-colors border border-white/5"
                title="Import multiple links"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Batch</span>
              </button>

              <button
                type="submit"
                disabled={isInspecting || !inputUrl.trim()}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-lg shadow-indigo-600/30"
              >
                {isInspecting ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <span>Inspect</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Error notification if inspection fails */}
        {inspectError && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center space-x-2.5 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <div className="truncate flex-1">{inspectError}</div>
            <button
              onClick={clearInspected}
              className="text-xs text-rose-400 hover:text-white px-2"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Format & Quality Inspector Modal/Card */}
      {currentMetadata && (
        <FormatInspector
          metadata={currentMetadata}
          onClose={() => {
            clearInspected();
            setInputUrl('');
          }}
          onOpenPlaylist={() => setIsPlaylistOpen(true)}
        />
      )}

      {/* Active & Queued Downloads List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-white/5 pb-3">
          <div className="flex items-center space-x-3">
            <h3 className="text-sm font-semibold text-white">Downloads Queue</h3>
            <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-[11px] font-mono text-neutral-400">
              {downloads.length} total
            </span>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center space-x-1 bg-neutral-900 border border-white/5 rounded-lg p-0.5 text-xs">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                statusFilter === 'all'
                  ? 'bg-neutral-800 text-white font-medium shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                statusFilter === 'active'
                  ? 'bg-neutral-800 text-white font-medium shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setStatusFilter('completed')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                statusFilter === 'completed'
                  ? 'bg-neutral-800 text-white font-medium shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Completed
            </button>
          </div>
        </div>

        {/* Download Items List */}
        {filteredDownloads.length === 0 ? (
          <div className="py-14 text-center rounded-2xl border border-dashed border-white/10 bg-neutral-900/30">
            <div className="w-12 h-12 rounded-2xl bg-neutral-800/60 border border-white/5 flex items-center justify-center mx-auto mb-3 text-neutral-400">
              <Link className="w-6 h-6 text-neutral-400" />
            </div>
            <h4 className="text-xs font-semibold text-neutral-300">No downloads in queue</h4>
            <p className="text-[11px] text-neutral-400 mt-1 max-w-sm mx-auto">
              Paste any media link above or copy a video URL to your clipboard to start downloading.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDownloads.map((item) => (
              <DownloadCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>

      {/* Playlist Dialog */}
      {currentMetadata && (
        <PlaylistDialog
          metadata={currentMetadata}
          isOpen={isPlaylistOpen}
          onClose={() => setIsPlaylistOpen(false)}
        />
      )}

      {/* Batch Import Dialog */}
      <BatchImportDialog
        isOpen={isBatchOpen}
        initialText={batchInitialUrls}
        onClose={() => {
          setIsBatchOpen(false);
          setBatchInitialUrls('');
        }}
      />
    </div>
  );
};
