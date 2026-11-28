import React, { useRef, useState, useEffect } from 'react';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  RotateCcw,
  RotateCw,
  FolderOpen,
  Music,
} from 'lucide-react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { DownloadItem } from '../../types';
import { useVelaStore } from '../../store/useVelaStore';
import { isTauri } from '../../lib/tauri';

interface MediaPlayerModalProps {
  item: DownloadItem;
  isOpen: boolean;
  onClose: () => void;
}

export const MediaPlayerModal: React.FC<MediaPlayerModalProps> = ({
  item,
  isOpen,
  onClose,
}) => {
  const { revealFile, openFile } = useVelaStore();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const isAudio = item.options.mode === 'audio_only' || ['mp3', 'm4a', 'flac', 'opus', 'wav'].includes(item.ext.toLowerCase());

  const mediaSrc = item.file_path
    ? isTauri()
      ? convertFileSrc(item.file_path)
      : item.file_path
    : '';

  useEffect(() => {
    setMediaError(null);
    if (isOpen) {
      setIsPlaying(true);
      videoRef.current?.play().catch(() => setIsPlaying(false));
    } else {
      setIsPlaying(false);
    }
  }, [isOpen, item.file_path]);

  if (!isOpen) return null;

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleFullScreen = () => {
    videoRef.current?.requestFullscreen?.();
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/90 backdrop-blur-xl z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-4xl bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/5 flex items-center justify-between bg-neutral-950/60">
          <div className="flex items-center space-x-3 min-w-0">
            <span className="font-mono text-xs uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400 font-semibold border border-indigo-500/30">
              {item.ext}
            </span>
            <h3 className="text-sm font-semibold text-white truncate max-w-md">
              {item.title}
            </h3>
          </div>

          <div className="flex items-center space-x-2">
            {item.file_path && (
              <>
                <button
                  onClick={() => revealFile(item.file_path!)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                  title="Reveal in Explorer"
                >
                  <FolderOpen className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openFile(item.file_path!)}
                  className="px-2.5 py-1 rounded-lg text-xs bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors"
                  title="Open in System Player (e.g. VLC)"
                >
                  External Player
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Player Media Container */}
        <div className="relative bg-black flex items-center justify-center min-h-[380px] max-h-[520px] overflow-hidden">
          {mediaError || !mediaSrc ? (
            <div className="flex flex-col items-center justify-center p-8 text-center space-y-3 max-w-md">
              <p className="text-xs text-neutral-300">
                {mediaError || 'Media file path not found for embedded playback.'}
              </p>
              {item.file_path && (
                <button
                  onClick={() => openFile(item.file_path!)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                >
                  Open in External Player
                </button>
              )}
            </div>
          ) : isAudio ? (
            <div className="flex flex-col items-center justify-center p-8 space-y-4">
              <div className="w-32 h-32 rounded-2xl bg-neutral-900 border border-white/10 flex items-center justify-center shadow-2xl shadow-indigo-500/10">
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt=""
                    className="w-full h-full object-cover rounded-2xl"
                  />
                ) : (
                  <Music className="w-12 h-12 text-indigo-400" />
                )}
              </div>
              <div className="text-center">
                <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                <p className="text-xs text-neutral-400 mt-1">{item.uploader || 'Audio Track'}</p>
              </div>
              <audio
                ref={videoRef as unknown as React.RefObject<HTMLAudioElement>}
                src={mediaSrc}
                onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
                onLoadedMetadata={() => setDuration(videoRef.current?.duration || item.duration || 0)}
                onEnded={() => setIsPlaying(false)}
                onError={() => setMediaError('Built-in WebView player cannot decode this audio format. Try External Player.')}
              />
            </div>
          ) : (
            <video
              ref={videoRef}
              src={mediaSrc}
              poster={item.thumbnail}
              className="w-full h-full max-h-[500px] object-contain"
              onClick={togglePlay}
              onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
              onLoadedMetadata={() => setDuration(videoRef.current?.duration || item.duration || 0)}
              onEnded={() => setIsPlaying(false)}
              onError={() => setMediaError('Built-in WebView player cannot decode this video codec/container (e.g., MKV/AV1). Try External Player.')}
            />
          )}
        </div>

        {/* Custom Player Controls Bar */}
        <div className="px-5 py-4 border-t border-white/5 bg-neutral-950/80 space-y-3">
          {/* Timeline Scrubber */}
          <div className="flex items-center space-x-3 text-xs font-mono text-neutral-400">
            <span>{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              className="flex-1 h-1.5 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-indigo-500"
            />
            <span>{formatTime(duration)}</span>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime -= 10;
                }}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white transition-colors"
                title="Rewind 10s"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                onClick={togglePlay}
                className="p-2.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-md shadow-indigo-600/30"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              </button>

              <button
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime += 10;
                }}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white transition-colors"
                title="Fast Forward 10s"
              >
                <RotateCw className="w-4 h-4" />
              </button>

              {/* Volume */}
              <div className="flex items-center space-x-1.5 pl-3">
                <button
                  onClick={() => {
                    if (videoRef.current) {
                      videoRef.current.muted = !isMuted;
                      setIsMuted(!isMuted);
                    }
                  }}
                  className="text-neutral-400 hover:text-white transition-colors"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setVolume(v);
                    if (videoRef.current) {
                      videoRef.current.volume = v;
                      setIsMuted(false);
                    }
                  }}
                  className="w-16 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-indigo-500"
                />
              </div>
            </div>

            {/* Playback rate & fullscreen */}
            <div className="flex items-center space-x-3">
              <select
                value={playbackRate}
                onChange={(e) => {
                  const r = parseFloat(e.target.value);
                  setPlaybackRate(r);
                  if (videoRef.current) videoRef.current.playbackRate = r;
                }}
                className="bg-neutral-900 border border-white/10 rounded-md px-2 py-1 text-xs text-neutral-300 font-mono"
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>

              {!isAudio && (
                <button
                  onClick={handleFullScreen}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-white transition-colors"
                  title="Fullscreen"
                >
                  <Maximize className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
