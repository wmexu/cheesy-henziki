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

const MODES = new Set<GameMode>(['2p', '3p']);
const VARIANTS = new Set<RuleVariant>(['russian', 'english', 'giveaway']);
const MAJORITY_RULES = new Set<MajorityRule>(['any', 'max']);
const TIME_CONTROLS = new Set<TimeControlId>(['none', '3+2', '5+0', '5+3', '10+5', '15+0']);
const TURN_DIRS = new Set<TurnDirection>(['cw', 'ccw']);
const WIN_CONDITIONS = new Set<WinCondition3P>(['last_standing', 'first_eliminated']);
const RESIGN_BEHAVIORS = new Set<OnResignBehavior>(['remove', 'neutral']);
const COLOR_ASSIGNMENTS = new Set<ColorAssignment>(['random', 'host']);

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

export function sanitizeChatBody(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 1 || trimmed.length > 400) return null;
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
  };
}

export function getColorsForMode(mode: GameMode): PlayerColor[] {
  return mode === '3p' ? ['white', 'black', 'red'] : ['white', 'black'];
}

export function getMaxPlayersForMode(mode: GameMode): number {
  return mode === '3p' ? 3 : 2;
}
