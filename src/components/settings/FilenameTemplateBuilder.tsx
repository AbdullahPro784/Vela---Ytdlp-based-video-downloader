import React from 'react';
import { Tag, Sparkles } from 'lucide-react';

interface FilenameTemplateBuilderProps {
  value: string;
  onChange: (val: string) => void;
}

export const FilenameTemplateBuilder: React.FC<FilenameTemplateBuilderProps> = ({
  value,
  onChange,
}) => {
  const tokens = [
    { label: 'Title', token: '%(title)s', desc: 'Video or track title' },
    { label: 'Uploader / Artist', token: '%(uploader)s', desc: 'Channel or artist name' },
    { label: 'Resolution', token: '%(resolution)s', desc: 'e.g. 1080p, 2160p' },
    { label: 'Upload Date', token: '%(upload_date)s', desc: 'YYYYMMDD' },
    { label: 'Playlist Index', token: '%(playlist_index)s', desc: '01, 02...' },
    { label: 'Video ID', token: '%(id)s', desc: 'Unique media identifier' },
    { label: 'Extension', token: '%(ext)s', desc: 'File extension (mp4, mp3...)' },
  ];

  const handleInsertToken = (token: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      onChange(`${token}.%(ext)s`);
      return;
    }
    if (token === '%(ext)s') {
      if (!trimmed.includes('%(ext)s')) {
        onChange(`${trimmed}.%(ext)s`);
      }
      return;
    }
    const extIdx = trimmed.indexOf('.%(ext)s');
    if (extIdx !== -1) {
      const prefix = trimmed.slice(0, extIdx).trim();
      const suffix = trimmed.slice(extIdx + '.%(ext)s'.length).trim();
      const combined = [prefix, token, suffix].filter(Boolean).join(' ');
      onChange(`${combined}.%(ext)s`);
    } else {
      onChange(`${trimmed} ${token}.%(ext)s`);
    }
  };

  // Normalize display preview so it mirrors backend template sanitization
  let normalizedValue = value.trim();
  const extTokenIdx = normalizedValue.indexOf('.%(ext)s');
  if (extTokenIdx !== -1) {
    const after = normalizedValue.slice(extTokenIdx + '.%(ext)s'.length).trim();
    if (after) {
      normalizedValue = `${normalizedValue.slice(0, extTokenIdx).trim()} ${after}.%(ext)s`;
    }
  }

  // Compile live preview using sample data
  const sampleData: Record<string, string> = {
    '%(title)s': 'Cosmos Odyssey Episode 1',
    '%(uploader)s': 'National Science',
    '%(resolution)s': '1080p',
    '%(upload_date)s': '20261127',
    '%(playlist_index)s': '01',
    '%(id)s': '7x9Za4K1',
    '%(ext)s': 'mp4',
  };

  let preview = normalizedValue;
  for (const [k, v] of Object.entries(sampleData)) {
    preview = preview.replaceAll(k, v);
  }

  return (
    <div className="space-y-3">
      {/* Input + Reset */}
      <div className="flex items-center space-x-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-neutral-950 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white placeholder-neutral-400 focus:outline-none focus:border-indigo-500 shadow-inner"
          placeholder="%(title)s [%(id)s].%(ext)s"
        />
        <button
          type="button"
          onClick={() => onChange('%(title)s [%(id)s].%(ext)s')}
          className="px-3 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium border border-white/5 transition-colors shrink-0"
          title="Reset template to default"
        >
          Reset
        </button>
      </div>

      {/* Available Token Badges */}
      <div>
        <div className="text-[11px] font-medium text-neutral-400 mb-1.5 flex items-center space-x-1">
          <Tag className="w-3 h-3 text-indigo-400" />
          <span>Click to append template tokens:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tokens.map((t) => (
            <button
              key={t.token}
              type="button"
              onClick={() => handleInsertToken(t.token)}
              className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white text-[11px] font-mono border border-white/5 transition-all shadow-sm"
              title={t.desc}
            >
              + {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview Bar */}
      <div className="p-3 rounded-xl bg-neutral-950/60 border border-white/5 flex items-center space-x-2 text-xs">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <div className="min-w-0">
          <span className="text-neutral-400 text-[11px]">Preview: </span>
          <span className="font-mono text-indigo-300 font-medium truncate">{preview}</span>
        </div>
      </div>
    </div>
  );
};
