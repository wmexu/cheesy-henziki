import type { BoardCell, GameMode, Point } from './types';

export interface HexGeometryData {
  radius: number;
  /** 6 outer hexagon vertices H0..H5 in clockwise order starting at bottom-left (120deg in SVG coords) */
  hexVertices: [Point, Point, Point, Point, Point, Point];
  /** 6 edge midpoints M0..M5 where M[k] = midpoint(H[k], H[(k+1)%6]) */
  edgeMidpoints: [Point, Point, Point, Point, Point, Point];
  /** Center O = (0, 0) */
  center: Point;
  /** The 3 Y-seam segments from O to M0, M2, M4 separating the 3 player sectors */
  seamEndpoints: [Point, Point, Point];
  /** All 96 cells (48 dark + 48 light) */
  allCells: BoardCell[];
  /** Playable 48 dark cells indexed by cell.id (0..47) */
  darkCells: BoardCell[];
  /** Uniform piece radius guaranteed to fit cleanly inside every cell */
  uniformPieceRadius: number;
}

export interface Board2PGeometryData {
  size: number;
  cellSize: number;
  allCells: BoardCell[];
  darkCells: BoardCell[];
  uniformPieceRadius: number;
}

const DEG_TO_RAD = Math.PI / 180;
const COL_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const SECTOR_PREFIX = ['W', 'B', 'R'] as const;

function polar(radius: number, deg: number): Point {
  const rad = deg * DEG_TO_RAD;
  return {
    x: radius * Math.cos(rad),
    y: radius * Math.sin(rad),
  };
}

