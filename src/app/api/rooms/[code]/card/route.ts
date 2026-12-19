import { NextResponse } from 'next/server';
import { activateDisasterCard } from '@/engine';
import {
  broadcastRoomEvent,
  getRoom,
  updateRoomCas,
  VersionConflictError,
} from '@/lib/store';
import { emitEngineEvents } from '@/lib/systemEvents';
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
    const instanceId = typeof body?.instanceId === 'string' ? body.instanceId.trim() : '';

    if (!playerId || !instanceId) {
      return NextResponse.json({ error: 'Missing playerId or instanceId' }, { status: 400 });
    }

    const room = await getRoom(code);
    if (!room || room.status !== 'playing' || !room.state) {
      return NextResponse.json({ error: 'Game is not in progress' }, { status: 400 });
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      return NextResponse.json({ error: 'Player not in room' }, { status: 403 });
    }

    const now = Date.now();
    let transition;
    try {
      transition = activateDisasterCard(room.state, player.color, instanceId, now);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Cannot play card', room, serverNow: now },
        { status: 400 }
      );
    }

    const updated = await updateRoomCas(code, room.version, {
      state: transition.state,
      status: transition.state.finished ? 'finished' : 'playing',
    });

    await broadcastRoomEvent(code, 'room_update', { room: updated, serverNow: now });
    await emitEngineEvents(code, updated.players, transition.events);

    return NextResponse.json({ room: updated, serverNow: now });
  } catch (err) {
    if (err instanceof VersionConflictError) {
      return NextResponse.json(
        { error: 'version_conflict', room: err.latestRoom, serverNow: Date.now() },
        { status: 409 }
      );
    }
    console.error('POST /api/rooms/[code]/card error:', err);
    return NextResponse.json({ error: 'Card activation failed' }, { status: 500 });
  }
}
