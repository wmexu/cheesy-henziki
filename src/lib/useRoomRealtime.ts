'use client';

import { useEffect, useRef } from 'react';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { ChatMessage, RoomRecord } from '@/engine';

interface UseRoomRealtimeParams {
  code: string;
  playerId: string;
  realtimeMode: 'supabase' | 'sse' | null;
  onRoomUpdate: (room: RoomRecord, serverNow?: number) => void;
  onChatMessage: (message: ChatMessage) => void;
  onPresenceChange: (onlineIds: string[]) => void;
  onKicked: (kickedPlayerId: string) => void;
}

let browserSupabase: SupabaseClient | null = null;

function getBrowserSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !publicKey) return null;
  if (!browserSupabase) {
    browserSupabase = createClient(url, publicKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return browserSupabase;
}

export function useRoomRealtime({
  code,
  playerId,
  realtimeMode,
  onRoomUpdate,
  onChatMessage,
  onPresenceChange,
  onKicked,
}: UseRoomRealtimeParams): void {
  const callbacksRef = useRef({
    onRoomUpdate,
    onChatMessage,
    onPresenceChange,
    onKicked,
  });

  useEffect(() => {
    callbacksRef.current = {
      onRoomUpdate,
      onChatMessage,
      onPresenceChange,
      onKicked,
    };
  }, [onRoomUpdate, onChatMessage, onPresenceChange, onKicked]);

  useEffect(() => {
    if (!code || !playerId || !realtimeMode) return;

    if (realtimeMode === 'supabase') {
      const sb = getBrowserSupabase();
      if (sb) {
        const channel: RealtimeChannel = sb.channel(`room:${code}`, {
          config: {
            broadcast: { self: false },
            presence: { key: playerId },
          },
        });

        channel
          .on('broadcast', { event: 'room_update' }, (msg) => {
            const payload = msg.payload as { room?: RoomRecord; serverNow?: number };
            if (payload?.room) {
              callbacksRef.current.onRoomUpdate(payload.room, payload.serverNow);
            }
          })
          .on('broadcast', { event: 'chat_message' }, (msg) => {
            const payload = msg.payload as { message?: ChatMessage };
            if (payload?.message) {
              callbacksRef.current.onChatMessage(payload.message);
            }
          })
          .on('broadcast', { event: 'player_kicked' }, (msg) => {
            const payload = msg.payload as { playerId?: string };
            if (payload?.playerId) {
              callbacksRef.current.onKicked(payload.playerId);
            }
          })
          .on('presence', { event: 'sync' }, () => {
            const state = channel.presenceState();
            const ids = Object.keys(state);
            callbacksRef.current.onPresenceChange(ids);
          })
          .subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
              await channel.track({
                playerId,
                onlineAt: new Date().toISOString(),
              });
            }
          });

        return () => {
          sb.removeChannel(channel).catch(() => {});
        };
      }
    }

    // Automatic local dev SSE fallback
    const url = `/api/rooms/${encodeURIComponent(code)}/events?playerId=${encodeURIComponent(
      playerId
    )}`;
    const es = new EventSource(url);

    const handleConnected = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as { onlineIds?: string[] };
        if (Array.isArray(data.onlineIds)) {
          callbacksRef.current.onPresenceChange(data.onlineIds);
        }
      } catch {
        // ignore
      }
    };

    const handleRoomUpdate = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as { room?: RoomRecord; serverNow?: number };
        if (data.room) {
          callbacksRef.current.onRoomUpdate(data.room, data.serverNow);
        }
      } catch {
        // ignore
      }
    };

    const handleChatMessage = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as { message?: ChatMessage };
        if (data.message) {
          callbacksRef.current.onChatMessage(data.message);
        }
      } catch {
        // ignore
      }
    };

    const handlePresenceSync = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as { onlineIds?: string[] };
        if (Array.isArray(data.onlineIds)) {
          callbacksRef.current.onPresenceChange(data.onlineIds);
        }
      } catch {
        // ignore
      }
    };

    const handlePlayerKicked = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as { playerId?: string };
        if (data.playerId) {
          callbacksRef.current.onKicked(data.playerId);
        }
      } catch {
        // ignore
      }
    };

    es.addEventListener('connected', handleConnected);
    es.addEventListener('room_update', handleRoomUpdate);
    es.addEventListener('chat_message', handleChatMessage);
    es.addEventListener('presence_sync', handlePresenceSync);
    es.addEventListener('player_kicked', handlePlayerKicked);

    return () => {
      es.close();
    };
  }, [code, playerId, realtimeMode]);
}
