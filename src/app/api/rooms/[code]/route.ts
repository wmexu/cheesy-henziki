import { NextResponse } from 'next/server';
import { checkAndApplyBlitzAutoMove, checkAndApplyTimeout } from '@/engine';
import {
  broadcastRoomEvent,
  getDevOnlinePlayerIds,
  getMessages,
  getRoom,
  isSupabaseConfigured,
  updateRoomCas,
  VersionConflictError,
} from '@/lib/store';
import { emitEngineEvents } from '@/lib/systemEvents';
import { sanitizeRoomCode } from '@/lib/validation';

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code: rawCode } = await context.params;
    const code = sanitizeRoomCode(rawCode);
    if (!code) {
      return NextResponse.json({ error: 'Invalid room code' }, { status: 400 });
    }

    let room = await getRoom(code);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    // Authoritative server-side timeout & Blitz Rush (#45) checks on room read
    if (room.status === 'playing' && room.state && !room.state.finished) {
      const now = Date.now();
      const timeoutCheck = checkAndApplyTimeout(room.state, now);
      if (timeoutCheck.timedOut) {
        try {
          const nextState = timeoutCheck.result.state;
          room = await updateRoomCas(code, room.version, {
            state: nextState,
            status: nextState.finished ? 'finished' : 'playing',
          });
          await broadcastRoomEvent(code, 'room_update', {
            room,
            serverNow: now,
          });
          await emitEngineEvents(code, room.players, timeoutCheck.result.events);
        } catch (err) {
          if (err instanceof VersionConflictError && err.latestRoom) {
            room = err.latestRoom;
          }
        }
      } else if (room.state.cards?.turnDeadlineAt) {
        const blitzCheck = checkAndApplyBlitzAutoMove(room.state, now);
        if (blitzCheck.autoMoved) {
          try {
            const nextState = blitzCheck.result.state;
            room = await updateRoomCas(code, room.version, {
              state: nextState,
              status: nextState.finished ? 'finished' : 'playing',
            });
            await broadcastRoomEvent(code, 'room_update', {
              room,
              serverNow: now,
            });
            await emitEngineEvents(code, room.players, blitzCheck.result.events);
          } catch (err) {
            if (err instanceof VersionConflictError && err.latestRoom) {
              room = err.latestRoom;
            }
          }
        }
      }
    }

    const messages = await getMessages(code);
    const onlineIds = isSupabaseConfigured() ? [] : getDevOnlinePlayerIds(code);

    return NextResponse.json({
      room,
      messages,
      onlineIds,
      realtimeMode: isSupabaseConfigured() ? 'supabase' : 'sse',
      serverNow: Date.now(),
    });
  } catch (err) {
    console.error('GET /api/rooms/[code] error:', err);
    return NextResponse.json({ error: 'Failed to load room' }, { status: 500 });
  }
}
