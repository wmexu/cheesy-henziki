import {
  continueStraight,
  getBoardGraph,
  getCellProgress,
  getCenterCellIds,
  isPromotionCell,
  type BoardGraph,
} from './boardGraph';
import type {
  GameMode,
  GameState,
  Move,
  Piece,
  PlayerColor,
  RoomSettings,
} from './types';

export interface CardRuleModifiers {
  sinkholes: Set<number>;
  frozenPieceIds: Set<string>;
  armoredPieceIds: Set<string>;
  tempCrownPieceIds: Set<string>;
  centerCells: Set<number>;
  blackIce: boolean;
  truce: boolean;
  bloodHarvest: boolean;
  demotion: boolean;
  allKings: boolean;
  centerVortex: boolean;
  quarantine: boolean;
  headwind: boolean;
}

export function createEmptyModifiers(): CardRuleModifiers {
  return {
    sinkholes: new Set(),
    frozenPieceIds: new Set(),
    armoredPieceIds: new Set(),
    tempCrownPieceIds: new Set(),
    centerCells: new Set(),
    blackIce: false,
    truce: false,
    bloodHarvest: false,
    demotion: false,
    allKings: false,
    centerVortex: false,
    quarantine: false,
    headwind: false,
  };
}

export function extractCardModifiers(
  state: GameState,
  moverColor: PlayerColor,
  now = Date.now()
): CardRuleModifiers {
  const mods = createEmptyModifiers();

  // Check Card #55 Ultra Chaos: All Kings (real 10-second king powers!)
  const activeVisual = state.cards?.activeVisual ?? [];
  if (activeVisual.some((v) => v.cardId === 55 && v.expiresAt > now)) {
    mods.allKings = true;
  }

  const activePhysical = state.cards?.activePhysical ?? [];
  if (activePhysical.length === 0) return mods;

  let needCenter = false;
  for (const eff of activePhysical) {
    switch (eff.cardId) {
      case 31:
        for (const c of eff.cells ?? []) mods.sinkholes.add(c);
        break;
      case 33:
        for (const pid of eff.pieceIds ?? []) mods.frozenPieceIds.add(pid);
        break;
      case 34:
        mods.blackIce = true;
        break;
      case 35:
        mods.truce = true;
        break;
      case 36:
        mods.bloodHarvest = true;
        break;
      case 37:
        mods.demotion = true;
        break;
      case 38:
        if (!eff.remainingPlayers || eff.remainingPlayers.includes(moverColor)) {
          for (const pid of eff.pieceIds ?? []) mods.tempCrownPieceIds.add(pid);
        }
        break;
      case 40:
        mods.centerVortex = true;
        needCenter = true;
        break;
      case 41:
        mods.quarantine = true;
        needCenter = true;
        break;
      case 42:
        mods.headwind = true;
        break;
      case 49:
        for (const pid of eff.pieceIds ?? []) mods.armoredPieceIds.add(pid);
        break;
    }
  }

  if (needCenter) {
    for (const cid of getCenterCellIds(state.mode)) {
      mods.centerCells.add(cid);
    }
  }

  return mods;
}

function isBlockedForEntry(
  mods: CardRuleModifiers,
  cellId: number,
  startedInCenter: boolean
): boolean {
  if (mods.sinkholes.has(cellId)) return true;
  if (mods.quarantine && !startedInCenter && mods.centerCells.has(cellId)) return true;
  return false;
}

function isCellEmptyDuringCapture(
  board: Record<number, Piece>,
  vacatedStart: number,
  cellId: number,
  mods: CardRuleModifiers,
  startedInCenter: boolean
): boolean {
  if (isBlockedForEntry(mods, cellId, startedInCenter)) return false;
  if (cellId === vacatedStart) {
    return true;
  }
  return board[cellId] === undefined;
}

