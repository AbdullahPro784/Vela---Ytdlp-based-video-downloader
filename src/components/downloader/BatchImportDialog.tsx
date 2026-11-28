import React, { useState } from 'react';
import { X, UploadCloud, FileText, Check } from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { DownloadOptions } from '../../types';

interface BatchImportDialogProps {
  isOpen: boolean;
  initialText?: string;
  onClose: () => void;
}

export const BatchImportDialog: React.FC<BatchImportDialogProps> = ({
  isOpen,
  initialText,
  onClose,
}) => {
  const { addDownload, profiles, selectedProfileId, settings } = useVelaStore();
  const currentProfile = profiles.find((p) => p.id === selectedProfileId);

  const [textInput, setTextInput] = useState(initialText || '');
  const [queuedCount, setQueuedCount] = useState<number | null>(null);

  React.useEffect(() => {
    if (isOpen && initialText) {
      setTextInput(initialText);
    }
  }, [isOpen, initialText]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
          setTextInput((prev) => (prev ? `${prev}\n${content}` : content));
        }
      };
      reader.readAsText(file);
    }
  };

  const handleQueueBatch = () => {
    const urls = textInput
      .split('\n')
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http://') || u.startsWith('https://'));

    if (urls.length === 0) return;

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

    urls.forEach((url) => {
      addDownload(url, url, baseOpts);
    });

    setQueuedCount(urls.length);
    setTimeout(() => {
      setQueuedCount(null);
      setTextInput('');
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between bg-neutral-950/40">
          <div className="flex items-center space-x-2">
            <UploadCloud className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-white">Batch Import URLs</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          <p className="text-xs text-neutral-400">
            Paste multiple URLs (one per line) or upload a text file. Each link will be queued using your active configuration preset.
          </p>

          <textarea
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=...&#10;https://www.youtube.com/watch?v=...&#10;https://vimeo.com/..."
            rows={7}
            className="w-full bg-neutral-950 border border-white/10 rounded-xl p-3 text-xs font-mono text-neutral-200 placeholder-neutral-400 focus:outline-none focus:border-indigo-500"
          />

          {/* Import .txt button */}
          <div className="flex items-center justify-between">
            <label className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium cursor-pointer transition-colors border border-white/5">
              <FileText className="w-3.5 h-3.5 text-indigo-400" />
              <span>Import .txt File</span>
              <input
                type="file"
                accept=".txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <span className="text-[11px] font-mono text-neutral-400">
              {textInput.split('\n').filter((l) => l.trim().startsWith('http')).length} valid links
            </span>
          </div>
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
            onClick={handleQueueBatch}
            disabled={!textInput.trim() || queuedCount !== null}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs shadow-lg shadow-indigo-600/30 transition-all"
          >
            {queuedCount ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                <span>Queued {queuedCount} downloads!</span>
              </>
            ) : (
              <span>Queue All Links</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
