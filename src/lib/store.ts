import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import type {
  ChatMessage,
  GameState,
  RoomPlayer,
  RoomRecord,
  RoomSettings,
  RoomStatus,
} from '@/engine';

export class VersionConflictError extends Error {
  public readonly latestRoom: RoomRecord | null;
  constructor(latestRoom: RoomRecord | null) {
    super('Room version conflict');
    this.name = 'VersionConflictError';
    this.latestRoom = latestRoom;
  }
}

export interface RoomPatch {
  status?: RoomStatus;
  settings?: RoomSettings;
  players?: RoomPlayer[];
  state?: GameState | null;
}

export type RealtimeEventName =
  | 'room_update'
  | 'chat_message'
  | 'presence_sync'
  | 'player_kicked';

interface SseSubscriber {
  id: string;
  playerId: string | null;
  send: (event: RealtimeEventName, payload: unknown) => void;
}

interface DevMemoryStore {
  rooms: Map<string, RoomRecord>;
  messages: Map<string, ChatMessage[]>;
  subscribers: Map<string, Set<SseSubscriber>>;
}

declare global {
  var __triDraughtsStore: DevMemoryStore | undefined;
}

function getDevStore(): DevMemoryStore {
  if (!globalThis.__triDraughtsStore) {
    globalThis.__triDraughtsStore = {
      rooms: new Map(),
      messages: new Map(),
      subscribers: new Map(),
    };
  }
  return globalThis.__triDraughtsStore;
}

function getSupabaseServerKey(): string | null {
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';
  return key.length > 0 ? key : null;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && getSupabaseServerKey());
}

let cachedAdminClient: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (!cachedAdminClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
    const key = getSupabaseServerKey()!;
    cachedAdminClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdminClient;
}

interface SupabaseRoomRow {
  code: string;
  status: RoomStatus;
  settings: RoomSettings;
  state: GameState | null;
  players: RoomPlayer[];
  version: number;
  created_at: string;
  updated_at: string;
}

interface SupabaseMessageRow {
  id: string;
  room_code: string;
  sender_id: string;
  display_name: string;
  color: ChatMessage['color'];
  body: string;
  is_system: boolean;
  created_at: string;
}

function mapRoomRow(row: SupabaseRoomRow): RoomRecord {
  return {
    code: row.code.trim(),
    status: row.status,
    settings: row.settings,
    state: row.state,
    players: Array.isArray(row.players) ? row.players : [],
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessageRow(row: SupabaseMessageRow): ChatMessage {
  return {
    id: row.id,
    roomCode: row.room_code.trim(),
    senderId: row.sender_id,
    displayName: row.display_name,
    color: row.color ?? null,
    body: row.body,
    isSystem: row.is_system,
    createdAt: row.created_at,
  };
}

function randomFourDigitCode(): string {
  const n = crypto.randomInt(1000, 10000);
  return String(n);
}

export async function createRoom(
  settings: RoomSettings,
  hostPlayer: RoomPlayer
): Promise<RoomRecord> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    for (let attempt = 0; attempt < 15; attempt++) {
      const code = randomFourDigitCode();
      const { data, error } = await sb
        .from('rooms')
        .insert({
          code,
          status: 'waiting',
          settings,
          state: null,
          players: [hostPlayer],
          version: 0,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single();

      if (!error && data) {
        return mapRoomRow(data as SupabaseRoomRow);
      }
      // Retry on duplicate PK (23505)
      if (error && error.code !== '23505') {
        throw new Error(`Failed to create room: ${error.message}`);
      }
    }
    throw new Error('Failed to generate a unique 4-digit room code');
  }

  // Dev in-memory store
  const store = getDevStore();
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = randomFourDigitCode();
    if (!store.rooms.has(code)) {
      const record: RoomRecord = {
        code,
        status: 'waiting',
        settings,
        players: [hostPlayer],
        state: null,
        version: 0,
        createdAt: now,
        updatedAt: now,
      };
      store.rooms.set(code, structuredClone(record));
      store.messages.set(code, []);
      return structuredClone(record);
    }
  }
  throw new Error('Failed to generate a unique 4-digit room code');
}

export async function getRoom(code: string): Promise<RoomRecord | null> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('rooms')
      .select('*')
      .eq('code', code)
      .maybeSingle();
    if (error) {
      throw new Error(`Failed to load room: ${error.message}`);
    }
    return data ? mapRoomRow(data as SupabaseRoomRow) : null;
  }

  const room = getDevStore().rooms.get(code);
  return room ? structuredClone(room) : null;
}

/**
 * Optimistic Concurrency Control update:
 * Atomically updates room ONLY IF `version === expectedVersion`, incrementing `version + 1`.
 * Throws VersionConflictError with latest snapshot if another writer won the race.
 */
