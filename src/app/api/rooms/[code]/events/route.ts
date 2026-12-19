import {
  getDevOnlinePlayerIds,
  registerDevSseSubscriber,
  type RealtimeEventName,
} from '@/lib/store';
import { sanitizePlayerId, sanitizeRoomCode } from '@/lib/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const code = sanitizeRoomCode(rawCode);
  if (!code) {
    return new Response('Invalid room code', { status: 400 });
  }

  const url = new URL(request.url);
  const playerId = sanitizePlayerId(url.searchParams.get('playerId'));
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendEvent = (event: RealtimeEventName | 'connected', payload: unknown) => {
        const chunk = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
        controller.enqueue(encoder.encode(chunk));
      };

      cleanup = registerDevSseSubscriber(code, playerId, (ev, payload) => {
        sendEvent(ev, payload);
      });

      sendEvent('connected', {
        code,
        onlineIds: getDevOnlinePlayerIds(code),
        serverNow: Date.now(),
      });

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': keepalive\n\n'));
        } catch {
          if (heartbeat) clearInterval(heartbeat);
        }
      }, 20000);
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
