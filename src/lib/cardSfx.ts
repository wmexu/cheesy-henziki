'use client';

import { isAudioMuted } from './audio';
import { CARD_SFX_URLS } from './cardSfxMap';

const MAX_SFX_DURATION_MS = 5000;
const FADE_OUT_MS = 600;
const BASE_VOLUME = 0.55;

interface ActiveSfxHandle {
  audio: HTMLAudioElement;
  fadeTimer: ReturnType<typeof setTimeout> | null;
  fadeInterval: ReturnType<typeof setInterval> | null;
  stopTimer: ReturnType<typeof setTimeout> | null;
}

const activeHandles = new Set<ActiveSfxHandle>();

function cleanupHandle(handle: ActiveSfxHandle): void {
  if (handle.fadeTimer) clearTimeout(handle.fadeTimer);
  if (handle.fadeInterval) clearInterval(handle.fadeInterval);
  if (handle.stopTimer) clearTimeout(handle.stopTimer);
  handle.fadeTimer = null;
  handle.fadeInterval = null;
  handle.stopTimer = null;
  try {
    handle.audio.pause();
    handle.audio.currentTime = 0;
  } catch {
    // ignore
  }
  activeHandles.delete(handle);
}

/**
 * Stops all currently playing disaster card SFX immediately (e.g., when user mutes sound).
 */
export function stopAllCardSfx(): void {
  for (const h of Array.from(activeHandles)) {
    cleanupHandle(h);
  }
}

/**
 * Plays the real Freesound CC0 sound effect for a Disaster Card (1..50).
 * Strictly capped at 5 seconds max with a smooth 600ms fade-out so long recordings never linger.
 * Existing wooden move/capture/promote sounds in src/lib/audio.ts remain untouched.
 */
export function playCardSfx(cardId: number): void {
  if (typeof window === 'undefined' || isAudioMuted()) return;
  const url = CARD_SFX_URLS[cardId];
  if (!url) return;

  try {
    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = BASE_VOLUME;

    const handle: ActiveSfxHandle = {
      audio,
      fadeTimer: null,
      fadeInterval: null,
      stopTimer: null,
    };
    activeHandles.add(handle);

    const startCapTimers = () => {
      // Smooth fade-out starting at 4.4s -> hard stop at 5.0s
      handle.fadeTimer = setTimeout(() => {
        const steps = 12;
        const stepMs = Math.floor(FADE_OUT_MS / steps);
        let tick = 0;
        handle.fadeInterval = setInterval(() => {
          tick += 1;
          const nextVol = Math.max(0, BASE_VOLUME * (1 - tick / steps));
          try {
            audio.volume = nextVol;
          } catch {
            // ignore
          }
          if (tick >= steps) {
            cleanupHandle(handle);
          }
        }, stepMs);
      }, MAX_SFX_DURATION_MS - FADE_OUT_MS);

      handle.stopTimer = setTimeout(() => {
        cleanupHandle(handle);
      }, MAX_SFX_DURATION_MS + 50);
    };

    audio.addEventListener('ended', () => cleanupHandle(handle), { once: true });
    audio.addEventListener('error', () => cleanupHandle(handle), { once: true });

    const promise = audio.play();
    startCapTimers();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        cleanupHandle(handle);
      });
    }
  } catch {
    // ignore
  }
}
