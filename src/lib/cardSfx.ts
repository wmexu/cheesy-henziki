'use client';

import { isAudioMuted } from './audio';
import { CARD_SFX_URLS } from './cardSfxMap';

const audioCache = new Map<number, HTMLAudioElement>();

/**
 * Plays the real Freesound CC0 sound effect for a Disaster Card (1..50).
 * Existing wooden move/capture/promote sounds in src/lib/audio.ts remain untouched.
 */
export function playCardSfx(cardId: number): void {
  if (typeof window === 'undefined' || isAudioMuted()) return;
  const url = CARD_SFX_URLS[cardId];
  if (!url) return;

  try {
    let el = audioCache.get(cardId);
    if (!el) {
      el = new Audio(url);
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';
      audioCache.set(cardId, el);
    }
    el.volume = 0.55;
    el.currentTime = 0;
    const promise = el.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        // Fallback: fresh element in case cached element wasn't ready
        try {
          const fresh = new Audio(url);
          fresh.volume = 0.55;
          fresh.play().catch(() => {});
        } catch {
          // ignore autoplay restriction
        }
      });
    }
  } catch {
    // ignore
  }
}