function isCapturableTarget(
  board: Record<number, Piece>,
  capturedSet: Set<number>,
  moverColor: PlayerColor,
  cellId: number,
  mods: CardRuleModifiers,
  startedInCenter: boolean
): boolean {
  if (isBlockedForEntry(mods, cellId, startedInCenter)) return false;
  const piece = board[cellId];
  if (!piece) return false;
  if (piece.owner === moverColor) return false;
  if (capturedSet.has(cellId)) return false;
  if (mods.armoredPieceIds.has(piece.id)) return false;
  return true;
}

function collectFlyingLandings(
  graph: BoardGraph,
  board: Record<number, Piece>,
  vacatedStart: number,
  enemyCell: number,
  enemyEntryCorner: number,
  mods: CardRuleModifiers,
  startedInCenter: boolean
): number[] {
  const landings: number[] = [];
  const visited = new Set<number>([enemyCell]);
  const stack = [...continueStraight(graph, enemyCell, enemyEntryCorner)];

  while (stack.length > 0) {
    const step = stack.pop()!;
    if (visited.has(step.cellId)) continue;
    visited.add(step.cellId);

    if (!isCellEmptyDuringCapture(board, vacatedStart, step.cellId, mods, startedInCenter)) {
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
  capturedSet: Set<number>,
  mods: CardRuleModifiers,
  startedInCenter: boolean
): Move[] {
  const isEnglish = settings.variant === 'english';
  const forwardOnlyManCapture = isEnglish && !mods.bloodHarvest;
  const results: Move[] = [];

  if (!isKing) {
    const fromCellObj = graph.cells[currentCell];
    const fromProg = getCellProgress(graph.mode, moverColor, fromCellObj);

    for (let corner = 0; corner < 4; corner++) {
      const adjList = graph.neighborsByCorner[currentCell][corner];
      for (const adj of adjList) {
        const enemyId = adj.cellId;
        if (
          !isCapturableTarget(
            board,
            capturedSet,
            moverColor,
            enemyId,
            mods,
            startedInCenter
          )
        ) {
          continue;
        }

        const enemyProg = getCellProgress(graph.mode, moverColor, graph.cells[enemyId]);
        if (forwardOnlyManCapture && enemyProg !== fromProg + 1) {
          continue;
        }

        const continuations = continueStraight(graph, enemyId, adj.entryCorner);
        for (const landing of continuations) {
          const landId = landing.cellId;
          if (
            !isCellEmptyDuringCapture(board, startCell, landId, mods, startedInCenter)
          ) {
            continue;
          }

          if (forwardOnlyManCapture) {
            const landProg = getCellProgress(graph.mode, moverColor, graph.cells[landId]);
            if (landProg !== enemyProg + 1) {
              continue;
            }
          }

          const hitsPromotion = isPromotionCell(graph.mode, moverColor, graph.cells[landId]);
          const nextKing = hitsPromotion && !mods.demotion ? true : false;
          const nextPromoted = promoted || hitsPromotion;

          const nextPath = [...path, landId];
          const nextCaptures = [...captures, enemyId];

          if (hitsPromotion && isEnglish) {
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
            capturedSet,
            mods,
            startedInCenter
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
    for (let corner = 0; corner < 4; corner++) {
      const adjList = graph.neighborsByCorner[currentCell][corner];
      for (const adj of adjList) {
        const enemyId = adj.cellId;
        if (
          !isCapturableTarget(
            board,
            capturedSet,
            moverColor,
            enemyId,
            mods,
            startedInCenter
          )
        ) {
          continue;
        }

        const continuations = continueStraight(graph, enemyId, adj.entryCorner);
        for (const landing of continuations) {
          const landId = landing.cellId;
          if (
            !isCellEmptyDuringCapture(board, startCell, landId, mods, startedInCenter)
          ) {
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
            capturedSet,
            mods,
            startedInCenter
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
    const processedTargets = new Set<string>();

    for (let corner = 0; corner < 4; corner++) {
      const initialSteps = graph.neighborsByCorner[currentCell][corner];
      const visitedApproach = new Set<number>([currentCell]);
      const approachStack = [...initialSteps];

      while (approachStack.length > 0) {
        const step = approachStack.pop()!;
        if (visitedApproach.has(step.cellId)) continue;
        visitedApproach.add(step.cellId);

        if (isBlockedForEntry(mods, step.cellId, startedInCenter)) {
          continue;
        }

        if (
          isCellEmptyDuringCapture(board, startCell, step.cellId, mods, startedInCenter)
        ) {
          const nextSteps = continueStraight(graph, step.cellId, step.entryCorner);
          for (const ns of nextSteps) {
            approachStack.push(ns);
          }
          continue;
        }

        if (
          !isCapturableTarget(
            board,
            capturedSet,
            moverColor,
            step.cellId,
            mods,
            startedInCenter
          )
        ) {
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
          step.entryCorner,
          mods,
          startedInCenter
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
            capturedSet,
            mods,
            startedInCenter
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

function findQuietMovesForPiece(
  graph: BoardGraph,
  board: Record<number, Piece>,
  settings: RoomSettings,
  moverColor: PlayerColor,
  fromId: number,
  effectiveKing: boolean,
  mods: CardRuleModifiers,
  manDirectionDelta: 1 | -1
): Move[] {
  const startedInCenter = mods.centerCells.has(fromId);
  // Card #40 Center Vortex: cannot leave center cells via quiet moves!
  if (mods.centerVortex && startedInCenter) {
    return [];
  }

  const moves: Move[] = [];
  const isEnglish = settings.variant === 'english';

  if (!effectiveKing) {
    const fromProg = getCellProgress(graph.mode, moverColor, graph.cells[fromId]);

    for (let corner = 0; corner < 4; corner++) {
      for (const adj of graph.neighborsByCorner[fromId][corner]) {
        if (isBlockedForEntry(mods, adj.cellId, startedInCenter)) continue;
        if (board[adj.cellId] !== undefined) continue;

        const toProg = getCellProgress(graph.mode, moverColor, graph.cells[adj.cellId]);
        if (toProg !== fromProg + manDirectionDelta) continue;

        // Card #34 Black Ice: simple men slide straight along the diagonal until stopped!
        if (mods.blackIce && manDirectionDelta === 1) {
          const slideEndpoints: number[] = [];
          const stack: Array<{ cellId: number; entryCorner: number; prog: number }> = [
            { cellId: adj.cellId, entryCorner: adj.entryCorner, prog: toProg },
          ];
          const visited = new Set<number>([fromId]);

          while (stack.length > 0) {
            const cur = stack.pop()!;
            if (visited.has(cur.cellId)) continue;
            visited.add(cur.cellId);

            const nextSteps = continueStraight(graph, cur.cellId, cur.entryCorner).filter(
              (ns) =>
                !isBlockedForEntry(mods, ns.cellId, startedInCenter) &&
                board[ns.cellId] === undefined &&
                getCellProgress(graph.mode, moverColor, graph.cells[ns.cellId]) ===
                  cur.prog + 1
            );

            if (nextSteps.length === 0) {
              slideEndpoints.push(cur.cellId);
            } else {
              for (const ns of nextSteps) {
                stack.push({
                  cellId: ns.cellId,
                  entryCorner: ns.entryCorner,
                  prog: cur.prog + 1,
                });
              }
            }
          }

          for (const dest of slideEndpoints) {
            const promoted = isPromotionCell(graph.mode, moverColor, graph.cells[dest]);
            moves.push({
              from: fromId,
              to: dest,
              path: [fromId, dest],
              captures: [],
              promoted,
            });
          }
        } else {
          const promoted =
            manDirectionDelta === 1 &&
            isPromotionCell(graph.mode, moverColor, graph.cells[adj.cellId]);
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
    for (let corner = 0; corner < 4; corner++) {
      for (const adj of graph.neighborsByCorner[fromId][corner]) {
        if (isBlockedForEntry(mods, adj.cellId, startedInCenter)) continue;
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
    const seenDestinations = new Set<number>();
    for (let corner = 0; corner < 4; corner++) {
      const stack = [...graph.neighborsByCorner[fromId][corner]];
      const visited = new Set<number>([fromId]);

      while (stack.length > 0) {
        const step = stack.pop()!;
        if (visited.has(step.cellId)) continue;
        visited.add(step.cellId);

        if (isBlockedForEntry(mods, step.cellId, startedInCenter)) continue;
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

export function getLegalMoves(
  mode: GameMode,
  board: Record<number, Piece>,
  color: PlayerColor,
  settings: RoomSettings,
  modifiers?: CardRuleModifiers
): Move[] {
  const mods = modifiers ?? createEmptyModifiers();
  const graph = getBoardGraph(mode);
  const allCaptures: Move[] = [];

  const occupiedIds = Object.keys(board)
    .map(Number)
    .sort((a, b) => a - b);

  // Captures (skipped completely during #35 Truce)
  if (!mods.truce) {
    for (const cellId of occupiedIds) {
      const piece = board[cellId];
      if (!piece || piece.owner !== color) continue;
      if (mods.frozenPieceIds.has(piece.id)) continue;

      const effectiveKing = mods.allKings
        ? true
        : mods.demotion
        ? false
        : piece.king || mods.tempCrownPieceIds.has(piece.id);
      const startedInCenter = mods.centerCells.has(cellId);

      const capturedSet = new Set<number>();
      const chains = findCaptureChains(
        graph,
        board,
        settings,
        color,
        cellId,
        cellId,
        effectiveKing,
        false,
        [cellId],
        [],
        capturedSet,
        mods,
        startedInCenter
      );
      allCaptures.push(...chains);
    }
  }

  const uniqueCaptures = deduplicateMoves(allCaptures);
  const effectiveMandatory = settings.mandatoryCapture || mods.bloodHarvest;
  const effectiveMajority = mods.bloodHarvest ? 'max' : settings.majorityRule;

  if (uniqueCaptures.length > 0 && effectiveMandatory) {
    if (effectiveMajority === 'max') {
      let maxLen = 0;
      for (const m of uniqueCaptures) {
        if (m.captures.length > maxLen) maxLen = m.captures.length;
      }
      return uniqueCaptures.filter((m) => m.captures.length === maxLen);
    }
    return uniqueCaptures;
  }

  const collectQuiet = (manDir: 1 | -1): Move[] => {
    const quiet: Move[] = [];
    for (const cellId of occupiedIds) {
      const piece = board[cellId];
      if (!piece || piece.owner !== color) continue;
      if (mods.frozenPieceIds.has(piece.id)) continue;

      const effectiveKing = mods.allKings
        ? true
        : mods.demotion
        ? false
        : piece.king || mods.tempCrownPieceIds.has(piece.id);
      quiet.push(
        ...findQuietMovesForPiece(
          graph,
          board,
          settings,
          color,
          cellId,
          effectiveKing,
          mods,
          manDir
        )
      );
    }
    return deduplicateMoves(quiet);
  };

  // Card #42 Headwind: men step backward (-1); if no moves exist, fall back to normal forward (+1)
  let uniqueQuiet = collectQuiet(mods.headwind ? -1 : 1);
  if (mods.headwind && uniqueQuiet.length === 0 && uniqueCaptures.length === 0) {
    uniqueQuiet = collectQuiet(1);
  }

  if (uniqueCaptures.length > 0) {
    return [...uniqueCaptures, ...uniqueQuiet];
  }
  return uniqueQuiet;
}

export function getLegalMovesForState(
  state: GameState,
  color: PlayerColor,
  now = Date.now()
): Move[] {
  const mods = extractCardModifiers(state, color, now);
  return getLegalMoves(state.mode, state.board, color, state.settings, mods);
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
