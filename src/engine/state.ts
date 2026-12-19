import { getBoardGraph } from './boardGraph';
import { formatMoveNotation, getLegalMoves, movesMatch } from './rules';
import {
  COLOR_BY_SECTOR,
  TIME_CONTROLS,
  type EngineEvent,
  type GameMode,
  type GameState,
  type Move,
  type Piece,
  type PlayerColor,
  type RoomSettings,
} from './types';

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
  now = Date.now()
): GameState {
  const turnOrder = getTurnOrder(settings);
  const initialBoard = createInitialBoard(settings.mode);
  const tc = TIME_CONTROLS[settings.timeControl];
  const hasClock = settings.timeControl !== 'none' && tc.initialMs > 0;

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

/**
 * Checks whether the active player's clock has expired at `now`.
 * If expired, applies timeout loss/elimination authoritatively.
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

  // 3-player timeout: eliminate timed-out player and apply 3p piece policy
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
    'timeout'
  );

  return { timedOut: true, result: finalized };
}

function advanceAfterElimination(
  draft: GameState,
  referenceTurn: PlayerColor,
  events: EngineEvent[],
  eliminationReason: 'elimination' | 'no_moves' | 'resign' | 'timeout'
): StateTransitionResult {
  const isGiveaway = draft.settings.variant === 'giveaway';

  // In 3p first_eliminated (standard variants), end immediately by piece count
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

  // Only 1 active player remaining -> winner!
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

  // Find next active player who actually has legal moves
  let searchAfter = referenceTurn;
  let currentActive = [...draft.activePlayers];
  let currentEliminated = [...draft.eliminatedPlayers];

  for (let guard = 0; guard < draft.turnOrder.length; guard++) {
    const nextTurn = getNextActiveColor(draft.turnOrder, currentActive, searchAfter);
    if (!nextTurn) break;

    const legal = getLegalMoves(draft.mode, draft.board, nextTurn, draft.settings);
    if (legal.length > 0) {
      return {
        state: {
          ...draft,
          activePlayers: currentActive,
          eliminatedPlayers: currentEliminated,
          currentTurn: nextTurn,
        },
        events,
      };
    }

    // nextTurn has 0 legal moves!
    if (isGiveaway) {
      events.push({ type: 'winner', color: nextTurn, reason: 'giveaway_win' });
      return {
        state: {
          ...draft,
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

    // Standard variant: player with 0 legal moves is eliminated!
    currentActive = currentActive.filter((c) => c !== nextTurn);
    currentEliminated = [...currentEliminated, nextTurn];
    events.push({ type: 'eliminated', color: nextTurn, reason: 'no_moves' });

    if (
      draft.mode === '3p' &&
      draft.settings.winCondition === 'first_eliminated'
    ) {
      const winner = resolveFirstEliminatedWinner(draft.board, currentActive);
      if (winner) {
        events.push({ type: 'winner', color: winner, reason: 'first_eliminated_count' });
      } else {
        events.push({ type: 'draw', reason: 'first_eliminated_count' });
      }
      return {
        state: {
          ...draft,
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
          ...draft,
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
      ...draft,
      activePlayers: currentActive,
      eliminatedPlayers: currentEliminated,
      finished: true,
      winner: null,
      endReason: 'no_moves',
    },
    events,
  };
}

/**
 * Validates and applies a player's move deterministically.
 * Updates clocks using `now`, executes captures & promotions, detects eliminations
 * and win/draw conditions, and returns the immutable next GameState + engine events.
 */
export function applyMove(
  state: GameState,
  playerColor: PlayerColor,
  requestedMove: Move,
  now = Date.now()
): StateTransitionResult {
  if (state.finished) {
    throw new Error('Game is already finished');
  }
  if (state.currentTurn !== playerColor) {
    throw new Error(`Not ${playerColor}'s turn (current: ${state.currentTurn})`);
  }

  // First check clock expiration
  const timeoutCheck = checkAndApplyTimeout(state, now);
  if (timeoutCheck.timedOut) {
    return timeoutCheck.result;
  }

  // Authoritatively verify move legality
  const legalMoves = getLegalMoves(state.mode, state.board, playerColor, state.settings);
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

  // Turkish strike removal: remove all captured pieces ONLY after the entire move completes
  for (const capId of matched.captures) {
    delete nextBoard[capId];
  }

  const becomesKing = wasKing || matched.promoted;
  nextBoard[matched.to] = {
    id: movingPiece.id,
    owner: playerColor,
    king: becomesKing,
  };

  if (!wasKing && becomesKing) {
    events.push({ type: 'promoted', color: playerColor });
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

  const notation = formatMoveNotation(state.mode, matched);
  const nextHistory = [
    ...state.history,
    {
      ply: state.history.length + 1,
      player: playerColor,
      move: matched,
      notation,
      timestamp: now,
      boardAfter: cloneBoard(nextBoard),
    },
  ];

  // Check if any active player now has 0 pieces
  const counts = countPiecesByColor(nextBoard);
  const isGiveaway = state.settings.variant === 'giveaway';
  let nextActive = [...state.activePlayers];
  let nextEliminated = [...state.eliminatedPlayers];

  // In Giveaway, if the mover or an opponent reached 0 pieces, that player WINS!
  if (isGiveaway) {
    for (const c of state.activePlayers) {
      if (counts[c] === 0) {
        events.push({ type: 'winner', color: c, reason: 'giveaway_win' });
        return {
          state: {
            ...state,
            board: nextBoard,
            clocksMs: nextClocks,
            lastMoveAt: nextClocks ? now : null,
            quietKingPlies: nextQuietKingPlies,
            capturedBy: nextCapturedBy,
            drawOffer: null,
            history: nextHistory,
            lastMove: matched,
            finished: true,
            winner: c,
            endReason: 'giveaway_win',
          },
          events,
        };
      }
    }
  } else {
    // Standard Russian / English: any active player with 0 pieces is eliminated
    const newlyEliminated: PlayerColor[] = [];
    for (const c of nextActive) {
      if (counts[c] === 0) {
        newlyEliminated.push(c);
      }
    }
    if (newlyEliminated.length > 0) {
      nextActive = nextActive.filter((c) => !newlyEliminated.includes(c));
      nextEliminated = [...nextEliminated, ...newlyEliminated];
      for (const el of newlyEliminated) {
        events.push({ type: 'eliminated', color: el, reason: 'elimination' });
      }
    }
  }

  // Check automatic draw by prolonged quiet king moves (30 full moves per active player)
  const drawLimitPlies = 30 * Math.max(2, nextActive.length);
  if (nextQuietKingPlies >= drawLimitPlies && nextActive.length >= 2) {
    events.push({ type: 'draw', reason: 'draw_rule' });
    return {
      state: {
        ...state,
        board: nextBoard,
        activePlayers: nextActive,
        eliminatedPlayers: nextEliminated,
        clocksMs: nextClocks,
        lastMoveAt: nextClocks ? now : null,
        quietKingPlies: nextQuietKingPlies,
        capturedBy: nextCapturedBy,
        drawOffer: null,
        history: nextHistory,
        lastMove: matched,
        finished: true,
        winner: null,
        endReason: 'draw_rule',
      },
      events,
    };
  }

  const draft: GameState = {
    ...state,
    board: nextBoard,
    activePlayers: nextActive,
    eliminatedPlayers: nextEliminated,
    clocksMs: nextClocks,
    lastMoveAt: nextClocks ? now : null,
    quietKingPlies: nextQuietKingPlies,
    capturedBy: nextCapturedBy,
    drawOffer: null,
    history: nextHistory,
    lastMove: matched,
  };

  return advanceAfterElimination(draft, playerColor, events, 'elimination');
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

  // Update current turn clock up to resign moment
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

  // 3p resignation: apply configured piece behavior (remove or convert to neutral)
  applyResignPiecePolicy(nextBoard, resigningColor, state.settings);
  events.push({ type: 'eliminated', color: resigningColor, reason: 'resign' });

  // If the resigning player was NOT the current turn, keep current turn if still valid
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
    // Still verify currentTurn has legal moves (in case removing pieces left none)
    const legal = getLegalMoves(draft.mode, draft.board, state.currentTurn, draft.settings);
    if (legal.length > 0) {
      return { state: draft, events };
    }
  }

  return advanceAfterElimination(draft, resigningColor, events, 'resign');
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
