import React, { useState } from 'react';
import { X, UploadCloud, FileText, Check } from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { DownloadOptions } from '../../types';

interface BatchImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BatchImportDialog: React.FC<BatchImportDialogProps> = ({
  isOpen,
  onClose,
}) => {
  const { addDownload, profiles, selectedProfileId } = useVelaStore();
  const currentProfile = profiles.find((p) => p.id === selectedProfileId);

  const [textInput, setTextInput] = useState('');
  const [queuedCount, setQueuedCount] = useState<number | null>(null);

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

    const baseOpts: DownloadOptions = currentProfile?.options || {
      mode: 'video_audio',
      quality: 'best',
      container: 'mp4',
      embed_thumbnail: true,
      embed_metadata: true,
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
