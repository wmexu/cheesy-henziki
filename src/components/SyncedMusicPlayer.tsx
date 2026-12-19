'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  isMuted: () => boolean;
  setVolume: (vol: number) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      height: string;
      width: string;
      videoId: string;
      playerVars: Record<string, number | string>;
      events: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
        onError?: (ev: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const TARGET_VOLUME = 38;
let ytApiPromise: Promise<YTNamespace> | null = null;

/**
 * Singleton, StrictMode-safe loader for the YouTube IFrame API.
 * Resolves reliably even if the script tag was already injected or is mid-flight.
 */
function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return new Promise(() => {});
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled && window.YT?.Player) {
        settled = true;
        resolve(window.YT);
      }
    };

    const prevCb = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCb?.();
      finish();
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }

    // Safety poll in case onYouTubeIframeAPIReady already fired before hookup
    const poll = setInterval(() => {
      if (window.YT?.Player) {
        clearInterval(poll);
        finish();
      }
    }, 100);
  });

  return ytApiPromise;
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

  const [muted, setMuted] = useState<boolean>(false);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [awaitingGesture, setAwaitingGesture] = useState(false);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const mutedRef = useRef<boolean>(false);
  const retryCountRef = useRef<number>(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Store latest schedule & clock offset in refs so moves/broadcasts NEVER tear down YT.Player!
  const musicRef = useRef(music);
  const offsetRef = useRef(serverClockOffsetMs);
  musicRef.current = music;
  offsetRef.current = serverClockOffsetMs;

  // Primitive schedule identity: only changes when a brand-new game starts
  const scheduleKey = useMemo(() => {
    if (!music?.enabled || !music.playlistOrder.length) return '';
    return `${music.startedAt}:${music.playlistOrder.join(',')}`;
  }, [music?.enabled, music?.startedAt, music?.playlistOrder]);

  // Hydrate persistent user preferences once on mount
  useEffect(() => {
    const storedMuted = getStoredMusicMuted();
    mutedRef.current = storedMuted;
    setMuted(storedMuted);
    setLikedIds(loadLikedMusicIds());
  }, []);

  const flashToast = useCallback(() => {
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 6800);
  }, []);

  /**
   * Synchronizes the hidden YouTube player to the exact server track & second.
   * Never recreates the player; handles track transitions, drift correction,
   * browser auto-mute recovery, and UNSTARTED (-1) / PAUSED (2) / CUED (5) states.
   */
  const syncPlayerToClock = useCallback(
    (forcePlay = false) => {
      const m = musicRef.current;
      if (!m?.enabled || !m.playlistOrder.length) return;

      const nowServer = Date.now() + offsetRef.current;
      const pos = resolveSyncedTrack(m.startedAt, m.playlistOrder, nowServer);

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
          if (!player.isMuted?.()) player.mute();
          const st = player.getPlayerState?.();
          if (st === 1) player.pauseVideo();
          if (loadedVideoIdRef.current !== pos.track.youtubeId) {
            loadedVideoIdRef.current = pos.track.youtubeId;
            retryCountRef.current = 0;
            player.cueVideoById({
              videoId: pos.track.youtubeId,
              startSeconds: Math.floor(pos.offsetSec),
            });
          }
          setAwaitingGesture(false);
          return;
        }

        // User wants audio ON: always ensure unmuted + target volume
        if (player.isMuted?.()) {
          player.unMute();
        }
        player.setVolume(TARGET_VOLUME);

        if (loadedVideoIdRef.current !== pos.track.youtubeId) {
          loadedVideoIdRef.current = pos.track.youtubeId;
          retryCountRef.current = 0;
          player.loadVideoById({
            videoId: pos.track.youtubeId,
            startSeconds: Math.floor(pos.offsetSec),
          });
          return;
        }

        const ytState = player.getPlayerState?.();
        // 1 = PLAYING, 3 = BUFFERING
        if (ytState === 1) {
          setAwaitingGesture(false);
          const curTime = player.getCurrentTime?.() ?? pos.offsetSec;
          if (Math.abs(curTime - pos.offsetSec) > 3.2) {
            player.seekTo(pos.offsetSec, true);
          }
          return;
        }

        if (ytState === 3) {
          // Currently buffering — do not interrupt
          return;
        }

        // States -1 (UNSTARTED), 0 (ENDED), 2 (PAUSED), 5 (CUED):
        // Seek to exact synced second and start playing
        player.seekTo(pos.offsetSec, true);
        player.playVideo();

        // If still not playing on background sync (not a user gesture), flag awaitingGesture
        if (!forcePlay && (ytState === -1 || ytState === 2 || ytState === 5)) {
          setAwaitingGesture(true);
        }
      } catch {
        // Ignore transient YT postMessage errors during iframe boot
      }
    },
    [flashToast]
  );

  // Mount YouTube IFrame Player ONCE per game schedule (never torn down by moves!)
  useEffect(() => {
    if (!scheduleKey) return;

    // Synchronously hydrate mute pref before player creation so muted users never hear a blip
    const initialMuted = getStoredMusicMuted();
    mutedRef.current = initialMuted;
    setMuted(initialMuted);

    const m = musicRef.current;
    if (!m?.enabled || !m.playlistOrder.length) return;

    const initialPos = resolveSyncedTrack(
      m.startedAt,
      m.playlistOrder,
      Date.now() + offsetRef.current
    );
    setCurrentTrack(initialPos.track);
    flashToast();

    let disposed = false;

    void loadYouTubeIframeApi().then((YT) => {
      if (disposed || !playerHostRef.current || playerRef.current) return;

      const latestM = musicRef.current;
      if (!latestM?.enabled || !latestM.playlistOrder.length) return;
      const startPos = resolveSyncedTrack(
        latestM.startedAt,
        latestM.playlistOrder,
        Date.now() + offsetRef.current
      );
      loadedVideoIdRef.current = startPos.track.youtubeId;
      retryCountRef.current = 0;

      const inner = document.createElement('div');
      playerHostRef.current.innerHTML = '';
      playerHostRef.current.appendChild(inner);

      playerRef.current = new YT.Player(inner, {
        // 200x200 meets YouTube's minimum viewport player size so Chromium won't block autoplay
        height: '200',
        width: '200',
        videoId: startPos.track.youtubeId,
        playerVars: {
          autoplay: mutedRef.current ? 0 : 1,
          controls: 0,
          disablekb: 1,
          enablejsapi: 1,
          fs: 0,
          modestbranding: 1,
          origin: window.location.origin,
          playsinline: 1,
          rel: 0,
          start: Math.floor(startPos.offsetSec),
        },
        events: {
          onReady: (ev) => {
            if (disposed) return;
            readyRef.current = true;
            try {
              if (mutedRef.current) {
                ev.target.mute();
                ev.target.pauseVideo();
              } else {
                ev.target.unMute();
                ev.target.setVolume(TARGET_VOLUME);
                ev.target.playVideo();
              }
            } catch {
              // ignore
            }
            syncPlayerToClock(false);
          },
          onStateChange: (ev) => {
            if (disposed) return;
            // 1 = PLAYING
            if (ev.data === 1) {
              setAwaitingGesture(false);
              if (mutedRef.current) {
                ev.target.mute();
                ev.target.pauseVideo();
              } else {
                if (ev.target.isMuted?.()) ev.target.unMute();
                ev.target.setVolume(TARGET_VOLUME);
              }
              return;
            }
            // 0 = ENDED -> immediately jump to next synced track
            if (ev.data === 0) {
              syncPlayerToClock(false);
              return;
            }
            // -1 (UNSTARTED) or 2 (PAUSED) while unmuted -> likely browser autoplay block
            if (!mutedRef.current && (ev.data === -1 || ev.data === 2 || ev.data === 5)) {
              setAwaitingGesture(true);
            }
          },
          onError: () => {
            if (disposed || mutedRef.current) return;
            if (retryCountRef.current < 2) {
              retryCountRef.current += 1;
              setTimeout(() => {
                if (!disposed) {
                  loadedVideoIdRef.current = null;
                  syncPlayerToClock(false);
                }
              }, 1200);
            }
          },
        },
      });
    });

    // Periodic drift & track-boundary sync (every 2s)
    const interval = setInterval(() => syncPlayerToClock(false), 2000);

    // Persistent user-gesture unlock: stays active until playback is genuinely playing unmuted!
    const onUserGesture = () => {
      if (disposed || mutedRef.current) return;
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      try {
        const st = player.getPlayerState?.();
        const isStillMuted = Boolean(player.isMuted?.());
        if (st === 1 && !isStillMuted) return;

        if (isStillMuted) {
          player.unMute();
        }
        player.setVolume(TARGET_VOLUME);

        if (st === 3) {
          // Already buffering — unmuting above is enough, avoid stuttery seek
          return;
        }

        const latestM = musicRef.current;
        if (latestM?.enabled && latestM.playlistOrder.length) {
          const pos = resolveSyncedTrack(
            latestM.startedAt,
            latestM.playlistOrder,
            Date.now() + offsetRef.current
          );
          if (loadedVideoIdRef.current !== pos.track.youtubeId) {
            loadedVideoIdRef.current = pos.track.youtubeId;
            player.loadVideoById({
              videoId: pos.track.youtubeId,
              startSeconds: Math.floor(pos.offsetSec),
            });
          } else {
            player.seekTo(pos.offsetSec, true);
            player.playVideo();
          }
        } else {
          player.playVideo();
        }
        setAwaitingGesture(false);
      } catch {
        // ignore
      }
    };

    window.addEventListener('pointerdown', onUserGesture, { capture: true });
    window.addEventListener('keydown', onUserGesture, { capture: true });

    // Re-sync cleanly when user returns to browser tab
    const onVisibility = () => {
      if (!document.hidden) {
        syncPlayerToClock(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      clearInterval(interval);
      window.removeEventListener('pointerdown', onUserGesture, { capture: true });
      window.removeEventListener('keydown', onUserGesture, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
        readyRef.current = false;
        loadedVideoIdRef.current = null;
      }
    };
  }, [scheduleKey, syncPlayerToClock, flashToast]);

  const handleToggleMute = () => {
    const next = !mutedRef.current;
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
          setAwaitingGesture(false);
        } else {
          player.unMute();
          player.setVolume(TARGET_VOLUME);
          syncPlayerToClock(true);
          player.playVideo();
          setAwaitingGesture(false);
        }
      } catch {
        // ignore
      }
    }
  };

  const handleMusicButtonClick = () => {
    if (!mutedRef.current && awaitingGesture) {
      syncPlayerToClock(true);
    }
    setToastVisible((v) => !v);
  };

  const handleToggleLike = () => {
    if (!currentTrack) return;
    const next = toggleLikedMusicId(currentTrack.youtubeId);
    setLikedIds(next);
    flashToast();
  };

  if (!scheduleKey) return null;

  const isLiked = currentTrack ? likedIds.includes(currentTrack.youtubeId) : false;

  return (
    <>
      {/* In-viewport 200x200 visually invisible YouTube audio host (unoccluded & non-zero size so Chromium never blocks autoplay) */}
      <div
        ref={playerHostRef}
        aria-hidden="true"
        className="fixed bottom-0 right-0 w-[200px] h-[200px] overflow-hidden pointer-events-none opacity-[0.001] z-0"
      />

      {/* Minimalistic Material 3 floating Now-Playing notification (no thumbnail, no glow) */}
      {currentTrack && (
        <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5 max-w-[calc(100%-16px)]">
          <button
            type="button"
            onClick={handleMusicButtonClick}
            title={currentTrack.title}
            aria-label={currentTrack.title}
            className={`relative h-8 w-8 shrink-0 flex items-center justify-center rounded-[2px] border cursor-pointer ${
              muted
                ? 'bg-[#2B2926] border-[#45423E] text-[#9E9A94]'
                : 'bg-[#312E2B] border-[#45423E] text-[#E6E3DF] hover:bg-[#3C3935]'
            }`}
          >
            <Icon name={muted ? 'music_off' : 'music_note'} size={16} />
            {!muted && awaitingGesture && (
              <span
                className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#C99A3B]"
                aria-hidden="true"
              />
            )}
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
      )}
    </>
  );
}
