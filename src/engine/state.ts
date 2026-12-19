import {
  continueStraight,
  getBoardGraph,
  getCellProgress,
  isPromotionCell,
} from './boardGraph';
import { drawRandomCardId, getDisasterCardDef } from './cards';
import {
  extractCardModifiers,
  formatMoveNotation,
  getLegalMovesForState,
  movesMatch,
} from './rules';
import {
  COLOR_BY_SECTOR,
  TIME_CONTROLS,
  type ActivePhysicalEffect,
  type ActiveVisualEffect,
  type DisasterCardsState,
  type EngineEvent,
  type GameMode,
  type GameState,
  type MiragePiece,
  type Move,
  type Piece,
  type PlayerColor,
  type RoomSettings,
} from './types';
import { buildSyncedPlaylistOrder } from '../lib/musicCatalog';

const MAX_HAND_SIZE = 5;
const BLITZ_TURN_LIMIT_MS = 7000;

function cloneBoard(board: Record<number, Piece>): Record<number, Piece> {
  const copy: Record<number, Piece> = {};
  for (const key of Object.keys(board)) {
    const id = Number(key);
    const p = board[id];
    if (p) {
      copy[id] = { id: p.id, owner: p.owner, king: p.king };
    }
  }
  return copy;
}

function cloneCards(cards: DisasterCardsState): DisasterCardsState {
  return {
    ...cards,
    hands: {
      white: cards.hands.white.map((c) => ({ ...c })),
      black: cards.hands.black.map((c) => ({ ...c })),
      red: cards.hands.red.map((c) => ({ ...c })),
    },
    activeVisual: cards.activeVisual.map((v) => ({
      ...v,
      miragePieces: v.miragePieces ? v.miragePieces.map((m) => ({ ...m })) : undefined,
      impactCells: v.impactCells ? [...v.impactCells] : undefined,
      tsunamiBeforeBoard: v.tsunamiBeforeBoard
        ? cloneBoard(v.tsunamiBeforeBoard)
        : undefined,
      tsunamiAfterBoard: v.tsunamiAfterBoard
        ? cloneBoard(v.tsunamiAfterBoard)
        : undefined,
    })),
    activePhysical: cards.activePhysical.map((p) => ({
      ...p,
      cells: p.cells ? [...p.cells] : undefined,
      pieceIds: p.pieceIds ? [...p.pieceIds] : undefined,
      remainingPlayers: p.remainingPlayers ? [...p.remainingPlayers] : undefined,
    })),
    lastActivation: cards.lastActivation ? { ...cards.lastActivation } : null,
  };
}

function createInitialCardsState(enabled: boolean): DisasterCardsState {
  return {
    enabled,
    completedRounds: 0,
    roundMovesInCycle: 0,
    hands: { white: [], black: [], red: [] },
    activeVisual: [],
    activePhysical: [],
    turnDeadlineAt: null,
    doubleStepBonusRemaining: 0,
    lastActivation: null,
    nextInstanceSeq: 1,
  };
}

function pickRandomItems<T>(
  items: T[],
  count: number,
  rng: () => number
): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (pool.length > 0 && picked.length < count) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function createInitialBoard(mode: GameMode): Record<number, Piece> {
  const graph = getBoardGraph(mode);
  const board: Record<number, Piece> = {};

  if (mode === '2p') {
    let wIdx = 0;
    let bIdx = 0;
    for (const cell of graph.cells) {
      if (cell.row <= 2) {
        board[cell.id] = { id: `w${wIdx++}`, owner: 'white', king: false };
      } else if (cell.row >= 5) {
        board[cell.id] = { id: `b${bIdx++}`, owner: 'black', king: false };
      }
    }
  } else {
    const counters: Record<PlayerColor, number> = { white: 0, black: 0, red: 0 };
    const prefix: Record<PlayerColor, string> = { white: 'w', black: 'b', red: 'r' };
    for (const cell of graph.cells) {
      if (cell.row <= 2) {
        const owner = COLOR_BY_SECTOR[cell.sector];
        board[cell.id] = {
          id: `${prefix[owner]}${counters[owner]++}`,
          owner,
          king: false,
        };
      }
    }
  }

  return board;
}

export function getTurnOrder(settings: RoomSettings): PlayerColor[] {
  if (settings.mode === '2p') {
    return ['white', 'black'];
  }
  return settings.turnDirection === 'cw'
    ? ['white', 'black', 'red']
    : ['white', 'red', 'black'];
}

export function createInitialGameState(
  settings: RoomSettings,
  now = Date.now(),
  rng: () => number = Math.random
): GameState {
  const turnOrder = getTurnOrder(settings);
  const initialBoard = createInitialBoard(settings.mode);
  const tc = TIME_CONTROLS[settings.timeControl];
  const hasClock = settings.timeControl !== 'none' && tc.initialMs > 0;
  const cardsEnabled = settings.disasterCardsEnabled !== false;
  const musicEnabled = settings.musicEnabled !== false;

  const clocksMs: Record<PlayerColor, number> | null = hasClock
    ? {
        white: tc.initialMs,
        black: tc.initialMs,
        red: tc.initialMs,
      }
    : null;

  return {
    mode: settings.mode,
    settings: { ...settings },
    board: cloneBoard(initialBoard),
    initialBoard: cloneBoard(initialBoard),
    turnOrder,
    currentTurn: turnOrder[0],
    activePlayers: [...turnOrder],
    eliminatedPlayers: [],
    clocksMs,
    incrementMs: hasClock ? tc.incrementMs : 0,
    lastMoveAt: hasClock ? now : null,
    quietKingPlies: 0,
    capturedBy: { white: 0, black: 0, red: 0 },
    drawOffer: null,
    history: [],
    finished: false,
    winner: null,
    endReason: null,
    lastMove: null,
    cards: createInitialCardsState(cardsEnabled),
    music: {
      enabled: musicEnabled,
      startedAt: now,
      playlistOrder: musicEnabled
        ? buildSyncedPlaylistOrder(settings.musicQueue ?? [], rng)
        : [],
    },
  };
}

export function countPiecesByColor(board: Record<number, Piece>): Record<PlayerColor, number> {
  const counts: Record<PlayerColor, number> = { white: 0, black: 0, red: 0 };
  for (const key of Object.keys(board)) {
    const p = board[Number(key)];
    if (p && p.owner !== 'neutral') {
      counts[p.owner]++;
    }
  }
  return counts;
}

function countKingsByColor(board: Record<number, Piece>): Record<PlayerColor, number> {
  const counts: Record<PlayerColor, number> = { white: 0, black: 0, red: 0 };
  for (const key of Object.keys(board)) {
    const p = board[Number(key)];
    if (p && p.owner !== 'neutral' && p.king) {
      counts[p.owner]++;
    }
  }
  return counts;
}

