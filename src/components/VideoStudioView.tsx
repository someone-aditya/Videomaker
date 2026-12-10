import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Save,
  Share2,
  SlidersHorizontal,
  StepForward,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  VOICE_OPTIONS,
  type AspectRatio,
  type CameraMotion,
  type CustomAvatar,
  type ExportResolution,
  type ScheduledPost,
  type SceneProp,
  type SceneSpec,
  type StickmanAction,
  type VideoProject,
  type VideoStyle,
} from '../types/studio';
import {
  buildSrtSubtitles,
  exportFastAviVideo,
  exportPosterPng,
  exportVideoFile,
  renderVideoFrame,
} from '../lib/videoRenderer';
import { makeSafeId } from '../lib/firebase';
import { safeFetchJson } from '../lib/api';
import { AvatarPortrait } from './AvatarPortrait';

interface VideoStudioViewProps {
  project: VideoProject;
  onChangeProject: (project: VideoProject) => void;
  savedVideos: VideoProject[];
  onSaveProject: (project: VideoProject) => Promise<void>;
  onDeleteProject: (videoId: string) => Promise<void>;
  avatars: CustomAvatar[];
  onSchedulePost: (post: Omit<ScheduledPost, 'id' | 'ownerId'>) => Promise<void>;
  ownerId: string;
  autoGenerateKey?: number;
  onContinueNextEpisode?: (project: VideoProject) => void;
}

