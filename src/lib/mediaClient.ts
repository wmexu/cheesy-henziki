'use client';

export interface FavoriteGif {
  id: string;
  title: string;
  gifUrl: string;
  mp4Url?: string;
  previewUrl: string;
}

const FAV_GIFS_KEY = 'tri_draughts_fav_gifs_v1';
const MUSIC_MUTED_KEY = 'tri_draughts_music_muted_v1';
const MUSIC_LIKES_KEY = 'tri_draughts_music_likes_v1';

export function loadFavoriteGifs(): FavoriteGif[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAV_GIFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFavoriteGifs(items: FavoriteGif[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FAV_GIFS_KEY, JSON.stringify(items.slice(0, 80)));
  } catch {
    // ignore quota error
  }
}

export function toggleFavoriteGif(gif: FavoriteGif): FavoriteGif[] {
  const current = loadFavoriteGifs();
  const exists = current.some((g) => g.id === gif.id || g.gifUrl === gif.gifUrl);
  const next = exists
    ? current.filter((g) => g.id !== gif.id && g.gifUrl !== gif.gifUrl)
    : [gif, ...current];
  saveFavoriteGifs(next);
  return next;
}

export function getStoredMusicMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUSIC_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMusicMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUSIC_MUTED_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

export function loadLikedMusicIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MUSIC_LIKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleLikedMusicId(youtubeId: string): string[] {
  const current = loadLikedMusicIds();
  const exists = current.includes(youtubeId);
  const next = exists
    ? current.filter((id) => id !== youtubeId)
    : [...current, youtubeId];
  try {
    window.localStorage.setItem(MUSIC_LIKES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

/**
 * Compresses an uploaded/dropped image file to a clean base64 data URI (<= 380KB)
 * preserving animated GIFs if already under limit.
 */
export async function fileToCompressedBase64(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Not an image');
  }

  // Keep animated GIFs intact if small enough
  if (file.type === 'image/gif' && file.size <= 350_000) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(file);
    });
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = bitmapUrl;
    });

    const maxSide = 960;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (w > maxSide || h > maxSide) {
      if (w >= h) {
        h = Math.max(1, Math.round((h * maxSide) / w));
        w = maxSide;
      } else {
        w = Math.max(1, Math.round((w * maxSide) / h));
        h = maxSide;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, w, h);

    // Progressive quality reduction until comfortably under 420KB base64
    for (const mime of ['image/webp', 'image/jpeg'] as const) {
      for (const quality of [0.82, 0.68, 0.52, 0.38]) {
        const dataUrl = canvas.toDataURL(mime, quality);
        if (dataUrl.startsWith(`data:${mime};base64,`) && dataUrl.length <= 420_000) {
          return dataUrl;
        }
      }
    }

    // Final downscale fallback for huge images
    canvas.width = Math.max(1, Math.round(w * 0.6));
    canvas.height = Math.max(1, Math.round(h * 0.6));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const small = canvas.toDataURL('image/jpeg', 0.6);
    if (small.length <= 480_000) return small;
    throw new Error('Image too large');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
