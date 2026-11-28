import React, { useState } from 'react';
import {
  FolderOpen,
  Search,
  LayoutGrid,
  List,
  Film,
  Music,
  Play,
  Trash2,
  ExternalLink,
  Clock,
  HardDrive,
  Calendar,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { DownloadItem } from '../../types';
import { MediaPlayerModal } from './MediaPlayerModal';

export const LibraryView: React.FC = () => {
  const { downloads, revealFile, openFile, removeDownload } = useVelaStore();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filterType, setFilterType] = useState<'all' | 'video' | 'audio'>('all');
  const [search, setSearch] = useState('');
  const [activeMediaItem, setActiveMediaItem] = useState<DownloadItem | null>(null);

  // Completed downloads with valid files
  const completedItems = downloads.filter((d) => d.status === 'completed');

  const filtered = completedItems.filter((item) => {
    const isAudio = item.options.mode === 'audio_only' || ['mp3', 'm4a', 'flac', 'opus', 'wav'].includes(item.ext.toLowerCase());
    if (filterType === 'video' && isAudio) return false;
    if (filterType === 'audio' && !isAudio) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.uploader?.toLowerCase().includes(q) ||
        item.ext.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  const formatDuration = (sec?: number) => {
    if (!sec) return '';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-6xl mx-auto w-full">
      {/* Title & Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Media Library</h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            Browse, manage, and play your downloaded videos and audio offline.
          </p>
        </div>

        {/* Controls: Search, Filter, Layout */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search library..."
              className="bg-neutral-900 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-indigo-500 w-44"
            />
          </div>

          {/* Type filter */}
          <div className="flex items-center p-0.5 bg-neutral-900 border border-white/10 rounded-lg text-xs">
            <button
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterType === 'all' ? 'bg-neutral-800 text-white font-medium' : 'text-neutral-400 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterType('video')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterType === 'video' ? 'bg-neutral-800 text-white font-medium' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Videos
            </button>
            <button
              onClick={() => setFilterType('audio')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterType === 'audio' ? 'bg-neutral-800 text-white font-medium' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Audio
            </button>
          </div>

          {/* Grid / List switch */}
          <div className="flex items-center p-0.5 bg-neutral-900 border border-white/10 rounded-lg text-xs">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'list' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
              }`}
              title="List View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Media Cards Grid or List */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-white/10 bg-neutral-900/30">
          <div className="w-12 h-12 rounded-2xl bg-neutral-800/60 border border-white/5 flex items-center justify-center mx-auto mb-3 text-neutral-400">
            <FolderOpen className="w-6 h-6 text-neutral-400" />
          </div>
          <h4 className="text-xs font-semibold text-neutral-300">No media found</h4>
          <p className="text-[11px] text-neutral-400 mt-1">
            Downloaded media items will appear here automatically with offline instant playback.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const isAudio = item.options.mode === 'audio_only' || ['mp3', 'm4a', 'flac', 'opus', 'wav'].includes(item.ext.toLowerCase());
            return (
              <div
                key={item.id}
                className="bg-neutral-900/70 border border-white/5 hover:border-white/15 rounded-2xl overflow-hidden group transition-all shadow-md flex flex-col"
              >
                {/* Thumbnail container */}
                <div
                  onClick={() => setActiveMediaItem(item)}
                  className="relative aspect-video bg-neutral-950 cursor-pointer overflow-hidden group/thumb"
                >
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-neutral-950">
                      {isAudio ? <Music className="w-10 h-10 text-indigo-400" /> : <Film className="w-10 h-10 text-neutral-400" />}
                    </div>
                  )}

                  {/* Play overlay on hover */}
                  <div className="absolute inset-0 bg-neutral-950/40 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/50 transform scale-90 group-hover/thumb:scale-100 transition-transform">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>

                  {/* Duration badge */}
                  {item.duration && (
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[10px] font-mono text-white">
                      {formatDuration(item.duration)}
                    </span>
                  )}

                  {/* Extension badge */}
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[9px] font-mono uppercase text-indigo-300 font-semibold border border-white/10">
                    {item.ext}
                  </span>
                </div>

                {/* Info & Footer */}
                <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <h4
                      onClick={() => setActiveMediaItem(item)}
                      className="text-xs font-semibold text-white truncate cursor-pointer hover:text-indigo-400 transition-colors"
                      title={item.title}
                    >
                      {item.title}
                    </h4>
                    <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                      {item.uploader || 'Local Media'}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-neutral-400">
                    <span className="font-mono text-[10px]">
                      {formatBytes(item.downloaded_bytes)}
                    </span>

                    <div className="flex items-center space-x-1">
                      {item.file_path && (
                        <button
                          onClick={() => revealFile(item.file_path!)}
                          className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                          title="Reveal in File Explorer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => removeDownload(item.id)}
                        className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 transition-colors"
                        title="Delete from list"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="bg-neutral-900/60 border border-white/5 rounded-2xl overflow-hidden divide-y divide-white/5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-3.5 flex items-center justify-between gap-4 hover:bg-white/5 transition-colors group"
            >
              <div
                onClick={() => setActiveMediaItem(item)}
                className="flex items-center space-x-3 truncate cursor-pointer min-w-0"
              >
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt=""
                    className="w-14 h-9 object-cover rounded-lg bg-neutral-950 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-9 bg-neutral-950 rounded-lg flex items-center justify-center shrink-0">
                    <Film className="w-4 h-4 text-neutral-400" />
                  </div>
                )}
                <div className="truncate">
                  <h4 className="text-xs font-semibold text-white truncate group-hover:text-indigo-400 transition-colors">
                    {item.title}
                  </h4>
                  <div className="flex items-center space-x-3 text-[11px] text-neutral-400 mt-0.5">
                    {item.uploader && <span className="truncate">{item.uploader}</span>}
                    <span className="font-mono text-[10px] uppercase">{item.ext}</span>
                    {item.duration && <span>{formatDuration(item.duration)}</span>}
                    <span>{formatBytes(item.downloaded_bytes)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                <button
                  onClick={() => setActiveMediaItem(item)}
                  className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center space-x-1 transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Play</span>
                </button>
                {item.file_path && (
                  <button
                    onClick={() => revealFile(item.file_path!)}
                    className="p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                    title="Reveal in Explorer"
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => removeDownload(item.id)}
                  className="p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 transition-colors"
                  title="Remove from Library"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Embedded Media Player Modal */}
      {activeMediaItem && (
        <MediaPlayerModal
          item={activeMediaItem}
          isOpen={!!activeMediaItem}
          onClose={() => setActiveMediaItem(null)}
        />
      )}
    </div>
  );
};
