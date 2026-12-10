import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarCheck,
  Film,
  History,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  StepForward,
  Trash2,
} from 'lucide-react';
import type {
  AspectRatio,
  ChatSession,
  DirectorMessage,
  SeriesEpisode,
  VideoSeries,
  VideoStyle,
} from '../types/studio';
import { makeSafeId } from '../lib/firebase';
import { safeFetchJson } from '../lib/api';

interface SeriesDirectorViewProps {
  chatSessions: ChatSession[];
  activeChatId: string;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  onDeleteChat: (chatId: string) => void;
  onUpdateChatMessages: (chatId: string, messages: DirectorMessage[], title?: string) => void;
  seriesList: VideoSeries[];
  onSaveSeries: (series: VideoSeries) => Promise<void>;
  onLaunchEpisodeInStudio: (episode: {
    title: string;
    prompt: string;
    style: VideoStyle;
    aspectRatio: AspectRatio;
    durationSec: number;
    seriesId?: string;
    episodeNumber?: number;
  }) => void;
  onAutoScheduleSeries: (series: VideoSeries) => Promise<void>;
  ownerId: string;
  autoSendPrompt?: { key: number; text: string } | null;
}

const STARTER_PROMPTS = [
  'Create a 5-episode stickman series explaining hidden psychology tricks for YouTube Shorts and TikTok, 35s each.',
  'Plan a 4-episode 3D sci-fi anthology about lost orbital stations for YouTube 16:9, 60 seconds per episode.',
  'Design a 6-part daily Instagram Reels series showing realistic micro-history mysteries at midnight.',
];

