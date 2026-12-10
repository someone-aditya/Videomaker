export type VideoStyle = '3d' | 'animated' | 'realistic' | 'stickman' | 'motion';
export type AspectRatio = '16:9' | '9:16' | '1:1';
export type ExportResolution = '720p' | '1080p' | '4k';
export type StickmanAction =
  | 'run'
  | 'wave'
  | 'think'
  | 'point'
  | 'jump'
  | 'present'
  | 'celebrate'
  | 'build';
export type CameraMotion = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'static';
export type SceneProp = 'rocket' | 'chart' | 'lightbulb' | 'camera' | 'planet' | 'mic' | 'clock' | 'none';
export type SceneTransition = 'fade' | 'slide' | 'cut';

export interface ScenePalette {
  bgTop: string;
  bgBottom: string;
  accent: string;
  ink: string;
}

export interface SceneSpec {
  id: string;
  title: string;
  durationSec: number;
  narration: string;
  caption: string;
  visualDirection: string;
  action: StickmanAction;
  cameraMotion: CameraMotion;
  prop: SceneProp;
  transition: SceneTransition;
  palette: ScenePalette;
}

export interface SocialCopy {
  title: string;
  description: string;
  hashtags: string[];
}

export interface VideoProject {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  style: VideoStyle;
  aspectRatio: AspectRatio;
  resolution: ExportResolution;
  durationSec: number;
  voiceEnabled: boolean;
  voiceName?: string;
  voiceStyle?: string;
  dualSpeaker?: boolean;
  avatarId?: string;
  seriesId?: string;
  episodeNumber?: number;
  scenes: SceneSpec[];
  socialCopy?: SocialCopy;
  status: 'draft' | 'rendered' | 'scheduled' | 'published';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AvatarAppearance {
  skinTone: string;
  hairStyle: 'short' | 'curly' | 'bob' | 'swept' | 'bald' | 'spiky';
  hairColor: string;
  outfitStyle: 'knit' | 'blazer' | 'hoodie' | 'collar';
  outfitColor: string;
  backdropColor: string;
  accentColor: string;
  eyewear: 'none' | 'round' | 'square' | 'shades';
  expression: 'warm' | 'confident' | 'curious' | 'energetic';
  studioMic: boolean;
}

export interface CustomAvatar {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  style: 'studio' | 'animated' | 'stickman' | 'editorial';
  voiceName: string;
  bio?: string;
  appearance: AvatarAppearance;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SeriesEpisode {
  episodeNumber: number;
  title: string;
  hook: string;
  prompt: string;
  durationSec: number;
  platform: 'youtube' | 'tiktok' | 'instagram';
}

export interface VideoSeries {
  id: string;
  ownerId: string;
  title: string;
  premise: string;
  style: VideoStyle;
  aspectRatio: AspectRatio;
  cadence: 'daily' | '3x_week' | 'weekly';
  targetPlatforms: string[];
  episodes: SeriesEpisode[];
  status: 'planning' | 'active' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PostMetrics {
  views: number;
  likes: number;
  shares: number;
  avgRetentionPct: number;
}

export interface ScheduledPost {
  id: string;
  ownerId: string;
  videoId: string;
  videoTitle: string;
  platform: 'youtube' | 'tiktok' | 'instagram';
  format: 'short' | 'long';
  scheduledFor: string;
  cadence?: string;
  caption?: string;
  status: 'scheduled' | 'published' | 'paused';
  metrics: PostMetrics;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TemplateItem {
  id: string;
  title: string;
  category: string;
  style: VideoStyle;
  aspectRatio: AspectRatio;
  durationSec: number;
  resolution: ExportResolution;
  voiceName: string;
  voiceStyle: string;
  prompt: string;
  previewImage?: string;
  hookExample: string;
}

export interface DirectorMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  singleVideoPlan?: {
    title: string;
    prompt: string;
    style: VideoStyle;
    aspectRatio: AspectRatio;
    durationSec: number;
    episodeNumber?: number;
  };
  seriesPlan?: {
    title: string;
    premise: string;
    style: VideoStyle;
    aspectRatio: AspectRatio;
    cadence: 'daily' | '3x_week' | 'weekly';
    targetPlatforms: string[];
    episodes: SeriesEpisode[];
  };
}

export interface ChatSession {
  id: string;
  title: string;
  seriesId?: string;
  messages: DirectorMessage[];
  updatedAt: string;
}

export const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore', tone: 'Warm, articulate studio host' },
  { id: 'Puck', label: 'Puck', tone: 'Upbeat, energetic creator' },
  { id: 'Charon', label: 'Charon', tone: 'Deep cinematic documentary' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Bold, punchy trailer voice' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Calm, crisp explainer' },
] as const;

export const STARTER_AVATARS: CustomAvatar[] = [
  {
    id: 'avatar_starter_maya',
    ownerId: 'local',
    name: 'Maya Chen',
    role: 'Tech & Culture Host',
    style: 'studio',
    voiceName: 'Kore',
    bio: 'Editorial studio host for fast-paced explainers and YouTube deep dives.',
    appearance: {
      skinTone: '#d99b78',
      hairStyle: 'curly',
      hairColor: '#1c1917',
      outfitStyle: 'knit',
      outfitColor: '#27272a',
      backdropColor: '#292018',
      accentColor: '#f59e0b',
      eyewear: 'none',
      expression: 'warm',
      studioMic: true,
    },
  },
  {
    id: 'avatar_starter_leo',
    ownerId: 'local',
    name: 'Leo Sketch',
    role: 'Stickman Narrator',
    style: 'stickman',
    voiceName: 'Puck',
    bio: 'Expressive minimalist stickman character for viral whiteboard & storytime videos.',
    appearance: {
      skinTone: '#fafafa',
      hairStyle: 'spiky',
      hairColor: '#18181b',
      outfitStyle: 'hoodie',
      outfitColor: '#18181b',
      backdropColor: '#f4f4f5',
      accentColor: '#ea580c',
      eyewear: 'round',
      expression: 'energetic',
      studioMic: false,
    },
  },
  {
    id: 'avatar_starter_atlas',
    ownerId: 'local',
    name: 'Atlas Vance',
    role: 'Documentary Voice',
    style: 'editorial',
    voiceName: 'Charon',
    bio: 'Measured, authoritative presenter for long-form history and science series.',
    appearance: {
      skinTone: '#e8be9e',
      hairStyle: 'swept',
      hairColor: '#3f3f46',
      outfitStyle: 'blazer',
      outfitColor: '#0f172a',
      backdropColor: '#090d16',
      accentColor: '#38bdf8',
      eyewear: 'square',
      expression: 'confident',
      studioMic: true,
    },
  },
];

export const TEMPLATES: TemplateItem[] = [
  {
    id: 'tpl_3d_orbital_keynote',
    title: '3D Orbital Explorer',
    category: '3D Cinema',
    style: '3d',
    aspectRatio: '16:9',
    durationSec: 30,
    resolution: '1080p',
    voiceName: 'Charon',
    voiceStyle: 'Cinematic 3D science & space documentary host',
    prompt:
      'Take viewers on a 3D orbital journey around an exoplanet observatory, showing how space telescopes detect atmosphere signatures light-years away.',
    previewImage: '/src/assets/images/style_animated_3d_1796808865117.jpg',
    hookExample: 'A beam of starlight holds the chemistry of another world.',
  },
  {
    id: 'tpl_stickman_founder',
    title: 'Stickman Startup Parable',
    category: 'Stickman Explainer',
    style: 'stickman',
    aspectRatio: '16:9',
    durationSec: 45,
    resolution: '1080p',
    voiceName: 'Puck',
    voiceStyle: 'Witty, fast-paced animated storyteller',
    prompt:
      'A stickman builds a tiny lemonade stand that accidentally scales into an orbital rocket delivery company in 30 days, showing the absurd chaos of startup growth.',
    previewImage: '/src/assets/images/style_stickman_sketch_1796808863842.jpg',
    hookExample: 'Day 1: One lemon. Day 30: Low-Earth orbit.',
  },
  {
    id: 'tpl_short_street_noir',
    title: '60s Midnight City Short',
    category: 'YouTube Shorts / Reels',
    style: 'realistic',
    aspectRatio: '9:16',
    durationSec: 30,
    resolution: '4k',
    voiceName: 'Charon',
    voiceStyle: 'Atmospheric, calm noir narrator',
    prompt:
      'Why cities sound completely different at 3 AM: a cinematic vertical journey through rain-soaked alleyways, flickering neon diners, and early morning bakers.',
    previewImage: '/src/assets/images/short_vertical_showcase_1796808866307.jpg',
    hookExample: 'When 8 million people sleep, the city changes frequency.',
  },
  {
    id: 'tpl_animated_clockwork',
    title: 'Clockwork Fox Workshop',
    category: 'Animated Storytime',
    style: 'animated',
    aspectRatio: '16:9',
    durationSec: 60,
    resolution: '1080p',
    voiceName: 'Kore',
    voiceStyle: 'Warm, whimsical animated film narrator',
    prompt:
      'Inside a sunlit wooden workshop, a clever fox inventor tries to build a machine that bottles forgotten summer afternoons before winter arrives.',
    previewImage: '/src/assets/images/style_animated_3d_1796808865117.jpg',
    hookExample: 'Every gear turned backward, except the smallest brass spring.',
  },
  {
    id: 'tpl_cliff_doc',
    title: 'Edge of the Atlantic',
    category: 'Cinematic Documentary',
    style: 'realistic',
    aspectRatio: '16:9',
    durationSec: 90,
    resolution: '4k',
    voiceName: 'Charon',
    voiceStyle: 'Rich documentary film voice',
    prompt:
      'A sweeping 90-second documentary portrait of remote basalt sea cliffs, lighthouse keepers, and how coastal storms shape the architecture of island villages.',
    previewImage: '/src/assets/images/style_cinematic_real_1796808865169.jpg',
    hookExample: 'Forty miles from the mainland, stone remembers every storm.',
  },
  {
    id: 'tpl_tiktok_habit_loop',
    title: '3-Second Rule Stickman Short',
    category: 'TikTok Viral Hook',
    style: 'stickman',
    aspectRatio: '9:16',
    durationSec: 25,
    resolution: '1080p',
    voiceName: 'Fenrir',
    voiceStyle: 'Punchy, energetic TikTok creator',
    prompt:
      'Explain the psychology of why our brains procrastinate on big tasks and how the 3-second launch trick breaks inertia immediately, featuring a frantic stickman.',
    hookExample: 'Your brain hates starting, not working. Watch this.',
  },
  {
    id: 'tpl_motion_product_drop',
    title: 'Studio Product Keynote',
    category: 'Kinetic Motion',
    style: 'motion',
    aspectRatio: '16:9',
    durationSec: 40,
    resolution: '4k',
    voiceName: 'Zephyr',
    voiceStyle: 'Crisp minimalist hardware launch narrator',
    prompt:
      'A sleek kinetic typography launch film introducing a pocket-sized solar audio synthesizer for field musicians, highlighting battery life, titanium casing, and analog warmth.',
    previewImage: '/src/assets/images/hero_videomaker_studio_1796808865008.jpg',
    hookExample: 'Machined from solid billet. Powered by daylight.',
  },
];
