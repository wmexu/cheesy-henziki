'use client';

const PLAYER_ID_KEY = 'tri_draughts_player_id';
const DISPLAY_NAME_KEY = 'tri_draughts_display_name';
const SOUND_MUTED_KEY = 'tri_draughts_sound_muted';

function generatePlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return 'p_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  return 'p_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let id = window.localStorage.getItem(PLAYER_ID_KEY);
    if (!id || id.length < 6) {
      id = generatePlayerId();
      window.localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return generatePlayerId();
  }
}

export function getStoredDisplayName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(DISPLAY_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveDisplayName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISPLAY_NAME_KEY, name.trim());
  } catch {
    // ignore
  }
}

export function getStoredSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SOUND_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_MUTED_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}
