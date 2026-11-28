import React, { useState } from 'react';
import { X, Rss, Layers, Folder, Clock, Check } from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { Subscription } from '../../types';

interface AddSubscriptionDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddSubscriptionDialog: React.FC<AddSubscriptionDialogProps> = ({
  isOpen,
  onClose,
}) => {
  const { saveSubscription, profiles, settings } = useVelaStore();

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [profileId, setProfileId] = useState(profiles[0]?.id || 'default-video');
  const [targetFolder, setTargetFolder] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(360); // 6 hours

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    const subName = name.trim() || url.trim().replace(/^https?:\/\/(www\.)?youtube\.com\/@?/, '');
    const newSub: Subscription = {
      id: `sub-${Date.now()}`,
      name: subName,
      url: url.trim(),
      profile_id: profileId,
      target_folder: targetFolder.trim() ? targetFolder.trim() : undefined,
      check_interval_minutes: intervalMinutes,
      downloaded_count: 0,
      is_active: true,
      created_at: new Date().toISOString(),
    };

    saveSubscription(newSub);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between bg-neutral-950/40">
          <div className="flex items-center space-x-2">
            <Rss className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Add Channel / Playlist Watcher</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-300">Channel or Playlist URL *</label>
            <input
              type="text"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/@Veritasium or playlist link"
              className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-300">Display Name (Optional)</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Veritasium Tech Feed"
              className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-300">Download Preset Profile</label>
            <select
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-300">Target Folder</label>
            <input
              type="text"
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              placeholder={`Defaults to ${settings.default_download_dir}`}
              className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-300">Check Frequency</label>
            <select
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(parseInt(e.target.value, 10))}
              className="w-full bg-neutral-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
            >
              <option value={60}>Every 1 Hour</option>
              <option value={180}>Every 3 Hours</option>
              <option value={360}>Every 6 Hours (Recommended)</option>
              <option value={720}>Every 12 Hours</option>
              <option value={1440}>Every 24 Hours</option>
            </select>
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-white/5 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-neutral-400 hover:text-white text-xs font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!url.trim()}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs shadow-lg shadow-indigo-600/30 transition-all"
            >
              Create Watcher
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
