import { NextResponse } from 'next/server';
import { createInitialGameState, type PlayerColor, type RoomPlayer } from '@/engine';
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
  sanitizePlayerId,
  sanitizeRoomCode,
} from '@/lib/validation';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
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
    const action = body?.action as string | undefined;
    if (!playerId || !action) {
      return NextResponse.json({ error: 'Missing playerId or action' }, { status: 400 });
    }

    const room = await getRoom(code);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const actor = room.players.find((p) => p.id === playerId);
    if (!actor) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 });
    }

    // Rematch can be initiated by any seated player once game is finished
    if (action === 'rematch') {
      if (room.status !== 'finished') {
        return NextResponse.json({ error: 'Game is not finished' }, { status: 400 });
      }
      const updated = await updateRoomCas(code, room.version, {
        status: 'waiting',
        state: null,
      });
      await broadcastRoomEvent(code, 'room_update', {
        room: updated,
        serverNow: Date.now(),
      });
      await emitSystemMessage(code, 'rematch', { name: actor.displayName });
      return NextResponse.json({ room: updated, serverNow: Date.now() });
    }

    // All other lobby management actions require host privileges
    if (!actor.isHost) {
      return NextResponse.json({ error: 'Host privileges required' }, { status: 403 });
    }

    if (room.status !== 'waiting') {
      return NextResponse.json(
        { error: 'Lobby settings can only be changed while waiting' },
        { status: 400 }
      );
    }

    const validColors = getColorsForMode(room.settings.mode);
    const maxPlayers = getMaxPlayersForMode(room.settings.mode);

    if (action === 'shuffle_colors') {
      const shuffled = shuffleArray(validColors);
      const nextPlayers: RoomPlayer[] = room.players.map((p, idx) => ({
        ...p,
        color: shuffled[idx],
      }));
      const updated = await updateRoomCas(code, room.version, { players: nextPlayers });
      await broadcastRoomEvent(code, 'room_update', {
        room: updated,
        serverNow: Date.now(),
      });
      return NextResponse.json({ room: updated, serverNow: Date.now() });
    }

    if (action === 'assign_color') {
      const targetPlayerId = sanitizePlayerId(body?.targetPlayerId);
      const newColor = body?.color as PlayerColor;
      if (!targetPlayerId || !validColors.includes(newColor)) {
        return NextResponse.json({ error: 'Invalid target or color' }, { status: 400 });
      }
      const target = room.players.find((p) => p.id === targetPlayerId);
      if (!target) {
        return NextResponse.json({ error: 'Target player not found' }, { status: 404 });
      }
      if (target.color === newColor) {
        return NextResponse.json({ room, serverNow: Date.now() });
      }
      const occupant = room.players.find((p) => p.color === newColor);
      const nextPlayers = room.players.map((p) => {
        if (p.id === target.id) return { ...p, color: newColor };
        if (occupant && p.id === occupant.id) return { ...p, color: target.color };
        return p;
      });
      const updated = await updateRoomCas(code, room.version, { players: nextPlayers });
      await broadcastRoomEvent(code, 'room_update', {
        room: updated,
        serverNow: Date.now(),
      });
      return NextResponse.json({ room: updated, serverNow: Date.now() });
    }

    if (action === 'kick') {
      const targetPlayerId = sanitizePlayerId(body?.targetPlayerId);
      if (!targetPlayerId || targetPlayerId === actor.id) {
        return NextResponse.json({ error: 'Invalid kick target' }, { status: 400 });
      }
      const target = room.players.find((p) => p.id === targetPlayerId);
      if (!target) {
        return NextResponse.json({ error: 'Player not found' }, { status: 404 });
      }
      const nextPlayers = room.players.filter((p) => p.id !== targetPlayerId);
      const updated = await updateRoomCas(code, room.version, { players: nextPlayers });
      await broadcastRoomEvent(code, 'player_kicked', { playerId: targetPlayerId });
      await broadcastRoomEvent(code, 'room_update', {
        room: updated,
        serverNow: Date.now(),
      });
      await emitSystemMessage(code, 'kicked', { name: target.displayName });
      return NextResponse.json({ room: updated, serverNow: Date.now() });
    }

    if (action === 'start') {
      if (room.players.length < maxPlayers) {
        return NextResponse.json(
          { error: `Need ${maxPlayers} players to start` },
          { status: 400 }
        );
      }

      let finalPlayers = room.players;
      if (room.settings.colorAssignment === 'random') {
        const shuffled = shuffleArray(validColors);
        finalPlayers = room.players.map((p, idx) => ({
          ...p,
          color: shuffled[idx],
        }));
      }

      const now = Date.now();
      const initialState = createInitialGameState(room.settings, now);
      const updated = await updateRoomCas(code, room.version, {
        status: 'playing',
        players: finalPlayers,
        state: initialState,
      });
      await broadcastRoomEvent(code, 'room_update', {
        room: updated,
        serverNow: now,
      });
      await emitSystemMessage(code, 'started');
      return NextResponse.json({ room: updated, serverNow: now });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    if (err instanceof VersionConflictError) {
      return NextResponse.json(
        { error: 'version_conflict', room: err.latestRoom, serverNow: Date.now() },
        { status: 409 }
      );
    }
    console.error('POST /api/rooms/[code]/settings error:', err);
    return NextResponse.json({ error: 'Settings action failed' }, { status: 500 });
  }
}