export function VideoStudioView({
  project,
  onChangeProject,
  savedVideos,
  onSaveProject,
  onDeleteProject,
  avatars,
  onSchedulePost,
  ownerId,
  autoGenerateKey = 0,
  onContinueNextEpisode,
}: VideoStudioViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastAutoGenRef = useRef<number>(0);

  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [exportLabel, setExportLabel] = useState<string>('Exporting');
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedName, setExportedName] = useState<string>('videomaker.avi');
  const [showExportDrawer, setShowExportDrawer] = useState(false);

  const [showSharePanel, setShowSharePanel] = useState(false);
  const [sharePlatform, setSharePlatform] = useState<'youtube' | 'tiktok' | 'instagram'>(
    project.aspectRatio === '9:16' ? 'tiktok' : 'youtube'
  );
  const [scheduleDate, setScheduleDate] = useState(() => {
    const d = new Date(Date.now() + 86400_000);
    return d.toISOString().slice(0, 16);
  });
  const [copiedCopy, setCopiedCopy] = useState(false);

  const activeAvatar = useMemo(
    () => avatars.find((a) => a.id === project.avatarId) || null,
    [avatars, project.avatarId]
  );

  // Sync canvas dimensions to aspect ratio (preview resolution)
  const previewDims = useMemo(() => {
    if (project.aspectRatio === '9:16') return { w: 540, h: 960 };
    if (project.aspectRatio === '1:1') return { w: 720, h: 720 };
    return { w: 960, h: 540 };
  }, [project.aspectRatio]);

  // Draw current frame whenever project or currentTime changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVideoFrame(ctx, previewDims.w, previewDims.h, project, currentTime, activeAvatar);
  }, [project, currentTime, previewDims, activeAvatar]);

  // Animation loop while playing
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const startWall = performance.now() - currentTime * 1000;

    if (audioRef.current && audioBase64) {
      audioRef.current.currentTime = Math.min(
        currentTime,
        audioRef.current.duration || currentTime
      );
      audioRef.current.play().catch(() => {});
    }

    const step = (now: number) => {
      const next = (now - startWall) / 1000;
      if (next >= project.durationSec) {
        setCurrentTime(0);
        setIsPlaying(false);
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }
        return;
      }
      setCurrentTime(next);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [isPlaying, project.durationSec, audioBase64]);

  // Helper to synthesize voiceover from current project scenes
  const synthesizeVoiceover = async (targetProject: VideoProject) => {
    const fullNarration = targetProject.scenes
      .map((s) => s.narration)
      .filter(Boolean)
      .join(' ');
    if (!fullNarration.trim()) return;

    setIsGeneratingVoice(true);
    setErrorMsg(null);
    try {
      const data = await safeFetchJson<{ audioBase64?: string }>('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: fullNarration,
          voiceName: targetProject.voiceName || 'Kore',
          style: targetProject.voiceStyle || 'Clear expressive creator narrator',
          dualSpeaker: Boolean(targetProject.dualSpeaker),
        }),
      });
      if (!data.audioBase64) {
        throw new Error('Voiceover audio was empty.');
      }
      setAudioBase64(data.audioBase64);
      setStatusMsg('AI voiceover synthesized and synced to timeline.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate voiceover');
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleGenerateVideo = async (overrideProject?: VideoProject) => {
    const activeProj = overrideProject || project;
    if (!activeProj.prompt.trim()) {
      setErrorMsg('Please enter a prompt describing your video.');
      return;
    }
    setIsPlaying(false);
    setCurrentTime(0);
    setIsGenerating(true);
    setErrorMsg(null);
    setStatusMsg('Creating scenes and 3D choreography from your prompt...');
    setExportedUrl(null);

    const activeAv = avatars.find((a) => a.id === activeProj.avatarId) || null;

    try {
      const data = await safeFetchJson<{
        title?: string;
        durationSec?: number;
        scenes?: SceneSpec[];
        socialCopy?: VideoProject['socialCopy'];
      }>('/api/video/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: activeProj.prompt,
          style: activeProj.style,
          aspectRatio: activeProj.aspectRatio,
          durationSec: activeProj.durationSec,
          resolution: activeProj.resolution,
          voiceStyle: activeProj.voiceStyle,
          avatarContext: activeAv ? `${activeAv.name} (${activeAv.role})` : '',
        }),
      });

      const nextProject: VideoProject = {
        ...activeProj,
        id: activeProj.id || makeSafeId('vid'),
        ownerId,
        title: data.title || activeProj.title,
        durationSec: data.durationSec || activeProj.durationSec,
        scenes: data.scenes && data.scenes.length > 0 ? data.scenes : activeProj.scenes,
        socialCopy: data.socialCopy || activeProj.socialCopy,
        status: 'draft',
      };
      onChangeProject(nextProject);
      setSelectedSceneIdx(0);
      setStatusMsg(`Ready: ${nextProject.scenes.length} scenes (${nextProject.durationSec}s).`);

      if (nextProject.voiceEnabled) {
        await synthesizeVoiceover(nextProject);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate video.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Auto-generate immediately when launched from Landing Page prompt, Template, or Series Episode
  useEffect(() => {
    if (autoGenerateKey > 0 && autoGenerateKey !== lastAutoGenRef.current && project.prompt.trim()) {
      lastAutoGenRef.current = autoGenerateKey;
      handleGenerateVideo(project);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerateKey]);

  useEffect(() => {
    return () => {
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    };
  }, [exportedUrl]);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    setExportedUrl(url);
    setExportedName(filename);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportVideo = async (mode: 'fast-avi' | 'stream') => {
    setIsPlaying(false);
    setErrorMsg(null);
    setStatusMsg(null);
    setExportProgress(0);
    setExportLabel(mode === 'fast-avi' ? 'Rendering 3D Frames' : 'Recording Stream');
    try {
      const result =
        mode === 'fast-avi'
          ? await exportFastAviVideo({
              project,
              avatar: activeAvatar,
              audioBase64,
              onProgress: (pct) => setExportProgress(pct),
            })
          : await exportVideoFile({
              project,
              avatar: activeAvatar,
              audioBase64,
              onProgress: (pct) => setExportProgress(pct),
            });

      triggerDownload(result.blob, result.filename);
      setExportProgress(null);
      setStatusMsg(`Downloaded ${project.resolution.toUpperCase()} video (${result.filename}).`);

      const updated: VideoProject = { ...project, status: 'rendered' };
      onChangeProject(updated);
      await onSaveProject(updated);
    } catch (err) {
      setExportProgress(null);
      setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleDownloadPoster = async () => {
    try {
      const { blob, filename } = await exportPosterPng({
        project,
        avatar: activeAvatar,
        timeSec: currentTime,
      });
      triggerDownload(blob, filename);
      setStatusMsg(`Downloaded 3D poster frame (${filename}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not export PNG.');
    }
  };

  const handleDownloadSrt = () => {
    const srt = buildSrtSubtitles(project);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const safeTitle =
      project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') ||
      'videomaker';
    triggerDownload(blob, `${safeTitle}.srt`);
    setStatusMsg('Downloaded SRT subtitles.');
  };

  const handleDownloadAudio = () => {
    if (!audioBase64) return;
    const raw = atob(audioBase64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'audio/wav' });
    const safeTitle =
      project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') ||
      'videomaker';
    triggerDownload(blob, `${safeTitle}-voiceover.wav`);
    setStatusMsg('Downloaded studio voiceover (.wav).');
  };

  const handleUpdateScene = (idx: number, patch: Partial<SceneSpec>) => {
    const nextScenes = project.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    const nextDuration = nextScenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
    onChangeProject({
      ...project,
      scenes: nextScenes,
      durationSec: nextDuration,
    });
  };

  const handleCopySocial = () => {
    const text = [
      project.socialCopy?.title || project.title,
      '',
      project.socialCopy?.description || project.prompt,
      '',
      (project.socialCopy?.hashtags || ['#videomaker']).join(' '),
    ].join('\n');
    navigator.clipboard.writeText(text);
    setCopiedCopy(true);
    setTimeout(() => setCopiedCopy(false), 2000);
  };

  const handleNativeShare = async () => {
    const shareText = `${project.socialCopy?.title || project.title}\n\n${
      project.socialCopy?.description || project.prompt
    }\n${(project.socialCopy?.hashtags || []).join(' ')}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: project.title,
          text: shareText,
        });
        setStatusMsg('Shared via system share sheet.');
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    handleCopySocial();
    setStatusMsg('Social title, caption, and hashtags copied to clipboard.');
  };

  const handleScheduleNow = async () => {
    await onSchedulePost({
      videoId: project.id || makeSafeId('vid'),
      videoTitle: project.title,
      platform: sharePlatform,
      format: project.aspectRatio === '9:16' ? 'short' : 'long',
      scheduledFor: new Date(scheduleDate).toISOString(),
      cadence: 'Once',
      caption: `${project.socialCopy?.description || project.prompt} ${(
        project.socialCopy?.hashtags || []
      ).join(' ')}`.slice(0, 900),
      status: 'scheduled',
      metrics: {
        views: 0,
        likes: 0,
        shares: 0,
        avgRetentionPct: 0,
      },
    });
    setStatusMsg(`Scheduled "${project.title}" to ${sharePlatform}.`);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const activeScene = project.scenes[selectedSceneIdx] || project.scenes[0];

  return (
    <div className="space-y-8">
      {audioBase64 && (
        <audio
          ref={audioRef}
          src={`data:audio/wav;base64,${audioBase64}`}
          preload="auto"
          className="hidden"
        />
      )}

      {/* Workspace Split: Controls Left / Player & Timeline Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Simple Prompt-First Production Controls */}
        <div className="xl:col-span-5 border border-zinc-800 bg-zinc-900/50 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-zinc-50">Create Video</h2>
            <button
              type="button"
              onClick={() => onSaveProject(project).then(() => setStatusMsg('Project saved.'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          </div>

          <div className="space-y-2">
            <label htmlFor="video-prompt" className="block text-xs font-medium text-zinc-400">
              Just describe what video you want
            </label>
            <textarea
              id="video-prompt"
              rows={3}
              value={project.prompt}
              onChange={(e) => onChangeProject({ ...project, prompt: e.target.value })}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleGenerateVideo();
                }
              }}
              placeholder="e.g. A 3D midnight chase across glowing rooftops..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 resize-y"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => handleGenerateVideo()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-amber-400 text-zinc-950 rounded-xl hover:bg-amber-300 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Making Video...
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  Generate Video
                </>
              )}
            </button>
          </div>

          {/* Style Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-zinc-400">Style</span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {(
                [
                  ['3d', '3D Cinema'],
                  ['animated', 'Animated'],
                  ['realistic', 'Realistic'],
                  ['stickman', 'Stickman'],
                  ['motion', 'Motion'],
                ] as [VideoStyle, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeProject({ ...project, style: id })}
                  className={`px-2 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    project.style === id
                      ? 'bg-amber-400 text-zinc-950 border-amber-400 font-semibold'
                      : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Format + Duration Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-zinc-400">Format</span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-lg">
                {(
                  [
                    ['16:9', '16:9'],
                    ['9:16', 'Shorts'],
                    ['1:1', '1:1'],
                  ] as [AspectRatio, string][]
                ).map(([ratio, label]) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onChangeProject({ ...project, aspectRatio: ratio })}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      project.aspectRatio === ratio
                        ? 'bg-zinc-800 text-amber-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="duration-num" className="text-xs font-medium text-zinc-400">
                  Duration
                </label>
                <span className="text-[11px] font-mono text-amber-300">
                  {project.durationSec}s
                </span>
              </div>
              <div className="flex items-center gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-lg">
                {[15, 30, 60, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onChangeProject({ ...project, durationSec: sec })}
                    className={`flex-1 py-1.5 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                      project.durationSec === sec
                        ? 'bg-zinc-800 text-amber-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
                <input
                  id="duration-num"
                  type="number"
                  min={5}
                  max={600}
                  value={project.durationSec}
                  onChange={(e) =>
                    onChangeProject({
                      ...project,
                      durationSec: Math.max(5, Math.min(600, Number(e.target.value) || 30)),
                    })
                  }
                  className="w-12 bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-xs font-mono text-center text-zinc-100 tabular-nums"
                  title="Custom duration in seconds"
                />
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Options (Voice, Avatar, Resolution, Title) */}
          <div className="border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={() => setShowAdvancedOptions((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-medium text-zinc-300 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                Voiceover, Avatar & Resolution ({project.resolution.toUpperCase()} ·{' '}
                {project.voiceEnabled ? project.voiceName || 'Kore' : 'Muted'})
              </span>
              <span className="font-mono text-[11px] text-zinc-500">
                {showAdvancedOptions ? 'Hide' : 'Customize'}
              </span>
            </button>

            {showAdvancedOptions && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="video-title" className="block text-xs text-zinc-400">
                      Project Title
                    </label>
                    <input
                      id="video-title"
                      type="text"
                      value={project.title}
                      onChange={(e) => onChangeProject({ ...project, title: e.target.value })}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-xs text-zinc-400">Export Quality</span>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-lg">
                      {(['720p', '1080p', '4k'] as ExportResolution[]).map((resOpt) => (
                        <button
                          key={resOpt}
                          type="button"
                          onClick={() => onChangeProject({ ...project, resolution: resOpt })}
                          className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors uppercase cursor-pointer ${
                            project.resolution === resOpt
                              ? 'bg-zinc-800 text-amber-300'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {resOpt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* AI Voiceover */}
                <div className="space-y-3 border-t border-zinc-800/70 pt-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Mic className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-medium text-zinc-200">AI Voiceover</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {project.voiceEnabled && (
                        <button
                          type="button"
                          disabled={isGeneratingVoice}
                          onClick={() => synthesizeVoiceover(project)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-md hover:border-amber-400 disabled:opacity-60 cursor-pointer"
                        >
                          {isGeneratingVoice ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Volume2 className="w-3 h-3 text-amber-400" />
                          )}
                          {audioBase64 ? 'Regen Voice' : 'Add Voice'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onChangeProject({ ...project, voiceEnabled: !project.voiceEnabled })
                        }
                        className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          project.voiceEnabled
                            ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                        }`}
                      >
                        {project.voiceEnabled ? 'On' : 'Muted'}
                      </button>
                    </div>
                  </div>

                  {project.voiceEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={project.voiceName || 'Kore'}
                        onChange={(e) =>
                          onChangeProject({ ...project, voiceName: e.target.value })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                      >
                        {VOICE_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label} — {v.tone}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeProject({ ...project, dualSpeaker: !project.dualSpeaker })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-left text-zinc-200 hover:border-zinc-600 cursor-pointer"
                      >
                        {project.dualSpeaker ? 'Dual-Speaker Dialogue' : 'Single Narrator'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Presenter Avatar */}
                <div className="space-y-2 border-t border-zinc-800/70 pt-3">
                  <label className="block text-xs text-zinc-400">Presenter Avatar Overlay</label>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => onChangeProject({ ...project, avatarId: '' })}
                      className={`px-3 py-1.5 text-xs rounded-lg border shrink-0 cursor-pointer ${
                        !project.avatarId
                          ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                      }`}
                    >
                      No Avatar
                    </button>
                    {avatars.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() =>
                          onChangeProject({
                            ...project,
                            avatarId: av.id,
                            voiceName: av.voiceName || project.voiceName,
                          })
                        }
                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg border shrink-0 cursor-pointer ${
                          project.avatarId === av.id
                            ? 'border-amber-400 bg-amber-400/10 text-zinc-100'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600'
                        }`}
                      >
                        <AvatarPortrait avatar={av} size={20} className="rounded" />
                        <span>{av.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="border border-red-500/40 bg-red-500/10 text-red-200 rounded-lg px-3.5 py-2.5 text-xs">
              {errorMsg}
            </div>
          )}
          {statusMsg && !errorMsg && (
            <div className="border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 rounded-lg px-3.5 py-2.5 text-xs">
              {statusMsg}
            </div>
          )}
        </div>

        {/* Right: Video Preview Canvas, Export & Scene Timeline */}
        <div className="xl:col-span-7 space-y-6">
          {/* Player Frame */}
          <div className="border border-zinc-800 bg-zinc-900/50 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-display text-lg font-semibold text-zinc-100">
                  {project.title}
                </h3>
                <p className="text-xs text-zinc-400 font-mono">
                  {project.style} · {project.aspectRatio} · {project.resolution.toUpperCase()} ·{' '}
                  {project.durationSec}s
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onContinueNextEpisode && (
                  <button
                    type="button"
                    onClick={() => onContinueNextEpisode(project)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-amber-400 transition-colors cursor-pointer"
                  >
                    <StepForward className="w-3.5 h-3.5 text-amber-400" />
                    Next Episode
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowSharePanel((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>

                <button
                  type="button"
                  disabled={exportProgress !== null}
                  onClick={() => handleExportVideo('fast-avi')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {exportProgress !== null ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {exportLabel} {exportProgress}%
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      Download Video ({project.resolution.toUpperCase()})
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowExportDrawer((v) => !v)}
                  className="px-3 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 transition-colors cursor-pointer"
                >
                  All Formats
                </button>
              </div>
            </div>

            {/* Export & Download Center */}
            {showExportDrawer && (
              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-zinc-100">
                    Export & Download Files
                  </p>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {project.aspectRatio} · {project.resolution.toUpperCase()}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={exportProgress !== null}
                    onClick={() => handleExportVideo('fast-avi')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Fast 3D Video (.avi)
                  </button>
                  <button
                    type="button"
                    disabled={exportProgress !== null}
                    onClick={() => handleExportVideo('stream')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-zinc-100 text-zinc-950 rounded-lg hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Web Stream (.webm / .mp4)
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPoster}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Poster Frame (.png)
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSrt}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Subtitles (.srt)
                  </button>
                  {audioBase64 && (
                    <button
                      type="button"
                      onClick={handleDownloadAudio}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      AI Voiceover (.wav)
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Canvas Stage */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl flex items-center justify-center p-3 overflow-hidden">
              <canvas
                ref={canvasRef}
                width={previewDims.w}
                height={previewDims.h}
                className={`rounded-lg shadow-2xl ${
                  project.aspectRatio === '9:16'
                    ? 'max-h-[460px] w-auto'
                    : project.aspectRatio === '1:1'
                      ? 'max-h-[420px] w-auto'
                      : 'w-full h-auto max-h-[440px]'
                }`}
              />
            </div>

            {/* Transport Controls */}
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="w-10 h-10 rounded-lg bg-amber-400 text-zinc-950 flex items-center justify-center hover:bg-amber-300 transition-colors shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
                aria-label="Restart video"
                className="w-9 h-9 rounded-lg border border-zinc-800 text-zinc-300 flex items-center justify-center hover:border-zinc-600 transition-colors shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <input
                type="range"
                min={0}
                max={project.durationSec}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentTime(Number(e.target.value));
                }}
                className="flex-1 accent-amber-400 cursor-pointer"
              />

              <span className="font-mono text-xs text-zinc-300 tabular-nums shrink-0">
                {formatTime(currentTime)} / {formatTime(project.durationSec)}
              </span>
            </div>

            {exportedUrl && (
              <div className="flex items-center justify-between border border-zinc-800 bg-zinc-950 rounded-xl px-4 py-3 text-xs">
                <span className="text-zinc-300">
                  Ready: <strong className="text-zinc-100">{exportedName}</strong>
                </span>
                <a
                  href={exportedUrl}
                  download={exportedName}
                  className="text-amber-400 font-semibold hover:underline"
                >
                  Download Again
                </a>
              </div>
            )}

            {/* Direct Social Sharing & Scheduling Drawer */}
            {showSharePanel && (
              <div className="border-t border-zinc-800 pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-zinc-100">
                    Share to Social & Automated Queue
                  </h4>
                  <button
                    type="button"
                    onClick={handleCopySocial}
                    className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    {copiedCopy ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCopy ? 'Copied' : 'Copy Post Copy'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={project.socialCopy?.title || project.title}
                    onChange={(e) =>
                      onChangeProject({
                        ...project,
                        socialCopy: {
                          title: e.target.value,
                          description: project.socialCopy?.description || '',
                          hashtags: project.socialCopy?.hashtags || ['#videomaker'],
                        },
                      })
                    }
                    placeholder="Social post title"
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100"
                  />
                  <input
                    type="text"
                    value={(project.socialCopy?.hashtags || []).join(' ')}
                    onChange={(e) =>
                      onChangeProject({
                        ...project,
                        socialCopy: {
                          title: project.socialCopy?.title || project.title,
                          description: project.socialCopy?.description || '',
                          hashtags: e.target.value.split(/\s+/).filter(Boolean),
                        },
                      })
                    }
                    placeholder="#shorts #ai #storytelling"
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 font-mono"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={sharePlatform}
                    onChange={(e) =>
                      setSharePlatform(e.target.value as 'youtube' | 'tiktok' | 'instagram')
                    }
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100"
                  >
                    <option value="youtube">YouTube ({project.aspectRatio === '9:16' ? 'Shorts' : 'Video'})</option>
                    <option value="tiktok">TikTok</option>
                    <option value="instagram">Instagram Reels</option>
                  </select>

                  <input
                    type="datetime-local"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 font-mono"
                  />

                  <button
                    type="button"
                    onClick={handleScheduleNow}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Queue Post
                  </button>

                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Now
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Scene Timeline & Editor */}
          <div className="border border-zinc-800 bg-zinc-900/50 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-zinc-100">
                Scene Timeline ({project.scenes.length} Scenes)
              </h3>
              <span className="text-xs font-mono text-zinc-400">
                Click a scene to inspect or edit
              </span>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2">
              {project.scenes.map((scene, idx) => {
                const startSec = project.scenes
                  .slice(0, idx)
                  .reduce((acc, s) => acc + s.durationSec, 0);
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      setSelectedSceneIdx(idx);
                      setCurrentTime(startSec + 0.05);
                    }}
                    className={`min-w-[140px] max-w-[180px] text-left p-3 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                      selectedSceneIdx === idx
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                    }`}
                  >
                    <p className="text-[11px] font-mono text-zinc-400">
                      0{idx + 1} · {scene.durationSec}s
                    </p>
                    <p className="text-xs font-semibold text-zinc-100 truncate mt-1">
                      {scene.title}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeScene && (
              <div className="border-t border-zinc-800 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs text-zinc-400">On-Screen Caption</label>
                  <input
                    type="text"
                    value={activeScene.caption}
                    onChange={(e) =>
                      handleUpdateScene(selectedSceneIdx, { caption: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">3D Actor Action</label>
                    <select
                      value={activeScene.action}
                      onChange={(e) =>
                        handleUpdateScene(selectedSceneIdx, {
                          action: e.target.value as StickmanAction,
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-100"
                    >
                      {['present', 'run', 'wave', 'think', 'point', 'jump', 'celebrate', 'build'].map(
                        (a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">3D Scene Prop</label>
                    <select
                      value={activeScene.prop}
                      onChange={(e) =>
                        handleUpdateScene(selectedSceneIdx, {
                          prop: e.target.value as SceneProp,
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-100"
                    >
                      {['rocket', 'planet', 'lightbulb', 'chart', 'camera', 'mic', 'clock', 'none'].map(
                        (p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Camera Move</label>
                    <select
                      value={activeScene.cameraMotion}
                      onChange={(e) =>
                        handleUpdateScene(selectedSceneIdx, {
                          cameraMotion: e.target.value as CameraMotion,
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-100"
                    >
                      {['zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'static'].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Duration (s)</label>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={activeScene.durationSec}
                      onChange={(e) =>
                        handleUpdateScene(selectedSceneIdx, {
                          durationSec: Math.max(2, Math.min(60, Number(e.target.value) || 5)),
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs font-mono text-zinc-100"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-xs text-zinc-400">Voiceover Narration</label>
                  <textarea
                    rows={2}
                    value={activeScene.narration}
                    onChange={(e) =>
                      handleUpdateScene(selectedSceneIdx, { narration: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 resize-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Videos Library */}
      <div className="border-t border-zinc-800 pt-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-zinc-100">
            Saved Video Projects ({savedVideos.length})
          </h3>
        </div>
        {savedVideos.length === 0 ? (
          <div className="border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-400">
            No saved projects yet. Generate a video above and click Save to keep it in your library.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedVideos.map((v) => (
              <div
                key={v.id}
                className="border border-zinc-800 bg-zinc-900/40 rounded-xl p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-zinc-400">
                    {v.style} · {v.aspectRatio} · {v.durationSec}s · {v.resolution.toUpperCase()}
                  </p>
                  <h4 className="font-display text-base font-semibold text-zinc-100 truncate">
                    {v.title}
                  </h4>
                  <p className="text-xs text-zinc-400 line-clamp-2">{v.prompt}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/70">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentTime(0);
                      onChangeProject(v);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" />
                    Load Project
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(v.id)}
                    aria-label={`Delete ${v.title}`}
                    className="text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
