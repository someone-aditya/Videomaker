// Pure TypeScript RIFF AVI (MJPEG + PCM 16-bit Audio) Muxer
// Produces a standards-compliant, universally playable .avi video file deterministically.

function writeStr(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function resamplePcmTo16BitMono(audioBuffer: AudioBuffer, targetRate: number): Int16Array {
  const srcChannels = audioBuffer.numberOfChannels;
  const srcRate = audioBuffer.sampleRate;
  const srcLen = audioBuffer.length;
  const outLen = Math.max(1, Math.round((srcLen / srcRate) * targetRate));
  const out = new Int16Array(outLen);

  const channels: Float32Array[] = [];
  for (let c = 0; c < srcChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  for (let i = 0; i < outLen; i++) {
    const srcIdx = Math.min(srcLen - 1, (i * srcRate) / targetRate);
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(srcLen - 1, idx0 + 1);
    const frac = srcIdx - idx0;

    let sample = 0;
    for (let c = 0; c < srcChannels; c++) {
      sample += channels[c][idx0] * (1 - frac) + channels[c][idx1] * frac;
    }
    sample /= srcChannels;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
  }
  return out;
}

export function buildAviBlob(options: {
  frames: Uint8Array[];
  width: number;
  height: number;
  fps: number;
  audioBuffer?: AudioBuffer | null;
}): Blob {
  const { frames, width, height, fps, audioBuffer } = options;
  const frameCount = frames.length;
  const hasAudio = Boolean(audioBuffer);
  const audioSampleRate = 24000;
  const pcmData = audioBuffer ? resamplePcmTo16BitMono(audioBuffer, audioSampleRate) : null;

  // Split audio into per-frame PCM chunks
  const samplesPerFrame = Math.floor(audioSampleRate / fps);
  const audioChunks: Uint8Array[] = [];
  if (pcmData) {
    for (let i = 0; i < frameCount; i++) {
      const start = i * samplesPerFrame;
      const end = Math.min(pcmData.length, start + samplesPerFrame);
      const count = Math.max(0, end - start);
      const bytes = new Uint8Array(count * 2);
      const dv = new DataView(bytes.buffer);
      for (let s = 0; s < count; s++) {
        dv.setInt16(s * 2, pcmData[start + s], true);
      }
      audioChunks.push(bytes);
    }
  }

  const maxFrameSize = frames.reduce((m, f) => Math.max(m, f.length), 0);
  const padded = (n: number) => (n % 2 === 1 ? n + 1 : n);

  // Header sizes
  const avihSize = 56;
  const strhVSize = 56;
  const strfVSize = 40;
  const strlVSize = 4 + 8 + strhVSize + 8 + strfVSize; // 'strl' + strh + strf

  const strhASize = 56;
  const strfASize = 16;
  const strlASize = hasAudio ? 4 + 8 + strhASize + 8 + strfASize : 0;

  const hdrlPayloadSize = 4 + 8 + avihSize + (8 + strlVSize) + (hasAudio ? 8 + strlASize : 0);

  // Calculate movi payload size
  let moviPayloadSize = 4; // 'movi'
  const indexEntries: { fourcc: string; flags: number; offset: number; size: number }[] = [];

  for (let i = 0; i < frameCount; i++) {
    const vSize = frames[i].length;
    indexEntries.push({
      fourcc: '00dc',
      flags: 0x10, // keyframe
      offset: moviPayloadSize,
      size: vSize,
    });
    moviPayloadSize += 8 + padded(vSize);

    if (hasAudio && audioChunks[i] && audioChunks[i].length > 0) {
      const aSize = audioChunks[i].length;
      indexEntries.push({
        fourcc: '01wb',
        flags: 0x10,
        offset: moviPayloadSize,
        size: aSize,
      });
      moviPayloadSize += 8 + padded(aSize);
    }
  }

  const idx1Size = indexEntries.length * 16;
  const totalFileSize = 4 + (8 + hdrlPayloadSize) + (8 + moviPayloadSize) + (8 + idx1Size);

  const outBuffer = new ArrayBuffer(8 + totalFileSize);
  const view = new DataView(outBuffer);
  const bytes = new Uint8Array(outBuffer);
  let pos = 0;

  // RIFF Header
  writeStr(view, pos, 'RIFF'); pos += 4;
  view.setUint32(pos, totalFileSize, true); pos += 4;
  writeStr(view, pos, 'AVI '); pos += 4;

  // LIST 'hdrl'
  writeStr(view, pos, 'LIST'); pos += 4;
  view.setUint32(pos, hdrlPayloadSize, true); pos += 4;
  writeStr(view, pos, 'hdrl'); pos += 4;

  // 'avih'
  writeStr(view, pos, 'avih'); pos += 4;
  view.setUint32(pos, avihSize, true); pos += 4;
  view.setUint32(pos, Math.round(1_000_000 / fps), true); pos += 4; // dwMicroSecPerFrame
  view.setUint32(pos, maxFrameSize * fps, true); pos += 4; // dwMaxBytesPerSec
  view.setUint32(pos, 0, true); pos += 4; // dwPaddingGranularity
  view.setUint32(pos, 0x10, true); pos += 4; // AVIF_HASINDEX
  view.setUint32(pos, frameCount, true); pos += 4; // dwTotalFrames
  view.setUint32(pos, 0, true); pos += 4; // dwInitialFrames
  view.setUint32(pos, hasAudio ? 2 : 1, true); pos += 4; // dwStreams
  view.setUint32(pos, maxFrameSize, true); pos += 4; // dwSuggestedBufferSize
  view.setUint32(pos, width, true); pos += 4;
  view.setUint32(pos, height, true); pos += 4;
  pos += 16; // dwReserved[4]

  // Video stream LIST 'strl'
  writeStr(view, pos, 'LIST'); pos += 4;
  view.setUint32(pos, strlVSize, true); pos += 4;
  writeStr(view, pos, 'strl'); pos += 4;

  writeStr(view, pos, 'strh'); pos += 4;
  view.setUint32(pos, strhVSize, true); pos += 4;
  writeStr(view, pos, 'vids'); pos += 4;
  writeStr(view, pos, 'MJPG'); pos += 4;
  view.setUint32(pos, 0, true); pos += 4; // flags
  view.setUint16(pos, 0, true); pos += 2; // priority
  view.setUint16(pos, 0, true); pos += 2; // language
  view.setUint32(pos, 0, true); pos += 4; // initial frames
  view.setUint32(pos, 1, true); pos += 4; // scale
  view.setUint32(pos, fps, true); pos += 4; // rate
  view.setUint32(pos, 0, true); pos += 4; // start
  view.setUint32(pos, frameCount, true); pos += 4; // length
  view.setUint32(pos, maxFrameSize, true); pos += 4; // suggested buffer size
  view.setUint32(pos, 10000, true); pos += 4; // quality
  view.setUint32(pos, 0, true); pos += 4; // sampleSize
  view.setInt16(pos, 0, true); pos += 2;
  view.setInt16(pos, 0, true); pos += 2;
  view.setInt16(pos, width, true); pos += 2;
  view.setInt16(pos, height, true); pos += 2;

  writeStr(view, pos, 'strf'); pos += 4;
  view.setUint32(pos, strfVSize, true); pos += 4;
  view.setUint32(pos, 40, true); pos += 4; // biSize
  view.setInt32(pos, width, true); pos += 4;
  view.setInt32(pos, height, true); pos += 4;
  view.setUint16(pos, 1, true); pos += 2; // planes
  view.setUint16(pos, 24, true); pos += 2; // bitCount
  writeStr(view, pos, 'MJPG'); pos += 4; // compression
  view.setUint32(pos, width * height * 3, true); pos += 4; // sizeImage
  pos += 16; // pelsPerMeter + clrUsed + clrImportant

  // Audio stream LIST 'strl'
  if (hasAudio && pcmData) {
    writeStr(view, pos, 'LIST'); pos += 4;
    view.setUint32(pos, strlASize, true); pos += 4;
    writeStr(view, pos, 'strl'); pos += 4;

    writeStr(view, pos, 'strh'); pos += 4;
    view.setUint32(pos, strhASize, true); pos += 4;
    writeStr(view, pos, 'auds'); pos += 4;
    view.setUint32(pos, 0, true); pos += 4; // codec
    view.setUint32(pos, 0, true); pos += 4; // flags
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint32(pos, 0, true); pos += 4;
    view.setUint32(pos, 1, true); pos += 4; // scale
    view.setUint32(pos, audioSampleRate, true); pos += 4; // rate
    view.setUint32(pos, 0, true); pos += 4; // start
    view.setUint32(pos, pcmData.length, true); pos += 4; // length in samples
    view.setUint32(pos, samplesPerFrame * 2, true); pos += 4;
    view.setUint32(pos, 0xffffffff, true); pos += 4;
    view.setUint32(pos, 2, true); pos += 4; // sampleSize
    pos += 8; // rcFrame

    writeStr(view, pos, 'strf'); pos += 4;
    view.setUint32(pos, strfASize, true); pos += 4;
    view.setUint16(pos, 1, true); pos += 2; // PCM
    view.setUint16(pos, 1, true); pos += 2; // mono
    view.setUint32(pos, audioSampleRate, true); pos += 4;
    view.setUint32(pos, audioSampleRate * 2, true); pos += 4; // byteRate
    view.setUint16(pos, 2, true); pos += 2; // blockAlign
    view.setUint16(pos, 16, true); pos += 2; // bitsPerSample
  }

  // LIST 'movi'
  writeStr(view, pos, 'LIST'); pos += 4;
  view.setUint32(pos, moviPayloadSize, true); pos += 4;
  writeStr(view, pos, 'movi'); pos += 4;

  for (let i = 0; i < frameCount; i++) {
    const vf = frames[i];
    writeStr(view, pos, '00dc'); pos += 4;
    view.setUint32(pos, vf.length, true); pos += 4;
    bytes.set(vf, pos);
    pos += padded(vf.length);

    if (hasAudio && audioChunks[i] && audioChunks[i].length > 0) {
      const af = audioChunks[i];
      writeStr(view, pos, '01wb'); pos += 4;
      view.setUint32(pos, af.length, true); pos += 4;
      bytes.set(af, pos);
      pos += padded(af.length);
    }
  }

  // 'idx1'
  writeStr(view, pos, 'idx1'); pos += 4;
  view.setUint32(pos, idx1Size, true); pos += 4;
  for (const entry of indexEntries) {
    writeStr(view, pos, entry.fourcc); pos += 4;
    view.setUint32(pos, entry.flags, true); pos += 4;
    view.setUint32(pos, entry.offset, true); pos += 4;
    view.setUint32(pos, entry.size, true); pos += 4;
  }

  return new Blob([outBuffer], { type: 'video/x-msvideo' });
}
