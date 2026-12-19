'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicScheduleState } from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import {
  getStoredMusicMuted,
  loadLikedMusicIds,
  saveMusicMuted,
  toggleLikedMusicId,
} from '@/lib/mediaClient';
import { resolveSyncedTrack, type MusicTrack } from '@/lib/musicCatalog';
import { Icon } from './Icon';

interface YTPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds: number }) => void;
  cueVideoById: (opts: { videoId: string; startSeconds: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (vol: number) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement,
        opts: {
          height: string;
          width: string;
          videoId: string;
          playerVars: Record<string, number | string>;
          events: {
            onReady?: () => void;
            onStateChange?: (ev: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface SyncedMusicPlayerProps {
  music: MusicScheduleState | undefined;
  serverClockOffsetMs: number;
}

export function SyncedMusicPlayer({
  music,
  serverClockOffsetMs,
}: SyncedMusicPlayerProps) {
  const { t } = useI18n();
  const [muted, setMuted] = useState(false);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [toastVisible, setToastVisible] = useState(false);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const mutedRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const initialMuted = getStoredMusicMuted();
    mutedRef.current = initialMuted;
    setMuted(initialMuted);
    setLikedIds(loadLikedMusicIds());
  }, []);

  const flashToast = useCallback(() => {
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 6800);
  }, []);

  const syncPlayerToClock = useCallback(() => {
    if (!music?.enabled || !music.playlistOrder.length) return;
    const nowServer = Date.now() + serverClockOffsetMs;
    const pos = resolveSyncedTrack(music.startedAt, music.playlistOrder, nowServer);

    setCurrentTrack((prev) => {
      if (!prev || prev.youtubeId !== pos.track.youtubeId) {
        flashToast();
        return pos.track;
      }
      return prev;
    });

    const player = playerRef.current;
    if (!player || !readyRef.current) return;

    try {
      if (mutedRef.current) {
        player.mute();
      } else {
        player.unMute();
        player.setVolume(38);
      }

      if (loadedVideoIdRef.current !== pos.track.youtubeId) {
        loadedVideoIdRef.current = pos.track.youtubeId;
        if (mutedRef.current) {
          player.cueVideoById({
            videoId: pos.track.youtubeId,
            startSeconds: Math.floor(pos.offsetSec),
          });
        } else {
          player.loadVideoById({
            videoId: pos.track.youtubeId,
            startSeconds: Math.floor(pos.offsetSec),
          });
        }
      } else if (!mutedRef.current) {
        const ytState = player.getPlayerState?.();
        const curTime = player.getCurrentTime?.() ?? pos.offsetSec;
        if (Math.abs(curTime - pos.offsetSec) > 3.0) {
          player.seekTo(pos.offsetSec, true);
        }
        // State 2 = paused, 5 = cued -> ensure playing when unmuted
        if (ytState === 2 || ytState === 5) {
          player.playVideo();
        }
      }
    } catch {
      // ignore transient YT player errors
    }
  }, [music, serverClockOffsetMs, flashToast]);

  // Load YouTube IFrame API & mount hidden synced player
  useEffect(() => {
    if (!music?.enabled || !music.playlistOrder.length) return;

    let disposed = false;

    const initPlayer = () => {
      if (disposed || !playerHostRef.current || !window.YT?.Player) return;
      if (playerRef.current) return;

      const nowServer = Date.now() + serverClockOffsetMs;
      const initial = resolveSyncedTrack(music.startedAt, music.playlistOrder, nowServer);
      loadedVideoIdRef.current = initial.track.youtubeId;
      setCurrentTrack(initial.track);
      flashToast();

      const inner = document.createElement('div');
      playerHostRef.current.innerHTML = '';
      playerHostRef.current.appendChild(inner);

      playerRef.current = new window.YT.Player(inner, {
        height: '1',
        width: '1',
        videoId: initial.track.youtubeId,
        playerVars: {
          autoplay: mutedRef.current ? 0 : 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          start: Math.floor(initial.offsetSec),
        },
        events: {
          onReady: () => {
            if (disposed) return;
            readyRef.current = true;
            syncPlayerToClock();
          },
          onStateChange: (ev) => {
            // 0 = ended -> immediately advance synced clock
            if (ev.data === 0) {
              syncPlayerToClock();
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const prevCb = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCb?.();
        initPlayer();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.head.appendChild(script);
      }
    }

    // Periodic drift & track-boundary sync (every 2s)
    const interval = setInterval(syncPlayerToClock, 2000);

    // Unlock autoplay on first user gesture if browser blocked initial audio
    const onGesture = () => {
      if (!mutedRef.current && playerRef.current && readyRef.current) {
        try {
          playerRef.current.unMute();
          playerRef.current.setVolume(38);
          const st = playerRef.current.getPlayerState?.();
          if (st !== 1) {
            syncPlayerToClock();
            playerRef.current.playVideo();
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('pointerdown', onGesture, { once: true });
    window.addEventListener('keydown', onGesture, { once: true });

    return () => {
      disposed = true;
      clearInterval(interval);
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
        readyRef.current = false;
      }
    };
  }, [music?.enabled, music?.startedAt, music?.playlistOrder, serverClockOffsetMs, syncPlayerToClock, flashToast]);

  const handleToggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    saveMusicMuted(next);
    flashToast();

    const player = playerRef.current;
    if (player && readyRef.current) {
      try {
        if (next) {
          player.mute();
          player.pauseVideo();
        } else {
          player.unMute();
          player.setVolume(38);
          syncPlayerToClock();
          player.playVideo();
        }
      } catch {
        // ignore
      }
    }
  };

  const handleToggleLike = () => {
    if (!currentTrack) return;
    const next = toggleLikedMusicId(currentTrack.youtubeId);
    setLikedIds(next);
    flashToast();
  };

  if (!music?.enabled || !currentTrack) return null;

  const isLiked = likedIds.includes(currentTrack.youtubeId);

  return (
    <>
      {/* Hidden offscreen YouTube audio host (zero visual clutter) */}
      <div
        ref={playerHostRef}
        aria-hidden="true"
        className="fixed -left-[9999px] -top-[9999px] w-px h-px overflow-hidden pointer-events-none opacity-0"
      />

      {/* Minimalistic Material 3 floating Now-Playing notification (no thumbnail, no glow) */}
      <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5 max-w-[calc(100%-16px)]">
        <button
          type="button"
          onClick={() => setToastVisible((v) => !v)}
          title={currentTrack.title}
          aria-label={currentTrack.title}
          className={`h-8 w-8 shrink-0 flex items-center justify-center rounded-[2px] border cursor-pointer ${
            muted
              ? 'bg-[#2B2926] border-[#45423E] text-[#9E9A94]'
              : 'bg-[#312E2B] border-[#45423E] text-[#E6E3DF] hover:bg-[#3C3935]'
          }`}
        >
          <Icon name={muted ? 'music_off' : 'music_note'} size={16} />
        </button>

        {toastVisible && (
          <div className="bg-[#312E2B] border border-[#45423E] rounded-[2px] px-2.5 py-1.5 flex items-center gap-2.5 max-w-[330px] animate-[fadeIn_160ms_ease-out]">
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-[#E6E3DF] truncate leading-tight">
                {currentTrack.title}
              </div>
              <div className="text-[11px] text-[#9E9A94] truncate leading-tight mt-0.5">
                {t.musicAuthorPrefix} {currentTrack.author}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleLike}
                title={isLiked ? t.musicUnlike : t.musicLike}
                aria-label={isLiked ? t.musicUnlike : t.musicLike}
                className={`h-7 w-7 flex items-center justify-center rounded-[2px] border border-[#45423E] cursor-pointer ${
                  isLiked
                    ? 'bg-[#3C3935] text-[#C99A3B]'
                    : 'bg-[#3C3935] hover:bg-[#47443F] text-[#9E9A94] hover:text-[#E6E3DF]'
                }`}
              >
                <Icon name={isLiked ? 'favorite' : 'favorite_border'} size={15} />
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                title={muted ? t.musicUnmute : t.musicMute}
                aria-label={muted ? t.musicUnmute : t.musicMute}
                className={`h-7 w-7 flex items-center justify-center rounded-[2px] border border-[#45423E] cursor-pointer ${
                  muted
                    ? 'bg-[#A83B3B]/30 border-[#A83B3B] text-[#E6A3A3]'
                    : 'bg-[#3C3935] hover:bg-[#47443F] text-[#E6E3DF]'
                }`}
              >
                <Icon name={muted ? 'volume_off' : 'volume_up'} size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
