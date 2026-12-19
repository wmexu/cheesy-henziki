import { NextResponse } from 'next/server';
import { createRoom } from '@/lib/store';
import { emitSystemMessage } from '@/lib/systemEvents';
import {
  sanitizeDisplayName,
  sanitizePlayerId,
  sanitizeRoomSettings,
} from '@/lib/validation';

export async function POST(request: Request) {
  try {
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

    const settings = sanitizeRoomSettings(body?.settings);
    const room = await createRoom(settings, {
      id: playerId,
      displayName,
      color: 'white',
      isHost: true,
      joinedAt: new Date().toISOString(),
    });

    await emitSystemMessage(room.code, 'joined', { name: displayName, color: 'white' });

    return NextResponse.json(
      { room, serverNow: Date.now() },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/rooms error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create room' },
      { status: 500 }
    );
  }
}
