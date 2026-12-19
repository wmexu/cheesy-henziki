import type { EngineEvent, PlayerColor, RoomPlayer } from '@/engine';
import { addMessage, broadcastRoomEvent } from './store';

function findNameByColor(players: RoomPlayer[], color?: PlayerColor): string {
  if (!color) return '';
  return players.find((p) => p.color === color)?.displayName ?? color;
}

export function encodeSystemMessage(
  type: string,
  params: Record<string, string | number | undefined> = {}
): string {
  return JSON.stringify({ __sys: type, ...params });
}

export async function emitSystemMessage(
  roomCode: string,
  type: string,
  params: Record<string, string | number | undefined> = {}
): Promise<void> {
  const msg = await addMessage({
    roomCode,
    senderId: 'system',
    displayName: 'System',
    color: null,
    body: encodeSystemMessage(type, params),
    isSystem: true,
  });
  await broadcastRoomEvent(roomCode, 'chat_message', { message: msg });
}

export async function emitEngineEvents(
  roomCode: string,
  players: RoomPlayer[],
  events: EngineEvent[]
): Promise<void> {
  for (const ev of events) {
    const name = findNameByColor(players, ev.color);
    await emitSystemMessage(roomCode, ev.type, {
      color: ev.color,
      name,
      reason: ev.reason,
      cardId: ev.cardId,
    });
  }
}
