import {
  continueStraight,
  getBoardGraph,
  getCellProgress,
  isPromotionCell,
  type BoardGraph,
} from './boardGraph';
import type {
  GameMode,
  Move,
  Piece,
  PlayerColor,
  RoomSettings,
} from './types';

function isCellEmptyDuringCapture(
  board: Record<number, Piece>,
  vacatedStart: number,
  cellId: number
): boolean {
  if (cellId === vacatedStart) {
    return true;
  }
  return board[cellId] === undefined;
}

function isCapturableTarget(
  board: Record<number, Piece>,
  capturedSet: Set<number>,
  moverColor: PlayerColor,
  cellId: number
): boolean {
  const piece = board[cellId];
  if (!piece) return false;
  if (piece.owner === moverColor) return false;
  if (capturedSet.has(cellId)) return false;
  return true;
}

/**
 * Collects all unobstructed landing squares along straight diagonal continuations
 * beyond `enemyCell` (which was entered via `enemyEntryCorner`).
 * Handles center-rosette O branching automatically and respects Turkish strike
 * (already-captured pieces remain as blocking obstacles).
 */
function collectFlyingLandings(
  graph: BoardGraph,
  board: Record<number, Piece>,
  vacatedStart: number,
  enemyCell: number,
  enemyEntryCorner: number
): number[] {
  const landings: number[] = [];
  const visited = new Set<number>([enemyCell]);
  const stack = [...continueStraight(graph, enemyCell, enemyEntryCorner)];

  while (stack.length > 0) {
    const step = stack.pop()!;
    if (visited.has(step.cellId)) continue;
    visited.add(step.cellId);

    if (!isCellEmptyDuringCapture(board, vacatedStart, step.cellId)) {
      continue;
    }

    landings.push(step.cellId);
    const nextSteps = continueStraight(graph, step.cellId, step.entryCorner);
    for (const ns of nextSteps) {
      stack.push(ns);
    }
  }

  landings.sort((a, b) => a - b);
  return landings;
}

/**
 * Recursive capture chain generator for a single piece.
 *
 * Implements:
 * - Russian & Giveaway: men capture forward & backward; flying kings; mid-capture promotion
 *   immediately switches to flying-king capture rules; flying kings MUST land on a square
 *   from which further capture is possible if any such square exists beyond the captured piece.
 * - English: men capture forward only; single-step kings; promotion immediately ends the chain.
 * - Turkish strike (all variants): captured pieces stay on the board as non-jumpable,
 *   non-fly-throughable obstacles until the entire capture chain finishes.
 */
