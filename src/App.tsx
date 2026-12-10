import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Film,
  Home,
  LayoutTemplate,
  LogIn,
  LogOut,
  MessageSquare,
  UserCheck,
} from 'lucide-react';
import {
  auth,
  deleteCustomAvatar,
  deleteScheduledPost,
  deleteVideoProject,
  ensureUserProfile,
  fetchUserAvatars,
  fetchUserSchedules,
  fetchUserSeries,
  fetchUserVideos,
  makeSafeId,
  saveCustomAvatar,
  saveScheduledPost,
  saveVideoProject,
  saveVideoSeries,
  signInWithGoogle,
  signOutUser,
  testConnection,
  updateScheduledPostStatus,
} from './lib/firebase';
import {
  STARTER_AVATARS,
  type AspectRatio,
  type ChatSession,
  type CustomAvatar,
  type DirectorMessage,
  type ScheduledPost,
  type TemplateItem,
  type VideoProject,
  type VideoSeries,
  type VideoStyle,
} from './types/studio';
import { LandingPage } from './components/LandingPage';
import { VideoStudioView } from './components/VideoStudioView';
import { TemplateLibraryView } from './components/TemplateLibraryView';
import { AvatarStudioView } from './components/AvatarStudioView';
import { SeriesDirectorView } from './components/SeriesDirectorView';
import { SchedulerAnalyticsView } from './components/SchedulerAnalyticsView';

type StudioTab = 'create' | 'templates' | 'avatars' | 'director' | 'schedule';

const DEFAULT_PROJECT: VideoProject = {
  id: 'vid_starter_hydrothermal',
  ownerId: 'local',
  title: 'Hydrothermal Worlds Below',
  prompt:
    'Explain how deep-sea hydrothermal vents sustain alien ecosystems without sunlight using vivid animated storytelling.',
  style: '3d',
  aspectRatio: '16:9',
  resolution: '1080p',
  durationSec: 30,
  voiceEnabled: true,
  voiceName: 'Kore',
  voiceStyle: 'Clear, curious science documentary narrator',
  dualSpeaker: false,
  avatarId: 'avatar_starter_maya',
  status: 'draft',
  socialCopy: {
    title: 'Life Without Sunlight: Deep Ocean Vents',
    description:
      'Two miles beneath the Pacific, superheated mineral chimneys power entire ecosystems without a single photon of sunlight.',
    hashtags: ['#science', '#animation', '#ocean', '#videomaker'],
  },
  scenes: [
    {
      id: 'scene_1',
      title: 'The Abyssal Night',
      durationSec: 10,
      narration:
        'Two miles below the ocean surface, sunlight vanishes completely, yet life thrives around volcanic chimneys.',
      caption: 'Life Thriving Without Sunlight',
      visualDirection: 'Deep indigo ocean trench illuminated by glowing amber mineral vents',
      action: 'present',
      cameraMotion: 'zoom-in',
      prop: 'planet',
      transition: 'fade',
      palette: {
        bgTop: '#070b14',
        bgBottom: '#131d33',
        accent: '#f59e0b',
        ink: '#f8fafc',
      },
    },
    {
      id: 'scene_2',
      title: 'Chemosynthesis Engine',
      durationSec: 10,
      narration:
        'Instead of photosynthesis, microbes harvest chemical energy directly from superheated hydrogen sulfide.',
      caption: 'Microbes Powered by Chemistry',
      visualDirection: 'Animated glowing energy particles rising around thriving tube worms',
      action: 'build',
      cameraMotion: 'pan-right',
      prop: 'lightbulb',
      transition: 'slide',
      palette: {
        bgTop: '#0d1526',
        bgBottom: '#1a2742',
        accent: '#38bdf8',
        ink: '#f8fafc',
      },
    },
    {
      id: 'scene_3',
      title: 'Blueprint for Europa',
      durationSec: 10,
      narration:
        'These hidden oases prove habitable worlds could exist beneath the icy oceans of Europa and Enceladus.',
      caption: 'Oceans Beyond Earth',
      visualDirection: 'Camera ascends toward starry horizon with orbital moon visual',
      action: 'celebrate',
      cameraMotion: 'zoom-out',
      prop: 'rocket',
      transition: 'fade',
      palette: {
        bgTop: '#09090b',
        bgBottom: '#1e1b4b',
        accent: '#fbbf24',
        ink: '#fafafa',
      },
    },
  ],
};

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw === 'undefined' || raw === 'null') return fallback;
    return JSON.parse(raw) as T;
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
    return fallback;
  }
}