export async function updateRoomCas(
  code: string,
  expectedVersion: number,
  patch: RoomPatch
): Promise<RoomRecord> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const updatePayload: Record<string, unknown> = {
      version: expectedVersion + 1,
      updated_at: now,
    };
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.settings !== undefined) updatePayload.settings = patch.settings;
    if (patch.players !== undefined) updatePayload.players = patch.players;
    if (patch.state !== undefined) updatePayload.state = patch.state;

    const { data, error } = await sb
      .from('rooms')
      .update(updatePayload)
      .eq('code', code)
      .eq('version', expectedVersion)
      .select()
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to update room: ${error.message}`);
    }
    if (!data) {
      const latest = await getRoom(code);
      throw new VersionConflictError(latest);
    }
    return mapRoomRow(data as SupabaseRoomRow);
  }

  // Dev in-memory CAS
  const store = getDevStore();
  const current = store.rooms.get(code);
  if (!current) {
    throw new VersionConflictError(null);
  }
  if (current.version !== expectedVersion) {
    throw new VersionConflictError(structuredClone(current));
  }

  const updated: RoomRecord = {
    ...current,
    status: patch.status !== undefined ? patch.status : current.status,
    settings: patch.settings !== undefined ? patch.settings : current.settings,
    players: patch.players !== undefined ? patch.players : current.players,
    state: patch.state !== undefined ? patch.state : current.state,
    version: current.version + 1,
    updatedAt: now,
  };
  store.rooms.set(code, structuredClone(updated));
  return structuredClone(updated);
}

export async function getMessages(code: string): Promise<ChatMessage[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('messages')
      .select('*')
      .eq('room_code', code)
      .order('created_at', { ascending: true })
      .limit(200);
    if (error) {
      throw new Error(`Failed to load messages: ${error.message}`);
    }
    return (data as SupabaseMessageRow[]).map(mapMessageRow);
  }

  return structuredClone(getDevStore().messages.get(code) ?? []);
}

export async function addMessage(
  msg: Omit<ChatMessage, 'id' | 'createdAt'>
): Promise<ChatMessage> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('messages')
      .insert({
        room_code: msg.roomCode,
        sender_id: msg.senderId,
        display_name: msg.displayName,
        color: msg.color,
        body: msg.body,
        is_system: msg.isSystem,
      })
      .select()
      .single();
    if (error || !data) {
      throw new Error(`Failed to insert message: ${error?.message ?? 'unknown error'}`);
    }
    return mapMessageRow(data as SupabaseMessageRow);
  }

  const created: ChatMessage = {
    ...msg,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const store = getDevStore();
  const list = store.messages.get(msg.roomCode) ?? [];
  list.push(created);
  if (list.length > 250) {
    list.splice(0, list.length - 250);
  }
  store.messages.set(msg.roomCode, list);
  return structuredClone(created);
}

/**
 * Broadcasts a realtime event to all clients in room `code`.
 * - Supabase mode: HTTP POST to `/realtime/v1/api/broadcast` (stateless, Vercel serverless friendly!)
 * - Local dev mode: instant fan-out to in-memory SSE streams.
 */
export async function broadcastRoomEvent(
  code: string,
  event: RealtimeEventName,
  payload: unknown
): Promise<void> {
  if (isSupabaseConfigured()) {
    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim().replace(/\/+$/, '');
    const serverKey = getSupabaseServerKey()!;
    // New sb_secret_ keys are NOT JWTs and must be sent via apikey only;
    // legacy service_role JWTs (eyJ...) also include Authorization: Bearer.
    const headers: Record<string, string> = {
      apikey: serverKey,
      'Content-Type': 'application/json',
    };
    if (!serverKey.startsWith('sb_')) {
      headers.Authorization = `Bearer ${serverKey}`;
    }
    try {
      const res = await fetch(`${baseUrl}/realtime/v1/api/broadcast`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: [
            {
              topic: `room:${code}`,
              event,
              payload,
            },
          ],
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        console.error(`[realtime broadcast] HTTP ${res.status}: ${text}`);
      }
    } catch (err) {
      console.error('[realtime broadcast] failed:', err);
    }
    return;
  }

  // Dev SSE fan-out
  const subs = getDevStore().subscribers.get(code);
  if (!subs) return;
  for (const sub of subs) {
    try {
      sub.send(event, payload);
    } catch {
      // Stale subscriber cleaned up on stream cancel
    }
  }
}

export function getDevOnlinePlayerIds(code: string): string[] {
  const subs = getDevStore().subscribers.get(code);
  if (!subs) return [];
  const ids = new Set<string>();
  for (const sub of subs) {
    if (sub.playerId) ids.add(sub.playerId);
  }
  return Array.from(ids);
}

export function registerDevSseSubscriber(
  code: string,
  playerId: string | null,
  send: (event: RealtimeEventName, payload: unknown) => void
): () => void {
  const store = getDevStore();
  let set = store.subscribers.get(code);
  if (!set) {
    set = new Set();
    store.subscribers.set(code, set);
  }

  const sub: SseSubscriber = {
    id: crypto.randomUUID(),
    playerId,
    send,
  };
  set.add(sub);

  // Notify everyone of updated presence list
  const onlineIds = getDevOnlinePlayerIds(code);
  for (const s of set) {
    try {
      s.send('presence_sync', { onlineIds });
    } catch {
      // ignore
    }
  }

  return () => {
    const currentSet = store.subscribers.get(code);
    if (!currentSet) return;
    currentSet.delete(sub);
    if (currentSet.size === 0) {
      store.subscribers.delete(code);
    } else {
      const remainingOnline = getDevOnlinePlayerIds(code);
      for (const s of currentSet) {
        try {
          s.send('presence_sync', { onlineIds: remainingOnline });
        } catch {
          // ignore
        }
      }
    }
  };
}
