import {
  DEFAULT_ROOM_SETTINGS,
  type ColorAssignment,
  type GameMode,
  type MajorityRule,
  type OnResignBehavior,
  type PlayerColor,
  type RoomSettings,
  type RuleVariant,
  type TimeControlId,
  type TurnDirection,
  type WinCondition3P,
} from '@/engine';
import { MUSIC_TRACK_COUNT } from './musicCatalog';

const MODES = new Set<GameMode>(['2p', '3p']);
const VARIANTS = new Set<RuleVariant>(['russian', 'english', 'giveaway']);
const MAJORITY_RULES = new Set<MajorityRule>(['any', 'max']);
const TIME_CONTROLS = new Set<TimeControlId>(['none', '3+2', '5+0', '5+3', '10+5', '15+0']);
const TURN_DIRS = new Set<TurnDirection>(['cw', 'ccw']);
const WIN_CONDITIONS = new Set<WinCondition3P>(['last_standing', 'first_eliminated']);
const RESIGN_BEHAVIORS = new Set<OnResignBehavior>(['remove', 'neutral']);
const COLOR_ASSIGNMENTS = new Set<ColorAssignment>(['random', 'host']);

const ALLOWED_GIF_URL_RE =
  /^https:\/\/(?:media\d*\.(?:tenor|giphy)\.com|i\.giphy\.com|c\.tenor\.com)\/[A-Za-z0-9_./%-]+\.(?:gif|mp4|webp)(?:\?[A-Za-z0-9_=&%-]*)?$/i;

const ALLOWED_BASE64_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeDisplayName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 20) return null;
  return trimmed;
}

export function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  return trimmed;
}

export function sanitizePlayerId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 4 || trimmed.length > 64) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return null;
  return trimmed;
}

export interface ChatImagePayload {
  __media: 'image';
  src: string;
  alt?: string;
}

export interface ChatGifPayload {
  __media: 'gif';
  id: string;
  gifUrl: string;
  mp4Url?: string;
  previewUrl?: string;
  title?: string;
}

export type ChatMediaPayload = ChatImagePayload | ChatGifPayload;

export function parseChatMedia(body: string): ChatMediaPayload | null {
  if (!body.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(body) as Partial<ChatMediaPayload>;
    if (parsed.__media === 'image' && typeof parsed.src === 'string') {
      return parsed as ChatImagePayload;
    }
    if (
      parsed.__media === 'gif' &&
      typeof parsed.gifUrl === 'string' &&
      typeof parsed.id === 'string'
    ) {
      return parsed as ChatGifPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeChatBody(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 1) return null;

  // Check if structured media payload
  if (trimmed.startsWith('{"__media":')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (parsed.__media === 'image') {
        const src = parsed.src;
        if (
          typeof src !== 'string' ||
          src.length > 520_000 ||
          !ALLOWED_BASE64_IMAGE_RE.test(src)
        ) {
          return null;
        }
        const alt =
          typeof parsed.alt === 'string' ? parsed.alt.trim().slice(0, 80) : undefined;
        const clean: ChatImagePayload = { __media: 'image', src, ...(alt ? { alt } : {}) };
        return JSON.stringify(clean);
      }

      if (parsed.__media === 'gif') {
        const gifUrl = parsed.gifUrl;
        const id = parsed.id;
        if (
          typeof id !== 'string' ||
          id.length < 1 ||
          id.length > 120 ||
          typeof gifUrl !== 'string' ||
          !ALLOWED_GIF_URL_RE.test(gifUrl)
        ) {
          return null;
        }
        const mp4Url =
          typeof parsed.mp4Url === 'string' && ALLOWED_GIF_URL_RE.test(parsed.mp4Url)
            ? parsed.mp4Url
            : undefined;
        const previewUrl =
          typeof parsed.previewUrl === 'string' && ALLOWED_GIF_URL_RE.test(parsed.previewUrl)
            ? parsed.previewUrl
            : undefined;
        const title =
          typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 80) : undefined;
        const clean: ChatGifPayload = {
          __media: 'gif',
          id,
          gifUrl,
          ...(mp4Url ? { mp4Url } : {}),
          ...(previewUrl ? { previewUrl } : {}),
          ...(title ? { title } : {}),
        };
        return JSON.stringify(clean);
      }
      return null;
    } catch {
      return null;
    }
  }

  if (trimmed.length > 400) return null;
  return trimmed;
}

