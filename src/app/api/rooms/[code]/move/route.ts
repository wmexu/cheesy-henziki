import { NextResponse } from 'next/server';
import { applyMove, type Move } from '@/engine';
import {
  broadcastRoomEvent,
  getRoom,
  updateRoomCas,
  VersionConflictError,
} from '@/lib/store';
import { emitEngineEvents } from '@/lib/systemEvents';
import { sanitizePlayerId, sanitizeRoomCode } from '@/lib/validation';

function isValidMovePayload(raw: unknown): raw is Move {
  if (!raw || typeof raw !== 'object') return false;
  const m = raw as Partial<Move>;
  return (
    typeof m.from === 'number' &&
    typeof m.to === 'number' &&
    Array.isArray(m.path) &&
    m.path.every((n) => typeof n === 'number') &&
    Array.isArray(m.captures) &&
    m.captures.every((n) => typeof n === 'number') &&
    typeof m.promoted === 'boolean'
  );
}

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
    const expectedVersion =
      typeof body?.expectedVersion === 'number' ? body.expectedVersion : undefined;

    if (!playerId || !isValidMovePayload(body?.move)) {
      return NextResponse.json({ error: 'Invalid move payload' }, { status: 400 });
    }

    const room = await getRoom(code);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (expectedVersion !== undefined && room.version !== expectedVersion) {
      return NextResponse.json(
        { error: 'version_conflict', room, serverNow: Date.now() },
        { status: 409 }
      );
    }

    if (room.status !== 'playing' || !room.state) {
      return NextResponse.json(
        { error: 'Game is not in progress', room, serverNow: Date.now() },
        { status: 409 }
      );
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      return NextResponse.json({ error: 'Player not in room' }, { status: 403 });
    }

    const now = Date.now();
    let transition;
    try {
      transition = applyMove(room.state, player.color, body.move, now);
    } catch (err) {
      return NextResponse.json(
        {
          error: err instanceof Error ? err.message : 'Illegal move',
          room,
          serverNow: now,
        },
        { status: 400 }
      );
    }

    const updated = await updateRoomCas(code, room.version, {
      state: transition.state,
      status: transition.state.finished ? 'finished' : 'playing',
    });

    await broadcastRoomEvent(code, 'room_update', {
      room: updated,
      serverNow: now,
    });
    await emitEngineEvents(code, updated.players, transition.events);

    return NextResponse.json({ room: updated, serverNow: now });
  } catch (err) {
    if (err instanceof VersionConflictError) {
      return NextResponse.json(
        { error: 'version_conflict', room: err.latestRoom, serverNow: Date.now() },
        { status: 409 }
      );
    }
    console.error('POST /api/rooms/[code]/move error:', err);
    return NextResponse.json({ error: 'Move failed' }, { status: 500 });
  }
}
