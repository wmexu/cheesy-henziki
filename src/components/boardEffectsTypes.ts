import type { MiragePiece, PieceOwner, PlayerColor } from '@/engine';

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
  blindMatch: boolean;
  gridShift: boolean;
  colorSwap: boolean;
  hideLastMove: boolean;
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