function resolveFirstEliminatedWinner(
  board: Record<number, Piece>,
  remainingActive: PlayerColor[]
): PlayerColor | null {
  if (remainingActive.length === 0) return null;
  if (remainingActive.length === 1) return remainingActive[0];

  const pieceCounts = countPiecesByColor(board);
  const kingCounts = countKingsByColor(board);

  let bestScore = -1;
  let bestKings = -1;
  let tied = false;
  let leader: PlayerColor | null = null;

  for (const color of remainingActive) {
    const pieces = pieceCounts[color];
    const kings = kingCounts[color];
    if (pieces > bestScore || (pieces === bestScore && kings > bestKings)) {
      bestScore = pieces;
      bestKings = kings;
      leader = color;
      tied = false;
    } else if (pieces === bestScore && kings === bestKings) {
      tied = true;
    }
  }

  return tied ? null : leader;
}

function getNextActiveColor(
  turnOrder: PlayerColor[],
  activePlayers: PlayerColor[],
  afterColor: PlayerColor
): PlayerColor | null {
  if (activePlayers.length === 0) return null;
  const activeSet = new Set(activePlayers);
  const startIdx = turnOrder.indexOf(afterColor);
  for (let offset = 1; offset <= turnOrder.length; offset++) {
    const candidate = turnOrder[(startIdx + offset) % turnOrder.length];
    if (activeSet.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

function getFirstActiveColor(
  turnOrder: PlayerColor[],
  activePlayers: PlayerColor[]
): PlayerColor | null {
  const activeSet = new Set(activePlayers);
  return turnOrder.find((c) => activeSet.has(c)) ?? null;
}

function applyResignPiecePolicy(
  board: Record<number, Piece>,
  color: PlayerColor,
  settings: RoomSettings
): void {
  if (settings.mode !== '3p') return;
  for (const key of Object.keys(board)) {
    const id = Number(key);
    const piece = board[id];
    if (piece && piece.owner === color) {
      if (settings.onResignBehavior === 'remove') {
        delete board[id];
      } else {
        board[id] = { ...piece, owner: 'neutral' };
      }
    }
  }
}

export interface StateTransitionResult {
  state: GameState;
  events: EngineEvent[];
}

function pruneAndProcessRoundEffects(
  state: GameState,
  now: number,
  events: EngineEvent[],
  rng: () => number
): GameState {
  if (!state.cards) return state;
  const cards = cloneCards(state.cards);
  const nextBoard = cloneBoard(state.board);

  // Prune expired visual effects
  cards.activeVisual = cards.activeVisual.filter((v) => v.expiresAt > now);

  // Process Meteor (#32) impacts triggered at completedRounds
  const remainingPhysical: ActivePhysicalEffect[] = [];
  for (const eff of cards.activePhysical) {
    if (
      eff.cardId === 32 &&
      !eff.triggered &&
      eff.triggerAtRound !== undefined &&
      cards.completedRounds >= eff.triggerAtRound
    ) {
      for (const cellId of eff.cells ?? []) {
        if (nextBoard[cellId]) {
          delete nextBoard[cellId];
          events.push({ type: 'meteor_hit', cardId: 32 });
        }
      }
      continue; // Meteor resolves and disappears
    }

    if (eff.expiresAtRound <= cards.completedRounds) {
      continue;
    }
    if (eff.cardId === 38 && eff.remainingPlayers && eff.remainingPlayers.length === 0) {
      continue;
    }
    remainingPhysical.push(eff);
  }
  cards.activePhysical = remainingPhysical;

  // Update Blitz Rush (#45) deadline
  const hasBlitz = cards.activePhysical.some((e) => e.cardId === 45);
  cards.turnDeadlineAt = hasBlitz ? now + BLITZ_TURN_LIMIT_MS : null;

  // Every 3 full rounds (when returning to the first active player), deal 1 disaster card to each active player!
  if (
    cards.enabled &&
    cards.completedRounds > 0 &&
    cards.completedRounds % 3 === 0 &&
    cards.roundMovesInCycle === 0
  ) {
    const hasClock = Boolean(state.clocksMs);
    let dealtAny = false;
    for (const color of state.activePlayers) {
      if (cards.hands[color].length < MAX_HAND_SIZE) {
        const cardId = drawRandomCardId(
          state.mode,
          nextBoard,
          state.activePlayers,
          hasClock,
          rng
        );
        cards.hands[color].push({
          instanceId: `c_${cards.nextInstanceSeq++}`,
          cardId,
          dealtAtRound: cards.completedRounds,
        });
        dealtAny = true;
      }
    }
    if (dealtAny) {
      events.push({ type: 'cards_dealt' });
    }
  }

  return {
    ...state,
    board: nextBoard,
    cards,
  };
}

function checkZeroPieceEliminations(
  draft: GameState,
  events: EngineEvent[]
): GameState {
  const counts = countPiecesByColor(draft.board);
  const isGiveaway = draft.settings.variant === 'giveaway';

  if (isGiveaway) {
    for (const c of draft.activePlayers) {
      if (counts[c] === 0) {
        events.push({ type: 'winner', color: c, reason: 'giveaway_win' });
        return {
          ...draft,
          finished: true,
          winner: c,
          endReason: 'giveaway_win',
        };
      }
    }
    return draft;
  }

  const newlyEliminated = draft.activePlayers.filter((c) => counts[c] === 0);
  if (newlyEliminated.length === 0) return draft;

  const nextActive = draft.activePlayers.filter((c) => !newlyEliminated.includes(c));
  const nextEliminated = [...draft.eliminatedPlayers, ...newlyEliminated];
  for (const el of newlyEliminated) {
    events.push({ type: 'eliminated', color: el, reason: 'elimination' });
  }
  return {
    ...draft,
    activePlayers: nextActive,
    eliminatedPlayers: nextEliminated,
  };
}

/**
 * Checks whether the active player's clock has expired at `now`.
 */
export function checkAndApplyTimeout(
  state: GameState,
  now = Date.now()
): { timedOut: boolean; result: StateTransitionResult } {
  if (state.finished || !state.clocksMs || state.lastMoveAt === null) {
    return { timedOut: false, result: { state, events: [] } };
  }

  const elapsed = Math.max(0, now - state.lastMoveAt);
  const remaining = state.clocksMs[state.currentTurn] - elapsed;
  if (remaining > 0) {
    return { timedOut: false, result: { state, events: [] } };
  }

  const timedOutColor = state.currentTurn;
  const nextBoard = cloneBoard(state.board);
  const nextClocks = { ...state.clocksMs, [timedOutColor]: 0 };
  const events: EngineEvent[] = [{ type: 'timeout', color: timedOutColor }];

  const nextActive = state.activePlayers.filter((c) => c !== timedOutColor);
  const nextEliminated = [...state.eliminatedPlayers, timedOutColor];

  if (state.mode === '2p') {
    const winner = nextActive[0] ?? null;
    if (winner) {
      events.push({ type: 'winner', color: winner, reason: 'timeout' });
    }
    return {
      timedOut: true,
      result: {
        state: {
          ...state,
          board: nextBoard,
          clocksMs: nextClocks,
          lastMoveAt: now,
          activePlayers: nextActive,
          eliminatedPlayers: nextEliminated,
          drawOffer: null,
          finished: true,
          winner,
          endReason: 'timeout',
        },
        events,
      },
    };
  }

  applyResignPiecePolicy(nextBoard, timedOutColor, state.settings);
  events.push({ type: 'eliminated', color: timedOutColor, reason: 'timeout' });

  const finalized = advanceAfterElimination(
    {
      ...state,
      board: nextBoard,
      clocksMs: nextClocks,
      lastMoveAt: now,
      activePlayers: nextActive,
      eliminatedPlayers: nextEliminated,
      drawOffer: null,
    },
    timedOutColor,
    events,
    'timeout',
    now
  );

  return { timedOut: true, result: finalized };
}

/**
 * Checks whether Blitz Rush (#45, 7-second turn cap) has expired.
 * If expired, server automatically executes a random legal move (no defeat!).
 */
export function checkAndApplyBlitzAutoMove(
  state: GameState,
  now = Date.now(),
  rng: () => number = Math.random
): { autoMoved: boolean; result: StateTransitionResult } {
  if (
    state.finished ||
    !state.cards?.turnDeadlineAt ||
    now < state.cards.turnDeadlineAt
  ) {
    return { autoMoved: false, result: { state, events: [] } };
  }

  const legal = getLegalMovesForState(state, state.currentTurn, now);
  if (legal.length === 0) {
    return { autoMoved: false, result: { state, events: [] } };
  }

  const chosen = legal[Math.floor(rng() * legal.length)];
  return {
    autoMoved: true,
    result: applyMove(state, state.currentTurn, chosen, now, rng),
  };
}

function advanceAfterElimination(
  draft: GameState,
  referenceTurn: PlayerColor,
  events: EngineEvent[],
  eliminationReason: 'elimination' | 'no_moves' | 'resign' | 'timeout',
  now = Date.now(),
  rng: () => number = Math.random
): StateTransitionResult {
  const isGiveaway = draft.settings.variant === 'giveaway';

  if (draft.finished) {
    return { state: draft, events };
  }

  if (
    draft.mode === '3p' &&
    !isGiveaway &&
    draft.settings.winCondition === 'first_eliminated' &&
    draft.eliminatedPlayers.length > 0
  ) {
    const winner = resolveFirstEliminatedWinner(draft.board, draft.activePlayers);
    if (winner) {
      events.push({ type: 'winner', color: winner, reason: 'first_eliminated_count' });
    } else {
      events.push({ type: 'draw', reason: 'first_eliminated_count' });
    }
    return {
      state: {
        ...draft,
        finished: true,
        winner,
        endReason: 'first_eliminated_count',
      },
      events,
    };
  }

  if (draft.activePlayers.length <= 1) {
    const winner = draft.activePlayers[0] ?? null;
    if (winner) {
      events.push({ type: 'winner', color: winner, reason: eliminationReason });
    } else {
      events.push({ type: 'draw', reason: eliminationReason });
    }
    return {
      state: {
        ...draft,
        finished: true,
        winner,
        endReason: eliminationReason,
      },
      events,
    };
  }

  let searchAfter = referenceTurn;
  let currentActive = [...draft.activePlayers];
  let currentEliminated = [...draft.eliminatedPlayers];
  let workingDraft = draft;

  for (let guard = 0; guard < draft.turnOrder.length; guard++) {
    const nextTurn = getNextActiveColor(draft.turnOrder, currentActive, searchAfter);
    if (!nextTurn) break;

    const firstActive = getFirstActiveColor(draft.turnOrder, currentActive);
    const wrappedToFirst =
      nextTurn === firstActive &&
      workingDraft.cards !== undefined &&
      workingDraft.cards.roundMovesInCycle > 0;

    if (wrappedToFirst && workingDraft.cards) {
      const nextCards = cloneCards(workingDraft.cards);
      nextCards.completedRounds += 1;
      nextCards.roundMovesInCycle = 0;
      workingDraft = pruneAndProcessRoundEffects(
        {
          ...workingDraft,
          activePlayers: currentActive,
          eliminatedPlayers: currentEliminated,
          cards: nextCards,
        },
        now,
        events,
        rng
      );
      // Meteor impact may have eliminated someone!
      workingDraft = checkZeroPieceEliminations(workingDraft, events);
      currentActive = [...workingDraft.activePlayers];
      currentEliminated = [...workingDraft.eliminatedPlayers];
      if (workingDraft.finished) {
        return { state: workingDraft, events };
      }
      if (currentActive.length <= 1) {
        const winner = currentActive[0] ?? null;
        if (winner) events.push({ type: 'winner', color: winner, reason: 'elimination' });
        else events.push({ type: 'draw', reason: 'elimination' });
        return {
          state: { ...workingDraft, finished: true, winner, endReason: 'elimination' },
          events,
        };
      }
      if (!currentActive.includes(nextTurn)) {
        searchAfter = nextTurn;
        continue;
      }
    } else if (workingDraft.cards) {
      // Refresh Blitz deadline on normal turn advance
      const hasBlitz = workingDraft.cards.activePhysical.some((e) => e.cardId === 45);
      workingDraft = {
        ...workingDraft,
        cards: {
          ...workingDraft.cards,
          turnDeadlineAt: hasBlitz ? now + BLITZ_TURN_LIMIT_MS : null,
        },
      };
    }

    const legal = getLegalMovesForState(workingDraft, nextTurn, now);
    if (legal.length > 0) {
      return {
        state: {
          ...workingDraft,
          activePlayers: currentActive,
          eliminatedPlayers: currentEliminated,
          currentTurn: nextTurn,
        },
        events,
      };
    }

    if (isGiveaway) {
      events.push({ type: 'winner', color: nextTurn, reason: 'giveaway_win' });
      return {
        state: {
          ...workingDraft,
          activePlayers: currentActive,
          eliminatedPlayers: currentEliminated,
          currentTurn: nextTurn,
          finished: true,
          winner: nextTurn,
          endReason: 'giveaway_win',
        },
        events,
      };
    }

    currentActive = currentActive.filter((c) => c !== nextTurn);
    currentEliminated = [...currentEliminated, nextTurn];
    events.push({ type: 'eliminated', color: nextTurn, reason: 'no_moves' });

    if (
      draft.mode === '3p' &&
      draft.settings.winCondition === 'first_eliminated'
    ) {
      const winner = resolveFirstEliminatedWinner(workingDraft.board, currentActive);
      if (winner) {
        events.push({ type: 'winner', color: winner, reason: 'first_eliminated_count' });
      } else {
        events.push({ type: 'draw', reason: 'first_eliminated_count' });
      }
      return {
        state: {
          ...workingDraft,
          activePlayers: currentActive,
          eliminatedPlayers: currentEliminated,
          finished: true,
          winner,
          endReason: 'first_eliminated_count',
        },
        events,
      };
    }

    if (currentActive.length <= 1) {
      const winner = currentActive[0] ?? null;
      if (winner) {
        events.push({ type: 'winner', color: winner, reason: 'no_moves' });
      } else {
        events.push({ type: 'draw', reason: 'no_moves' });
      }
      return {
        state: {
          ...workingDraft,
          activePlayers: currentActive,
          eliminatedPlayers: currentEliminated,
          finished: true,
          winner,
          endReason: 'no_moves',
        },
        events,
      };
    }

    searchAfter = nextTurn;
  }

  events.push({ type: 'draw', reason: 'no_moves' });
  return {
    state: {
      ...workingDraft,
      activePlayers: currentActive,
      eliminatedPlayers: currentEliminated,
      finished: true,
      winner: null,
      endReason: 'no_moves',
    },
    events,
  };
}

export function applyMove(
  state: GameState,
  playerColor: PlayerColor,
  requestedMove: Move,
  now = Date.now(),
  rng: () => number = Math.random
): StateTransitionResult {
  if (state.finished) {
    throw new Error('Game is already finished');
  }
  if (state.currentTurn !== playerColor) {
    throw new Error(`Not ${playerColor}'s turn (current: ${state.currentTurn})`);
  }

  const timeoutCheck = checkAndApplyTimeout(state, now);
  if (timeoutCheck.timedOut) {
    return timeoutCheck.result;
  }

  const legalMoves = getLegalMovesForState(state, playerColor, now);
  const matched = legalMoves.find((m) => movesMatch(m, requestedMove));
  if (!matched) {
    throw new Error('Illegal move');
  }

  const events: EngineEvent[] = [];
  const nextBoard = cloneBoard(state.board);
  const movingPiece = nextBoard[matched.from];
  if (!movingPiece || movingPiece.owner !== playerColor) {
    throw new Error('Missing moving piece');
  }

  const wasKing = movingPiece.king;
  delete nextBoard[matched.from];

  for (const capId of matched.captures) {
    delete nextBoard[capId];
  }

  let finalCell = matched.to;
  let becomesKing = wasKing || matched.promoted;

  const nextCards = state.cards ? cloneCards(state.cards) : undefined;
  let survivedMove = true;

  // Card #44 Portal: ending a move on one portal cell teleports immediately to the paired cell (if empty)
  if (nextCards) {
    const mods = extractCardModifiers(state, playerColor);
    for (const eff of nextCards.activePhysical) {
      if (eff.cardId === 44 && eff.cells && eff.cells.length === 2) {
        const [pA, pB] = eff.cells;
        if (finalCell === pA && !nextBoard[pB] && !mods.sinkholes.has(pB)) {
          finalCell = pB;
          break;
        } else if (finalCell === pB && !nextBoard[pA] && !mods.sinkholes.has(pA)) {
          finalCell = pA;
          break;
        }
      }
    }
    const graph = getBoardGraph(state.mode);
    if (!becomesKing && isPromotionCell(state.mode, playerColor, graph.cells[finalCell])) {
      becomesKing = true;
    }

    // Card #46 Landmine: landing on a mine destroys the piece AND removes the mine!
    for (const eff of nextCards.activePhysical) {
      if (eff.cardId === 46 && eff.cells && eff.cells.includes(finalCell)) {
        eff.cells = eff.cells.filter((c) => c !== finalCell);
        survivedMove = false;
        events.push({ type: 'mine_hit', color: playerColor, cardId: 46 });
        break;
      }
    }
    nextCards.activePhysical = nextCards.activePhysical.filter(
      (e) => !(e.cardId === 46 && (!e.cells || e.cells.length === 0))
    );
  }

  if (survivedMove) {
    nextBoard[finalCell] = {
      id: movingPiece.id,
      owner: playerColor,
      king: becomesKing,
    };
    if (!wasKing && becomesKing) {
      events.push({ type: 'promoted', color: playerColor });
    }
  }

  // Update server clock
  const nextClocks = state.clocksMs ? { ...state.clocksMs } : null;
  if (nextClocks && state.lastMoveAt !== null) {
    const elapsed = Math.max(0, now - state.lastMoveAt);
    nextClocks[playerColor] = Math.max(0, nextClocks[playerColor] - elapsed) + state.incrementMs;
  }

  const nextCapturedBy = {
    ...state.capturedBy,
    [playerColor]: state.capturedBy[playerColor] + matched.captures.length,
  };

  const isQuietKingMove = wasKing && matched.captures.length === 0;
  const nextQuietKingPlies = isQuietKingMove ? state.quietKingPlies + 1 : 0;

  const appliedMove: Move = {
    ...matched,
    to: finalCell,
    promoted: !wasKing && becomesKing,
  };
  const notation = formatMoveNotation(state.mode, appliedMove);
  const nextHistory = [
    ...state.history,
    {
      ply: state.history.length + 1,
      player: playerColor,
      move: appliedMove,
      notation,
      timestamp: now,
      boardAfter: cloneBoard(nextBoard),
    },
  ];

  // Check Card #48 Double Step: 2 consecutive quiet moves per turn; any capture ends turn normally
  let stayOnSamePlayer = false;
  if (nextCards) {
    const hasDoubleStep = nextCards.activePhysical.some((e) => e.cardId === 48);
    if (
      hasDoubleStep &&
      matched.captures.length === 0 &&
      nextCards.doubleStepBonusRemaining === 0 &&
      survivedMove
    ) {
      // Check if player still has at least 1 legal move for step 2
      const tempState: GameState = {
        ...state,
        board: nextBoard,
        cards: nextCards,
      };
      if (getLegalMovesForState(tempState, playerColor, now).length > 0) {
        stayOnSamePlayer = true;
        nextCards.doubleStepBonusRemaining = 1;
        const hasBlitz = nextCards.activePhysical.some((e) => e.cardId === 45);
        nextCards.turnDeadlineAt = hasBlitz ? now + BLITZ_TURN_LIMIT_MS : null;
      }
    } else {
      nextCards.doubleStepBonusRemaining = 0;
    }

    if (!stayOnSamePlayer) {
      nextCards.roundMovesInCycle += 1;
      // Consume 1 turn of #38 Temp Crown (2 turns total per player)
      for (const eff of nextCards.activePhysical) {
        if (eff.cardId === 38 && eff.remainingPlayers) {
          const removeIdx = eff.remainingPlayers.indexOf(playerColor);
          if (removeIdx !== -1) {
            eff.remainingPlayers.splice(removeIdx, 1);
          }
        }
      }
      nextCards.activePhysical = nextCards.activePhysical.filter(
        (e) => !(e.cardId === 38 && e.remainingPlayers && e.remainingPlayers.length === 0)
      );
    }
  }

  let draft: GameState = {
    ...state,
    board: nextBoard,
    clocksMs: nextClocks,
    lastMoveAt: nextClocks ? now : null,
    quietKingPlies: nextQuietKingPlies,
    capturedBy: nextCapturedBy,
    drawOffer: null,
    history: nextHistory,
    lastMove: appliedMove,
    cards: nextCards,
  };

  draft = checkZeroPieceEliminations(draft, events);
  if (draft.finished) {
    return { state: draft, events };
  }

  const drawLimitPlies = 30 * Math.max(2, draft.activePlayers.length);
  if (nextQuietKingPlies >= drawLimitPlies && draft.activePlayers.length >= 2) {
    events.push({ type: 'draw', reason: 'draw_rule' });
    return {
      state: {
        ...draft,
        finished: true,
        winner: null,
        endReason: 'draw_rule',
      },
      events,
    };
  }

  if (stayOnSamePlayer && draft.activePlayers.includes(playerColor)) {
    return {
      state: {
        ...draft,
        currentTurn: playerColor,
      },
      events,
    };
  }

  return advanceAfterElimination(draft, playerColor, events, 'elimination', now, rng);
}

/**
 * Activates a Disaster Card from a player's hand (validates ownership, removes from hand,
 * applies visual/rare or physical field effect authoritatively).
 */
export function activateDisasterCard(
  state: GameState,
  playerColor: PlayerColor,
  instanceId: string,
  now = Date.now(),
  rng: () => number = Math.random
): StateTransitionResult {
  if (state.finished) throw new Error('Game is already finished');
  if (!state.cards?.enabled) throw new Error('Disaster cards are disabled');
  if (!state.activePlayers.includes(playerColor)) {
    throw new Error('Only active players can play disaster cards');
  }

  const hand = state.cards.hands[playerColor];
  const idx = hand.findIndex((c) => c.instanceId === instanceId);
  if (idx === -1) throw new Error('Card not found in hand');

  const cardInst = hand[idx];
  const nextCards = cloneCards(state.cards);
  nextCards.hands[playerColor].splice(idx, 1);

  return applyCardEffectById(
    { ...state, cards: nextCards },
    playerColor,
    cardInst.cardId,
    cardInst.instanceId,
    now,
    rng
  );
}

/**
 * Secretly grants a specific card into a player's hand with ZERO events/notifications.
 * Used exclusively by the server-verified secret wiki grant for `wmexu1`.
 */
export function grantDisasterCard(
  state: GameState,
  playerColor: PlayerColor,
  cardId: number
): GameState {
  if (state.finished) throw new Error('Game is already finished');
  if (!state.cards?.enabled) throw new Error('Disaster cards are disabled');
  if (!getDisasterCardDef(cardId)) throw new Error(`Unknown card id: ${cardId}`);
  if (!state.activePlayers.includes(playerColor)) {
    throw new Error('Only active players can receive cards');
  }

  const nextCards = cloneCards(state.cards);
  if (nextCards.hands[playerColor].length >= 12) {
    nextCards.hands[playerColor].shift();
  }
  nextCards.hands[playerColor].push({
    instanceId: `c_${nextCards.nextInstanceSeq++}`,
    cardId,
    dealtAtRound: nextCards.completedRounds,
  });

  return {
    ...state,
    cards: nextCards,
  };
}

/**
 * Shuffles all pieces across valid dark cells for Card #56 (Ultra Chaos: Mega Tsunami)
 * so that AT LEAST HALF of all placed pieces start in immediate capture chaos
 * (diagonally adjacent to an enemy piece with an empty landing square behind!).
 */
function buildMegaTsunamiChaoticBoard(
  mode: GameMode,
  board: Record<number, Piece>,
  blockedCells: Set<number>,
  rng: () => number
): Record<number, Piece> {
  const graph = getBoardGraph(mode);
  const allPieces = Object.values(board).map((p) => ({ ...p }));
  if (allPieces.length === 0) return {};

  const validCellIds = graph.cells
    .map((c) => c.id)
    .filter((id) => !blockedCells.has(id));

  const canPlacePieceOn = (piece: Piece, cellId: number): boolean => {
    if (piece.owner === 'neutral' || piece.king) return true;
    return !isPromotionCell(mode, piece.owner, graph.cells[cellId]);
  };

  // Group pieces by owner so we can interleave hostile pairs in capture range!
  const byOwner = new Map<string, Piece[]>();
  for (const p of pickRandomItems(allPieces, allPieces.length, rng)) {
    const arr = byOwner.get(p.owner) ?? [];
    arr.push(p);
    byOwner.set(p.owner, arr);
  }

  const nextBoard: Record<number, Piece> = {};
  const reservedEmpty = new Set<number>();

  // Step 1: Build hostile capture-ready pairs (attacker on A, enemy on B adjacent, C empty behind B!)
  const targetChaosPieces = Math.ceil(allPieces.length * 0.6);
  let placedCount = 0;

  const shuffledCells = pickRandomItems(validCellIds, validCellIds.length, rng);

  const popOppositePair = (): [Piece, Piece] | null => {
    const owners = Array.from(byOwner.entries())
      .filter(([, arr]) => arr.length > 0)
      .sort((a, b) => b[1].length - a[1].length);
    if (owners.length < 2) return null;
    const p1 = owners[0][1].pop()!;
    const p2 = owners[1][1].pop()!;
    return [p1, p2];
  };

  for (const cellA of shuffledCells) {
    if (placedCount >= targetChaosPieces) break;
    if (nextBoard[cellA] || reservedEmpty.has(cellA)) continue;

    // Look for a neighbor B that has a straight continuation C (A -> B -> C all free)
    let chosenB: number | null = null;
    let chosenC: number | null = null;
    const corners = pickRandomItems([0, 1, 2, 3], 4, rng);
    for (const corner of corners) {
      for (const adj of graph.neighborsByCorner[cellA][corner]) {
        if (blockedCells.has(adj.cellId) || nextBoard[adj.cellId] || reservedEmpty.has(adj.cellId)) {
          continue;
        }
        const conts = continueStraight(graph, adj.cellId, adj.entryCorner);
        const freeLand = conts.find(
          (c) => !blockedCells.has(c.cellId) && !nextBoard[c.cellId]
        );
        if (freeLand) {
          chosenB = adj.cellId;
          chosenC = freeLand.cellId;
          break;
        }
      }
      if (chosenB !== null) break;
    }

    if (chosenB === null || chosenC === null) continue;
    const pair = popOppositePair();
    if (!pair) break;

    const [p1, p2] = pair;
    if (canPlacePieceOn(p1, cellA) && canPlacePieceOn(p2, chosenB)) {
      nextBoard[cellA] = p1;
      nextBoard[chosenB] = p2;
      reservedEmpty.add(chosenC);
      placedCount += 2;
    } else if (canPlacePieceOn(p2, cellA) && canPlacePieceOn(p1, chosenB)) {
      nextBoard[cellA] = p2;
      nextBoard[chosenB] = p1;
      reservedEmpty.add(chosenC);
      placedCount += 2;
    } else {
      // Push back if promotion constraint blocked this specific triple
      byOwner.get(p1.owner)!.push(p1);
      byOwner.get(p2.owner)!.push(p2);
    }
  }

  // Step 2: Place any remaining pieces randomly (first on non-reserved cells, then any free valid cell)
  const leftovers: Piece[] = [];
  for (const arr of byOwner.values()) leftovers.push(...arr);
  const shuffledLeftovers = pickRandomItems(leftovers, leftovers.length, rng);

  for (const piece of shuffledLeftovers) {
    const primaryPool = validCellIds.filter(
      (cid) => !nextBoard[cid] && !reservedEmpty.has(cid) && canPlacePieceOn(piece, cid)
    );
    const secondaryPool = validCellIds.filter(
      (cid) => !nextBoard[cid] && canPlacePieceOn(piece, cid)
    );
    const anyFreePool = validCellIds.filter((cid) => !nextBoard[cid]);
    const pool =
      primaryPool.length > 0
        ? primaryPool
        : secondaryPool.length > 0
        ? secondaryPool
        : anyFreePool;
    if (pool.length === 0) break;
    const cell = pool[Math.floor(rng() * pool.length)];
    nextBoard[cell] = piece;
  }

  return nextBoard;
}

/**
 * Core effect engine for all 56 Disaster Cards (also exported for clean unit testing!).
 */
export function applyCardEffectById(
  state: GameState,
  playerColor: PlayerColor,
  cardId: number,
  instanceId: string,
  now = Date.now(),
  rng: () => number = Math.random
): StateTransitionResult {
  const def = getDisasterCardDef(cardId);
  if (!def) throw new Error(`Unknown card id: ${cardId}`);

  const cards = state.cards ? cloneCards(state.cards) : createInitialCardsState(true);
  const nextBoard = cloneBoard(state.board);
  const graph = getBoardGraph(state.mode);
  const events: EngineEvent[] = [{ type: 'card_activated', color: playerColor, cardId }];

  cards.lastActivation = {
    id: `${instanceId}_${now}`,
    cardId,
    activatedBy: playerColor,
    activatedAt: now,
  };

  // Prune already-expired visual effects
  cards.activeVisual = cards.activeVisual.filter((v) => v.expiresAt > now);

  // ================= SPECIAL NEW RARE 5% & ULTRA CHAOS 0.1% CARDS (#51–#56) =================
  if (cardId === 52) {
    // Meteor Strike (5%): 2 real meteors immediately smash 2 random pieces on the board!
    const occupiedIds = Object.keys(nextBoard).map(Number);
    const targets = pickRandomItems(occupiedIds, Math.min(2, occupiedIds.length), rng);
    for (const cid of targets) {
      delete nextBoard[cid];
      events.push({ type: 'meteor_hit', cardId: 52 });
    }
    cards.activeVisual = cards.activeVisual.filter((v) => v.cardId !== 52);
    cards.activeVisual.push({
      instanceId,
      cardId: 52,
      activatedBy: playerColor,
      startedAt: now,
      expiresAt: now + 3200,
      impactCells: targets,
    });

    let draft: GameState = { ...state, board: nextBoard, cards };
    draft = checkZeroPieceEliminations(draft, events);
    if (draft.finished) return { state: draft, events };
    if (draft.activePlayers.length <= 1) {
      return advanceAfterElimination(draft, playerColor, events, 'elimination', now, rng);
    }
    return { state: draft, events };
  }

  if (cardId === 53) {
    // Tsunami (5%): sweeps all pieces off right->left after 3s, drops them back in pairs 2s later to exact same cells!
    const snap = cloneBoard(nextBoard);
    const pieceCount = Object.keys(snap).length;
    const totalMs = 3000 + 3200 + 2000 + Math.ceil(pieceCount / 2) * 180 + 900;
    cards.activeVisual = cards.activeVisual.filter((v) => v.cardId !== 53 && v.cardId !== 56);
    cards.activeVisual.push({
      instanceId,
      cardId: 53,
      activatedBy: playerColor,
      startedAt: now,
      expiresAt: now + totalMs,
      tsunamiBeforeBoard: snap,
      tsunamiAfterBoard: cloneBoard(snap),
    });
    return { state: { ...state, board: nextBoard, cards }, events };
  }

  if (cardId === 55) {
    // Ultra Chaos 0.1%: All pieces become real kings for 10 seconds!
    cards.activeVisual = cards.activeVisual.filter((v) => v.cardId !== 55);
    cards.activeVisual.push({
      instanceId,
      cardId: 55,
      activatedBy: playerColor,
      startedAt: now,
      expiresAt: now + 10_000,
      allKingsMode: true,
    });
    return { state: { ...state, board: nextBoard, cards }, events };
  }

  if (cardId === 56) {
    // Ultra Chaos 0.1%: Mega Tsunami — washes all pieces off and drops them in chaotic capture-frenzy positions!
    const beforeSnap = cloneBoard(nextBoard);
    const blocked = new Set<number>();
    for (const pe of cards.activePhysical) {
      if (pe.cardId === 31 || pe.cardId === 46) {
        for (const c of pe.cells ?? []) blocked.add(c);
      }
    }
    const chaoticBoard = buildMegaTsunamiChaoticBoard(
      state.mode,
      beforeSnap,
      blocked,
      rng
    );
    const pieceCount = Object.keys(chaoticBoard).length;
    const totalMs = 3000 + 3200 + 2000 + Math.ceil(pieceCount / 2) * 180 + 900;
    cards.activeVisual = cards.activeVisual.filter((v) => v.cardId !== 53 && v.cardId !== 56);
    cards.activeVisual.push({
      instanceId,
      cardId: 56,
      activatedBy: playerColor,
      startedAt: now,
      expiresAt: now + totalMs,
      tsunamiBeforeBoard: beforeSnap,
      tsunamiAfterBoard: cloneBoard(chaoticBoard),
    });
    return { state: { ...state, board: chaoticBoard, cards }, events };
  }

  // ================= VISUAL & RARE VISUAL CARDS (#1..#30, #51, #54) =================
  if (def.category === 'visual' || def.category === 'rare_visual') {
    const durMs = (def.durationSec ?? 20) * 1000;
    const visualEffect: ActiveVisualEffect = {
      instanceId,
      cardId,
      activatedBy: playerColor,
      startedAt: now,
      expiresAt: now + durMs,
    };

    // Card #6 Mirage: pick 3-4 empty dark squares for fake phantom pieces
    if (cardId === 6) {
      const emptyDark = graph.cells
        .filter((c) => !nextBoard[c.id])
        .map((c) => c.id);
      const count = Math.min(emptyDark.length, rng() < 0.5 ? 3 : 4);
      const chosenCells = pickRandomItems(emptyDark, count, rng);
      const colors = state.activePlayers;
      visualEffect.miragePieces = chosenCells.map((cellId): MiragePiece => ({
        cellId,
        owner: colors[Math.floor(rng() * colors.length)] ?? 'white',
        king: rng() < 0.25,
      }));
    }

    cards.activeVisual = cards.activeVisual.filter((v) => v.cardId !== cardId);
    cards.activeVisual.push(visualEffect);

    return {
      state: { ...state, board: nextBoard, cards },
      events,
    };
  }

  // ================= PHYSICAL FIELD EVENTS (#31..#50 — 2x duration!) =================
  const existingBlocked = new Set<number>();
  for (const pe of cards.activePhysical) {
    if (pe.cardId === 31 || pe.cardId === 44 || pe.cardId === 46) {
      for (const c of pe.cells ?? []) existingBlocked.add(c);
    }
  }
  const emptyDarkCells = graph.cells
    .filter((c) => !nextBoard[c.id] && !existingBlocked.has(c.id))
    .map((c) => c.id);

  let nextTurnOrder = [...state.turnOrder];
  let nextClocks = state.clocksMs ? { ...state.clocksMs } : null;

  switch (cardId) {
    case 31: {
      // Sinkhole (4 rounds): 2 random empty dark cells collapse
      const chosen = pickRandomItems(emptyDarkCells, 2, rng);
      if (chosen.length > 0) {
        cards.activePhysical.push({
          instanceId,
          cardId: 31,
          activatedBy: playerColor,
          startedAtRound: cards.completedRounds,
          expiresAtRound: cards.completedRounds + 4,
          cells: chosen,
        });
      }
      break;
    }

    case 32: {
      // Meteor (triggers after 2 full rounds): crosshair on 2 random dark cells
      const allDark = graph.cells.map((c) => c.id);
      const occupiedDark = allDark.filter((id) => Boolean(nextBoard[id]));
      const pool = occupiedDark.length >= 2 ? occupiedDark : allDark;
      const chosen = pickRandomItems(pool, 2, rng);
      cards.activePhysical.push({
        instanceId,
        cardId: 32,
        activatedBy: playerColor,
        startedAtRound: cards.completedRounds,
        expiresAtRound: cards.completedRounds + 4,
        triggerAtRound: cards.completedRounds + 2,
        triggered: false,
        cells: chosen,
      });
      break;
    }

    case 33: {
      // Freeze (2 rounds): 1 random piece per active player (never their only movable piece!)
      const frozenIds: string[] = [];
      for (const c of state.activePlayers) {
        const ownedEntries = Object.entries(nextBoard)
          .filter(([, p]) => p.owner === c)
          .map(([cid, p]) => ({ cellId: Number(cid), piece: p }));
        if (ownedEntries.length <= 1) continue;

        const movableFroms = new Set(
          getLegalMovesForState({ ...state, board: nextBoard, cards }, c, now).map(
            (m) => m.from
          )
        );
        const safeCandidates = ownedEntries.filter((entry) => {
          if (movableFroms.size <= 1 && movableFroms.has(entry.cellId)) {
            return false;
          }
          return true;
        });
        if (safeCandidates.length > 0) {
          const picked = safeCandidates[Math.floor(rng() * safeCandidates.length)];
          frozenIds.push(picked.piece.id);
        }
      }
      if (frozenIds.length > 0) {
        cards.activePhysical.push({
          instanceId,
          cardId: 33,
          activatedBy: playerColor,
          startedAtRound: cards.completedRounds,
          expiresAtRound: cards.completedRounds + 2,
          pieceIds: frozenIds,
        });
      }
      break;
    }

    case 34: // Black Ice (2 rounds)
    case 35: // Truce (2 rounds)
    case 36: // Blood Harvest (4 rounds)
    case 37: // Demotion (2 rounds)
    case 40: // Center Vortex (4 rounds)
    case 41: // Quarantine (4 rounds)
    case 42: // Headwind (2 rounds)
    case 48: // Double Step (2 rounds)
    {
      const rounds = def.durationRounds ?? 2;
      cards.activePhysical = cards.activePhysical.filter((e) => e.cardId !== cardId);
      cards.activePhysical.push({
        instanceId,
        cardId,
        activatedBy: playerColor,
        startedAtRound: cards.completedRounds,
        expiresAtRound: cards.completedRounds + rounds,
      });
      break;
    }

    case 38: {
      // Temp Crown (2 turns per active player): 1 random simple man per active player
      const crownedIds: string[] = [];
      for (const c of state.activePlayers) {
        const men = Object.values(nextBoard).filter((p) => p.owner === c && !p.king);
        if (men.length > 0) {
          crownedIds.push(men[Math.floor(rng() * men.length)].id);
        }
      }
      if (crownedIds.length > 0) {
        cards.activePhysical.push({
          instanceId,
          cardId: 38,
          activatedBy: playerColor,
          startedAtRound: cards.completedRounds,
          expiresAtRound: cards.completedRounds + 4,
          pieceIds: crownedIds,
          remainingPlayers: [...state.activePlayers, ...state.activePlayers],
        });
      }
      break;
    }

    case 39: {
      // Castling Swap (Instant)
      const byOwner = new Map<PlayerColor, number[]>();
      for (const [cidStr, p] of Object.entries(nextBoard)) {
        const cid = Number(cidStr);
        if (p.owner === 'neutral' || p.king) continue;
        if (!state.activePlayers.includes(p.owner)) continue;
        if (isPromotionCell(state.mode, p.owner, graph.cells[cid])) continue;
        const arr = byOwner.get(p.owner) ?? [];
        arr.push(cid);
        byOwner.set(p.owner, arr);
      }
      const eligibleColors = Array.from(byOwner.keys());
      if (eligibleColors.length >= 2) {
        const [c1, c2] = pickRandomItems(eligibleColors, 2, rng);
        const list1 = byOwner.get(c1)!;
        const list2 = byOwner.get(c2)!;
        const cell1 = list1[Math.floor(rng() * list1.length)];
        const cell2 = list2[Math.floor(rng() * list2.length)];
        const p1 = nextBoard[cell1];
        const p2 = nextBoard[cell2];
        if (
          !isPromotionCell(state.mode, c1, graph.cells[cell2]) &&
          !isPromotionCell(state.mode, c2, graph.cells[cell1])
        ) {
          nextBoard[cell1] = p2;
          nextBoard[cell2] = p1;
        }
      }
      break;
    }

    case 43: {
      // Tectonic Shift (Instant)
      const sinkholes = extractCardModifiers(state, playerColor, now).sinkholes;
      const rowsWithPieces = new Map<string, number[]>();
      for (const cidStr of Object.keys(nextBoard)) {
        const cid = Number(cidStr);
        const cell = graph.cells[cid];
        const key = `${cell.sector}:${cell.row}`;
        const list = rowsWithPieces.get(key) ?? [];
        list.push(cid);
        rowsWithPieces.set(key, list);
      }
      const rowKeys = Array.from(rowsWithPieces.keys());
      if (rowKeys.length > 0) {
        const chosenRowKey = rowKeys[Math.floor(rng() * rowKeys.length)];
        const cellIds = rowsWithPieces.get(chosenRowKey)!;
        for (const cid of cellIds) {
          const piece = nextBoard[cid];
          if (!piece) continue;
          const neighbors = graph.neighborsByCorner[cid].flat().map((n) => n.cellId);
          const validTargets = neighbors.filter((nid) => {
            if (nextBoard[nid] !== undefined || sinkholes.has(nid)) return false;
            if (
              piece.owner !== 'neutral' &&
              isPromotionCell(state.mode, piece.owner, graph.cells[nid])
            ) {
              return false;
            }
            return true;
          });
          if (validTargets.length > 0) {
            const target = validTargets[Math.floor(rng() * validTargets.length)];
            delete nextBoard[cid];
            nextBoard[target] = piece;
          }
        }
      }
      break;
    }

    case 44: {
      // Portal (4 rounds)
      const chosen = pickRandomItems(emptyDarkCells, 2, rng);
      if (chosen.length === 2) {
        cards.activePhysical.push({
          instanceId,
          cardId: 44,
          activatedBy: playerColor,
          startedAtRound: cards.completedRounds,
          expiresAtRound: cards.completedRounds + 4,
          cells: chosen,
        });
      }
      break;
    }

    case 45: {
      // Blitz Rush (2 rounds): 7 seconds max per turn, auto random legal move on expire
      cards.activePhysical = cards.activePhysical.filter((e) => e.cardId !== 45);
      cards.activePhysical.push({
        instanceId,
        cardId: 45,
        activatedBy: playerColor,
        startedAtRound: cards.completedRounds,
        expiresAtRound: cards.completedRounds + 2,
      });
      cards.turnDeadlineAt = now + BLITZ_TURN_LIMIT_MS;
      break;
    }

    case 46: {
      // Landmine (6 rounds)
      const chosen = pickRandomItems(emptyDarkCells, 1, rng);
      if (chosen.length === 1) {
        cards.activePhysical.push({
          instanceId,
          cardId: 46,
          activatedBy: playerColor,
          startedAtRound: cards.completedRounds,
          expiresAtRound: cards.completedRounds + 6,
          cells: chosen,
        });
      }
      break;
    }

    case 47: {
      // Turn Reversal (Instant)
      if (state.mode === '3p') {
        nextTurnOrder = [nextTurnOrder[0], ...nextTurnOrder.slice(1).reverse()];
      } else if (nextClocks) {
        const tmp = nextClocks.white;
        nextClocks = {
          ...nextClocks,
          white: nextClocks.black,
          black: tmp,
        };
      }
      break;
    }

    case 49: {
      // Armor (2 rounds)
      const armoredIds: string[] = [];
      for (const c of state.activePlayers) {
        const owned = Object.values(nextBoard).filter((p) => p.owner === c);
        if (owned.length > 0) {
          armoredIds.push(owned[Math.floor(rng() * owned.length)].id);
        }
      }
      if (armoredIds.length > 0) {
        cards.activePhysical.push({
          instanceId,
          cardId: 49,
          activatedBy: playerColor,
          startedAtRound: cards.completedRounds,
          expiresAtRound: cards.completedRounds + 2,
          pieceIds: armoredIds,
        });
      }
      break;
    }

    case 50: {
      // Reinforcement (Instant)
      const sinkholes = extractCardModifiers(state, playerColor, now).sinkholes;
      const counts = countPiecesByColor(nextBoard);
      const prefix: Record<PlayerColor, string> = { white: 'w', black: 'b', red: 'r' };
      for (const c of state.activePlayers) {
        if (counts[c] >= 12) continue;
        const baselineEmpty = graph.cells
          .filter(
            (cell) =>
              getCellProgress(state.mode, c, cell) === 0 &&
              nextBoard[cell.id] === undefined &&
              !sinkholes.has(cell.id)
          )
          .map((cell) => cell.id);
        if (baselineEmpty.length > 0) {
          const spawnCell = baselineEmpty[Math.floor(rng() * baselineEmpty.length)];
          nextBoard[spawnCell] = {
            id: `${prefix[c]}_rf_${cards.nextInstanceSeq++}`,
            owner: c,
            king: false,
          };
        }
      }
      break;
    }
  }

  return {
    state: {
      ...state,
      board: nextBoard,
      turnOrder: nextTurnOrder,
      clocksMs: nextClocks,
      cards,
    },
    events,
  };
}

export function applyResign(
  state: GameState,
  resigningColor: PlayerColor,
  now = Date.now()
): StateTransitionResult {
  if (state.finished) {
    throw new Error('Game is already finished');
  }
  if (!state.activePlayers.includes(resigningColor)) {
    throw new Error('Player is not active');
  }

  const events: EngineEvent[] = [{ type: 'resigned', color: resigningColor }];
  const nextBoard = cloneBoard(state.board);
  const nextActive = state.activePlayers.filter((c) => c !== resigningColor);
  const nextEliminated = [...state.eliminatedPlayers, resigningColor];

  const nextClocks = state.clocksMs ? { ...state.clocksMs } : null;
  if (nextClocks && state.lastMoveAt !== null) {
    const elapsed = Math.max(0, now - state.lastMoveAt);
    nextClocks[state.currentTurn] = Math.max(0, nextClocks[state.currentTurn] - elapsed);
  }

  if (state.mode === '2p') {
    const winner = nextActive[0] ?? null;
    if (winner) {
      events.push({ type: 'winner', color: winner, reason: 'resign' });
    }
    return {
      state: {
        ...state,
        board: nextBoard,
        activePlayers: nextActive,
        eliminatedPlayers: nextEliminated,
        clocksMs: nextClocks,
        lastMoveAt: nextClocks ? now : null,
        drawOffer: null,
        finished: true,
        winner,
        endReason: 'resign',
      },
      events,
    };
  }

  applyResignPiecePolicy(nextBoard, resigningColor, state.settings);
  events.push({ type: 'eliminated', color: resigningColor, reason: 'resign' });

  const draft: GameState = {
    ...state,
    board: nextBoard,
    activePlayers: nextActive,
    eliminatedPlayers: nextEliminated,
    clocksMs: nextClocks,
    lastMoveAt: nextClocks ? now : null,
    drawOffer: null,
  };

  if (
    state.currentTurn !== resigningColor &&
    nextActive.length > 1 &&
    (state.settings.variant === 'giveaway' || state.settings.winCondition === 'last_standing')
  ) {
    const legal = getLegalMovesForState(draft, state.currentTurn, now);
    if (legal.length > 0) {
      return { state: draft, events };
    }
  }

  return advanceAfterElimination(draft, resigningColor, events, 'resign', now);
}

export function applyDrawOffer(
  state: GameState,
  playerColor: PlayerColor
): StateTransitionResult {
  if (state.finished) throw new Error('Game is already finished');
  if (!state.activePlayers.includes(playerColor)) {
    throw new Error('Only active players can offer a draw');
  }
  return {
    state: {
      ...state,
      drawOffer: {
        offeredBy: playerColor,
        acceptedBy: [playerColor],
      },
    },
    events: [],
  };
}

export function applyDrawResponse(
  state: GameState,
  playerColor: PlayerColor,
  accept: boolean
): StateTransitionResult {
  if (state.finished) throw new Error('Game is already finished');
  if (!state.drawOffer) throw new Error('No active draw offer');
  if (!state.activePlayers.includes(playerColor)) {
    throw new Error('Only active players can respond to a draw offer');
  }

  if (!accept) {
    return {
      state: { ...state, drawOffer: null },
      events: [],
    };
  }

  const acceptedSet = new Set([...state.drawOffer.acceptedBy, playerColor]);
  const allAccepted = state.activePlayers.every((c) => acceptedSet.has(c));

  if (allAccepted) {
    return {
      state: {
        ...state,
        drawOffer: null,
        finished: true,
        winner: null,
        endReason: 'draw_agreement',
      },
      events: [{ type: 'draw', reason: 'draw_agreement' }],
    };
  }

  return {
    state: {
      ...state,
      drawOffer: {
        ...state.drawOffer,
        acceptedBy: Array.from(acceptedSet),
      },
    },
    events: [],
  };
}
