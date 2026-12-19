'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  applyMove,
  type ChatMessage,
  type Move,
  type RoomRecord,
} from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { interpolate } from '@/i18n/translations';
import {
  playCaptureSound,
  playGameOverSound,
  playMoveSound,
  playPromoteSound,
} from '@/lib/audio';
import {
  getOrCreatePlayerId,
  getStoredDisplayName,
  saveDisplayName,
} from '@/lib/identity';
import { useRoomRealtime } from '@/lib/useRoomRealtime';
import { getMaxPlayersForMode } from '@/lib/validation';
import { GameScreen } from './GameScreen';
import { Icon } from './Icon';
import { TopBar } from './TopBar';
import { WaitingRoom } from './WaitingRoom';

interface RoomClientProps {
  code: string;
}

export function RoomClient({ code }: RoomClientProps) {
  const { t } = useI18n();
  const [playerId, setPlayerId] = useState('');
  const [room, setRoom] = useState<RoomRecord | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [realtimeMode, setRealtimeMode] = useState<'supabase' | 'sse' | null>(null);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [kicked, setKicked] = useState(false);

  // Direct-link visitor name prompt
  const [joinName, setJoinName] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const lastHistoryLenRef = useRef<number>(0);
  const lastFinishedRef = useRef<boolean>(false);

  useEffect(() => {
    setPlayerId(getOrCreatePlayerId());
    setJoinName(getStoredDisplayName());
  }, []);

  const syncRoom = useCallback((nextRoom: RoomRecord, serverNow?: number) => {
    if (typeof serverNow === 'number') {
      setServerClockOffsetMs(serverNow - Date.now());
    }

    setRoom((prev) => {
      // Ignore stale out-of-order broadcasts
      if (prev && nextRoom.version < prev.version) {
        return prev;
      }

      // Trigger crisp audio feedback when an opponent makes a move
      const nextHistoryLen = nextRoom.state?.history.length ?? 0;
      const nextFinished = Boolean(nextRoom.state?.finished);
      if (nextHistoryLen > lastHistoryLenRef.current) {
        const lastEntry = nextRoom.state?.history[nextHistoryLen - 1];
        if (nextFinished && !lastFinishedRef.current) {
          playGameOverSound();
        } else if (lastEntry?.move.promoted) {
          playPromoteSound();
        } else if ((lastEntry?.move.captures.length ?? 0) > 0) {
          playCaptureSound();
        } else {
          playMoveSound();
        }
      } else if (nextFinished && !lastFinishedRef.current) {
        playGameOverSound();
      }
      lastHistoryLenRef.current = nextHistoryLen;
      lastFinishedRef.current = nextFinished;

      return nextRoom;
    });
  }, []);

  // Initial fetch
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/rooms/${code}`, { cache: 'no-store' });
        if (!active) return;
        if (res.status === 404 || res.status === 400) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (data.room) {
          lastHistoryLenRef.current = data.room.state?.history.length ?? 0;
          lastFinishedRef.current = Boolean(data.room.state?.finished);
          setRoom(data.room);
        }
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
        if (Array.isArray(data.onlineIds)) {
          setOnlineIds(new Set(data.onlineIds));
        }
        if (typeof data.serverNow === 'number') {
          setServerClockOffsetMs(data.serverNow - Date.now());
        }
        setRealtimeMode(data.realtimeMode === 'supabase' ? 'supabase' : 'sse');
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [code]);

  const handleChatMessage = useCallback((msg: ChatMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg];
    });
  }, []);

  const handlePresenceChange = useCallback((ids: string[]) => {
    setOnlineIds(new Set(ids));
  }, []);

  const handleKicked = useCallback(
    (kickedId: string) => {
      if (kickedId === playerId) {
        setKicked(true);
      }
    },
    [playerId]
  );

  useRoomRealtime({
    code,
    playerId,
    realtimeMode,
    onRoomUpdate: syncRoom,
    onChatMessage: handleChatMessage,
    onPresenceChange: handlePresenceChange,
    onKicked: handleKicked,
  });

  const handleDirectJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = joinName.trim();
    if (trimmed.length < 2 || trimmed.length > 20) {
      setJoinError(t.invalidNameError);
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      saveDisplayName(trimmed);
      const res = await fetch(`/api/rooms/${code}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, displayName: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.code === 'room_full') setJoinError(t.roomFullError);
        else if (data?.code === 'game_started') setJoinError(t.gameStartedError);
        else setJoinError(data?.error || t.roomNotFoundError);
        setJoining(false);
        return;
      }
      if (data.room) {
        syncRoom(data.room, data.serverNow);
      }
    } catch {
      setJoinError(t.roomNotFoundError);
    } finally {
      setJoining(false);
    }
  };

  const handleSettingsAction = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await fetch(`/api/rooms/${code}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, ...payload }),
      });
      const data = await res.json();
      if (data?.room) {
        syncRoom(data.room, data.serverNow);
      }
    },
    [code, playerId, syncRoom]
  );

  // Zero-ping Optimistic Move + Authoritative Server Verification & CAS Rollback
  const handleMove = useCallback(
    (move: Move) => {
      if (!room || !room.state) return;
      const me = room.players.find((p) => p.id === playerId);
      if (!me) return;

      const snapshotBefore = room;
      const expectedVersion = room.version;

      try {
        const optimisticNow = Date.now() + serverClockOffsetMs;
        const transition = applyMove(room.state, me.color, move, optimisticNow);

        // Instant 0ms audio + optimistic board update
        if (transition.state.finished) {
          playGameOverSound();
        } else if (move.promoted) {
          playPromoteSound();
        } else if (move.captures.length > 0) {
          playCaptureSound();
        } else {
          playMoveSound();
        }

        lastHistoryLenRef.current = transition.state.history.length;
        lastFinishedRef.current = transition.state.finished;

        setRoom({
          ...room,
          status: transition.state.finished ? 'finished' : 'playing',
          state: transition.state,
        });
      } catch {
        return;
      }

      // Authoritative server verification in parallel
      fetch(`/api/rooms/${code}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, move, expectedVersion }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (res.ok && data?.room) {
            syncRoom(data.room, data.serverNow);
          } else if (data?.room) {
            // Silent rollback to authoritative server state on version conflict / rejection
            lastHistoryLenRef.current = data.room.state?.history.length ?? 0;
            lastFinishedRef.current = Boolean(data.room.state?.finished);
            setRoom(data.room);
            if (typeof data.serverNow === 'number') {
              setServerClockOffsetMs(data.serverNow - Date.now());
            }
          } else {
            lastHistoryLenRef.current = snapshotBefore.state?.history.length ?? 0;
            lastFinishedRef.current = Boolean(snapshotBefore.state?.finished);
            setRoom(snapshotBefore);
          }
        })
        .catch(() => {
          lastHistoryLenRef.current = snapshotBefore.state?.history.length ?? 0;
          lastFinishedRef.current = Boolean(snapshotBefore.state?.finished);
          setRoom(snapshotBefore);
        });
    },
    [room, playerId, serverClockOffsetMs, code, syncRoom]
  );

  const handleGameAction = useCallback(
    async (
      type:
        | 'resign'
        | 'offer_draw'
        | 'accept_draw'
        | 'decline_draw'
        | 'claim_timeout'
        | 'claim_blitz'
    ) => {
      const res = await fetch(`/api/rooms/${code}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, type }),
      });
      const data = await res.json();
      if (data?.room) {
        syncRoom(data.room, data.serverNow);
      }
    },
    [code, playerId, syncRoom]
  );

  const handlePlayCard = useCallback(
    async (instanceId: string) => {
      const res = await fetch(`/api/rooms/${code}/card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, instanceId }),
      });
      const data = await res.json();
      if (data?.room) {
        syncRoom(data.room, data.serverNow);
      }
    },
    [code, playerId, syncRoom]
  );

  const handleSecretGrantCard = useCallback(
    async (cardId: number) => {
      const res = await fetch(`/api/rooms/${code}/card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, action: 'grant', cardId }),
      });
      const data = await res.json();
      if (data?.room) {
        syncRoom(data.room, data.serverNow);
      }
    },
    [code, playerId, syncRoom]
  );

  const handleSendChat = useCallback(
    async (body: string) => {
      const displayName =
        room?.players.find((p) => p.id === playerId)?.displayName ||
        getStoredDisplayName() ||
        'Guest';
      const res = await fetch(`/api/rooms/${code}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, displayName, body }),
      });
      const data = await res.json();
      if (res.ok && data?.message) {
        handleChatMessage(data.message);
      }
    },
    [code, playerId, room, handleChatMessage]
  );

  const variantLabel = room
    ? room.settings.variant === 'russian'
      ? t.variantRussian
      : room.settings.variant === 'english'
      ? t.variantEnglish
      : t.variantGiveaway
    : '';
  const modeShort = room
    ? room.settings.mode === '3p'
      ? t.playersCount3
      : t.playersCount2
    : '';
  const topBarSubtitle = room ? `${variantLabel} · ${modeShort}` : undefined;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopBar roomCode={code} />
        <div className="flex-1 flex items-center justify-center text-[14px] text-[#9E9A94]">
          Loading #{code}...
        </div>
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopBar />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-[340px] w-full bg-[#312E2B] border border-[#45423E] rounded-[3px] p-5 text-center space-y-4">
            <p className="text-[14px] text-[#E6E3DF]">{t.roomNotFoundError}</p>
            <Link
              href="/"
              className="inline-flex h-9 px-4 items-center gap-1.5 text-[13px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] rounded-[2px] text-[#E6E3DF]"
            >
              <Icon name="home" size={16} />
              <span>{t.backHome}</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (kicked) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopBar />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-[340px] w-full bg-[#312E2B] border border-[#45423E] rounded-[3px] p-5 text-center space-y-4">
            <p className="text-[14px] text-[#E6E3DF]">{t.kickedNotice}</p>
            <Link
              href="/"
              className="inline-flex h-9 px-4 items-center gap-1.5 text-[13px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] rounded-[2px] text-[#E6E3DF]"
            >
              <Icon name="home" size={16} />
              <span>{t.backHome}</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const isSeated = room.players.some((p) => p.id === playerId);
  const maxPlayers = getMaxPlayersForMode(room.settings.mode);
  const canJoinOpenSeat =
    !isSeated && room.status === 'waiting' && room.players.length < maxPlayers;

  if (canJoinOpenSeat) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopBar subtitle={topBarSubtitle} roomCode={room.code} />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-[360px] bg-[#312E2B] border border-[#45423E] rounded-[3px] p-5">
            <h1 className="text-[16px] font-semibold text-[#E6E3DF] mb-1">
              {interpolate(t.joinPromptTitle, { code: room.code })}
            </h1>
            <p className="text-[13px] text-[#9E9A94] mb-4">{t.joinPromptSubtitle}</p>

            <form onSubmit={handleDirectJoin} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-[#9E9A94] mb-1.5">
                  {t.displayNameLabel}
                </label>
                <input
                  type="text"
                  autoFocus
                  maxLength={20}
                  value={joinName}
                  onChange={(e) => {
                    setJoinName(e.target.value);
                    setJoinError(null);
                  }}
                  placeholder={t.displayNamePlaceholder}
                  className="w-full h-9 px-3 text-[14px] bg-[#3C3935] text-[#E6E3DF] placeholder-[#9E9A94] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924]"
                />
              </div>

              {joinError && (
                <div className="px-3 py-2 text-[12px] text-[#E6A3A3] bg-[#A83B3B]/20 border border-[#A83B3B] rounded-[2px]">
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={joining}
                className="w-full h-9 text-[13px] font-semibold bg-[#629924] hover:bg-[#6EA82A] disabled:opacity-50 text-white rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Icon name="login" size={16} />
                <span>{t.joinGameButton}</span>
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#262421]">
      <TopBar subtitle={topBarSubtitle} roomCode={room.code} />

      {room.status === 'waiting' || !room.state ? (
        <WaitingRoom
          room={room}
          messages={messages}
          playerId={playerId}
          onlineIds={onlineIds}
          onSendChat={handleSendChat}
          onSettingsAction={handleSettingsAction}
        />
      ) : (
        <GameScreen
          room={room}
          state={room.state}
          messages={messages}
          playerId={playerId}
          onlineIds={onlineIds}
          serverClockOffsetMs={serverClockOffsetMs}
          onMove={handleMove}
          onPlayCard={handlePlayCard}
          onSecretGrantCard={handleSecretGrantCard}
          onGameAction={handleGameAction}
          onRematch={() => handleSettingsAction({ action: 'rematch' })}
          onSendChat={handleSendChat}
        />
      )}
    </div>
  );
}