function findCaptureChains(
  graph: BoardGraph,
  board: Record<number, Piece>,
  settings: RoomSettings,
  moverColor: PlayerColor,
  startCell: number,
  currentCell: number,
  isKing: boolean,
  promoted: boolean,
  path: number[],
  captures: number[],
  capturedSet: Set<number>
): Move[] {
  const isEnglish = settings.variant === 'english';
  const results: Move[] = [];

  if (!isKing) {
    // Simple man captures (1-step jump over adjacent enemy to immediate continuation square)
    const fromCellObj = graph.cells[currentCell];
    const fromProg = getCellProgress(graph.mode, moverColor, fromCellObj);

    for (let corner = 0; corner < 4; corner++) {
      const adjList = graph.neighborsByCorner[currentCell][corner];
      for (const adj of adjList) {
        const enemyId = adj.cellId;
        if (!isCapturableTarget(board, capturedSet, moverColor, enemyId)) {
          continue;
        }

        const enemyProg = getCellProgress(graph.mode, moverColor, graph.cells[enemyId]);
        if (isEnglish && enemyProg !== fromProg + 1) {
          continue;
        }

        const continuations = continueStraight(graph, enemyId, adj.entryCorner);
        for (const landing of continuations) {
          const landId = landing.cellId;
          if (!isCellEmptyDuringCapture(board, startCell, landId)) {
            continue;
          }

          if (isEnglish) {
            const landProg = getCellProgress(graph.mode, moverColor, graph.cells[landId]);
            if (landProg !== enemyProg + 1) {
              continue;
            }
          }

          const hitsPromotion = isPromotionCell(graph.mode, moverColor, graph.cells[landId]);
          const nextKing = hitsPromotion ? true : false;
          const nextPromoted = promoted || hitsPromotion;

          const nextPath = [...path, landId];
          const nextCaptures = [...captures, enemyId];

          if (hitsPromotion && isEnglish) {
            // In English checkers, promotion immediately ends the capture turn
            results.push({
              from: startCell,
              to: landId,
              path: nextPath,
              captures: nextCaptures,
              promoted: true,
            });
            continue;
          }

          capturedSet.add(enemyId);
          const deeper = findCaptureChains(
            graph,
            board,
            settings,
            moverColor,
            startCell,
            landId,
            nextKing,
            nextPromoted,
            nextPath,
            nextCaptures,
            capturedSet
          );
          capturedSet.delete(enemyId);

          if (deeper.length > 0) {
            results.push(...deeper);
          } else {
            results.push({
              from: startCell,
              to: landId,
              path: nextPath,
              captures: nextCaptures,
              promoted: nextPromoted,
            });
          }
        }
      }
    }
  } else if (isEnglish) {
    // English king: 1-step capture in any diagonal direction
    for (let corner = 0; corner < 4; corner++) {
      const adjList = graph.neighborsByCorner[currentCell][corner];
      for (const adj of adjList) {
        const enemyId = adj.cellId;
        if (!isCapturableTarget(board, capturedSet, moverColor, enemyId)) {
          continue;
        }

        const continuations = continueStraight(graph, enemyId, adj.entryCorner);
        for (const landing of continuations) {
          const landId = landing.cellId;
          if (!isCellEmptyDuringCapture(board, startCell, landId)) {
            continue;
          }

          const nextPath = [...path, landId];
          const nextCaptures = [...captures, enemyId];

          capturedSet.add(enemyId);
          const deeper = findCaptureChains(
            graph,
            board,
            settings,
            moverColor,
            startCell,
            landId,
            true,
            promoted,
            nextPath,
            nextCaptures,
            capturedSet
          );
          capturedSet.delete(enemyId);

          if (deeper.length > 0) {
            results.push(...deeper);
          } else {
            results.push({
              from: startCell,
              to: landId,
              path: nextPath,
              captures: nextCaptures,
              promoted,
            });
          }
        }
      }
    }
  } else {
    // Russian / Giveaway flying king:
    // Slide along every outgoing straight ray (branching at center rosette O).
    // For each distinct reachable enemy encountered first on a ray branch:
    //   collect all unobstructed landing squares beyond that enemy.
    //   Mandatory Russian continuation rule: if AT LEAST ONE landing square beyond
    //   this enemy allows further capture, ONLY landings with further captures are legal!
    const processedTargets = new Set<string>();

    for (let corner = 0; corner < 4; corner++) {
      const initialSteps = graph.neighborsByCorner[currentCell][corner];
      const visitedApproach = new Set<number>([currentCell]);
      const approachStack = [...initialSteps];

      while (approachStack.length > 0) {
        const step = approachStack.pop()!;
        if (visitedApproach.has(step.cellId)) continue;
        visitedApproach.add(step.cellId);

        if (isCellEmptyDuringCapture(board, startCell, step.cellId)) {
          // Keep flying along this straight ray
          const nextSteps = continueStraight(graph, step.cellId, step.entryCorner);
          for (const ns of nextSteps) {
            approachStack.push(ns);
          }
          continue;
        }

        // Hit an occupied cell (either enemy, friendly, or already-captured Turkish obstacle)
        if (!isCapturableTarget(board, capturedSet, moverColor, step.cellId)) {
          continue;
        }

        const targetKey = `${step.cellId}:${step.entryCorner}`;
        if (processedTargets.has(targetKey)) continue;
        processedTargets.add(targetKey);

        const landings = collectFlyingLandings(
          graph,
          board,
          startCell,
          step.cellId,
          step.entryCorner
        );
        if (landings.length === 0) continue;

        const continuedChains: Move[] = [];
        const terminalChains: Move[] = [];

        capturedSet.add(step.cellId);
        for (const landId of landings) {
          const nextPath = [...path, landId];
          const nextCaptures = [...captures, step.cellId];

          const deeper = findCaptureChains(
            graph,
            board,
            settings,
            moverColor,
            startCell,
            landId,
            true,
            promoted,
            nextPath,
            nextCaptures,
            capturedSet
          );

          if (deeper.length > 0) {
            continuedChains.push(...deeper);
          } else {
            terminalChains.push({
              from: startCell,
              to: landId,
              path: nextPath,
              captures: nextCaptures,
              promoted,
            });
          }
        }
        capturedSet.delete(step.cellId);

        // Russian draughts flying king rule: if any landing square behind this piece
        // permits further capture, the king MUST choose a continuing landing square.
        if (continuedChains.length > 0) {
          results.push(...continuedChains);
        } else {
          results.push(...terminalChains);
        }
      }
    }
  }

  return results;
}

/**
 * Generates all quiet (non-capturing) moves for a single piece.
 */