export function SeriesDirectorView({
  chatSessions,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onUpdateChatMessages,
  seriesList,
  onSaveSeries,
  onLaunchEpisodeInStudio,
  onAutoScheduleSeries,
  ownerId,
  autoSendPrompt,
}: SeriesDirectorViewProps) {
  const activeSession =
    chatSessions.find((c) => c.id === activeChatId) || chatSessions[0];
  const messages = activeSession?.messages || [];

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastAutoSendKeyRef = useRef<number>(0);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, isSending, activeChatId]);

  useEffect(() => {
    if (
      autoSendPrompt &&
      autoSendPrompt.key > 0 &&
      autoSendPrompt.key !== lastAutoSendKeyRef.current
    ) {
      lastAutoSendKeyRef.current = autoSendPrompt.key;
      sendMessage(autoSendPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSendPrompt?.key]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || isSending || !activeSession) return;

    const userMsg: DirectorMessage = {
      id: makeSafeId('msg'),
      role: 'user',
      text: content,
    };
    const nextHistory = [...messages, userMsg];
    const isFirstUserMsg = !messages.some((m) => m.role === 'user');
    const derivedTitle = isFirstUserMsg
      ? content.slice(0, 44) + (content.length > 44 ? '...' : '')
      : undefined;

    onUpdateChatMessages(activeSession.id, nextHistory, derivedTitle);
    if (!textOverride) setInput('');
    setIsSending(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const data = await safeFetchJson<{
        reply?: string;
        hasVideoPlan?: boolean;
        singleVideoPlan?: DirectorMessage['singleVideoPlan'];
        hasSeriesPlan?: boolean;
        seriesPlan?: DirectorMessage['seriesPlan'];
      }>('/api/chat/director', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const modelMsg: DirectorMessage = {
        id: makeSafeId('msg'),
        role: 'model',
        text: data.reply || 'Here is a production plan ready to generate.',
        singleVideoPlan: data.hasVideoPlan ? data.singleVideoPlan : undefined,
        seriesPlan: data.hasSeriesPlan ? data.seriesPlan : undefined,
      };
      onUpdateChatMessages(
        activeSession.id,
        [...nextHistory, modelMsg],
        data.seriesPlan?.title || data.singleVideoPlan?.title || derivedTitle
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Director could not reply.');
    } finally {
      setIsSending(false);
    }
  };

  const handleContinueNextEpisode = () => {
    const lastSeries = [...messages].reverse().find((m) => m.seriesPlan)?.seriesPlan;
    const lastSingle = [...messages].reverse().find((m) => m.singleVideoPlan)?.singleVideoPlan;

    let nextEpPrompt =
      'Continue to the next episode right where we left off, with a fresh hook and a full production prompt ready to launch in Studio.';
    if (lastSingle?.episodeNumber) {
      nextEpPrompt = `Continue directly from Episode ${lastSingle.episodeNumber} ("${lastSingle.title}") and write Episode ${
        lastSingle.episodeNumber + 1
      } as a ready-to-generate video plan.`;
    } else if (lastSeries?.episodes?.length) {
      const nextNum = lastSeries.episodes.length + 1;
      nextEpPrompt = `Continue "${lastSeries.title}" with Episode ${nextNum} continuing the story arc, and include it as a singleVideoPlan ready to produce.`;
    }
    sendMessage(nextEpPrompt);
  };

  const handleSaveAndSchedulePlan = async (
    plan: NonNullable<DirectorMessage['seriesPlan']>
  ) => {
    const allowedStyles: VideoStyle[] = ['3d', 'animated', 'realistic', 'stickman', 'motion'];
    const allowedRatios: AspectRatio[] = ['16:9', '9:16', '1:1'];
    const allowedCadences = ['daily', '3x_week', 'weekly'] as const;

    const newSeries: VideoSeries = {
      id: makeSafeId('ser'),
      ownerId,
      title: plan.title.slice(0, 160),
      premise: plan.premise.slice(0, 1500),
      style: allowedStyles.includes(plan.style) ? plan.style : 'animated',
      aspectRatio: allowedRatios.includes(plan.aspectRatio) ? plan.aspectRatio : '9:16',
      cadence: allowedCadences.includes(plan.cadence) ? plan.cadence : '3x_week',
      targetPlatforms: (plan.targetPlatforms?.length ? plan.targetPlatforms : ['youtube', 'tiktok']).slice(
        0,
        5
      ),
      episodes: plan.episodes.slice(0, 20),
      status: 'active',
    };

    await onSaveSeries(newSeries);
    await onAutoScheduleSeries(newSeries);
    setStatusMsg(
      `Saved series "${newSeries.title}" and scheduled all ${newSeries.episodes.length} episodes.`
    );
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const hasPreviousContext = messages.some(
    (m) => m.role === 'user' || m.singleVideoPlan || m.seriesPlan
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-50">
            AI Director Chat & Episode History
          </h2>
          <p className="text-sm text-zinc-400 max-w-2xl">
            Your conversations and episode arcs stay saved here. Pick up any thread anytime to generate the next episode in one click.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-xl hover:bg-amber-300 transition-colors shrink-0 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          New Chat
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Saved Chat History + Active Series */}
        <div className="lg:col-span-4 space-y-5">
          {/* Chat History Card */}
          <div className="border border-zinc-800 bg-zinc-900/50 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-sm font-semibold text-zinc-100">
                  Chat History ({chatSessions.length})
                </h3>
              </div>
            </div>

            <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
              {chatSessions.map((session) => {
                const isActive = session.id === activeSession?.id;
                const userCount = session.messages.filter((m) => m.role === 'user').length;
                return (
                  <div
                    key={session.id}
                    className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors ${
                      isActive
                        ? 'border-amber-400/70 bg-amber-400/10 text-zinc-50'
                        : 'border-zinc-800/80 bg-zinc-950/80 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectChat(session.id)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-semibold truncate">{session.title}</p>
                      <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                        {userCount} {userCount === 1 ? 'message' : 'messages'} ·{' '}
                        {new Date(session.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                    {chatSessions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteChat(session.id)}
                        aria-label={`Delete chat ${session.title}`}
                        className="text-zinc-600 hover:text-red-400 transition-colors p-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Saved Series Slate */}
          <div className="border border-zinc-800 bg-zinc-900/50 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-zinc-100">
                Active Series ({seriesList.length})
              </h3>
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>

            {seriesList.length === 0 ? (
              <p className="text-xs text-zinc-400 leading-relaxed">
                Ask the Director for a multi-episode show, then click “Save & Auto-Schedule Series”.
              </p>
            ) : (
              <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                {seriesList.map((ser) => (
                  <div
                    key={ser.id}
                    className="border border-zinc-800 bg-zinc-950 rounded-xl p-3 space-y-2.5"
                  >
                    <div>
                      <p className="text-[11px] font-mono text-amber-400">
                        {ser.episodes.length} episodes · {ser.cadence} · {ser.style}
                      </p>
                      <h4 className="font-display text-sm font-bold text-zinc-100">
                        {ser.title}
                      </h4>
                    </div>
                    <div className="space-y-1">
                      {ser.episodes.slice(0, 4).map((ep) => (
                        <button
                          key={ep.episodeNumber}
                          type="button"
                          onClick={() =>
                            onLaunchEpisodeInStudio({
                              title: ep.title,
                              prompt: ep.prompt,
                              style: ser.style,
                              aspectRatio: ser.aspectRatio,
                              durationSec: ep.durationSec,
                              seriesId: ser.id,
                              episodeNumber: ep.episodeNumber,
                            })
                          }
                          className="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="truncate">
                            Ep {ep.episodeNumber}: {ep.title}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                            {ep.durationSec}s
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Chat Conversation */}
        <div className="lg:col-span-8 border border-zinc-800 bg-zinc-900/50 rounded-2xl flex flex-col h-[640px]">
          <div className="p-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((sp, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => sendMessage(sp)}
                  className="text-left text-[11px] px-2.5 py-1 rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-amber-400 transition-colors cursor-pointer truncate max-w-[240px]"
                >
                  {sp}
                </button>
              ))}
            </div>

            {hasPreviousContext && (
              <button
                type="button"
                disabled={isSending}
                onClick={handleContinueNextEpisode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-zinc-100 text-zinc-950 rounded-lg hover:bg-amber-300 disabled:opacity-50 shrink-0 cursor-pointer"
              >
                <StepForward className="w-3.5 h-3.5" />
                Continue Next Episode
              </button>
            )}
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                } space-y-3`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-amber-400 text-zinc-950 font-medium'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-200'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Single Video / Episode Action Card */}
                {msg.singleVideoPlan && (
                  <div className="w-full max-w-xl border border-zinc-800 bg-zinc-950 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-amber-400">
                          {msg.singleVideoPlan.episodeNumber
                            ? `Episode ${msg.singleVideoPlan.episodeNumber} · `
                            : ''}
                          {msg.singleVideoPlan.style} · {msg.singleVideoPlan.aspectRatio} ·{' '}
                          {msg.singleVideoPlan.durationSec}s
                        </p>
                        <h4 className="font-display text-base font-bold text-zinc-100">
                          {msg.singleVideoPlan.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLaunchEpisodeInStudio(msg.singleVideoPlan!)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 shrink-0 cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5" />
                        Make Video
                      </button>
                    </div>
                    <p className="text-xs text-zinc-400">{msg.singleVideoPlan.prompt}</p>
                  </div>
                )}

                {/* Multi-Episode Series Blueprint */}
                {msg.seriesPlan && (
                  <div className="w-full border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                      <div className="space-y-1">
                        <p className="text-xs font-mono text-amber-400">
                          {msg.seriesPlan.episodes.length} Episodes · {msg.seriesPlan.style} ·{' '}
                          {msg.seriesPlan.aspectRatio} · {msg.seriesPlan.cadence}
                        </p>
                        <h4 className="font-display text-lg font-bold text-zinc-100">
                          {msg.seriesPlan.title}
                        </h4>
                        <p className="text-xs text-zinc-400 max-w-2xl">
                          {msg.seriesPlan.premise}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSaveAndSchedulePlan(msg.seriesPlan!)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 shrink-0 cursor-pointer"
                      >
                        <CalendarCheck className="w-3.5 h-3.5" />
                        Save & Auto-Schedule Series
                      </button>
                    </div>

                    <div className="divide-y divide-zinc-800/70">
                      {msg.seriesPlan.episodes.map((ep: SeriesEpisode) => (
                        <div
                          key={ep.episodeNumber}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs font-mono text-zinc-400">
                              Ep {ep.episodeNumber} · {ep.platform} · {ep.durationSec}s
                            </p>
                            <p className="text-sm font-semibold text-zinc-100">{ep.title}</p>
                            <p className="text-xs text-zinc-400 truncate">
                              Hook: “{ep.hook}”
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onLaunchEpisodeInStudio({
                                title: ep.title,
                                prompt: ep.prompt,
                                style: msg.seriesPlan!.style,
                                aspectRatio: msg.seriesPlan!.aspectRatio,
                                durationSec: ep.durationSec,
                                episodeNumber: ep.episodeNumber,
                              })
                            }
                            className="px-3 py-1.5 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-amber-400 shrink-0 cursor-pointer"
                          >
                            Make Episode
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                Director is drafting episodes...
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="mx-5 mb-2 border border-red-500/40 bg-red-500/10 text-red-200 rounded-lg px-3 py-2 text-xs">
              {errorMsg}
            </div>
          )}
          {statusMsg && !errorMsg && (
            <div className="mx-5 mb-2 border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 rounded-lg px-3 py-2 text-xs">
              {statusMsg}
            </div>
          )}

          <form
            onSubmit={handleFormSubmit}
            className="p-4 border-t border-zinc-800 flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe your video, series, or say 'continue to episode 2'..."
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-amber-400 text-zinc-950 rounded-xl hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
