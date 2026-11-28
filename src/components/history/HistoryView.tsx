import React, { useState } from 'react';
import {
  History as HistoryIcon,
  Terminal,
  Trash2,
  Copy,
  Check,
  Search,
  FolderOpen,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Clock,
  HardDrive,
  Filter,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { DownloadItem } from '../../types';

export const HistoryView: React.FC = () => {
  const {
    downloads,
    logs,
    clearHistory,
    clearTerminalLogs,
    removeDownload,
    retryDownload,
    revealFile,
    openFile,
  } = useVelaStore();

  const [activeTab, setActiveTab] = useState<'downloads' | 'logs'>('downloads');
  const [search, setSearch] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState<'all' | 'info' | 'warn' | 'error'>('all');
  const [copied, setCopied] = useState(false);

  // Past downloads (completed, failed, cancelled)
  const historyItems = downloads.filter(
    (d) => d.status === 'completed' || d.status === 'failed' || d.status === 'cancelled'
  );

  const filteredHistory = historyItems.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.uploader?.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q)
    );
  });

  const filteredLogs = logs.filter((log) => {
    if (logLevelFilter !== 'all' && log.level !== logLevelFilter) return false;
    if (search.trim()) {
      return log.message.toLowerCase().includes(search.toLowerCase());
    }
    return true;
  });

  const handleCopyLogs = () => {
    const text = filteredLogs
      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-6xl mx-auto w-full">
      {/* Title & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">History & Logs</h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            Audit past downloads and inspect raw yt-dlp console logs.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center p-1 bg-neutral-900 border border-white/10 rounded-xl text-xs">
            <button
              onClick={() => setActiveTab('downloads')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'downloads'
                  ? 'bg-indigo-600 text-white font-medium shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <HistoryIcon className="w-3.5 h-3.5" />
              <span>Downloads ({historyItems.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('logs')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'logs'
                  ? 'bg-indigo-600 text-white font-medium shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Console Logs ({logs.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Toolbar: Search, Filters, Clear */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeTab === 'downloads' ? 'Search past downloads...' : 'Filter logs...'}
              className="bg-neutral-900 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-indigo-500 w-52"
            />
          </div>

          {activeTab === 'logs' && (
            <div className="flex items-center p-0.5 bg-neutral-900 border border-white/10 rounded-lg text-xs">
              <button
                onClick={() => setLogLevelFilter('all')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  logLevelFilter === 'all' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setLogLevelFilter('info')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  logLevelFilter === 'info' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                }`}
              >
                Info
              </button>
              <button
                onClick={() => setLogLevelFilter('warn')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  logLevelFilter === 'warn' ? 'bg-neutral-800 text-amber-300' : 'text-neutral-400 hover:text-white'
                }`}
              >
                Warnings
              </button>
              <button
                onClick={() => setLogLevelFilter('error')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  logLevelFilter === 'error' ? 'bg-neutral-800 text-rose-400' : 'text-neutral-400 hover:text-white'
                }`}
              >
                Errors
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2">
          {activeTab === 'logs' ? (
            <>
              <button
                onClick={handleCopyLogs}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium border border-white/5 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Logs'}</span>
              </button>
              <button
                onClick={clearTerminalLogs}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-rose-400 text-xs font-medium border border-white/5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Logs</span>
              </button>
            </>
          ) : (
            <button
              onClick={clearHistory}
              disabled={historyItems.length === 0}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 text-neutral-300 hover:text-rose-400 text-xs font-medium border border-white/5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Pane */}
      {activeTab === 'downloads' ? (
        filteredHistory.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-dashed border-white/10 bg-neutral-900/30">
            <HistoryIcon className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
            <h4 className="text-xs font-semibold text-neutral-300">No past downloads recorded</h4>
            <p className="text-[11px] text-neutral-400 mt-1">
              Completed and stopped downloads will be listed here.
            </p>
          </div>
        ) : (
          <div className="bg-neutral-900/60 border border-white/5 rounded-2xl overflow-hidden divide-y divide-white/5">
            {filteredHistory.map((item) => (
              <div
                key={item.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-white/5 transition-colors group"
              >
                <div className="flex items-center space-x-3 truncate min-w-0">
                  <div className="shrink-0">
                    {item.status === 'completed' && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                    {item.status === 'failed' && <AlertCircle className="w-5 h-5 text-rose-400" />}
                    {item.status === 'cancelled' && <XCircle className="w-5 h-5 text-neutral-400" />}
                  </div>

                  <div className="truncate min-w-0">
                    <h4 className="text-xs font-semibold text-white truncate group-hover:text-indigo-400 transition-colors">
                      {item.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-400 mt-0.5">
                      {item.uploader && <span>{item.uploader}</span>}
                      <span className="font-mono uppercase text-[10px] px-1 py-0.2 rounded bg-neutral-800">
                        {item.ext}
                      </span>
                      <span>{formatBytes(item.downloaded_bytes)}</span>
                      <span>
                        {new Date(item.completed_at || item.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  {item.file_path && item.status === 'completed' && (
                    <>
                      <button
                        onClick={() => openFile(item.file_path!)}
                        className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                        title="Open File"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        onClick={() => revealFile(item.file_path!)}
                        className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                        title="Reveal in Explorer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  {item.status === 'failed' && (
                    <button
                      onClick={() => retryDownload(item.id)}
                      className="px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center space-x-1 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  )}

                  <button
                    onClick={() => removeDownload(item.id)}
                    className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 transition-colors"
                    title="Remove from History"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Logs Viewer */
        <div className="bg-neutral-950/80 border border-white/10 rounded-2xl p-4 font-mono text-xs max-h-[600px] overflow-y-auto space-y-1 select-text shadow-inner">
          {filteredLogs.length === 0 ? (
            <div className="text-neutral-400 italic py-8 text-center">No logs match your filter criteria.</div>
          ) : (
            filteredLogs.map((log, index) => {
              let color = 'text-neutral-300';
              if (log.level === 'warn') color = 'text-amber-300';
              if (log.level === 'error') color = 'text-rose-400 font-semibold';
              if (log.message.startsWith('$')) color = 'text-indigo-400 font-bold';

              return (
                <div key={index} className="flex items-start space-x-2 leading-relaxed">
                  <span className="text-[10px] text-neutral-400 shrink-0 select-none">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="text-[10px] uppercase font-bold shrink-0 text-neutral-400">
                    [{log.level}]
                  </span>
                  <span className={`break-all ${color}`}>{log.message}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
