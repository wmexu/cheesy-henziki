export type GameMode = '2p' | '3p';
export type RuleVariant = 'russian' | 'english' | 'giveaway';
export type PlayerColor = 'white' | 'black' | 'red';
export type PieceOwner = PlayerColor | 'neutral';
export type MajorityRule = 'any' | 'max';
export type TimeControlId = 'none' | '3+2' | '5+0' | '5+3' | '10+5' | '15+0';
export type TurnDirection = 'cw' | 'ccw';
export type WinCondition3P = 'last_standing' | 'first_eliminated';
export type OnResignBehavior = 'remove' | 'neutral';
export type ColorAssignment = 'random' | 'host';
export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface RoomSettings {
  mode: GameMode;
  variant: RuleVariant;
  mandatoryCapture: boolean;
  majorityRule: MajorityRule;
  timeControl: TimeControlId;
  turnDirection: TurnDirection;
  winCondition: WinCondition3P;
  onResignBehavior: OnResignBehavior;
  colorAssignment: ColorAssignment;
  showHints: boolean;
  chatEnabled: boolean;
  disasterCardsEnabled?: boolean;
  musicEnabled?: boolean;
  musicQueue?: number[];
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  mode: '3p',
  variant: 'russian',
  mandatoryCapture: true,
  majorityRule: 'any',
  timeControl: '10+5',
  turnDirection: 'cw',
  winCondition: 'last_standing',
  onResignBehavior: 'remove',
  colorAssignment: 'host',
  showHints: true,
  chatEnabled: true,
  disasterCardsEnabled: true,
  musicEnabled: true,
  musicQueue: [],
};

export interface Point {
  x: number;
  y: number;
}

export interface BoardCell {
  /** Dark playable cell index: 0..31 (2p) or 0..47 (3p). -1 for light non-playable cells. */
  id: number;
  key: string;
  isDark: boolean;
  sector: number;
  row: number;
  col: number;
  label: string;
  /** Cyclic quad corners: v0(u0,v0), v1(u1,v0), v2(u1,v1), v3(u0,v1) */
  vertices: [Point, Point, Point, Point];
  center: Point;
  pieceRadius: number;
}

export interface Piece {
  id: string;
  owner: PieceOwner;
  king: boolean;
}

export interface Move {
  from: number;
  to: number;
  /** Ordered dark cell IDs visited during the move: [from, ...hops, to] */
  path: number[];
  /** Ordered dark cell IDs of captured enemy/neutral pieces */
  captures: number[];
  /** True if the moving piece was promoted to a king during or at the end of this move */
  promoted: boolean;
}

export interface MoveHistoryEntry {
  ply: number;
  player: PlayerColor;
  move: Move;
  notation: string;
  timestamp: number;
  boardAfter: Record<number, Piece>;
}

export type GameEndReason =
  | 'elimination'
  | 'no_moves'
  | 'resign'
  | 'timeout'
  | 'draw_agreement'
  | 'draw_rule'
  | 'giveaway_win'
  | 'first_eliminated_count';

export interface DrawOffer {
  offeredBy: PlayerColor;
  acceptedBy: PlayerColor[];
}

export interface CardInstance {
  instanceId: string;
  cardId: number;
  dealtAtRound: number;
}

export interface MiragePiece {
  cellId: number;
  owner: PlayerColor;
  king: boolean;
}

export interface ActiveVisualEffect {
  instanceId: string;
  cardId: number;
  activatedBy: PlayerColor;
  startedAt: number;
  expiresAt: number;
  miragePieces?: MiragePiece[];
  /** Card #52 Meteor Strike: exact target dark cell IDs where the 2 meteors smash */
  impactCells?: number[];
  /** Card #53 Tsunami & #56 Mega Tsunami: board snapshots before & after wave sweep */
  tsunamiBeforeBoard?: Record<number, Piece>;
  tsunamiAfterBoard?: Record<number, Piece>;
  /** Card #55 Ultra Chaos All Kings: real temporary king promotion flag */
  allKingsMode?: boolean;
}

