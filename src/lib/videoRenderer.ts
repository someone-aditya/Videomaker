import type {
  AspectRatio,
  CustomAvatar,
  ExportResolution,
  SceneProp,
  SceneSpec,
  StickmanAction,
  VideoProject,
} from '../types/studio';
import { renderThreeFrame } from './threeVideoEngine';
import { buildAviBlob } from './aviMuxer';

export function getExportDimensions(
  aspectRatio: AspectRatio,
  resolution: ExportResolution
): { width: number; height: number } {
  if (aspectRatio === '16:9') {
    if (resolution === '4k') return { width: 3840, height: 2160 };
    if (resolution === '1080p') return { width: 1920, height: 1080 };
    return { width: 1280, height: 720 };
  }
  if (aspectRatio === '9:16') {
    if (resolution === '4k') return { width: 2160, height: 3840 };
    if (resolution === '1080p') return { width: 1080, height: 1920 };
    return { width: 720, height: 1280 };
  }
  if (resolution === '4k') return { width: 2160, height: 2160 };
  if (resolution === '1080p') return { width: 1080, height: 1080 };
  return { width: 720, height: 720 };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawProp2DFallback(
  ctx: CanvasRenderingContext2D,
  prop: SceneProp,
  cx: number,
  cy: number,
  scale: number,
  t: number,
  accent: string,
  ink: string
) {
  if (prop === 'none') return;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 3.2) * 8);
  ctx.scale(scale, scale);
  ctx.strokeStyle = ink;
  ctx.fillStyle = accent;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStickman2DFallback(
  ctx: CanvasRenderingContext2D,
  action: StickmanAction,
  x: number,
  y: number,
  scale: number,
  t: number,
  strokeColor: string,
  accentColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const jumpY = action === 'jump' || action === 'celebrate' ? -Math.abs(Math.sin(t * 4.5)) * 40 : 0;
  ctx.translate(0, jumpY);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.lineTo(0, 38);
  ctx.moveTo(0, -32);
  ctx.lineTo(-35, 0);
  ctx.moveTo(0, -32);
  ctx.lineTo(35, -10);
  ctx.moveTo(0, 38);
  ctx.lineTo(-24, 110);
  ctx.moveTo(0, 38);
  ctx.lineTo(24, 110);
  ctx.stroke();
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(0, -75, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAvatarPiP(
  ctx: CanvasRenderingContext2D,
  avatar: CustomAvatar,
  x: number,
  y: number,
  size: number,
  t: number,
  isSpeaking: boolean
) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = avatar.appearance.backdropColor || '#18181b';
  drawRoundedRect(ctx, 0, 0, size, size, size * 0.14);
  ctx.fill();

  ctx.strokeStyle = avatar.appearance.accentColor || '#f59e0b';
  ctx.lineWidth = Math.max(2, size * 0.025);
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, 0, 0, size, size, size * 0.14);
  ctx.clip();

  const cx = size / 2;
  const cy = size * 0.48 + Math.sin(t * 2.5) * (size * 0.012);

  ctx.fillStyle = avatar.appearance.outfitColor || '#27272a';
  ctx.beginPath();
  ctx.ellipse(cx, size * 0.96, size * 0.36, size * 0.25, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = avatar.appearance.skinTone || '#d99b78';
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.2, size * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  if (avatar.appearance.hairStyle !== 'bald') {
    ctx.fillStyle = avatar.appearance.hairColor || '#1c1917';
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.07, size * 0.21, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
  }

  const blink = Math.sin(t * 1.9) > 0.96;
  ctx.fillStyle = '#09090b';
  if (blink) {
    ctx.fillRect(cx - size * 0.09, cy - size * 0.02, size * 0.05, size * 0.012);
    ctx.fillRect(cx + size * 0.04, cy - size * 0.02, size * 0.05, size * 0.012);
  } else {
    ctx.beginPath();
    ctx.arc(cx - size * 0.065, cy - size * 0.02, size * 0.022, 0, Math.PI * 2);
    ctx.arc(cx + size * 0.065, cy - size * 0.02, size * 0.022, 0, Math.PI * 2);
    ctx.fill();
  }

  const openAmt = isSpeaking ? 0.018 + Math.abs(Math.sin(t * 14)) * 0.032 : 0.008;
  ctx.fillStyle = isSpeaking ? '#7f1d1d' : '#18181b';
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.1, size * 0.055, size * openAmt, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: VideoProject,
  currentTimeSec: number,
  avatar?: CustomAvatar | null
) {
  const scenes = project.scenes;
  if (!scenes.length) return;

  let elapsed = 0;
  let activeScene: SceneSpec = scenes[0];
  let sceneTime = 0;
  let sceneIndex = 0;

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if (currentTimeSec <= elapsed + s.durationSec || i === scenes.length - 1) {
      activeScene = s;
      sceneTime = Math.max(0, currentTimeSec - elapsed);
      sceneIndex = i;
      break;
    }
    elapsed += s.durationSec;
  }

  const progress = Math.min(1, sceneTime / Math.max(1, activeScene.durationSec));
  const unit = Math.min(width, height) / 1000;
  const { bgTop, bgBottom, accent, ink } = activeScene.palette;

  // 1. Primary 3D WebGL Render (Three.js) composited onto output canvas
  const threeCanvas = renderThreeFrame(
    width,
    height,
    project.style,
    activeScene,
    currentTimeSec,
    progress
  );

  if (threeCanvas) {
    ctx.drawImage(threeCanvas, 0, 0, width, height);
  } else {
    // 2D fallback if WebGL is unavailable
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, project.style === 'stickman' ? '#f5f2eb' : bgTop);
    grad.addColorStop(1, project.style === 'stickman' ? '#e7e2d5' : bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    drawStickman2DFallback(ctx, activeScene.action, width * 0.38, height * 0.54, unit * 1.5, currentTimeSec, ink, accent);
    drawProp2DFallback(ctx, activeScene.prop, width * 0.72, height * 0.44, unit * 1.4, currentTimeSec, accent, ink);
  }

  // Subtle bottom gradient scrim so typography stays razor sharp over 3D geometry
  const scrim = ctx.createLinearGradient(0, height * 0.65, 0, height);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(1, project.style === 'stickman' ? 'rgba(24,24,27,0.28)' : 'rgba(9,9,11,0.72)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.65, width, height * 0.35);

  // 2. Scene Header & Editorial Index
  const isLightCanvas = project.style === 'stickman';
  const primaryText = isLightCanvas ? '#18181b' : '#fafafa';
  const mutedText = isLightCanvas ? 'rgba(24,24,27,0.72)' : 'rgba(250,250,250,0.78)';

  ctx.fillStyle = isLightCanvas ? 'rgba(255,255,255,0.76)' : 'rgba(9,9,11,0.58)';
  const tagText = `0${sceneIndex + 1} / 0${scenes.length} · ${activeScene.title.toUpperCase()}`;
  ctx.font = `600 ${Math.round(22 * unit)}px "JetBrains Mono", monospace`;
  const tagWidth = Math.min(width * 0.65, ctx.measureText(tagText).width + 36 * unit);
  drawRoundedRect(ctx, width * 0.06, height * 0.06, tagWidth, 44 * unit, 10 * unit);
  ctx.fill();

  ctx.fillStyle = mutedText;
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, width * 0.06 + 18 * unit, height * 0.06 + 22 * unit, tagWidth - 28 * unit);

  // 3. Word-by-Word Kinetic Karaoke Caption Bar
  const captionBoxW = width * 0.88;
  const captionX = width * 0.06;
  const captionY = height * 0.78;
  ctx.fillStyle = isLightCanvas ? 'rgba(255,255,255,0.9)' : 'rgba(9,9,11,0.78)';
  drawRoundedRect(ctx, captionX, captionY, captionBoxW, height * 0.145, 18 * unit);
  ctx.fill();

  ctx.strokeStyle = isLightCanvas ? 'rgba(24,24,27,0.12)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = Math.max(1, 2 * unit);
  ctx.stroke();

  const words = (activeScene.caption || activeScene.title).split(/\s+/).filter(Boolean);
  const activeWordIdx = Math.min(words.length - 1, Math.floor(progress * words.length * 1.05));
  const fontSize = Math.round(36 * unit);
  ctx.font = `700 ${fontSize}px "Bricolage Grotesque", sans-serif`;
  ctx.textBaseline = 'middle';

  // Render words inline with active word highlighted in accent color
  let curX = captionX + 28 * unit;
  let curY = captionY + height * 0.05;
  const maxLineX = captionX + captionBoxW - 28 * unit;
  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const word = words[wIdx] + ' ';
    const wWidth = ctx.measureText(word).width;
    if (curX + wWidth > maxLineX && curX > captionX + 32 * unit) {
      curX = captionX + 28 * unit;
      curY = captionY + height * 0.1;
    }
    ctx.fillStyle = wIdx <= activeWordIdx ? accent : primaryText;
    ctx.fillText(word, curX, curY);
    curX += wWidth;
  }

  // 4. Live Audio Waveform Indicator when Voiceover is enabled
  if (project.voiceEnabled) {
    const barCount = 12;
    const baseWaveX = width * 0.06;
    const baseWaveY = height * 0.745;
    for (let b = 0; b < barCount; b++) {
      const h = (8 + Math.abs(Math.sin(currentTimeSec * 9 + b * 0.7)) * 22) * unit;
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, baseWaveX + b * 11 * unit, baseWaveY - h, 6 * unit, h, 3 * unit);
      ctx.fill();
    }
  }

  // 5. Optional Custom Avatar PiP Presenter
  if (avatar) {
    const pipSize = Math.round(160 * unit);
    drawAvatarPiP(
      ctx,
      avatar,
      width - pipSize - width * 0.06,
      height * 0.06,
      pipSize,
      currentTimeSec,
      project.voiceEnabled
    );
  }

  // 6. Smooth Scene Transition
  if (activeScene.transition === 'fade' && sceneTime < 0.35) {
    ctx.fillStyle = `rgba(9,9,11,${1 - sceneTime / 0.35})`;
    ctx.fillRect(0, 0, width, height);
  } else if (activeScene.transition === 'slide' && sceneTime < 0.3) {
    const wipe = 1 - sceneTime / 0.3;
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width * wipe * 0.15, height);
  }
}

