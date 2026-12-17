import { createRng } from './easing.js';

function createNoiseBuffer(ctx, duration = 2.0, seed = 42) {
  const sr = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sr * duration));
  const buf = ctx.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);
  const rng = createRng(seed);
  for (let i = 0; i < len; i++) {
    data[i] = rng() * 2 - 1;
  }
  return buf;
}

/**
 * Schedules a single procedural 3D explainer SFX onto any BaseAudioContext (AudioContext or OfflineAudioContext).
 */
export function scheduleSfx(ctx, destination, type, startTime, volume = 0.55) {
  const t = Math.max(0, startTime);
  const master = ctx.createGain();
  master.gain.setValueAtTime(volume, t);
  master.connect(destination);

  switch (type) {
    case 'whoosh': {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.45, 101);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.5, t);
      filter.frequency.setValueAtTime(260, t);
      filter.frequency.exponentialRampToValueAtTime(2400, t + 0.16);
      filter.frequency.exponentialRampToValueAtTime(320, t + 0.42);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.85, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      src.connect(filter).connect(g).connect(master);
      src.start(t);
      src.stop(t + 0.44);
      break;
    }

    case 'pop': {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.6, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.13);
      break;
    }

    case 'snap': {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.08, 202);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1400, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.8, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      src.connect(hp).connect(g).connect(master);
      src.start(t);
      src.stop(t + 0.07);
      break;
    }

    case 'gunshot': {
      // Sharp crack + sub punch
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.45, 303);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(4200, t);
      lp.frequency.exponentialRampToValueAtTime(280, t + 0.35);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(1.1, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      src.connect(lp).connect(ng).connect(master);
      src.start(t);
      src.stop(t + 0.4);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.22);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.95, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(og).connect(master);
      osc.start(t);
      osc.stop(t + 0.25);
      break;
    }

    case 'impact': {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(32, t + 0.45);
      const g = ctx.createGain();
      g.gain.setValueAtTime(1.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.52);

      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.25, 404);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.6, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      src.connect(lp).connect(ng).connect(master);
      src.start(t);
      src.stop(t + 0.24);
      break;
    }

    case 'metallic_clink': {
      const freqs = [1180, 1790, 2640, 3920];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'square' : 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.35);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.24 / (idx + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32 - idx * 0.04);
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      break;
    }

    case 'geiger': {
      // Rapid deterministic Geiger counter clicks over ~1.8s
      const rng = createRng(999);
      const clickBuf = createNoiseBuffer(ctx, 0.015, 505);
      let offset = 0;
      for (let i = 0; i < 24; i++) {
        const src = ctx.createBufferSource();
        src.buffer = clickBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2800 + rng() * 1400, t + offset);
        bp.Q.setValueAtTime(3.0, t + offset);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.65, t + offset);
        g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.012);
        src.connect(bp).connect(g).connect(master);
        src.start(t + offset);
        src.stop(t + offset + 0.014);
        offset += 0.025 + rng() * 0.095;
      }
      break;
    }

    case 'blue_flash': {
      // Supercritical electric Cherenkov zap + ominous sub rumble
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 1.1);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 1.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.85, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(lp).connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 1.18);

      const hi = ctx.createOscillator();
      hi.type = 'sine';
      hi.frequency.setValueAtTime(1850, t);
      hi.frequency.exponentialRampToValueAtTime(620, t + 0.65);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.35, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      hi.connect(hg).connect(master);
      hi.start(t);
      hi.stop(t + 0.72);
      break;
    }

    case 'tension_drone': {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(55, t);
      osc2.frequency.setValueAtTime(56.5, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.5);
      g.gain.linearRampToValueAtTime(0.24, t + 2.4);
      g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(g).connect(master);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 3.25);
      osc2.stop(t + 3.25);
      break;
    }

    default:
      break;
  }
}

/**
 * Renders the complete mixed audio track (Voiceover + Procedural SFX + Ambient/VHS Lo-Fi bed)
 * into a 44.1kHz Stereo AudioBuffer for crystal-clear MP4 export AND instant timeline playback!
 */
export async function renderMixedAudioBuffer({ segments, totalDuration, style, decodedVoices }) {
  const sampleRate = 44100;
  const dur = Math.max(1, totalDuration + 0.25);
  const offline = new OfflineAudioContext(2, Math.ceil(sampleRate * dur), sampleRate);

  // Master chain (PS1 VHS gets subtle warm tape EQ + hiss!)
  const masterBus = offline.createGain();
  masterBus.gain.value = 0.95;

  if (style === 'ps1-vhs') {
    const hp = offline.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 95;
    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6400;
    masterBus.connect(hp).connect(lp).connect(offline.destination);

    // Subtle analog VHS tape hiss across the entire video
    const hiss = offline.createBufferSource();
    hiss.buffer = createNoiseBuffer(offline, dur, 1997);
    const hissBp = offline.createBiquadFilter();
    hissBp.type = 'bandpass';
    hissBp.frequency.value = 3200;
    hissBp.Q.value = 0.7;
    const hissGain = offline.createGain();
    hissGain.gain.value = 0.024;
    hiss.connect(hissBp).connect(hissGain).connect(offline.destination);
    hiss.start(0);
  } else {
    masterBus.connect(offline.destination);
  }

  // Subtle background ambient bed
  const bedOsc = offline.createOscillator();
  bedOsc.type = style === 'ps1-vhs' ? 'sawtooth' : 'sine';
  bedOsc.frequency.value = style === 'ps1-vhs' ? 58 : 72;
  const bedLp = offline.createBiquadFilter();
  bedLp.type = 'lowpass';
  bedLp.frequency.value = style === 'ps1-vhs' ? 140 : 180;
  const bedGain = offline.createGain();
  bedGain.gain.value = style === 'ps1-vhs' ? 0.055 : 0.035;
  bedOsc.connect(bedLp).connect(bedGain).connect(masterBus);
  bedOsc.start(0);
  bedOsc.stop(dur);

  // Schedule voiceovers & scene SFX
  for (const seg of segments) {
    const voiceBuf = decodedVoices[seg.scene.id];
    if (voiceBuf) {
      const vSrc = offline.createBufferSource();
      vSrc.buffer = voiceBuf;
      const vGain = offline.createGain();
      vGain.gain.value = 1.0;
      vSrc.connect(vGain).connect(masterBus);
      vSrc.start(seg.start + 0.05);
    }

    for (const sfx of seg.scene.sfx || []) {
      const atSec = seg.start + (sfx.at ?? 0) * seg.duration;
      scheduleSfx(offline, masterBus, sfx.type, atSec, sfx.volume ?? 0.55);
    }
  }

  return await offline.startRendering();
}

/**
 * Encodes an AudioBuffer into standard 16-bit PCM WAV Base64 string for FFmpeg muxing.
 */
export function audioBufferToWavBase64(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels = [];
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  // Convert ArrayBuffer to Base64 in chunks
  const bytes = new Uint8Array(out);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
