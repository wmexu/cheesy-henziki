import type { MiragePiece, Piece, PieceOwner, PlayerColor } from '@/engine';

export interface MeteorStrikeOverlay {
  cells: number[];
  elapsedMs: number;
}

export interface TsunamiPieceTransform {
  dx: number;
  dy: number;
  rotateDeg: number;
  scale: number;
  opacity: number;
}

export interface TsunamiBoardState {
  isMega: boolean;
  /** Phase: 'buildup' (0..3s) | 'sweep' (3..6.2s) | 'empty' (6.2..8.2s) | 'drop' (8.2s+) */
  phase: 'buildup' | 'sweep' | 'empty' | 'drop';
  /** Normalized 0..1 wave front position moving right (1) -> left (0) during sweep */
  waveFrontNorm: number;
  /** Elapsed ms since activation */
  elapsedMs: number;
  beforeBoard: Record<number, Piece>;
  afterBoard: Record<number, Piece>;
}

export interface BoardEffectOverlays {
  sinkholes: Set<number>;
  meteorCells: Set<number>;
  portalCells: Set<number>;
  mineCells: Set<number>;
  centerZoneCells: Set<number>;
  centerZoneKind: 'vortex' | 'quarantine' | null;
  frozenPieceIds: Set<string>;
  armoredPieceIds: Set<string>;
  tempCrownPieceIds: Set<string>;
  miragePieces: MiragePiece[];
  onDismissMirage?: (cellId: number) => void;
  doubleVision: boolean;
  camouflage: boolean;
  falseCrowns: boolean;
  allKings: boolean;
  blindMatch: boolean;
  gridShift: boolean;
  colorSwap: boolean;
  hideLastMove: boolean;
  /** Card #52 falling rocky meteors + impact craters */
  meteorStrike: MeteorStrikeOverlay | null;
  /** Card #53 Tsunami & #56 Mega Tsunami piece kinematics */
  tsunami: TsunamiBoardState | null;
}

export function mapVisualOwner(
  owner: PieceOwner,
  mode: '2p' | '3p',
  colorSwap: boolean
): PieceOwner {
  if (!colorSwap || owner === 'neutral') return owner;
  if (mode === '2p') {
    return owner === 'white' ? 'black' : 'white';
  }
  const map3: Record<PlayerColor, PlayerColor> = {
    white: 'black',
    black: 'red',
    red: 'white',
  };
  return map3[owner];
}

function easeOutBounce(x: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) {
    return n1 * x * x;
  } else if (x < 2 / d1) {
    const t = x - 1.5 / d1;
    return n1 * t * t + 0.75;
  } else if (x < 2.5 / d1) {
    const t = x - 2.25 / d1;
    return n1 * t * t + 0.9375;
  } else {
    const t = x - 2.625 / d1;
    return n1 * t * t + 0.984375;
  }
}

/**
 * Computes realistic per-piece wash-away / pair-drop kinematics for Tsunami (#53) & Mega Tsunami (#56).
 * Returns null if the piece is hidden (during the 2s empty gap or before its pair drops).
 */
export function computeTsunamiPieceTransform(
  tsunami: TsunamiBoardState,
  pieceScreenNormX: number,
  pairIndex: number,
  boardScaleUnit: number
): TsunamiPieceTransform | null {
  if (tsunami.phase === 'buildup') {
    return { dx: 0, dy: 0, rotateDeg: 0, scale: 1, opacity: 1 };
  }

  if (tsunami.phase === 'sweep') {
    // Wave front travels from 1.08 (right) down to -0.18 (left)
    const lag = pieceScreenNormX - tsunami.waveFrontNorm;
    if (lag <= 0) {
      return { dx: 0, dy: 0, rotateDeg: 0, scale: 1, opacity: 1 };
    }
    const t = Math.min(1, lag / 0.34);
    if (t >= 1) return null;
    // Realistic tumble off the left edge of the board with gravity arc
    return {
      dx: -t * t * 0.42 * boardScaleUnit,
      dy: (t * 0.14 + t * t * 0.18) * boardScaleUnit,
      rotateDeg: -t * 320,
      scale: 1 - t * 0.28,
      opacity: Math.max(0, 1 - t * 1.15),
    };
  }

  if (tsunami.phase === 'empty') {
    return null;
  }

  // Phase 'drop': pairs drop in every 180ms starting at 8200ms
  const dropStart = 8200 + pairIndex * 180;
  const dt = tsunami.elapsedMs - dropStart;
  if (dt < 0) return null;
  const p = Math.min(1, dt / 250);
  const b = easeOutBounce(p);
  return {
    dx: 0,
    dy: -(1 - b) * 0.16 * boardScaleUnit,
    rotateDeg: 0,
    scale: 1 + (1 - p) * 0.24,
    opacity: Math.min(1, p * 3.5),
  };
}