export function sanitizeRoomSettings(raw: unknown): RoomSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<RoomSettings>;
  const mode: GameMode = MODES.has(input.mode as GameMode)
    ? (input.mode as GameMode)
    : DEFAULT_ROOM_SETTINGS.mode;
  const variant: RuleVariant = VARIANTS.has(input.variant as RuleVariant)
    ? (input.variant as RuleVariant)
    : DEFAULT_ROOM_SETTINGS.variant;
  const mandatoryCapture =
    typeof input.mandatoryCapture === 'boolean'
      ? input.mandatoryCapture
      : DEFAULT_ROOM_SETTINGS.mandatoryCapture;
  const majorityRule: MajorityRule = MAJORITY_RULES.has(input.majorityRule as MajorityRule)
    ? (input.majorityRule as MajorityRule)
    : DEFAULT_ROOM_SETTINGS.majorityRule;
  const timeControl: TimeControlId = TIME_CONTROLS.has(input.timeControl as TimeControlId)
    ? (input.timeControl as TimeControlId)
    : DEFAULT_ROOM_SETTINGS.timeControl;
  const turnDirection: TurnDirection = TURN_DIRS.has(input.turnDirection as TurnDirection)
    ? (input.turnDirection as TurnDirection)
    : DEFAULT_ROOM_SETTINGS.turnDirection;
  const winCondition: WinCondition3P = WIN_CONDITIONS.has(input.winCondition as WinCondition3P)
    ? (input.winCondition as WinCondition3P)
    : DEFAULT_ROOM_SETTINGS.winCondition;
  const onResignBehavior: OnResignBehavior = RESIGN_BEHAVIORS.has(
    input.onResignBehavior as OnResignBehavior
  )
    ? (input.onResignBehavior as OnResignBehavior)
    : DEFAULT_ROOM_SETTINGS.onResignBehavior;
  const colorAssignment: ColorAssignment = COLOR_ASSIGNMENTS.has(
    input.colorAssignment as ColorAssignment
  )
    ? (input.colorAssignment as ColorAssignment)
    : DEFAULT_ROOM_SETTINGS.colorAssignment;
  const showHints =
    typeof input.showHints === 'boolean' ? input.showHints : DEFAULT_ROOM_SETTINGS.showHints;
  const chatEnabled =
    typeof input.chatEnabled === 'boolean'
      ? input.chatEnabled
      : DEFAULT_ROOM_SETTINGS.chatEnabled;
  const disasterCardsEnabled =
    typeof input.disasterCardsEnabled === 'boolean'
      ? input.disasterCardsEnabled
      : true;
  const musicEnabled =
    typeof input.musicEnabled === 'boolean' ? input.musicEnabled : true;

  const musicQueue: number[] = [];
  if (Array.isArray(input.musicQueue)) {
    const seen = new Set<number>();
    for (const item of input.musicQueue) {
      const n = Number(item);
      if (
        Number.isInteger(n) &&
        n >= 1 &&
        n <= MUSIC_TRACK_COUNT &&
        !seen.has(n) &&
        musicQueue.length < 20
      ) {
        seen.add(n);
        musicQueue.push(n);
      }
    }
  }

  return {
    mode,
    variant,
    mandatoryCapture,
    majorityRule,
    timeControl,
    turnDirection,
    winCondition,
    onResignBehavior,
    colorAssignment,
    showHints,
    chatEnabled,
    disasterCardsEnabled,
    musicEnabled,
    musicQueue,
  };
}

export function getColorsForMode(mode: GameMode): PlayerColor[] {
  return mode === '3p' ? ['white', 'black', 'red'] : ['white', 'black'];
}

export function getMaxPlayersForMode(mode: GameMode): number {
  return mode === '3p' ? 3 : 2;
}
