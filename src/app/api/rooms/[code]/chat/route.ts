import { NextResponse } from 'next/server';
import { addMessage, broadcastRoomEvent, getRoom } from '@/lib/store';
import {
  sanitizeChatBody,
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
    const playerId = sanitizePlayerId(body?.playerId);
    const chatBody = sanitizeChatBody(body?.body);
    if (!playerId || !chatBody) {
      return NextResponse.json({ error: 'Invalid chat message' }, { status: 400 });
    }

    const room = await getRoom(code);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (room.status === 'playing' && !room.settings.chatEnabled) {
      return NextResponse.json(
        { error: 'Chat is disabled during this game' },
        { status: 403 }
      );
    }

    const player = room.players.find((p) => p.id === playerId);
    const displayName =
      player?.displayName ?? sanitizeDisplayName(body?.displayName) ?? 'Guest';

    const message = await addMessage({
      roomCode: code,
      senderId: playerId,
      displayName,
      color: player?.color ?? null,
      body: chatBody,
      isSystem: false,
    });

    await broadcastRoomEvent(code, 'chat_message', { message });

    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    console.error('POST /api/rooms/[code]/chat error:', err);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
