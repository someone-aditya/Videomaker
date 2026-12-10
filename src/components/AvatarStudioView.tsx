import { useRef, useState } from 'react';
import { Download, Loader2, Plus, Trash2, UserCheck, Wand2 } from 'lucide-react';
import { VOICE_OPTIONS, type CustomAvatar } from '../types/studio';
import { AvatarPortrait } from './AvatarPortrait';
import { makeSafeId } from '../lib/firebase';
import { safeFetchJson } from '../lib/api';

interface AvatarStudioViewProps {
  avatars: CustomAvatar[];
  onSaveAvatar: (avatar: CustomAvatar) => Promise<void>;
  onDeleteAvatar: (avatarId: string) => Promise<void>;
  onUseInVideo: (avatar: CustomAvatar) => void;
  ownerId: string;
}

export function AvatarStudioView({
  avatars,
  onSaveAvatar,
  onDeleteAvatar,
  onUseInVideo,
  ownerId,
}: AvatarStudioViewProps) {
  const [prompt, setPrompt] = useState(
    'Charismatic science documentary host wearing round glasses and a dark wool knit sweater in a warm amber studio'
  );
  const [style, setStyle] = useState<CustomAvatar['style']>('studio');
  const [role, setRole] = useState('Channel Host');
  const [voiceName, setVoiceName] = useState('Kore');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [draft, setDraft] = useState<CustomAvatar>({
    id: makeSafeId('av'),
    ownerId,
    name: 'Elena Vance',
    role: 'Channel Host',
    style: 'studio',
    voiceName: 'Kore',
    bio: 'Warm studio presenter built for long-form explainers and vertical Shorts.',
    appearance: {
      skinTone: '#d99b78',
      hairStyle: 'bob',
      hairColor: '#1c1917',
      outfitStyle: 'knit',
      outfitColor: '#27272a',
      backdropColor: '#292018',
      accentColor: '#f59e0b',
      eyewear: 'round',
      expression: 'warm',
      studioMic: true,
    },
  });

  const previewRef = useRef<HTMLDivElement | null>(null);

  const handleGenerateAvatar = async () => {
    if (!prompt.trim()) {
      setErrorMsg('Describe the avatar you want to generate.');
      return;
    }
    setIsGenerating(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const data = await safeFetchJson<{
        name: string;
        role: string;
        bio?: string;
        appearance?: Partial<CustomAvatar['appearance']>;
      }>('/api/avatar/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, style, role, voiceName }),
      });

      setDraft({
        id: makeSafeId('av'),
        ownerId,
        name: data.name,
        role: data.role,
        style,
        voiceName,
        bio: data.bio,
        appearance: {
          skinTone: data.appearance?.skinTone || '#d99b78',
          hairStyle: data.appearance?.hairStyle || 'short',
          hairColor: data.appearance?.hairColor || '#1c1917',
          outfitStyle: data.appearance?.outfitStyle || 'knit',
          outfitColor: data.appearance?.outfitColor || '#27272a',
          backdropColor: data.appearance?.backdropColor || '#18181b',
          accentColor: data.appearance?.accentColor || '#f59e0b',
          eyewear: data.appearance?.eyewear || 'none',
          expression: data.appearance?.expression || 'warm',
          studioMic: Boolean(data.appearance?.studioMic),
        },
      });
      setStatusMsg('Generated custom avatar blueprint. Tune details or save to your cast.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate avatar.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveDraft = async () => {
    const toSave: CustomAvatar = {
      ...draft,
      id: draft.id || makeSafeId('av'),
      ownerId,
    };
    await onSaveAvatar(toSave);
    setStatusMsg(`Saved "${toSave.name}" to your presenter cast.`);
  };

  const handleDownloadPng = () => {
    const svgEl = previewRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const img = new Image();
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 1024, 1024);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-avatar.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-50">
          Custom Avatar Generator
        </h2>
        <p className="text-sm text-zinc-400 max-w-2xl">
          Create bespoke AI video presenters, stickman hosts, or editorial anchors. Attach any avatar to a video for animated Picture-in-Picture lip-sync.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: AI Prompt & Live Appearance Controls */}
        <div className="lg:col-span-7 border border-zinc-800 bg-zinc-900/50 rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <label htmlFor="avatar-prompt" className="block text-xs font-medium text-zinc-400">
              Describe Your Presenter
            </label>
            <textarea
              id="avatar-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-400 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Avatar Style</label>
              <select
                value={style}
                onChange={(e) => {
                  const nextStyle = e.target.value as CustomAvatar['style'];
                  setStyle(nextStyle);
                  setDraft((d) => ({ ...d, style: nextStyle }));
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100"
              >
                <option value="studio">Studio Host</option>
                <option value="animated">Animated Character</option>
                <option value="stickman">Stickman Host</option>
                <option value="editorial">Editorial Anchor</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setDraft((d) => ({ ...d, role: e.target.value }));
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Default AI Voice</label>
              <select
                value={voiceName}
                onChange={(e) => {
                  setVoiceName(e.target.value);
                  setDraft((d) => ({ ...d, voiceName: e.target.value }));
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateAvatar}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-amber-400 text-zinc-950 rounded-xl hover:bg-amber-300 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Avatar...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                Generate Custom Avatar
              </>
            )}
          </button>

          {/* Manual Fine-Tuning */}
          <div className="border-t border-zinc-800 pt-5 space-y-4">
            <h3 className="text-sm font-semibold text-zinc-200">Fine-Tune Appearance</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Name</label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Hair Style</label>
                <select
                  value={draft.appearance.hairStyle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      appearance: {
                        ...draft.appearance,
                        hairStyle: e.target.value as CustomAvatar['appearance']['hairStyle'],
                      },
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  {['short', 'curly', 'bob', 'swept', 'spiky', 'bald'].map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Eyewear</label>
                <select
                  value={draft.appearance.eyewear}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      appearance: {
                        ...draft.appearance,
                        eyewear: e.target.value as CustomAvatar['appearance']['eyewear'],
                      },
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  {['none', 'round', 'square', 'shades'].map((ew) => (
                    <option key={ew} value={ew}>
                      {ew}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {(
                [
                  ['skinTone', 'Skin'],
                  ['hairColor', 'Hair'],
                  ['outfitColor', 'Outfit'],
                  ['accentColor', 'Accent'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1">
                  <label className="block text-[11px] text-zinc-400">{label}</label>
                  <input
                    type="color"
                    value={draft.appearance[field]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        appearance: { ...draft.appearance, [field]: e.target.value },
                      })
                    }
                    className="w-full h-8 rounded bg-zinc-950 border border-zinc-800 cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="border border-red-500/40 bg-red-500/10 text-red-200 rounded-lg px-3 py-2 text-xs">
              {errorMsg}
            </div>
          )}
          {statusMsg && !errorMsg && (
            <div className="border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 rounded-lg px-3 py-2 text-xs">
              {statusMsg}
            </div>
          )}
        </div>

        {/* Right: Avatar Live Card */}
        <div className="lg:col-span-5 border border-zinc-800 bg-zinc-900/50 rounded-2xl p-6 space-y-6">
          <div ref={previewRef} className="flex flex-col items-center text-center space-y-4">
            <AvatarPortrait avatar={draft} size={210} className="rounded-2xl shadow-xl" />
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-zinc-50">{draft.name}</h3>
              <p className="text-xs font-mono text-amber-400">
                {draft.role} · Voice: {draft.voiceName}
              </p>
              {draft.bio && (
                <p className="text-xs text-zinc-400 max-w-sm leading-relaxed pt-1">
                  {draft.bio}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Avatar
            </button>
            <button
              type="button"
              onClick={() => onUseInVideo(draft)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-zinc-100 text-zinc-950 rounded-lg hover:bg-amber-300 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Use in Studio
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
          </div>
        </div>
      </div>

      {/* Saved Avatar Cast */}
      <div className="border-t border-zinc-800 pt-8 space-y-4">
        <h3 className="font-display text-lg font-semibold text-zinc-100">
          Presenter Cast ({avatars.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {avatars.map((av) => (
            <div
              key={av.id}
              className="border border-zinc-800 bg-zinc-900/40 rounded-xl p-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <AvatarPortrait avatar={av} size={56} className="rounded-xl shrink-0" />
                <div className="min-w-0">
                  <h4 className="font-display text-sm font-semibold text-zinc-100 truncate">
                    {av.name}
                  </h4>
                  <p className="text-xs text-zinc-400 truncate">
                    {av.role} · {av.voiceName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onUseInVideo(av)}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-zinc-800 text-amber-300 rounded-lg hover:bg-zinc-700 cursor-pointer"
                >
                  Select
                </button>
                {!av.id.startsWith('avatar_starter_') && (
                  <button
                    type="button"
                    onClick={() => onDeleteAvatar(av.id)}
                    aria-label={`Delete ${av.name}`}
                    className="text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