async function decodeBase64Audio(audioBase64: string): Promise<AudioBuffer | null> {
  try {
    const ctx = new AudioContext();
    const raw = atob(audioBase64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
    await ctx.close().catch(() => {});
    return decoded;
  } catch (err) {
    console.warn('Could not decode audio track:', err);
    return null;
  }
}

function getSafeFilename(project: VideoProject, ext: string): string {
  const safeTitle =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'videomaker-export';
  return `${safeTitle}-${project.resolution}.${ext}`;
}

// Fast Deterministic 3D AVI Video Export (MJPEG + PCM 16-bit Audio)
// Renders every frame deterministically without real-time wall-clock waiting!
export async function exportFastAviVideo(options: {
  project: VideoProject;
  avatar?: CustomAvatar | null;
  audioBase64?: string | null;
  onProgress: (pct: number) => void;
}): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const { project, avatar, audioBase64, onProgress } = options;
  // Cap AVI frame resolution cleanly at 1080p max so browser memory stays smooth on long videos
  const targetRes: ExportResolution =
    project.resolution === '4k' && project.durationSec > 45 ? '1080p' : project.resolution;
  const { width, height } = getExportDimensions(project.aspectRatio, targetRes);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const fps = 24;
  const totalSec = Math.max(3, project.durationSec);
  const totalFrames = Math.ceil(totalSec * fps);
  const frames: Uint8Array[] = [];

  const audioBuffer = audioBase64 ? await decodeBase64Audio(audioBase64) : null;

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    renderVideoFrame(ctx, width, height, project, t, avatar);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Frame JPEG encoding failed'))),
        'image/jpeg',
        0.9
      );
    });
    const arr = new Uint8Array(await blob.arrayBuffer());
    frames.push(arr);

    if (f % 4 === 0 || f === totalFrames - 1) {
      onProgress(Math.min(98, Math.round(((f + 1) / totalFrames) * 98)));
      // Yield to UI thread so progress updates stay responsive
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const aviBlob = buildAviBlob({
    frames,
    width,
    height,
    fps,
    audioBuffer,
  });
  onProgress(100);

  return {
    blob: aviBlob,
    filename: getSafeFilename(project, 'avi'),
    mimeType: 'video/x-msvideo',
  };
}

