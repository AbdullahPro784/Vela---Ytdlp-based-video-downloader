import React, { useState, useRef, useEffect } from 'react';
import {
  Terminal as TerminalIcon,
  X,
  Play,
  Trash2,
  Copy,
  Check,
  ChevronDown,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';

export const EmbeddedTerminal: React.FC = () => {
  const {
    isTerminalOpen,
    setTerminalOpen,
    logs,
    clearTerminalLogs,
    runTerminalCommand,
    binaryStatus,
  } = useVelaStore();

  const [cmdInput, setCmdInput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isTerminalOpen) {
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isTerminalOpen]);

  if (!isTerminalOpen) return null;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmdInput.trim() || isRunning) return;

    const command = cmdInput.trim();
    setIsRunning(true);
    setCmdInput('');

    useVelaStore.getState().appendLog({
      level: 'info',
      message: `$ yt-dlp ${command}`,
      timestamp: new Date().toISOString(),
    });

    try {
      await runTerminalCommand(command);
    } catch (err: unknown) {
      useVelaStore.getState().appendLog({
        level: 'error',
        message: `Command error: ${String(err)}`,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopyLogs = () => {
    const text = logs.map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="border-t border-white/10 bg-neutral-950/95 backdrop-blur-xl h-64 flex flex-col z-20 shrink-0 shadow-2xl">
      {/* Terminal Title Bar */}
      <div className="h-9 px-4 border-b border-white/5 flex items-center justify-between text-xs select-none bg-neutral-900/60">
        <div className="flex items-center space-x-2">
          <TerminalIcon className="w-3.5 h-3.5 text-indigo-400" />
          <span className="font-semibold text-neutral-200">Embedded yt-dlp Terminal</span>
          <span className="text-[10px] text-neutral-400 font-mono">
            ({binaryStatus?.ytdlp_version ? `v${binaryStatus.ytdlp_version}` : 'Ready'})
          </span>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleCopyLogs}
            className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors flex items-center space-x-1"
            title="Copy Console Output"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={clearTerminalLogs}
            className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 transition-colors"
            title="Clear Output"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTerminalOpen(false)}
            className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
            title="Close Terminal (Ctrl+T)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Output Log Area */}
      <div className="flex-1 p-3 font-mono text-xs overflow-y-auto space-y-1 select-text">
        {logs.length === 0 ? (
          <div className="text-neutral-400 italic">No output yet. Enter a yt-dlp command below...</div>
        ) : (
          logs.map((log, index) => {
            let textColor = 'text-neutral-300';
            if (log.level === 'warn') textColor = 'text-amber-300';
            if (log.level === 'error') textColor = 'text-rose-400 font-semibold';
            if (log.message.startsWith('$')) textColor = 'text-indigo-400 font-bold';

            return (
              <div key={index} className="flex items-start space-x-2 leading-relaxed">
                <span className="text-[10px] text-neutral-400 select-none shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
                <span className={`break-all ${textColor}`}>{log.message}</span>
              </div>
            );
          })
        )}
        <div ref={logsEndRef} />
      </div>

      {/* Input bar */}
      <form onSubmit={handleRun} className="h-10 border-t border-white/5 flex items-center px-3 space-x-2 bg-neutral-900/40">
        <span className="text-indigo-400 font-mono text-xs font-bold">$ yt-dlp</span>
        <input
          type="text"
          value={cmdInput}
          onChange={(e) => setCmdInput(e.target.value)}
          placeholder="e.g. -F https://youtube.com/watch?v=... or --version"
          disabled={isRunning}
          className="flex-1 bg-transparent text-xs font-mono text-white placeholder-neutral-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isRunning || !cmdInput.trim()}
          className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-xs flex items-center space-x-1.5 transition-colors"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>{isRunning ? 'Running...' : 'Run'}</span>
        </button>
      </form>
    </div>
  );
};
