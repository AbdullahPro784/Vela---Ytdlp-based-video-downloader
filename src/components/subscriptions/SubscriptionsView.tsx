import React, { useState } from 'react';
import {
  Rss,
  Plus,
  RefreshCw,
  Trash2,
  ExternalLink,
  Layers,
  Folder,
  Clock,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { useVelaStore } from '../../store/useVelaStore';
import { AddSubscriptionDialog } from './AddSubscriptionDialog';
import { Subscription } from '../../types';

export const SubscriptionsView: React.FC = () => {
  const {
    subscriptions,
    profiles,
    saveSubscription,
    deleteSubscription,
    checkSubscriptions,
  } = useVelaStore();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);

  const handleCheckAll = async () => {
    setIsChecking(true);
    setCheckResult(null);
    try {
      const count = await checkSubscriptions();
      setCheckResult(`Checked subscriptions: ${count} new videos queued!`);
    } catch (e) {
      setCheckResult('Failed to check subscriptions.');
    } finally {
      setIsChecking(false);
      setTimeout(() => setCheckResult(null), 4000);
    }
  };

  const handleToggleActive = (sub: Subscription) => {
    saveSubscription({
      ...sub,
      is_active: !sub.is_active,
    });
  };

  const formatInterval = (min: number) => {
    if (min >= 1440) return `${Math.round(min / 1440)}d`;
    if (min >= 60) return `${Math.round(min / 60)}h`;
    return `${min}m`;
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto w-full">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-lg font-bold text-white tracking-tight">Subscriptions Watcher</h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
              Auto-Download
            </span>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5">
            Automatically track YouTube channels and playlists. New uploads are queued silently using SQLite archive deduplication.
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={handleCheckAll}
            disabled={isChecking || subscriptions.length === 0}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 text-neutral-200 text-xs font-medium border border-white/5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin text-indigo-400' : ''}`} />
            <span>{isChecking ? 'Checking...' : 'Check All Now'}</span>
          </button>

          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Subscription</span>
          </button>
        </div>
      </div>

      {/* Notice Banner */}
      {checkResult && (
        <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs flex items-center space-x-2 animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4 text-indigo-400" />
          <span>{checkResult}</span>
        </div>
      )}

      {/* Subscriptions Cards List */}
      {subscriptions.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-white/10 bg-neutral-900/30">
          <div className="w-12 h-12 rounded-2xl bg-neutral-800/60 border border-white/5 flex items-center justify-center mx-auto mb-3 text-amber-400">
            <Rss className="w-6 h-6 text-amber-400" />
          </div>
          <h4 className="text-xs font-semibold text-neutral-300">No active channel subscriptions</h4>
          <p className="text-[11px] text-neutral-400 mt-1 max-w-sm mx-auto">
            Add your favorite channels or video playlists. Vela checks for new releases in the background and saves them automatically without duplicates.
          </p>
          <button
            onClick={() => setIsAddOpen(true)}
            className="mt-4 px-4 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium border border-white/5 transition-colors"
          >
            Add Your First Watcher
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {subscriptions.map((sub) => {
            const profile = profiles.find((p) => p.id === sub.profile_id);
            return (
              <div
                key={sub.id}
                className="p-4 rounded-xl bg-neutral-900/60 border border-white/5 hover:border-white/10 transition-all space-y-3 group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                      <Rss className="w-5 h-5 text-amber-400" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-xs font-semibold text-white truncate" title={sub.name}>
                          {sub.name}
                        </h4>
                        <a
                          href={sub.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-neutral-400 hover:text-white transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-400 mt-1">
                        <span className="flex items-center space-x-1">
                          <Layers className="w-3 h-3 text-indigo-400" />
                          <span>{profile?.name || 'Default Profile'}</span>
                        </span>

                        <span className="flex items-center space-x-1">
                          <Clock className="w-3 h-3 text-neutral-400" />
                          <span>Every {formatInterval(sub.check_interval_minutes)}</span>
                        </span>

                        <span>
                          {sub.downloaded_count} videos downloaded
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Active Toggle & Actions */}
                  <div className="flex items-center space-x-3 shrink-0">
                    <button
                      onClick={() => handleToggleActive(sub)}
                      className="flex items-center space-x-1.5 text-xs transition-colors"
                      title={sub.is_active ? 'Watcher Active' : 'Watcher Paused'}
                    >
                      {sub.is_active ? (
                        <span className="flex items-center space-x-1 text-emerald-400">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          <span className="text-[11px] font-medium">Active</span>
                        </span>
                      ) : (
                        <span className="flex items-center space-x-1 text-neutral-400">
                          <span className="w-2 h-2 rounded-full bg-neutral-400" />
                          <span className="text-[11px]">Paused</span>
                        </span>
                      )}
                    </button>

                    <button
                      onClick={() => deleteSubscription(sub.id)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                      title="Delete subscription"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Sub details: Target folder & last checked */}
                <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between text-[11px] text-neutral-400 font-mono">
                  <span className="truncate max-w-md">
                    Target: {sub.target_folder || 'Default App Folder'}
                  </span>
                  <span>
                    Last checked:{' '}
                    {sub.last_checked
                      ? new Date(sub.last_checked).toLocaleTimeString()
                      : 'Never'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Dialog */}
      <AddSubscriptionDialog
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
      />
    </div>
  );
};
