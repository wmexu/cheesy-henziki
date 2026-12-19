import { NextResponse } from 'next/server';
import {
  applyDrawOffer,
  applyDrawResponse,
  applyResign,
  checkAndApplyBlitzAutoMove,
  checkAndApplyTimeout,
} from '@/engine';
import {
  broadcastRoomEvent,
  getRoom,
  updateRoomCas,
  VersionConflictError,
} from '@/lib/store';
import { emitEngineEvents, emitSystemMessage } from '@/lib/systemEvents';
import { sanitizePlayerId, sanitizeRoomCode } from '@/lib/validation';

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code: rawCode } = await context.params;
    const code = sanitizeRoomCode(rawCode);
    if (!code) {
      return NextResponse.json({ error: 'Invalid room code' }, { status: 400 });
    }

    const body = await request.json();
    const playerId = sanitizePlayerId(body?.playerId);
    const type = body?.type as string | undefined;
    if (!playerId || !type) {
      return NextResponse.json({ error: 'Missing playerId or action type' }, { status: 400 });
    }

    const room = await getRoom(code);
    if (!room || room.status !== 'playing' || !room.state) {
      return NextResponse.json({ error: 'Game is not active' }, { status: 400 });
    }

    const player = room.players.find((p) => p.id === playerId);
    const now = Date.now();

    if (type === 'claim_timeout') {
      const check = checkAndApplyTimeout(room.state, now);
      if (!check.timedOut) {
        return NextResponse.json({ room, serverNow: now });
      }
      const nextState = check.result.state;
      const updated = await updateRoomCas(code, room.version, {
        state: nextState,
        status: nextState.finished ? 'finished' : 'playing',
      });
      await broadcastRoomEvent(code, 'room_update', { room: updated, serverNow: now });
      await emitEngineEvents(code, updated.players, check.result.events);
      return NextResponse.json({ room: updated, serverNow: now });
    }

    if (type === 'claim_blitz') {
      const check = checkAndApplyBlitzAutoMove(room.state, now);
      if (!check.autoMoved) {
        return NextResponse.json({ room, serverNow: now });
      }
      const nextState = check.result.state;
      const updated = await updateRoomCas(code, room.version, {
        state: nextState,
        status: nextState.finished ? 'finished' : 'playing',
      });
      await broadcastRoomEvent(code, 'room_update', { room: updated, serverNow: now });
      await emitEngineEvents(code, updated.players, check.result.events);
      return NextResponse.json({ room: updated, serverNow: now });
    }

    if (!player) {
      return NextResponse.json({ error: 'Player not in room' }, { status: 403 });
    }

    let transition;
    try {
      if (type === 'resign') {
        transition = applyResign(room.state, player.color, now);
      } else if (type === 'offer_draw') {
        transition = applyDrawOffer(room.state, player.color);
      } else if (type === 'accept_draw') {
        transition = applyDrawResponse(room.state, player.color, true);
      } else if (type === 'decline_draw') {
        transition = applyDrawResponse(room.state, player.color, false);
      } else {
        return NextResponse.json({ error: 'Unknown action type' }, { status: 400 });
      }
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Action invalid', room, serverNow: now },
        { status: 400 }
      );
    }

    const updated = await updateRoomCas(code, room.version, {
      state: transition.state,
      status: transition.state.finished ? 'finished' : 'playing',
    });

    await broadcastRoomEvent(code, 'room_update', { room: updated, serverNow: now });
    if (type === 'offer_draw') {
      await emitSystemMessage(code, 'draw_offered', {
        name: player.displayName,
        color: player.color,
      });
    } else if (type === 'decline_draw') {
      await emitSystemMessage(code, 'draw_declined', {
        name: player.displayName,
        color: player.color,
      });
    }
    await emitEngineEvents(code, updated.players, transition.events);

    return NextResponse.json({ room: updated, serverNow: now });
  } catch (err) {
    if (err instanceof VersionConflictError) {
      return NextResponse.json(
        { error: 'version_conflict', room: err.latestRoom, serverNow: Date.now() },
        { status: 409 }
      );
    }
    console.error('POST /api/rooms/[code]/action error:', err);
    return NextResponse.json({ error: 'Action failed' }, { status: 500 });
  }
}
