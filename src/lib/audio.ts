'use client';

/**
 * Pure Web Audio API wooden piece sound synthesizer (zero external MP3 dependencies).
 * Produces crisp, dry, realistic wooden tap/clack sounds for moves, captures, and promotions.
 */

let audioCtx: AudioContext | null = null;
let mutedState = false;

export function setAudioMuted(muted: boolean): void {
  mutedState = muted;
}

export function isAudioMuted(): boolean {
  return mutedState;
}

function ensureContext(): AudioContext | null {
  if (mutedState || typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function triggerWoodTap(
  ctx: AudioContext,
  startTime: number,
  pitchHz: number,
  volume: number,
  durationSec = 0.055
): void {
  // Short resonant wood body
  const osc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitchHz, startTime);
  osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.42, startTime + durationSec);

  bodyGain.gain.setValueAtTime(volume, startTime);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

  osc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.01);

  // Crisp woody click transient via bandpass-filtered short noise burst
  const bufferLen = Math.max(1, Math.floor(ctx.sampleRate * 0.022));
  const noiseBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferLen; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferLen * 0.28));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(pitchHz * 3.1, startTime);
  filter.Q.setValueAtTime(2.4, startTime);

  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(volume * 0.75, startTime);
  clickGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.022);

  noise.connect(filter);
  filter.connect(clickGain);
  clickGain.connect(ctx.destination);
  noise.start(startTime);
}

export function playMoveSound(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  triggerWoodTap(ctx, now, 320, 0.24, 0.05);
}

export function playCaptureSound(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  // Double wooden clack (piece impact + landing)
  triggerWoodTap(ctx, now, 420, 0.28, 0.048);
  triggerWoodTap(ctx, now + 0.052, 260, 0.24, 0.06);
}

export function playPromoteSound(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  triggerWoodTap(ctx, now, 360, 0.22, 0.05);
  triggerWoodTap(ctx, now + 0.06, 540, 0.22, 0.07);
}

export function playGameOverSound(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  triggerWoodTap(ctx, now, 300, 0.2, 0.07);
  triggerWoodTap(ctx, now + 0.09, 220, 0.2, 0.09);
}