function createInitialChatSession(): ChatSession {
  return {
    id: makeSafeId('chat'),
    title: 'New Series Chat',
    messages: [
      {
        id: 'msg_welcome',
        role: 'model',
        text: 'Tell me what video or multi-episode series you want to make. Your chat history is saved here so you can always come back and continue to the next episode.',
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export default function App() {
  const [view, setView] = useState<'landing' | 'studio'>('landing');
  const [activeTab, setActiveTab] = useState<StudioTab>('create');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentProject, setCurrentProject] = useState<VideoProject>(DEFAULT_PROJECT);
  const [autoGenerateKey, setAutoGenerateKey] = useState<number>(0);
  const [autoSendPrompt, setAutoSendPrompt] = useState<{ key: number; text: string } | null>(
    null
  );

  const [savedVideos, setSavedVideos] = useState<VideoProject[]>(() =>
    loadLocal('vm_videos', [])
  );
  const [customAvatars, setCustomAvatars] = useState<CustomAvatar[]>(() =>
    loadLocal('vm_avatars', [])
  );
  const [seriesList, setSeriesList] = useState<VideoSeries[]>(() =>
    loadLocal('vm_series', [])
  );
  const [schedules, setSchedules] = useState<ScheduledPost[]>(() =>
    loadLocal('vm_schedules', [])
  );
  const [chatSessions, setChatSessions] = useState<ChatSession[]>(() => {
    const loaded = loadLocal<ChatSession[]>('vm_chat_sessions', []);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : [createInitialChatSession()];
  });
  const [activeChatId, setActiveChatId] = useState<string>(() => {
    const savedId = loadLocal<string>('vm_active_chat_id', '');
    return savedId || '';
  });

  const allAvatars = [...customAvatars, ...STARTER_AVATARS];
  const ownerId = user?.uid || 'local';
  const resolvedActiveChatId =
    chatSessions.find((c) => c.id === activeChatId)?.id || chatSessions[0]?.id || '';

  // Startup connection check & auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await ensureUserProfile(nextUser);
          const [vids, avs, ser, sch] = await Promise.all([
            fetchUserVideos(nextUser.uid),
            fetchUserAvatars(nextUser.uid),
            fetchUserSeries(nextUser.uid),
            fetchUserSchedules(nextUser.uid),
          ]);
          setSavedVideos(vids);
          setCustomAvatars(avs);
          setSeriesList(ser);
          setSchedules(sch);
        } catch (err) {
          console.error('Failed loading user workspace:', err);
        }
      }
    });
    return unsub;
  }, []);

  // Persist local guest workspace when signed out
  useEffect(() => {
    if (!user && authReady) {
      localStorage.setItem('vm_videos', JSON.stringify(savedVideos));
      localStorage.setItem('vm_avatars', JSON.stringify(customAvatars));
      localStorage.setItem('vm_series', JSON.stringify(seriesList));
      localStorage.setItem('vm_schedules', JSON.stringify(schedules));
    }
  }, [savedVideos, customAvatars, seriesList, schedules, user, authReady]);

  // Persist chat history in localStorage regardless of auth state
  useEffect(() => {
    try {
      localStorage.setItem('vm_chat_sessions', JSON.stringify(chatSessions));
      if (resolvedActiveChatId) {
        localStorage.setItem('vm_active_chat_id', JSON.stringify(resolvedActiveChatId));
      }
    } catch {
      // ignore storage quota errors
    }
  }, [chatSessions, resolvedActiveChatId]);

  const handleEnterStudio = (options?: {
    prompt?: string;
    style?: VideoStyle;
    aspectRatio?: AspectRatio;
    tab?: StudioTab;
  }) => {
    if (options?.prompt || options?.style || options?.aspectRatio) {
      setCurrentProject((prev) => ({
        ...prev,
        id: makeSafeId('vid'),
        ownerId,
        title: options.prompt ? options.prompt.slice(0, 48) : prev.title,
        prompt: options.prompt ?? prev.prompt,
        style: options.style ?? prev.style,
        aspectRatio: options.aspectRatio ?? prev.aspectRatio,
      }));
      if (options.prompt) {
        setAutoGenerateKey((k) => k + 1);
      }
    }
    setActiveTab(options?.tab || 'create');
    setView('studio');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleNewChat = () => {
    const fresh = createInitialChatSession();
    setChatSessions((prev) => [fresh, ...prev]);
    setActiveChatId(fresh.id);
  };

  const handleDeleteChat = (chatId: string) => {
    setChatSessions((prev) => {
      const filtered = prev.filter((c) => c.id !== chatId);
      return filtered.length > 0 ? filtered : [createInitialChatSession()];
    });
  };

  const handleUpdateChatMessages = (
    chatId: string,
    messages: DirectorMessage[],
    title?: string
  ) => {
    setChatSessions((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? {
              ...c,
              title: title || c.title,
              messages,
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );
  };

  const handleContinueNextEpisode = (proj: VideoProject) => {
    const epNum = proj.episodeNumber || 1;
    const nextEpNum = epNum + 1;
    const promptText = `We just made "${proj.title}" (Episode ${epNum}, ${proj.style}, ${proj.aspectRatio}, ${proj.durationSec}s) from this prompt: "${proj.prompt}". Please write Episode ${nextEpNum} continuing directly from this story as a ready-to-make singleVideoPlan.`;

    setActiveTab('director');
    setAutoSendPrompt({ key: Date.now(), text: promptText });
  };

  const handleSaveProject = async (project: VideoProject) => {
    const clean: VideoProject = {
      ...project,
      id: project.id || makeSafeId('vid'),
      ownerId,
    };
    setSavedVideos((prev) => [clean, ...prev.filter((v) => v.id !== clean.id)]);
    if (user) {
      await saveVideoProject(user.uid, clean);
    }
  };

  const handleDeleteProject = async (videoId: string) => {
    setSavedVideos((prev) => prev.filter((v) => v.id !== videoId));
    if (user) {
      await deleteVideoProject(videoId);
    }
  };

  const handleSaveAvatar = async (avatar: CustomAvatar) => {
    const clean: CustomAvatar = { ...avatar, ownerId };
    setCustomAvatars((prev) => [clean, ...prev.filter((a) => a.id !== clean.id)]);
    if (user) {
      await saveCustomAvatar(user.uid, clean);
    }
  };

  const handleDeleteAvatar = async (avatarId: string) => {
    setCustomAvatars((prev) => prev.filter((a) => a.id !== avatarId));
    if (user) {
      await deleteCustomAvatar(avatarId);
    }
  };

  const handleSaveSeries = async (series: VideoSeries) => {
    const clean: VideoSeries = { ...series, ownerId };
    setSeriesList((prev) => [clean, ...prev.filter((s) => s.id !== clean.id)]);
    if (user) {
      await saveVideoSeries(user.uid, clean);
    }
  };

  const handleSchedulePost = async (postData: Omit<ScheduledPost, 'id' | 'ownerId'>) => {
    const post: ScheduledPost = {
      ...postData,
      id: makeSafeId('sch'),
      ownerId,
    };
    setSchedules((prev) => [post, ...prev]);
    if (user) {
      await saveScheduledPost(user.uid, post);
    }
  };

  const handleAutoScheduleSeries = async (series: VideoSeries) => {
    const intervalDays = series.cadence === 'daily' ? 1 : series.cadence === '3x_week' ? 2 : 7;
    const baseTime = Date.now() + 3600_000;

    for (let i = 0; i < series.episodes.length; i++) {
      const ep = series.episodes[i];
      const dropDate = new Date(baseTime + i * intervalDays * 86400_000).toISOString();
      await handleSchedulePost({
        videoId: makeSafeId(`ep${ep.episodeNumber}`),
        videoTitle: `${series.title} · Ep ${ep.episodeNumber}: ${ep.title}`,
        platform: ep.platform || 'youtube',
        format: series.aspectRatio === '9:16' ? 'short' : 'long',
        scheduledFor: dropDate,
        cadence: series.cadence,
        caption: `${ep.hook} #videomaker #series`,
        status: 'scheduled',
        metrics: {
          views: 0,
          likes: 0,
          shares: 0,
          avgRetentionPct: 0,
        },
      });
    }
  };

  const handleTogglePostStatus = async (
    post: ScheduledPost,
    nextStatus: 'scheduled' | 'published' | 'paused'
  ) => {
    const nextMetrics =
      nextStatus === 'published' && post.metrics.views === 0
        ? {
            views: 1420 + Math.floor(Math.random() * 4800),
            likes: 140 + Math.floor(Math.random() * 520),
            shares: 38 + Math.floor(Math.random() * 140),
            avgRetentionPct: 68 + Math.floor(Math.random() * 24),
          }
        : post.metrics;

    setSchedules((prev) =>
      prev.map((s) =>
        s.id === post.id ? { ...s, status: nextStatus, metrics: nextMetrics } : s
      )
    );
    if (user) {
      await updateScheduledPostStatus(post.id, nextStatus, nextMetrics);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== postId));
    if (user) {
      await deleteScheduledPost(postId);
    }
  };

  const handleUseTemplate = (tpl: TemplateItem) => {
    setCurrentProject({
      ...DEFAULT_PROJECT,
      id: makeSafeId('vid'),
      ownerId,
      title: tpl.title,
      prompt: tpl.prompt,
      style: tpl.style,
      aspectRatio: tpl.aspectRatio,
      durationSec: tpl.durationSec,
      resolution: tpl.resolution,
      voiceEnabled: true,
      voiceName: tpl.voiceName,
      voiceStyle: tpl.voiceStyle,
      status: 'draft',
    });
    setAutoGenerateKey((k) => k + 1);
    setActiveTab('create');
  };

  if (view === 'landing') {
    return <LandingPage onEnterStudio={handleEnterStudio} />;
  }

  const navItems: { id: StudioTab; label: string; icon: typeof Film }[] = [
    { id: 'create', label: 'Video Studio', icon: Film },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'avatars', label: 'Avatar Studio', icon: UserCheck },
    { id: 'director', label: 'Series Chat', icon: MessageSquare },
    { id: 'schedule', label: 'Schedule & Analytics', icon: BarChart3 },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeTab)?.label || 'Video Studio';

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col lg:flex-row">
      {/* Studio Sidebar */}
      <aside className="lg:w-64 border-b lg:border-b-0 lg:border-r border-zinc-800 bg-zinc-950 flex flex-col justify-between shrink-0">
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="font-display text-xl font-bold tracking-tight text-zinc-50 hover:text-amber-400 transition-colors cursor-pointer"
            >
              videomaker
            </button>
            <button
              type="button"
              onClick={() => setView('landing')}
              title="Back to Landing Page"
              className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg border border-zinc-800 cursor-pointer"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-zinc-900 text-amber-400 border border-zinc-800'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/50 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Sync Card */}
        <div className="p-5 border-t border-zinc-800 hidden lg:block space-y-3">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Creator'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-zinc-700 object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center">
                    {(user.displayName || 'C')[0]}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-100 truncate">
                    {user.displayName || 'Creator'}
                  </p>
                  <p className="text-[11px] text-zinc-500">Cloud sync active</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOutUser()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-800 text-zinc-300 rounded-lg hover:border-zinc-600 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sign in with Google to save videos, avatars, and series to your cloud workspace.
              </p>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold bg-zinc-100 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in with Google
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-zinc-800 px-6 py-3.5 flex items-center justify-between gap-4 bg-[#09090b]">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 truncate">
            <span>videomaker</span>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-100">{activeNavLabel}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!user && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-zinc-100 text-zinc-950 rounded-lg cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('landing')}
              className="px-3 py-1.5 text-xs font-medium border border-zinc-800 text-zinc-300 rounded-lg hover:border-zinc-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Landing Page
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'create' && (
            <VideoStudioView
              project={currentProject}
              onChangeProject={setCurrentProject}
              savedVideos={savedVideos}
              onSaveProject={handleSaveProject}
              onDeleteProject={handleDeleteProject}
              avatars={allAvatars}
              onSchedulePost={handleSchedulePost}
              ownerId={ownerId}
              autoGenerateKey={autoGenerateKey}
              onContinueNextEpisode={handleContinueNextEpisode}
            />
          )}

          {activeTab === 'templates' && (
            <TemplateLibraryView onUseTemplate={handleUseTemplate} />
          )}

          {activeTab === 'avatars' && (
            <AvatarStudioView
              avatars={allAvatars}
              onSaveAvatar={handleSaveAvatar}
              onDeleteAvatar={handleDeleteAvatar}
              onUseInVideo={(av) => {
                setCurrentProject((prev) => ({
                  ...prev,
                  avatarId: av.id,
                  voiceName: av.voiceName || prev.voiceName,
                }));
                setActiveTab('create');
              }}
              ownerId={ownerId}
            />
          )}

          {activeTab === 'director' && (
            <SeriesDirectorView
              chatSessions={chatSessions}
              activeChatId={resolvedActiveChatId}
              onSelectChat={setActiveChatId}
              onNewChat={handleNewChat}
              onDeleteChat={handleDeleteChat}
              onUpdateChatMessages={handleUpdateChatMessages}
              seriesList={seriesList}
              onSaveSeries={handleSaveSeries}
              onAutoScheduleSeries={handleAutoScheduleSeries}
              onLaunchEpisodeInStudio={(ep) => {
                setCurrentProject((prev) => ({
                  ...prev,
                  id: makeSafeId('vid'),
                  ownerId,
                  title: ep.title,
                  prompt: ep.prompt,
                  style: ep.style,
                  aspectRatio: ep.aspectRatio,
                  durationSec: ep.durationSec,
                  seriesId: ep.seriesId,
                  episodeNumber: ep.episodeNumber,
                }));
                setAutoGenerateKey((k) => k + 1);
                setActiveTab('create');
              }}
              ownerId={ownerId}
              autoSendPrompt={autoSendPrompt}
            />
          )}

          {activeTab === 'schedule' && (
            <SchedulerAnalyticsView
              schedules={schedules}
              onTogglePostStatus={handleTogglePostStatus}
              onDeletePost={handleDeletePost}
            />
          )}
        </main>
      </div>
    </div>
  );
}