// Browser-native WebM / MP4 MediaRecorder Stream Export
export async function exportVideoFile(options: {
  project: VideoProject;
  avatar?: CustomAvatar | null;
  audioBase64?: string | null;
  onProgress: (pct: number) => void;
}): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const { project, avatar, audioBase64, onProgress } = options;
  const { width, height } = getExportDimensions(project.aspectRatio, project.resolution);

  // Mount hidden off-screen DOM canvas so Chromium never throttles captureStream(30)
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.position = 'fixed';
  canvas.style.left = '-99999px';
  canvas.style.top = '0';
  canvas.style.opacity = '0';
  canvas.style.pointerEvents = 'none';
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    throw new Error('Canvas 2D context unavailable for export.');
  }

  const cleanupDom = () => {
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  };

  try {
    // Draw initial frame before starting MediaRecorder
    renderVideoFrame(ctx, width, height, project, 0, avatar);

    const fps = 30;
    const videoStream = canvas.captureStream(fps);
    const combinedStream = new MediaStream(videoStream.getVideoTracks());

    let audioCtx: AudioContext | null = null;
    let audioSource: AudioBufferSourceNode | null = null;

    if (audioBase64) {
      try {
        audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        const raw = atob(audioBase64);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const decoded = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
        const dest = audioCtx.createMediaStreamDestination();
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = decoded;
        audioSource.connect(dest);
        dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
      } catch (e) {
        console.warn('Voiceover mux skipped:', e);
      }
    }

    const preferredTypes = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType =
      preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || 'video/webm';

    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond:
        project.resolution === '4k'
          ? 14_000_000
          : project.resolution === '1080p'
            ? 8_000_000
            : 4_000_000,
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const totalSec = Math.max(3, project.durationSec);
    const startTime = performance.now();

    return await new Promise((resolve, reject) => {
      recorder.onerror = () => {
        cleanupDom();
        if (audioCtx) audioCtx.close().catch(() => {});
        reject(new Error('Browser stream recorder failed. Try Fast Video (.avi) export instead.'));
      };
      recorder.onstop = () => {
        cleanupDom();
        if (audioCtx) audioCtx.close().catch(() => {});
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size === 0) {
          reject(new Error('Recorded video was empty. Use Fast 3D Video (.avi) export.'));
          return;
        }
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        resolve({
          blob,
          filename: getSafeFilename(project, ext),
          mimeType,
        });
      };

      recorder.start(250);
      if (audioSource) audioSource.start(0);

      const tick = () => {
        const elapsedSec = (performance.now() - startTime) / 1000;
        renderVideoFrame(ctx, width, height, project, Math.min(elapsedSec, totalSec), avatar);
        onProgress(Math.min(99, Math.round((elapsedSec / totalSec) * 100)));

        if (elapsedSec < totalSec) {
          requestAnimationFrame(tick);
        } else {
          onProgress(100);
          if (audioSource) {
            try {
              audioSource.stop();
            } catch {
              // ignore
            }
          }
          recorder.stop();
        }
      };

      requestAnimationFrame(tick);
    });
  } catch (err) {
    cleanupDom();
    throw err;
  }
}

export async function exportPosterPng(options: {
  project: VideoProject;
  avatar?: CustomAvatar | null;
  timeSec: number;
}): Promise<{ blob: Blob; filename: string }> {
  const { project, avatar, timeSec } = options;
  const { width, height } = getExportDimensions(project.aspectRatio, project.resolution);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  renderVideoFrame(ctx, width, height, project, timeSec, avatar);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))),
      'image/png'
    );
  });
  return {
    blob,
    filename: getSafeFilename(project, 'png'),
  };
}

export function buildSrtSubtitles(project: VideoProject): string {
  const fmt = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = Math.floor(sec % 60);
    const ms = Math.round((sec - Math.floor(sec)) * 1000);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(
      2,
      '0'
    )},${String(ms).padStart(3, '0')}`;
  };

  let cursor = 0;
  return project.scenes
    .map((scene, i) => {
      const start = cursor;
      const end = cursor + scene.durationSec;
      cursor = end;
      return `${i + 1}\n${fmt(start)} --> ${fmt(end)}\n${scene.narration || scene.caption}\n`;
    })
    .join('\n');
}
