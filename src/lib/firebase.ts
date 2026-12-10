import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CustomAvatar,
  ScheduledPost,
  VideoProject,
  VideoSeries,
} from '../types/studio';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        displayName: (user.displayName || 'Creator').slice(0, 100),
        photoURL: (user.photoURL || '').slice(0, 1024),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    // If document already exists, update only allowed mutable fields
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: (user.displayName || 'Creator').slice(0, 100),
        photoURL: (user.photoURL || '').slice(0, 1024),
        updatedAt: serverTimestamp(),
      });
    } catch {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

// --- Videos CRUD ---
export async function fetchUserVideos(uid: string): Promise<VideoProject[]> {
  const path = 'videos';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as VideoProject);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveVideoProject(uid: string, project: VideoProject): Promise<void> {
  const safeId = project.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `videos/${safeId}`;
  const payload = {
    id: safeId,
    ownerId: uid,
    title: project.title.slice(0, 180) || 'Untitled Video',
    prompt: project.prompt.slice(0, 2000),
    style: project.style,
    aspectRatio: project.aspectRatio,
    resolution: project.resolution,
    durationSec: Math.max(5, Math.min(600, Math.round(project.durationSec))),
    voiceEnabled: Boolean(project.voiceEnabled),
    voiceName: (project.voiceName || 'Kore').slice(0, 40),
    voiceStyle: (project.voiceStyle || 'Clear creator narrator').slice(0, 120),
    avatarId: (project.avatarId || '').slice(0, 128),
    seriesId: (project.seriesId || '').slice(0, 128),
    ...(project.episodeNumber ? { episodeNumber: Math.max(1, Math.min(100, project.episodeNumber)) } : {}),
    scenes: project.scenes.slice(0, 30),
    socialCopy: project.socialCopy || {
      title: project.title.slice(0, 140),
      description: project.prompt.slice(0, 300),
      hashtags: ['#videomaker'],
    },
    status: project.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'videos', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteVideoProject(videoId: string): Promise<void> {
  const path = `videos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Avatars CRUD ---
export async function fetchUserAvatars(uid: string): Promise<CustomAvatar[]> {
  const path = 'avatars';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CustomAvatar);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCustomAvatar(uid: string, avatar: CustomAvatar): Promise<void> {
  const safeId = avatar.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `avatars/${safeId}`;
  try {
    await setDoc(doc(db, 'avatars', safeId), {
      id: safeId,
      ownerId: uid,
      name: avatar.name.slice(0, 80),
      role: avatar.role.slice(0, 100),
      style: avatar.style,
      voiceName: avatar.voiceName.slice(0, 40),
      bio: (avatar.bio || '').slice(0, 400),
      appearance: avatar.appearance,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCustomAvatar(avatarId: string): Promise<void> {
  const path = `avatars/${avatarId}`;
  try {
    await deleteDoc(doc(db, 'avatars', avatarId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Series CRUD ---
export async function fetchUserSeries(uid: string): Promise<VideoSeries[]> {
  const path = 'series';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as VideoSeries);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveVideoSeries(uid: string, series: VideoSeries): Promise<void> {
  const safeId = series.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `series/${safeId}`;
  try {
    await setDoc(doc(db, 'series', safeId), {
      id: safeId,
      ownerId: uid,
      title: series.title.slice(0, 160),
      premise: series.premise.slice(0, 1500),
      style: series.style,
      aspectRatio: series.aspectRatio,
      cadence: series.cadence,
      targetPlatforms: series.targetPlatforms.slice(0, 5),
      episodes: series.episodes.slice(0, 20),
      status: series.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- Schedules CRUD ---
export async function fetchUserSchedules(uid: string): Promise<ScheduledPost[]> {
  const path = 'schedules';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ScheduledPost);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveScheduledPost(uid: string, post: ScheduledPost): Promise<void> {
  const safeId = post.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `schedules/${safeId}`;
  try {
    await setDoc(doc(db, 'schedules', safeId), {
      id: safeId,
      ownerId: uid,
      videoId: post.videoId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
      videoTitle: post.videoTitle.slice(0, 180),
      platform: post.platform,
      format: post.format,
      scheduledFor: post.scheduledFor.slice(0, 64),
      cadence: (post.cadence || 'Once').slice(0, 40),
      caption: (post.caption || '').slice(0, 1000),
      status: post.status,
      metrics: post.metrics,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateScheduledPostStatus(
  postId: string,
  status: 'scheduled' | 'published' | 'paused',
  metrics?: ScheduledPost['metrics']
): Promise<void> {
  const path = `schedules/${postId}`;
  try {
    await updateDoc(doc(db, 'schedules', postId), {
      status,
      ...(metrics ? { metrics } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteScheduledPost(postId: string): Promise<void> {
  const path = `schedules/${postId}`;
  try {
    await deleteDoc(doc(db, 'schedules', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