function midpoint(a: Point, b: Point): Point {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

/**
 * Bilinear interpolation across a convex quadrilateral:
 *   c00 = (u=0, v=0)
 *   c10 = (u=1, v=0)
 *   c01 = (u=0, v=1)
 *   c11 = (u=1, v=1)
 */
export function bilinear(
  c00: Point,
  c10: Point,
  c01: Point,
  c11: Point,
  u: number,
  v: number
): Point {
  const w00 = (1 - u) * (1 - v);
  const w10 = u * (1 - v);
  const w01 = (1 - u) * v;
  const w11 = u * v;
  return {
    x: w00 * c00.x + w10 * c10.x + w01 * c01.x + w11 * c11.x,
    y: w00 * c00.y + w10 * c10.y + w01 * c01.y + w11 * c11.y,
  };
}

function quadCenter(verts: [Point, Point, Point, Point]): Point {
  return {
    x: (verts[0].x + verts[1].x + verts[2].x + verts[3].x) / 4,
    y: (verts[0].y + verts[1].y + verts[2].y + verts[3].y) / 4,
  };
}

function distPointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function inscribedRadius(center: Point, verts: [Point, Point, Point, Point]): number {
  let minDist = Infinity;
  for (let i = 0; i < 4; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % 4];
    const d = distPointToSegment(center, a, b);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

/**
 * Generates the exact 6-kite bilinear 96-cell hexagonal board for 3 players.
 *
 * Orientation (SVG coordinates: +x right, +y down):
 * - Regular hexagon with horizontal bottom & top edges.
 * - Outer vertices H0..H5 clockwise starting at bottom-left (120deg):
 *     H0 (120deg, BL), H1 (180deg, L), H2 (240deg, TL),
 *     H3 (300deg, TR), H4 (0deg, R),   H5 (60deg, BR)
 * - Midpoints M[k] = midpoint(H[k], H[(k+1)%6]):
 *     M0 (150deg, seam 0-1), M1 (210deg, sector 1 midline),
 *     M2 (270deg, seam 1-2), M3 (330deg, sector 2 midline),
 *     M4 (30deg,  seam 2-0), M5 (90deg,  sector 0 midline)
 * - Each sector s in {0, 1, 2} occupies 2 symmetrical 4x4 kite wings:
 *     Left wing  (col 0..3): corners (BL=H[2s], MB=M[2s+5], ML=M[2s], O)
 *     Right wing (col 4..7): corners (MB=M[2s+5], BR=H[2s+5], O, MR=M[2s+4])
 * - Checkerboard parity: dark iff (row + col) % 2 === 0.
 *   Across every midline (col 3 vs col 4) and across every Y-seam
 *   ((s, 3, c) vs (s+1, 3, 7-c)), colors alternate strictly, and around O
 *   exactly 3 dark cells ((0,3,3), (1,3,3), (2,3,3)) meet symmetrically.
 */
export function buildHexGeometry(radius = 200): HexGeometryData {
  const center: Point = { x: 0, y: 0 };

  const H: Point[] = [];
  for (let k = 0; k < 6; k++) {
    H.push(polar(radius, 120 + k * 60));
  }
  const hexVertices = H as [Point, Point, Point, Point, Point, Point];

  const M: Point[] = [];
  for (let k = 0; k < 6; k++) {
    M.push(midpoint(H[k], H[(k + 1) % 6]));
  }
  const edgeMidpoints = M as [Point, Point, Point, Point, Point, Point];

  const allCells: BoardCell[] = [];
  const darkCells: BoardCell[] = [];

  let nextDarkId = 0;
  let globalMinInscribed = Infinity;

  for (let sector = 0; sector < 3; sector++) {
    const BL = hexVertices[(2 * sector) % 6];
    const MB = edgeMidpoints[(2 * sector + 5) % 6];
    const BR = hexVertices[(2 * sector + 5) % 6];
    const ML = edgeMidpoints[(2 * sector) % 6];
    const MR = edgeMidpoints[(2 * sector + 4) % 6];

    for (let row = 0; row < 4; row++) {
      const v0 = row / 4;
      const v1 = (row + 1) / 4;

      for (let col = 0; col < 8; col++) {
        const isLeftWing = col < 4;
        const localCol = isLeftWing ? col : col - 4;
        const u0 = localCol / 4;
        const u1 = (localCol + 1) / 4;

        const c00 = isLeftWing ? BL : MB;
        const c10 = isLeftWing ? MB : BR;
        const c01 = isLeftWing ? ML : center;
        const c11 = isLeftWing ? center : MR;

        const p0 = bilinear(c00, c10, c01, c11, u0, v0);
        const p1 = bilinear(c00, c10, c01, c11, u1, v0);
        const p2 = bilinear(c00, c10, c01, c11, u1, v1);
        const p3 = bilinear(c00, c10, c01, c11, u0, v1);

        const vertices: [Point, Point, Point, Point] = [p0, p1, p2, p3];
        const cellCenter = quadCenter(vertices);
        const inR = inscribedRadius(cellCenter, vertices);
        const isDark = (row + col) % 2 === 0;
        const id = isDark ? nextDarkId++ : -1;

        if (isDark && inR < globalMinInscribed) {
          globalMinInscribed = inR;
        }

        const cell: BoardCell = {
          id,
          key: `s${sector}r${row}c${col}`,
          isDark,
          sector,
          row,
          col,
          label: `${SECTOR_PREFIX[sector]}${COL_LETTERS[col]}${row + 1}`,
          vertices,
          center: cellCenter,
          pieceRadius: inR * 0.84,
        };

        allCells.push(cell);
        if (isDark) {
          darkCells.push(cell);
        }
      }
    }
  }

  const uniformPieceRadius = globalMinInscribed * 0.86;
  for (const cell of allCells) {
    cell.pieceRadius = uniformPieceRadius;
  }

  return {
    radius,
    hexVertices,
    edgeMidpoints,
    center,
    seamEndpoints: [edgeMidpoints[0], edgeMidpoints[2], edgeMidpoints[4]],
    allCells,
    darkCells,
    uniformPieceRadius,
  };
}

/**
 * Generates the standard 8x8 square board geometry for 2 players.
 * Row 0 is bottom (White baseline), Row 7 is top (Black baseline).
 * Dark squares: (row + col) % 2 === 0 (a1 is dark).
 */
export function build2PGeometry(size = 800): Board2PGeometryData {
  const cellSize = size / 8;
  const allCells: BoardCell[] = [];
  const darkCells: BoardCell[] = [];
  let nextDarkId = 0;
  const uniformPieceRadius = cellSize * 0.4;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x0 = col * cellSize;
      const x1 = (col + 1) * cellSize;
      const yBottom = (8 - row) * cellSize;
      const yTop = (7 - row) * cellSize;

      // Consistent cyclic order matching hex wings: v0(BL), v1(BR), v2(TR), v3(TL)
      const vertices: [Point, Point, Point, Point] = [
        { x: x0, y: yBottom },
        { x: x1, y: yBottom },
        { x: x1, y: yTop },
        { x: x0, y: yTop },
      ];
      const center = { x: (x0 + x1) / 2, y: (yBottom + yTop) / 2 };
      const isDark = (row + col) % 2 === 0;
      const id = isDark ? nextDarkId++ : -1;

      const cell: BoardCell = {
        id,
        key: `r${row}c${col}`,
        isDark,
        sector: 0,
        row,
        col,
        label: `${COL_LETTERS[col]}${row + 1}`,
        vertices,
        center,
        pieceRadius: uniformPieceRadius,
      };

      allCells.push(cell);
      if (isDark) {
        darkCells.push(cell);
      }
    }
  }

  return {
    size,
    cellSize,
    allCells,
    darkCells,
    uniformPieceRadius,
  };
}

// Memoized singleton geometry instances
let cachedHexGeometry: HexGeometryData | null = null;
let cached2PGeometry: Board2PGeometryData | null = null;

export function getHexGeometry(): HexGeometryData {
  if (!cachedHexGeometry) {
    cachedHexGeometry = buildHexGeometry(200);
  }
  return cachedHexGeometry;
}

export function get2PGeometry(): Board2PGeometryData {
  if (!cached2PGeometry) {
    cached2PGeometry = build2PGeometry(800);
  }
  return cached2PGeometry;
}

export function getDarkCellsForMode(mode: GameMode): BoardCell[] {
  return mode === '3p' ? getHexGeometry().darkCells : get2PGeometry().darkCells;
}