export interface ActivePhysicalEffect {
  instanceId: string;
  cardId: number;
  activatedBy: PlayerColor;
  startedAtRound: number;
  expiresAtRound: number;
  cells?: number[];
  pieceIds?: string[];
  remainingPlayers?: PlayerColor[];
  triggerAtRound?: number;
  triggered?: boolean;
}

export interface CardActivationNotice {
  id: string;
  cardId: number;
  activatedBy: PlayerColor;
  activatedAt: number;
}

export interface DisasterCardsState {
  enabled: boolean;
  completedRounds: number;
  roundMovesInCycle: number;
  hands: Record<PlayerColor, CardInstance[]>;
  activeVisual: ActiveVisualEffect[];
  activePhysical: ActivePhysicalEffect[];
  turnDeadlineAt: number | null;
  doubleStepBonusRemaining: number;
  lastActivation: CardActivationNotice | null;
  nextInstanceSeq: number;
}

export interface MusicScheduleState {
  enabled: boolean;
  startedAt: number;
  playlistOrder: number[];
}

export interface GameState {
  mode: GameMode;
  settings: RoomSettings;
  board: Record<number, Piece>;
  turnOrder: PlayerColor[];
  currentTurn: PlayerColor;
  activePlayers: PlayerColor[];
  eliminatedPlayers: PlayerColor[];
  clocksMs: Record<PlayerColor, number> | null;
  incrementMs: number;
  lastMoveAt: number | null;
  quietKingPlies: number;
  capturedBy: Record<PlayerColor, number>;
  drawOffer: DrawOffer | null;
  history: MoveHistoryEntry[];
  initialBoard: Record<number, Piece>;
  finished: boolean;
  winner: PlayerColor | null;
  endReason: GameEndReason | null;
  lastMove: Move | null;
  cards?: DisasterCardsState;
  music?: MusicScheduleState;
}

export interface EngineEvent {
  type:
    | 'promoted'
    | 'eliminated'
    | 'resigned'
    | 'timeout'
    | 'winner'
    | 'draw'
    | 'card_activated'
    | 'cards_dealt'
    | 'meteor_hit'
    | 'mine_hit';
  color?: PlayerColor;
  reason?: GameEndReason;
  cardId?: number;
}

export interface RoomPlayer {
  id: string;
  displayName: string;
  color: PlayerColor;
  isHost: boolean;
  joinedAt: string;
}

export interface RoomRecord {
  code: string;
  status: RoomStatus;
  settings: RoomSettings;
  players: RoomPlayer[];
  state: GameState | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  roomCode: string;
  senderId: string;
  displayName: string;
  color: PlayerColor | null;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

export const SECTOR_BY_COLOR: Record<PlayerColor, number> = {
  white: 0,
  black: 1,
  red: 2,
};

export const COLOR_BY_SECTOR: Record<number, PlayerColor> = {
  0: 'white',
  1: 'black',
  2: 'red',
};

export interface TimeControlSpec {
  id: TimeControlId;
  initialMs: number;
  incrementMs: number;
}

export const TIME_CONTROLS: Record<TimeControlId, TimeControlSpec> = {
  none: { id: 'none', initialMs: 0, incrementMs: 0 },
  '3+2': { id: '3+2', initialMs: 3 * 60 * 1000, incrementMs: 2 * 1000 },
  '5+0': { id: '5+0', initialMs: 5 * 60 * 1000, incrementMs: 0 },
  '5+3': { id: '5+3', initialMs: 5 * 60 * 1000, incrementMs: 3 * 1000 },
  '10+5': { id: '10+5', initialMs: 10 * 60 * 1000, incrementMs: 5 * 1000 },
  '15+0': { id: '15+0', initialMs: 15 * 60 * 1000, incrementMs: 0 },
};
