import { get2PGeometry, getHexGeometry } from './hexGeometry';
import {
  SECTOR_BY_COLOR,
  type BoardCell,
  type GameMode,
  type PlayerColor,
  type Point,
} from './types';

export interface CornerNeighbor {
  cellId: number;
  /** Which corner index (0..3) of `cellId` touches this shared vertex */
  entryCorner: number;
}

export interface BoardGraph {
  mode: GameMode;
  cells: BoardCell[];
  /** neighborsByCorner[cellId][cornerIndex] -> diagonally adjacent dark cells touching that vertex */
  neighborsByCorner: CornerNeighbor[][][];
  /** Lookup by `${sector}:${row}:${col}` -> dark cellId */
  coordToId: Map<string, number>;
  /** Center rosette dark cell IDs (only populated in 3p mode: the 3 dark cells touching O) */
  centerRosetteCellIds: number[];
}

const VERTEX_EPS = 1e-4;

function pointsMatch(a: Point, b: Point): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= VERTEX_EPS;
}

/**
 * Builds the diagonal adjacency graph purely from the exact polygon vertices of dark cells.
 * Two dark cells are diagonally adjacent iff they share exactly ONE vertex within VERTEX_EPS.
 *
 * Straight diagonal continuation (A -> B -> C):
 * If A enters B via corner `entryCorner`, continuing straight exits B via
 * `exitCorner = (entryCorner + 2) % 4`.
 * At the 3-player center rosette O = (0, 0), `neighborsByCorner[B][exitCorner]`
 * naturally contains BOTH other dark cells touching O (the two enemy sectors),
 * while never reversing back into B.
 */
export function buildBoardGraph(mode: GameMode): BoardGraph {
  const cells = mode === '3p' ? getHexGeometry().darkCells : get2PGeometry().darkCells;
  const n = cells.length;

  const neighborsByCorner: CornerNeighbor[][][] = Array.from({ length: n }, () => [
    [],
    [],
    [],
    [],
  ]);

  const coordToId = new Map<string, number>();
  const centerRosetteCellIds: number[] = [];

  for (const cell of cells) {
    coordToId.set(`${cell.sector}:${cell.row}:${cell.col}`, cell.id);
    if (mode === '3p') {
      const touchesOrigin = cell.vertices.some((v) => pointsMatch(v, { x: 0, y: 0 }));
      if (touchesOrigin) {
        centerRosetteCellIds.push(cell.id);
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const cellA = cells[i];
    for (let j = i + 1; j < n; j++) {
      const cellB = cells[j];
      const shared: Array<{ ai: number; bi: number }> = [];

      for (let ai = 0; ai < 4; ai++) {
        for (let bi = 0; bi < 4; bi++) {
          if (pointsMatch(cellA.vertices[ai], cellB.vertices[bi])) {
            shared.push({ ai, bi });
          }
        }
      }

      // Two dark cells are diagonally adjacent iff they share exactly 1 vertex.
      if (shared.length === 1) {
        const { ai, bi } = shared[0];
        neighborsByCorner[cellA.id][ai].push({ cellId: cellB.id, entryCorner: bi });
        neighborsByCorner[cellB.id][bi].push({ cellId: cellA.id, entryCorner: ai });
      }
    }
  }

  // Deterministic ordering by cellId
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 4; c++) {
      neighborsByCorner[i][c].sort((a, b) => a.cellId - b.cellId);
    }
  }
  centerRosetteCellIds.sort((a, b) => a - b);

  return {
    mode,
    cells,
    neighborsByCorner,
    coordToId,
    centerRosetteCellIds,
  };
}

const graphCache: Partial<Record<GameMode, BoardGraph>> = {};

export function getBoardGraph(mode: GameMode): BoardGraph {
  if (!graphCache[mode]) {
    graphCache[mode] = buildBoardGraph(mode);
  }
  return graphCache[mode]!;
}

/**
 * Straight continuation after entering `cellId` via `entryCorner`:
 * exits through opposite corner `(entryCorner + 2) % 4`.
 */
export function continueStraight(
  graph: BoardGraph,
  cellId: number,
  entryCorner: number
): CornerNeighbor[] {
  const exitCorner = (entryCorner + 2) % 4;
  return graph.neighborsByCorner[cellId][exitCorner];
}

/**
 * Exact forward progress metric for a player color on any dark cell:
 * - Own baseline = 0
 * - Promotion baseline = 7
 * In 3p: own sector -> cell.row (0..3); any opponent sector -> 7 - cell.row (4..7).
 * In 2p: white -> cell.row (0..7); black -> 7 - cell.row (0..7).
 */
export function getCellProgress(mode: GameMode, color: PlayerColor, cell: BoardCell): number {
  if (mode === '2p') {
    return color === 'white' ? cell.row : 7 - cell.row;
  }
  const playerSector = SECTOR_BY_COLOR[color];
  return cell.sector === playerSector ? cell.row : 7 - cell.row;
}

export function isPromotionCell(mode: GameMode, color: PlayerColor, cell: BoardCell): boolean {
  return getCellProgress(mode, color, cell) === 7;
}

export function findCellId(
  mode: GameMode,
  sector: number,
  row: number,
  col: number
): number {
  const graph = getBoardGraph(mode);
  const id = graph.coordToId.get(`${sector}:${row}:${col}`);
  if (id === undefined) {
    throw new Error(`Dark cell not found for mode=${mode} sector=${sector} row=${row} col=${col}`);
  }
  return id;
}

/**
 * Center zone cells for physical disaster cards (#40 Center Vortex, #41 Quarantine):
 * - 2p (8x8): 4 central dark cells (rows 3..4, cols 2..5 -> d4, f4, c5, e5)
 * - 3p (Hex): 6 central dark cells ringing center rosette O ((s,3,3) and (s,3,5) for s=0,1,2)
 */
export function getCenterCellIds(mode: GameMode): number[] {
  const graph = getBoardGraph(mode);
  if (mode === '2p') {
    return graph.cells
      .filter((c) => (c.row === 3 || c.row === 4) && c.col >= 2 && c.col <= 5)
      .map((c) => c.id);
  }
  return graph.cells
    .filter((c) => c.row === 3 && (c.col === 3 || c.col === 5))
    .map((c) => c.id);
}

