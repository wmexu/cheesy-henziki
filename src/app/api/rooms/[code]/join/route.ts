import { NextResponse } from 'next/server';
import {
  broadcastRoomEvent,
  getRoom,
  updateRoomCas,
  VersionConflictError,
} from '@/lib/store';
import { emitSystemMessage } from '@/lib/systemEvents';
import {
  getColorsForMode,
  getMaxPlayersForMode,
  sanitizeDisplayName,
  sanitizePlayerId,
  sanitizeRoomCode,
} from '@/lib/validation';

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
    const displayName = sanitizeDisplayName(body?.displayName);
    const playerId = sanitizePlayerId(body?.playerId);
    if (!displayName) {
      return NextResponse.json(
        { error: 'Display name must be 2 to 20 characters' },
        { status: 400 }
      );
    }
    if (!playerId) {
      return NextResponse.json({ error: 'Invalid player session ID' }, { status: 400 });
    }

    // Small retry loop in case two players join at the exact same millisecond
    for (let attempt = 0; attempt < 5; attempt++) {
      const room = await getRoom(code);
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }

      const existing = room.players.find((p) => p.id === playerId);
      if (existing) {
        if (room.status === 'waiting' && existing.displayName !== displayName) {
          const updatedPlayers = room.players.map((p) =>
            p.id === playerId ? { ...p, displayName } : p
          );
          try {
            const updated = await updateRoomCas(code, room.version, {
              players: updatedPlayers,
            });
            await broadcastRoomEvent(code, 'room_update', {
              room: updated,
              serverNow: Date.now(),
            });
            return NextResponse.json({ room: updated, serverNow: Date.now() });
          } catch (err) {
            if (err instanceof VersionConflictError) continue;
            throw err;
          }
        }
        return NextResponse.json({ room, serverNow: Date.now() });
      }

      if (room.status !== 'waiting') {
        return NextResponse.json(
          { error: 'Game has already started', code: 'game_started' },
          { status: 409 }
        );
      }

      const maxPlayers = getMaxPlayersForMode(room.settings.mode);
      if (room.players.length >= maxPlayers) {
        return NextResponse.json(
          { error: 'Lobby is full', code: 'room_full' },
          { status: 409 }
        );
      }

      const availableColors = getColorsForMode(room.settings.mode).filter(
        (c) => !room.players.some((p) => p.color === c)
      );
      const assignedColor = availableColors[0];
      if (!assignedColor) {
        return NextResponse.json(
          { error: 'Lobby is full', code: 'room_full' },
          { status: 409 }
        );
      }

      const newPlayers = [
        ...room.players,
        {
          id: playerId,
          displayName,
          color: assignedColor,
          isHost: room.players.length === 0,
          joinedAt: new Date().toISOString(),
        },
      ];

      try {
        const updated = await updateRoomCas(code, room.version, {
          players: newPlayers,
        });
        await broadcastRoomEvent(code, 'room_update', {
          room: updated,
          serverNow: Date.now(),
        });
        await emitSystemMessage(code, 'joined', {
          name: displayName,
          color: assignedColor,
        });
        return NextResponse.json({ room: updated, serverNow: Date.now() });
      } catch (err) {
        if (err instanceof VersionConflictError) continue;
        throw err;
      }
    }

    return NextResponse.json(
      { error: 'Concurrent join conflict, please retry' },
      { status: 409 }
    );
  } catch (err) {
    console.error('POST /api/rooms/[code]/join error:', err);
    return NextResponse.json({ error: 'Failed to join room' }, { status: 500 });
  }
}
