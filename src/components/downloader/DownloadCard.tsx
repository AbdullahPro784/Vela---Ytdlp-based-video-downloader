import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  X,
  Trash2,
  FolderOpen,
  FileCheck,
  AlertCircle,
  Clock,
  Zap,
  HardDrive,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { DownloadItem } from '../../types';
import { useVelaStore } from '../../store/useVelaStore';

interface DownloadCardProps {
  item: DownloadItem;
}

export const DownloadCard: React.FC<DownloadCardProps> = ({ item }) => {
  const {
    pauseDownload,
    resumeDownload,
    cancelDownload,
    retryDownload,
    removeDownload,
    revealFile,
    openFile,
    logs,
  } = useVelaStore();

  const [showLogModal, setShowLogModal] = useState(false);
  const itemLogs = logs.filter((l) => l.download_id === item.id);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  const getStatusBadge = () => {
    switch (item.status) {
      case 'downloading':
        return (
          <span className="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            <span>Downloading</span>
          </span>
        );
      case 'post_processing':
        return (
          <span className="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-semibold">
            <Zap className="w-3 h-3 animate-spin text-amber-400" />
            <span>Post-Processing</span>
          </span>
        );
      case 'completed':
        return (
          <span className="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold">
            <FileCheck className="w-3 h-3 text-emerald-400" />
            <span>Completed</span>
          </span>
        );
      case 'paused':
        return (
          <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-400 border border-white/5 text-[10px] font-semibold">
            Paused
          </span>
        );
      case 'failed':
        return (
          <span className="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[10px] font-semibold">
            <AlertCircle className="w-3 h-3 text-rose-400" />
            <span>Failed</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2 py-0.5 rounded-full bg-neutral-800/80 text-neutral-400 border border-white/5 text-[10px]">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 border border-white/5 text-[10px]">
            Queued
          </span>
        );
    }
  };

  return (
    <div className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 hover:border-white/10 transition-all space-y-3 group shadow-sm">
      {/* Top Row: Thumbnail + Title + Status */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start space-x-3 min-w-0">
          {item.thumbnail ? (
            <img
              src={item.thumbnail}
              alt=""
              className="w-16 h-10 object-cover rounded-lg bg-neutral-950 border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-16 h-10 bg-neutral-800 rounded-lg flex items-center justify-center shrink-0 border border-white/5">
              <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold">
                {item.ext}
              </span>
            </div>
          )}

          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-white truncate group-hover:text-indigo-300 transition-colors" title={item.title}>
              {item.title}
            </h4>
            <div className="flex items-center space-x-2 text-[11px] text-neutral-400 mt-0.5">
              {item.uploader && <span className="truncate">{item.uploader}</span>}
              <span className="font-mono uppercase text-[10px] px-1 py-0.2 rounded bg-neutral-800 border border-white/5">
                {item.ext}
              </span>
              {item.options.quality && (
                <span className="font-mono text-[10px] text-neutral-400">
                  {item.options.quality}p
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {getStatusBadge()}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="h-1.5 w-full bg-neutral-950 rounded-full overflow-hidden border border-white/5 relative">
          <div
            className={`h-full transition-all duration-300 rounded-full ${
              item.status === 'completed'
                ? 'bg-emerald-500'
                : item.status === 'failed'
                ? 'bg-rose-500'
                : item.status === 'post_processing'
                ? 'bg-amber-500 animate-pulse'
                : 'bg-gradient-to-r from-indigo-500 to-cyan-400'
            }`}
            style={{ width: `${Math.min(item.progress, 100)}%` }}
          />
        </div>

        {/* Stats Row */}
        <div className="flex items-center justify-between text-[11px] text-neutral-400 font-mono">
          <div className="flex items-center space-x-3">
            <span>{item.progress.toFixed(1)}%</span>
            {item.speed && (
              <span className="text-indigo-400 font-semibold">{item.speed}</span>
            )}
            {item.eta && (
              <span className="flex items-center space-x-1 text-neutral-400">
                <Clock className="w-3 h-3" />
                <span>{item.eta}</span>
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <span>
              {formatBytes(item.downloaded_bytes)}
              {item.total_bytes ? ` / ${formatBytes(item.total_bytes)}` : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Error message if failed */}
      {item.error && (
        <div className="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-lg space-y-1">
          <div className="break-words whitespace-pre-wrap leading-relaxed">{item.error}</div>
          {item.error.toLowerCase().includes('not a bot') && (
            <div className="text-[10px] text-amber-300/90 pt-0.5">
              Tip: Select Firefox cookies or import a cookies.txt file under Extra Enhancements or Settings → Network &amp; Auth.
            </div>
          )}
        </div>
      )}

      {/* Action Controls Bar */}
      <div className="flex items-center justify-between pt-1 border-t border-white/5 text-xs">
        <div className="flex items-center space-x-2">
          {item.file_path && item.status === 'completed' && (
            <>
              <button
                onClick={() => openFile(item.file_path!)}
                className="flex items-center space-x-1 px-2.5 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors"
                title="Open File"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Open</span>
              </button>
              <button
                onClick={() => revealFile(item.file_path!)}
                className="flex items-center space-x-1 px-2.5 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors"
                title="Reveal in File Explorer"
              >
                <FolderOpen className="w-3 h-3" />
                <span>Folder</span>
              </button>
            </>
          )}

          {item.status === 'downloading' && (
            <button
              onClick={() => pauseDownload(item.id)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors"
              title="Pause Download"
            >
              <Pause className="w-3 h-3" />
              <span>Pause</span>
            </button>
          )}

          {item.status === 'paused' && (
            <button
              onClick={() => resumeDownload(item.id)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
              title="Resume Download"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Resume</span>
            </button>
          )}

          {item.status === 'failed' && (
            <button
              onClick={() => retryDownload(item.id)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
              title="Retry Download"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          )}

          {(item.status === 'downloading' || item.status === 'queued') && (
            <button
              onClick={() => cancelDownload(item.id)}
              className="px-2 py-1 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 transition-colors"
              title="Cancel Download"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center space-x-1">
          <button
            onClick={() => setShowLogModal(true)}
            className="flex items-center space-x-1 px-2 py-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-indigo-400 transition-colors text-[11px]"
            title="View Live Log"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Log</span>
          </button>
          <button
            onClick={() => removeDownload(item.id)}
            className="p-1.5 rounded hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 transition-colors"
            title="Remove from List"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Item Log Modal */}
      {showLogModal && (
        <div
          onClick={() => setShowLogModal(false)}
          className="fixed inset-0 bg-neutral-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[75vh] overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-white/5 flex items-center justify-between bg-neutral-950/50">
              <div className="min-w-0 pr-4">
                <h3 className="text-xs font-semibold text-white truncate">Live Download Log — {item.title}</h3>
                <p className="text-[10px] text-neutral-400 font-mono truncate mt-0.5">{item.url}</p>
              </div>
              <button
                onClick={() => setShowLogModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 font-mono text-[11px] space-y-1 bg-neutral-950/70 select-text">
              {itemLogs.length === 0 ? (
                <div className="text-neutral-400 italic py-6 text-center">No console output recorded for this item yet.</div>
              ) : (
                [...itemLogs].reverse().map((l, idx) => (
                  <div key={idx} className="flex items-start space-x-2 leading-relaxed">
                    <span className="text-[10px] text-neutral-500 shrink-0">
                      {new Date(l.timestamp).toLocaleTimeString()}
                    </span>
                    <span
                      className={`break-all ${
                        l.level === 'error'
                          ? 'text-rose-400 font-semibold'
                          : l.level === 'warn'
                          ? 'text-amber-300'
                          : l.message.startsWith('$')
                          ? 'text-indigo-400 font-semibold'
                          : 'text-neutral-300'
                      }`}
                    >
                      {l.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
