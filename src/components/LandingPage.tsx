import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Film,
  MessageSquare,
  Mic,
  Play,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { AspectRatio, VideoStyle } from '../types/studio';

interface LandingPageProps {
  onEnterStudio: (options?: {
    prompt?: string;
    style?: VideoStyle;
    aspectRatio?: AspectRatio;
    tab?: 'create' | 'templates' | 'avatars' | 'director' | 'schedule';
  }) => void;
}

export function LandingPage({ onEnterStudio }: LandingPageProps) {
  const [heroPrompt, setHeroPrompt] = useState(
    'Explain how deep-sea hydrothermal vents sustain alien ecosystems without sunlight'
  );
  const [heroStyle, setHeroStyle] = useState<VideoStyle>('3d');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const markImgError = (key: string) =>
    setImgErrors((prev) => ({ ...prev, [key]: true }));

  const handleQuickLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    onEnterStudio({
      prompt: heroPrompt.trim() || undefined,
      style: heroStyle,
      tab: 'create',
    });
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* Top Bar: Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-zinc-50 whitespace-nowrap shrink-0"
          >
            videomaker
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400">
            <a
              href="#capabilities"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#styles"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Styles
            </a>
            <a
              href="#shorts-avatars"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Shorts & Avatars
            </a>
            <a
              href="#series"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Series & Schedule
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onEnterStudio({ tab: 'create' })}
            className="px-4 py-2 text-sm font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Studio
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <p className="text-xs font-mono tracking-wide text-amber-400">
                  Prompt-to-Video Production Suite · 720p to 4K Export
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-zinc-50 leading-[1.06] text-balance"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)' }}
                >
                  Direct full-length videos, Shorts, and whole series from one prompt.
                </h1>
                <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-xl">
                  Choose 3D cinema, animated, realistic, stickman, or kinetic motion styles at any duration.
                  Add natural AI voiceovers, attach custom presenter avatars, and schedule episodes
                  across YouTube, TikTok, and Instagram.
                </p>
              </div>

              <form
                onSubmit={handleQuickLaunch}
                className="border border-zinc-800 bg-zinc-900/70 rounded-xl p-4 space-y-4"
              >
                <label htmlFor="hero-prompt" className="block text-xs font-medium text-zinc-400">
                  Start with a video idea
                </label>
                <textarea
                  id="hero-prompt"
                  rows={2}
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                  placeholder="Describe your video, documentary, stickman parable, or Shorts hook..."
                  className="w-full bg-zinc-950/90 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 resize-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-lg">
                    {(
                      [
                        ['3d', '3D Cinema'],
                        ['animated', 'Animated'],
                        ['realistic', 'Realistic'],
                        ['stickman', 'Stickman'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setHeroStyle(id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          heroStyle === id
                            ? 'bg-zinc-800 text-amber-300'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Generate Video
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[340px] rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900">
                {!imgErrors.hero ? (
                  <img
                    src="/src/assets/images/hero_videomaker_studio_1796808865008.jpg"
                    alt="videomaker color grading and video production suite"
                    referrerPolicy="no-referrer"
                    onError={() => markImgError('hero')}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 to-zinc-950 p-8 text-center">
                    <Film className="w-10 h-10 text-amber-400 mb-3" />
                    <p className="font-display text-lg font-semibold">videomaker Studio</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6 flex items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-amber-300">
                      Multi-Scene Compositor · 30 FPS
                    </p>
                    <p className="text-sm sm:text-base font-medium text-zinc-100">
                      Real-time timeline, synced AI voiceover, and 4K browser export
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterStudio({ tab: 'templates' })}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-zinc-950/90 border border-zinc-700 text-zinc-100 rounded-lg hover:border-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 text-amber-400" />
                    Browse Templates
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column studio spec strip below split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border border-zinc-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-zinc-800 bg-zinc-900/40">
            <div className="p-6 space-y-1">
              <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
                5s – 10m
              </p>
              <p className="text-xs text-zinc-400">Custom duration per prompt</p>
            </div>
            <div className="p-6 space-y-1">
              <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
                4K UHD
              </p>
              <p className="text-xs text-zinc-400">720p, 1080p & 3840×2160 export</p>
            </div>
            <div className="p-6 space-y-1">
              <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
                4 Styles
              </p>
              <p className="text-xs text-zinc-400">Animated, Real, Stickman & Motion</p>
            </div>
            <div className="p-6 space-y-1">
              <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
                3 Feeds
              </p>
              <p className="text-xs text-zinc-400">YouTube, TikTok & Instagram sync</p>
            </div>
          </div>
        </section>

        {/* Styles Bento Grid */}
        <section id="styles" className="border-t border-zinc-800/80 py-20">
          <div className="max-w-7xl mx-auto px-6 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <p className="text-xs font-mono text-amber-400">Visual Engines</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-50 text-balance">
                  Switch effortlessly between realism, animation, and stickman storytelling.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onEnterStudio({ tab: 'templates' })}
                className="text-sm font-medium text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore all templates →
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Marquee Card: Realistic */}
              <div className="lg:col-span-2 group relative rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900 min-h-[340px]">
                {!imgErrors.real ? (
                  <img
                    src="/src/assets/images/style_cinematic_real_1796808865169.jpg"
                    alt="Cinematic realism visual style"
                    referrerPolicy="no-referrer"
                    onError={() => markImgError('real')}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-zinc-900" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1.5 max-w-lg">
                    <p className="text-xs text-zinc-300">
                      Cinematic Realism · Documentary & Essay Format
                    </p>
                    <h3 className="font-display text-2xl font-bold text-white">
                      Atmospheric 35mm Film Direction
                    </h3>
                    <p className="text-sm text-zinc-300">
                      Volumetric lighting, Ken Burns camera choreography, and calibrated film color grading.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onEnterStudio({
                        style: 'realistic',
                        prompt:
                          'A cinematic documentary exploring how lighthouse keepers lived on remote basalt cliffs in the North Atlantic.',
                        tab: 'create',
                      })
                    }
                    className="px-4 py-2 text-xs font-semibold bg-zinc-100 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Try Realistic
                  </button>
                </div>
              </div>

              {/* Stylized Animation */}
              <div className="group relative rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900 min-h-[340px]">
                {!imgErrors.animated ? (
                  <img
                    src="/src/assets/images/style_animated_3d_1796808865117.jpg"
                    alt="Stylized animated film frame"
                    referrerPolicy="no-referrer"
                    onError={() => markImgError('animated')}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-zinc-900" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6 space-y-3">
                  <p className="text-xs text-zinc-300">Animated Worlds · 16:9 or 9:16</p>
                  <h3 className="font-display text-xl font-bold text-white">
                    Stylized Animated Stories
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onEnterStudio({
                        style: 'animated',
                        prompt:
                          'A clockwork fox inventor builds a glowing lantern powered by forgotten childhood memories.',
                        tab: 'create',
                      })
                    }
                    className="px-4 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Try Animated
                  </button>
                </div>
              </div>

              {/* Stickman Sketch */}
              <div className="lg:col-span-3 grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900/60">
                <div className="lg:col-span-7 min-h-[260px] relative">
                  {!imgErrors.stickman ? (
                    <img
                      src="/src/assets/images/style_stickman_sketch_1796808863842.jpg"
                      alt="Expressive ink stickman animation storyboard"
                      referrerPolicy="no-referrer"
                      onError={() => markImgError('stickman')}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-zinc-200" />
                  )}
                </div>
                <div className="lg:col-span-5 p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <p className="text-xs font-mono text-amber-400">
                      Skeletal Kinematics · Storyboard Paper
                    </p>
                    <h3 className="font-display text-2xl font-bold text-zinc-50">
                      Stickman Explainers & Parables
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Articulated stickman actors that sprint, wave, build, think, and celebrate alongside animated props on crisp drafting grids—ideal for high-retention commentary channels.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        onEnterStudio({
                          style: 'stickman',
                          prompt:
                            'A stickman explains why compound interest feels invisible for 5 years and then explodes overnight.',
                          tab: 'create',
                        })
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-zinc-100 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Launch Stickman Mode
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Shorts & Custom Avatars Spotlight */}
        <section id="shorts-avatars" className="border-t border-zinc-800/80 py-20 bg-zinc-950/50">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 grid grid-cols-2 gap-4 items-stretch">
              <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900 aspect-[9/16]">
                {!imgErrors.short ? (
                  <img
                    src="/src/assets/images/short_vertical_showcase_1796808866307.jpg"
                    alt="Vertical 9:16 Short video frame"
                    referrerPolicy="no-referrer"
                    onError={() => markImgError('short')}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-zinc-900" />
                )}
              </div>
              <div className="flex flex-col justify-between gap-4">
                <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900 aspect-square">
                  {!imgErrors.avatar ? (
                    <img
                      src="/src/assets/images/avatar_presenter_studio_1796808864843.jpg"
                      alt="Custom studio presenter avatar"
                      referrerPolicy="no-referrer"
                      onError={() => markImgError('avatar')}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-zinc-900" />
                  )}
                </div>
                <div className="border border-zinc-800 rounded-2xl p-5 bg-zinc-900/60 space-y-2">
                  <p className="text-xs font-mono text-amber-400">AI Voiceover</p>
                  <p className="text-sm font-medium text-zinc-100">
                    5 expressive studio voices + dual-speaker podcast mode
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <div className="space-y-4">
                <p className="text-xs font-mono text-amber-400">Vertical Feeds & Presenters</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-50 text-balance">
                  Built for vertical Shorts and recurring channel hosts.
                </h2>
                <p className="text-base text-zinc-400 leading-relaxed max-w-2xl">
                  Switch any project to 9:16 vertical for YouTube Shorts, TikTok, and Instagram Reels with a single click. Design custom presenter avatars with lip-synced picture-in-picture overlays and natural voiceovers.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-zinc-800 pt-8">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-zinc-100 font-semibold text-sm">
                    <Mic className="w-4 h-4 text-amber-400" />
                    AI Voice Synthesis
                  </div>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Generate synced studio narration in WAV quality and mux it straight into your 1080p or 4K video export.
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-zinc-100 font-semibold text-sm">
                    <UserCheck className="w-4 h-4 text-amber-400" />
                    Custom Avatar Generator
                  </div>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Create branded hosts, stickman characters, or editorial anchors and reuse them across every episode.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onEnterStudio({
                      aspectRatio: '9:16',
                      style: 'realistic',
                      prompt: '3 midnight habits that quietly double creative output over 90 days.',
                      tab: 'create',
                    })
                  }
                  className="px-4 py-2.5 text-sm font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Create a 9:16 Short
                </button>
                <button
                  type="button"
                  onClick={() => onEnterStudio({ tab: 'avatars' })}
                  className="px-4 py-2.5 text-sm font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-zinc-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Avatar Studio
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities & Series Automation */}
        <section id="capabilities" className="border-t border-zinc-800/80 py-20">
          <div className="max-w-7xl mx-auto px-6 space-y-14">
            <div id="series" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-mono text-amber-400">End-to-End Pipeline</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-50 text-balance">
                  Plan an entire multi-episode series in chat, then automate the calendar.
                </h2>
                <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                  Tell the AI Creative Director what show you want to launch. It maps every episode hook, duration, platform format, and publishing cadence—then tracks views, retention, and shares in one console.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onEnterStudio({ tab: 'director' })}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Chat with AI Director
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 divide-y divide-zinc-800 border border-zinc-800 rounded-2xl bg-zinc-900/40">
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-zinc-100">
                      01. Flexible Prompt-to-Timeline Engine
                    </h3>
                    <p className="text-sm text-zinc-400">
                      Generate 15-second hooks or 5-minute deep dives with editable scene scripts and captions.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-400 whitespace-nowrap shrink-0">
                    5s – 600s
                  </span>
                </div>

                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-zinc-100">
                      02. Multi-Episode Series Blueprinting
                    </h3>
                    <p className="text-sm text-zinc-400">
                      Chat with the Director to spin up 5–10 connected episodes for YouTube, TikTok, and Reels.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-400 whitespace-nowrap shrink-0">
                    AI Director
                  </span>
                </div>

                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-zinc-100">
                      03. Automated Cross-Platform Scheduling
                    </h3>
                    <p className="text-sm text-zinc-400">
                      Queue daily, 3x weekly, or weekly drops with tailored social titles and hashtags.
                    </p>
                  </div>
                  <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                </div>

                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-zinc-100">
                      04. High-Resolution Export & Performance Analytics
                    </h3>
                    <p className="text-sm text-zinc-400">
                      Export 1080p/4K video files with muxed AI audio and inspect retention across feeds.
                    </p>
                  </div>
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-800/80 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 text-xs text-zinc-500">
            <span className="font-display text-base font-bold text-zinc-200">videomaker</span>
            <span aria-hidden="true">·</span>
            <span>Prompt-to-video, Shorts, Avatars & Series Studio</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-zinc-400">
            <button
              type="button"
              onClick={() => onEnterStudio({ tab: 'create' })}
              className="hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Video Studio
            </button>
            <button
              type="button"
              onClick={() => onEnterStudio({ tab: 'templates' })}
              className="hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Templates
            </button>
            <button
              type="button"
              onClick={() => onEnterStudio({ tab: 'director' })}
              className="hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Series Chat
            </button>
            <button
              type="button"
              onClick={() => onEnterStudio({ tab: 'schedule' })}
              className="hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Schedule & Analytics
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