function findQuietMovesForPiece(
  graph: BoardGraph,
  board: Record<number, Piece>,
  settings: RoomSettings,
  moverColor: PlayerColor,
  fromId: number,
  piece: Piece
): Move[] {
  const moves: Move[] = [];
  const isEnglish = settings.variant === 'english';

  if (!piece.king) {
    const fromProg = getCellProgress(graph.mode, moverColor, graph.cells[fromId]);
    for (let corner = 0; corner < 4; corner++) {
      for (const adj of graph.neighborsByCorner[fromId][corner]) {
        if (board[adj.cellId] !== undefined) continue;
        const toProg = getCellProgress(graph.mode, moverColor, graph.cells[adj.cellId]);
        if (toProg === fromProg + 1) {
          const promoted = isPromotionCell(graph.mode, moverColor, graph.cells[adj.cellId]);
          moves.push({
            from: fromId,
            to: adj.cellId,
            path: [fromId, adj.cellId],
            captures: [],
            promoted,
          });
        }
      }
    }
  } else if (isEnglish) {
    // English king: 1 diagonal step in any direction
    for (let corner = 0; corner < 4; corner++) {
      for (const adj of graph.neighborsByCorner[fromId][corner]) {
        if (board[adj.cellId] !== undefined) continue;
        moves.push({
          from: fromId,
          to: adj.cellId,
          path: [fromId, adj.cellId],
          captures: [],
          promoted: false,
        });
      }
    }
  } else {
    // Flying king: any number of empty squares along each outgoing straight ray
    const seenDestinations = new Set<number>();
    for (let corner = 0; corner < 4; corner++) {
      const stack = [...graph.neighborsByCorner[fromId][corner]];
      const visited = new Set<number>([fromId]);

      while (stack.length > 0) {
        const step = stack.pop()!;
        if (visited.has(step.cellId)) continue;
        visited.add(step.cellId);

        if (board[step.cellId] !== undefined) continue;

        if (!seenDestinations.has(step.cellId)) {
          seenDestinations.add(step.cellId);
          moves.push({
            from: fromId,
            to: step.cellId,
            path: [fromId, step.cellId],
            captures: [],
            promoted: false,
          });
        }

        const nextSteps = continueStraight(graph, step.cellId, step.entryCorner);
        for (const ns of nextSteps) {
          stack.push(ns);
        }
      }
    }
  }

  return moves;
}

/**
 * Generates all legal moves for `color` under `settings`.
 * Respects mandatoryCapture and majorityRule ('any' | 'max').
 */
export function getLegalMoves(
  mode: GameMode,
  board: Record<number, Piece>,
  color: PlayerColor,
  settings: RoomSettings
): Move[] {
  const graph = getBoardGraph(mode);
  const allCaptures: Move[] = [];
  const allQuiet: Move[] = [];

  const occupiedIds = Object.keys(board)
    .map(Number)
    .sort((a, b) => a - b);

  for (const cellId of occupiedIds) {
    const piece = board[cellId];
    if (!piece || piece.owner !== color) continue;

    const capturedSet = new Set<number>();
    const chains = findCaptureChains(
      graph,
      board,
      settings,
      color,
      cellId,
      cellId,
      piece.king,
      false,
      [cellId],
      [],
      capturedSet
    );
    allCaptures.push(...chains);
  }

  // Deduplicate capture moves with identical path & captures
  const uniqueCaptures = deduplicateMoves(allCaptures);

  if (uniqueCaptures.length > 0 && settings.mandatoryCapture) {
    if (settings.majorityRule === 'max') {
      let maxLen = 0;
      for (const m of uniqueCaptures) {
        if (m.captures.length > maxLen) maxLen = m.captures.length;
      }
      return uniqueCaptures.filter((m) => m.captures.length === maxLen);
    }
    return uniqueCaptures;
  }

  for (const cellId of occupiedIds) {
    const piece = board[cellId];
    if (!piece || piece.owner !== color) continue;
    allQuiet.push(...findQuietMovesForPiece(graph, board, settings, color, cellId, piece));
  }

  const uniqueQuiet = deduplicateMoves(allQuiet);
  if (uniqueCaptures.length > 0) {
    // mandatoryCapture is false -> both captures and quiet moves are legal
    return [...uniqueCaptures, ...uniqueQuiet];
  }
  return uniqueQuiet;
}

function deduplicateMoves(moves: Move[]): Move[] {
  const seen = new Set<string>();
  const out: Move[] = [];
  for (const m of moves) {
    const key = `${m.path.join(',')}|${m.captures.join(',')}|${m.promoted ? 1 : 0}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(m);
    }
  }
  return out;
}

export function movesMatch(a: Move, b: Move): boolean {
  if (a.from !== b.from || a.to !== b.to) return false;
  if (a.path.length !== b.path.length) return false;
  if (a.captures.length !== b.captures.length) return false;
  for (let i = 0; i < a.path.length; i++) {
    if (a.path[i] !== b.path[i]) return false;
  }
  for (let i = 0; i < a.captures.length; i++) {
    if (a.captures[i] !== b.captures[i]) return false;
  }
  return true;
}

export function formatMoveNotation(mode: GameMode, move: Move): string {
  const graph = getBoardGraph(mode);
  const sep = move.captures.length > 0 ? 'x' : '-';
  return move.path.map((id) => graph.cells[id]?.label ?? String(id)).join(sep);
}
