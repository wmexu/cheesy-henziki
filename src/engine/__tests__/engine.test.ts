import { describe, expect, it } from 'vitest';
import {
  applyDrawOffer,
  applyDrawResponse,
  applyMove,
  applyResign,
  build2PGeometry,
  buildHexGeometry,
  checkAndApplyTimeout,
  continueStraight,
  countPiecesByColor,
  createInitialGameState,
  DEFAULT_ROOM_SETTINGS,
  findCellId,
  getBoardGraph,
  getCellProgress,
  getLegalMoves,
  type Piece,
  type RoomSettings,
} from '../index';

function makeSettings(overrides: Partial<RoomSettings> = {}): RoomSettings {
  return {
    ...DEFAULT_ROOM_SETTINGS,
    ...overrides,
  };
}

describe('Hexagonal 3-Player Geometry (6-kite bilinear)', () => {
  it('generates exactly 96 total cells and 48 dark playable cells (16 per sector)', () => {
    const geom = buildHexGeometry(200);
    expect(geom.allCells.length).toBe(96);
    expect(geom.darkCells.length).toBe(48);

    for (let s = 0; s < 3; s++) {
      const sectorDark = geom.darkCells.filter((c) => c.sector === s);
      expect(sectorDark.length).toBe(16);
    }

    // Bottom edge (H0 -> H5) must be strictly horizontal
    expect(Math.abs(geom.hexVertices[0].y - geom.hexVertices[5].y)).toBeLessThan(1e-9);
    expect(geom.hexVertices[0].y).toBeGreaterThan(0);

    // Uniform piece radius must be positive and fit cleanly
    expect(geom.uniformPieceRadius).toBeGreaterThan(5);
  });

  it('maintains exact vertex continuity (< 0.0001) and perfect checkerboard parity across all midlines and Y-seams', () => {
    const geom = buildHexGeometry(200);
    const eps = 1e-4;
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.hypot(a.x - b.x, a.y - b.y);

    // Check NO two dark cells share 2 vertices (an edge) -> strict checkerboard alternation everywhere!
    for (let i = 0; i < geom.darkCells.length; i++) {
      for (let j = i + 1; j < geom.darkCells.length; j++) {
        let sharedCount = 0;
        for (const va of geom.darkCells[i].vertices) {
          for (const vb of geom.darkCells[j].vertices) {
            if (dist(va, vb) <= eps) sharedCount++;
          }
        }
        expect(sharedCount).toBeLessThanOrEqual(1);
      }
    }

    // Check explicit seam symmetry between sector s and (s+1)%3:
    // Cell (s, row=3, col=c) shares an exact edge with ((s+1)%3, row=3, col=7-c) AND has opposite color!
    const byKey = new Map(geom.allCells.map((c) => [c.key, c]));
    for (let s = 0; s < 3; s++) {
      const nextS = (s + 1) % 3;
      for (let c = 0; c < 4; c++) {
        const cellA = byKey.get(`s${s}r3c${c}`)!;
        const cellB = byKey.get(`s${nextS}r3c${7 - c}`)!;
        expect(cellA.isDark).not.toBe(cellB.isDark);

        // Seam edge of A is [v3, v2], seam edge of B is [v2, v3] in opposite direction
        let matchingVertices = 0;
        for (const va of cellA.vertices) {
          for (const vb of cellB.vertices) {
            if (dist(va, vb) <= eps) matchingVertices++;
          }
        }
        expect(matchingVertices).toBe(2);
      }

      // Check midline symmetry within sector s: col 3 vs col 4
      for (let r = 0; r < 4; r++) {
        const left = byKey.get(`s${s}r${r}c3`)!;
        const right = byKey.get(`s${s}r${r}c4`)!;
        expect(left.isDark).not.toBe(right.isDark);
        // left.v1 === right.v0 and left.v2 === right.v3
        expect(dist(left.vertices[1], right.vertices[0])).toBeLessThan(eps);
        expect(dist(left.vertices[2], right.vertices[3])).toBeLessThan(eps);
      }
    }
  });

  it('has exactly 3 dark cells meeting at the center rosette O, one per sector', () => {
    const graph = getBoardGraph('3p');
    expect(graph.centerRosetteCellIds.length).toBe(3);

    const expected = [
      findCellId('3p', 0, 3, 3),
      findCellId('3p', 1, 3, 3),
      findCellId('3p', 2, 3, 3),
    ].sort((a, b) => a - b);

    expect(graph.centerRosetteCellIds).toEqual(expected);
  });

  it('continues straight diagonals cleanly through the center rosette O and across midlines & seams', () => {
    const graph = getBoardGraph('3p');

    // Ray through O: (0,2,2) -> (0,3,3) splits at O into BOTH (1,3,3) and (2,3,3)
    const c022 = findCellId('3p', 0, 2, 2);
    const c033 = findCellId('3p', 0, 3, 3);
    const c133 = findCellId('3p', 1, 3, 3);
    const c233 = findCellId('3p', 2, 3, 3);
    const c122 = findCellId('3p', 1, 2, 2);
    const c222 = findCellId('3p', 2, 2, 2);

    // Find corner entering c033 from c022
    const stepIntoCenter = graph.neighborsByCorner[c022]
      .flat()
      .find((n) => n.cellId === c033);
    expect(stepIntoCenter).toBeDefined();

    const branches = continueStraight(graph, c033, stepIntoCenter!.entryCorner);
    expect(branches.map((b) => b.cellId).sort((a, b) => a - b)).toEqual(
      [c133, c233].sort((a, b) => a - b)
    );

    // Each branch continues straight into its own sector, never reversing
    const branch1 = branches.find((b) => b.cellId === c133)!;
    const afterBranch1 = continueStraight(graph, c133, branch1.entryCorner);
    expect(afterBranch1.map((n) => n.cellId)).toEqual([c122]);

    const branch2 = branches.find((b) => b.cellId === c233)!;
    const afterBranch2 = continueStraight(graph, c233, branch2.entryCorner);
    expect(afterBranch2.map((n) => n.cellId)).toEqual([c222]);

    // Ray crossing both midline and Y-seam: (0,2,4) -> (0,3,3) -> (1,3,5) -> (1,2,6)
    const c024 = findCellId('3p', 0, 2, 4);
    const c135 = findCellId('3p', 1, 3, 5);
    const c126 = findCellId('3p', 1, 2, 6);

    const s1 = graph.neighborsByCorner[c024].flat().find((n) => n.cellId === c033)!;
    expect(s1).toBeDefined();
    const s2 = continueStraight(graph, c033, s1.entryCorner);
    expect(s2.map((n) => n.cellId)).toEqual([c135]);
    const s3 = continueStraight(graph, c135, s2[0].entryCorner);
    expect(s3.map((n) => n.cellId)).toEqual([c126]);

    // Progress metric for White strictly increments along this ray: 2 -> 3 -> 4 -> 5
    expect(getCellProgress('3p', 'white', graph.cells[c024])).toBe(2);
    expect(getCellProgress('3p', 'white', graph.cells[c033])).toBe(3);
    expect(getCellProgress('3p', 'white', graph.cells[c135])).toBe(4);
    expect(getCellProgress('3p', 'white', graph.cells[c126])).toBe(5);
  });
});

describe('2P 8x8 Board Setup & Basics', () => {
  it('builds 32 dark cells, 12 pieces per player, and 7 opening moves for White', () => {
    const geom = build2PGeometry(800);
    expect(geom.darkCells.length).toBe(32);

    const state = createInitialGameState(makeSettings({ mode: '2p', variant: 'russian' }));
    const counts = countPiecesByColor(state.board);
    expect(counts.white).toBe(12);
    expect(counts.black).toBe(12);

    const moves = getLegalMoves('2p', state.board, 'white', state.settings);
    expect(moves.length).toBe(7);
  });
});

describe('3P Center Rosette Captures & Flying Kings', () => {
  it('allows a simple man jumping over center cell (0,3,3) to branch into EITHER enemy sector (1,3,3) or (2,3,3)', () => {
    const settings = makeSettings({ mode: '3p', variant: 'russian', mandatoryCapture: true });
    const c022 = findCellId('3p', 0, 2, 2);
    const c033 = findCellId('3p', 0, 3, 3);
    const c133 = findCellId('3p', 1, 3, 3);
    const c233 = findCellId('3p', 2, 3, 3);

    const board: Record<number, Piece> = {
      [c022]: { id: 'w0', owner: 'white', king: false },
      [c033]: { id: 'b0', owner: 'black', king: false },
    };

    const moves = getLegalMoves('3p', board, 'white', settings);
    const destinations = moves.map((m) => m.to).sort((a, b) => a - b);
    expect(destinations).toEqual([c133, c233].sort((a, b) => a - b));
    for (const m of moves) {
      expect(m.captures).toEqual([c033]);
    }
  });

  it('allows a flying king to fly through the center rosette O into both enemy sectors', () => {
    const settings = makeSettings({ mode: '3p', variant: 'russian', mandatoryCapture: true });
    const c011 = findCellId('3p', 0, 1, 1);
    const c100 = findCellId('3p', 1, 0, 0);
    const c200 = findCellId('3p', 2, 0, 0);

    const board: Record<number, Piece> = {
      [c011]: { id: 'w0', owner: 'white', king: true },
    };

    const moves = getLegalMoves('3p', board, 'white', settings);
    const dests = new Set(moves.map((m) => m.to));
    // Must reach all the way across O to both opponent baseline corners!
    expect(dests.has(c100)).toBe(true);
    expect(dests.has(c200)).toBe(true);
  });
});

describe('Russian Draughts Special Rules (Turkish Strike, Mid-Capture Promotion, Flying King Mandatory Landing)', () => {
  it('enforces Turkish strike: captured pieces stay on the board until chain ends and cannot be jumped or flown over twice', () => {
    // Classic 8x8 diamond Turkish strike setup for a flying king:
    // King at b2 (r1,c1) captures d4 (r3,c3) -> lands f6 (r5,c5) -> captures g5? Let's build an exact 4-piece loop!
    // Put White flying king at a1 (r0,c0) — wait, let's build an exact rectangle where a king would be tempted to re-jump a captured piece:
    // White king at c1 (r0, c2):
    // Black men at: d2 (r1,c3), f4 (r3,c5), d6 (r5,c3), b4 (r3,c1)
    // Wait: c1 -> jump d2 -> land e3 (r2,c4) -> jump f4 -> land g5 (r4,c6)? No, f4 is on same diagonal as c1-d2!
    // Let's use clean perpendicular diagonals forming a closed loop around d4:
    // White king at b2 (r1,c1).
    // Black men at:
    //   1) c3 (r2,c2) [on main diag r-c=0] -> king jumps to e5 (r4,c4)
    //   2) f4 (r3,c5) [on anti-diag from e5: e5->f4->g3] -> lands g3 (r2,c6)
    //   3) e1 (r0,c4)? No, g3 (r2,c6) -> f2 (r1,c5) -> e1 (r0,c4) -> c3 (ALREADY CAPTURED!!)!
    // YES!! Look at that exact Turkish Strike test:
    // Start: White king at b2 (r1,c1).
    // Enemies: c3 (r2,c2), f4 (r3,c5), f2 (r1,c5), d2 (r1,c3)?
    // Wait: trace e1 (r0,c4) heading up-left: d2 (r1,c3), c3 (r2,c2), b4 (r3,c1)!
    // Put an enemy at b4 (r3,c1)!!
    // Trace:
    //   1) b2 (r1,c1) jumps c3 (r2,c2), lands on e5 (r4,c4)
    //   2) e5 (r4,c4) jumps f4 (r3,c5), lands on g3 (r2,c6)
    //   3) g3 (r2,c6) jumps f2 (r1,c5), lands on e1 (r0,c4)
    //   4) From e1 (r0,c4), looking up-left along e1 -> d2 -> c3 -> b4 -> a5:
    //      c3 was ALREADY CAPTURED in step 1!
    //      Under Turkish strike, c3 REMAINS as an obstacle until the turn ends,
    //      so the king at e1 CANNOT fly over c3 to capture b4 (nor re-capture c3)!!
    const settings = makeSettings({ mode: '2p', variant: 'russian', mandatoryCapture: true });
    const b2 = findCellId('2p', 0, 1, 1);
    const c3 = findCellId('2p', 0, 2, 2);
    const f4 = findCellId('2p', 0, 3, 5);
    const f2 = findCellId('2p', 0, 1, 5);
    const b4 = findCellId('2p', 0, 3, 1);
    const e1 = findCellId('2p', 0, 0, 4);

    const board: Record<number, Piece> = {
      [b2]: { id: 'w0', owner: 'white', king: true },
      [c3]: { id: 'b0', owner: 'black', king: false },
      [f4]: { id: 'b1', owner: 'black', king: false },
      [f2]: { id: 'b2', owner: 'black', king: false },
      [b4]: { id: 'b3', owner: 'black', king: false },
    };

    const moves = getLegalMoves('2p', board, 'white', settings);
    // Must capture c3 -> f4 -> f2 and STOP at e1 (3 captures), NEVER capturing b4 through already-captured c3!
    const chainEndingAtE1 = moves.filter((m) => m.to === e1);
    expect(chainEndingAtE1.length).toBeGreaterThan(0);
    for (const m of moves) {
      expect(m.captures).not.toContain(b4);
      // Never capture any piece twice
      expect(new Set(m.captures).size).toBe(m.captures.length);
    }
    expect(Math.max(...moves.map((m) => m.captures.length))).toBe(3);
  });

  it('enforces mid-capture promotion in Russian draughts (man becomes flying king mid-chain and continues capturing)', () => {
    // White man at c5 (r4,c2):
    // Black men at d6 (r5,c3) -> lands on e7 (r6,c4) -> wait, promotion is row 7!
    // White man at b6 (r5,c1):
    // Black men at c7 (r6,c2) -> lands on d8 (r7,c3) [PROMOTION!!]
    // From d8 (r7,c3), as a FLYING KING, there is a Black man at f6 (r5,c5) (2 squares away, e7 empty!)
    // King MUST fly down d8 -> e7 -> jump f6 -> land g5 (r4,c6) or h4 (r3,c7)!
    const settings = makeSettings({ mode: '2p', variant: 'russian', mandatoryCapture: true });
    const b6 = findCellId('2p', 0, 5, 1);
    const c7 = findCellId('2p', 0, 6, 2);
    const d8 = findCellId('2p', 0, 7, 3);
    const f6 = findCellId('2p', 0, 5, 5);
    const g5 = findCellId('2p', 0, 4, 6);
    const h4 = findCellId('2p', 0, 3, 7);

    const board: Record<number, Piece> = {
      [b6]: { id: 'w0', owner: 'white', king: false },
      [c7]: { id: 'b0', owner: 'black', king: false },
      [f6]: { id: 'b1', owner: 'black', king: false },
    };

    const moves = getLegalMoves('2p', board, 'white', settings);
    // MUST continue past d8 and capture f6 as a flying king!
    expect(moves.length).toBe(2);
    expect(moves.every((m) => m.promoted)).toBe(true);
    expect(moves.every((m) => m.captures.length === 2)).toBe(true);
    expect(moves.every((m) => m.path[1] === d8)).toBe(true);
    expect(moves.map((m) => m.to).sort((a, b) => a - b)).toEqual(
      [g5, h4].sort((a, b) => a - b)
    );
  });

  it('enforces flying king mandatory continuation landing (cannot stop on non-continuing landing square behind a captured piece)', () => {
    // White flying king at a1 (r0,c0) captures Black at c3 (r2,c2).
    // Empty landings behind c3: d4 (r3,c3), e5 (r4,c4), f6 (r5,c5), g7 (r6,c6), h8 (r7,c7).
    // Put a second Black piece at f4 (r3,c5) (capturable ONLY from e5 -> land g3, NOT from d4, f6, g7, h8!).
    // Russian draughts rule: king MUST stop on e5 and capture f4! Stopping at d4/f6/g7/h8 is ILLEGAL!
    const settings = makeSettings({ mode: '2p', variant: 'russian', mandatoryCapture: true });
    const a1 = findCellId('2p', 0, 0, 0);
    const c3 = findCellId('2p', 0, 2, 2);
    const e5 = findCellId('2p', 0, 4, 4);
    const f4 = findCellId('2p', 0, 3, 5);
    const g3 = findCellId('2p', 0, 2, 6);
    const h2 = findCellId('2p', 0, 1, 7);

    const board: Record<number, Piece> = {
      [a1]: { id: 'w0', owner: 'white', king: true },
      [c3]: { id: 'b0', owner: 'black', king: false },
      [f4]: { id: 'b1', owner: 'black', king: false },
    };

    const moves = getLegalMoves('2p', board, 'white', settings);
    expect(moves.length).toBe(2); // e5 -> g3 or e5 -> h2
    expect(moves.every((m) => m.captures.length === 2)).toBe(true);
    expect(moves.every((m) => m.path[1] === e5)).toBe(true);
    expect(moves.map((m) => m.to).sort((a, b) => a - b)).toEqual(
      [g3, h2].sort((a, b) => a - b)
    );
  });
});

describe('English Checkers Rules', () => {
  it('restricts men to forward-only captures, non-flying kings, and ends turn on promotion', () => {
    const settings = makeSettings({ mode: '2p', variant: 'english', mandatoryCapture: true });

    // Backward capture test: White man at d4 (r3,c3), Black at c3 (r2,c2), b2 empty
    const d4 = findCellId('2p', 0, 3, 3);
    const c3 = findCellId('2p', 0, 2, 2);
    const backwardBoard: Record<number, Piece> = {
      [d4]: { id: 'w0', owner: 'white', king: false },
      [c3]: { id: 'b0', owner: 'black', king: false },
    };
    const movesBack = getLegalMoves('2p', backwardBoard, 'white', settings);
    // No capture available (c3 is behind White), only quiet forward moves!
    expect(movesBack.every((m) => m.captures.length === 0)).toBe(true);

    // Promotion ends turn test: White man at b6 (r5,c1) jumps c7 (r6,c2) -> d8 (r7,c3),
    // with Black man sitting right next to d8 at e7 (r6,c4) and f6 empty.
    // In English checkers, promotion MUST stop at d8 (1 capture, NOT 2)!
    const b6 = findCellId('2p', 0, 5, 1);
    const c7 = findCellId('2p', 0, 6, 2);
    const d8 = findCellId('2p', 0, 7, 3);
    const e7 = findCellId('2p', 0, 6, 4);
    const promoBoard: Record<number, Piece> = {
      [b6]: { id: 'w0', owner: 'white', king: false },
      [c7]: { id: 'b0', owner: 'black', king: false },
      [e7]: { id: 'b1', owner: 'black', king: false },
    };
    const promoMoves = getLegalMoves('2p', promoBoard, 'white', settings);
    expect(promoMoves.length).toBe(1);
    expect(promoMoves[0].to).toBe(d8);
    expect(promoMoves[0].captures).toEqual([c7]);
    expect(promoMoves[0].promoted).toBe(true);
  });
});

describe('Majority Rule & Optional Capture', () => {
  it('filters to maximum-length capture chains when majorityRule is max, and allows all when any', () => {
    // White man at c3 (r2,c2) can either:
    //   Left: capture b4 (r3,c1) -> land a5 (r4,c0) [1 capture]
    //   Right: capture d4 (r3,c3) -> land e5 (r4,c4) -> capture f6 (r5,c5) -> land g7 (r6,c6) [2 captures]
    const c3 = findCellId('2p', 0, 2, 2);
    const b4 = findCellId('2p', 0, 3, 1);
    const d4 = findCellId('2p', 0, 3, 3);
    const f6 = findCellId('2p', 0, 5, 5);

    const board: Record<number, Piece> = {
      [c3]: { id: 'w0', owner: 'white', king: false },
      [b4]: { id: 'b0', owner: 'black', king: false },
      [d4]: { id: 'b1', owner: 'black', king: false },
      [f6]: { id: 'b2', owner: 'black', king: false },
    };

    const anyMoves = getLegalMoves(
      '2p',
      board,
      'white',
      makeSettings({ mode: '2p', variant: 'russian', mandatoryCapture: true, majorityRule: 'any' })
    );
    expect(anyMoves.length).toBe(2);
    expect(anyMoves.map((m) => m.captures.length).sort()).toEqual([1, 2]);

    const maxMoves = getLegalMoves(
      '2p',
      board,
      'white',
      makeSettings({ mode: '2p', variant: 'russian', mandatoryCapture: true, majorityRule: 'max' })
    );
    expect(maxMoves.length).toBe(1);
    expect(maxMoves[0].captures.length).toBe(2);

    // Free move (mandatoryCapture: false) adds quiet moves alongside captures
    const e1 = findCellId('2p', 0, 0, 4);
    const boardWithQuiet = { ...board, [e1]: { id: 'w1', owner: 'white' as const, king: false } };
    const freeMoves = getLegalMoves(
      '2p',
      boardWithQuiet,
      'white',
      makeSettings({ mode: '2p', variant: 'russian', mandatoryCapture: false })
    );
    expect(freeMoves.some((m) => m.captures.length === 0)).toBe(true);
    expect(freeMoves.some((m) => m.captures.length > 0)).toBe(true);
  });
});

describe('Giveaway (Поддавки), 3P Elimination, Resign Policies & Clocks', () => {
  it('awards victory to the player who loses their last piece in Giveaway mode', () => {
    const settings = makeSettings({ mode: '2p', variant: 'giveaway', mandatoryCapture: true });
    const base = createInitialGameState(settings, 1000);
    const c3 = findCellId('2p', 0, 2, 2);
    const d4 = findCellId('2p', 0, 3, 3);
    const e5 = findCellId('2p', 0, 4, 4);

    const state = {
      ...base,
      board: {
        [c3]: { id: 'w0', owner: 'white' as const, king: false },
        [d4]: { id: 'b0', owner: 'black' as const, king: false },
      },
    };

    const res = applyMove(
      state,
      'white',
      { from: c3, to: e5, path: [c3, e5], captures: [d4], promoted: false },
      2000
    );

    // Black lost their last piece -> in Giveaway, Black WINS!
    expect(res.state.finished).toBe(true);
    expect(res.state.winner).toBe('black');
    expect(res.state.endReason).toBe('giveaway_win');
  });

  it('handles 3-player elimination, skips eliminated player turns, and respects turnDirection', () => {
    const settings = makeSettings({
      mode: '3p',
      variant: 'russian',
      turnDirection: 'cw',
      winCondition: 'last_standing',
      timeControl: 'none',
    });
    const base = createInitialGameState(settings, 1000);
    expect(base.turnOrder).toEqual(['white', 'black', 'red']);

    const ccwState = createInitialGameState(
      makeSettings({ mode: '3p', turnDirection: 'ccw' }),
      1000
    );
    expect(ccwState.turnOrder).toEqual(['white', 'red', 'black']);

    // White captures Black's ONLY piece -> Black eliminated, turn passes to Red!
    const c022 = findCellId('3p', 0, 2, 2);
    const c033 = findCellId('3p', 0, 3, 3);
    const c133 = findCellId('3p', 1, 3, 3);
    const c200 = findCellId('3p', 2, 0, 0);

    const custom = {
      ...base,
      board: {
        [c022]: { id: 'w0', owner: 'white' as const, king: false },
        [c033]: { id: 'b0', owner: 'black' as const, king: false },
        [c200]: { id: 'r0', owner: 'red' as const, king: false },
      },
    };

    const res = applyMove(
      custom,
      'white',
      { from: c022, to: c133, path: [c022, c133], captures: [c033], promoted: false },
      2000
    );

    expect(res.state.finished).toBe(false);
    expect(res.state.eliminatedPlayers).toEqual(['black']);
    expect(res.state.activePlayers).toEqual(['white', 'red']);
    expect(res.state.currentTurn).toBe('red');
    expect(res.events.some((e) => e.type === 'eliminated' && e.color === 'black')).toBe(true);
  });

  it('ends immediately on first elimination by piece count when winCondition is first_eliminated', () => {
    const settings = makeSettings({
      mode: '3p',
      variant: 'russian',
      winCondition: 'first_eliminated',
      timeControl: 'none',
    });
    const base = createInitialGameState(settings, 1000);
    const c022 = findCellId('3p', 0, 2, 2);
    const c033 = findCellId('3p', 0, 3, 3);
    const c133 = findCellId('3p', 1, 3, 3);
    const c200 = findCellId('3p', 2, 0, 0);
    const c202 = findCellId('3p', 2, 0, 2);

    // Red has 2 pieces, White has 1 piece, Black has 1 piece (about to be captured by White)
    const custom = {
      ...base,
      board: {
        [c022]: { id: 'w0', owner: 'white' as const, king: false },
        [c033]: { id: 'b0', owner: 'black' as const, king: false },
        [c200]: { id: 'r0', owner: 'red' as const, king: false },
        [c202]: { id: 'r1', owner: 'red' as const, king: false },
      },
    };

    const res = applyMove(
      custom,
      'white',
      { from: c022, to: c133, path: [c022, c133], captures: [c033], promoted: false },
      2000
    );

    expect(res.state.finished).toBe(true);
    expect(res.state.winner).toBe('red');
    expect(res.state.endReason).toBe('first_eliminated_count');
  });

  it('respects onResignBehavior remove vs neutral (and neutral pieces are capturable)', () => {
    const c022 = findCellId('3p', 0, 2, 2);
    const c033 = findCellId('3p', 0, 3, 3);
    const c200 = findCellId('3p', 2, 0, 0);

    // 1) remove policy
    const sRemove = createInitialGameState(
      makeSettings({ mode: '3p', onResignBehavior: 'remove', timeControl: 'none' }),
      1000
    );
    const rRemove = applyResign(
      {
        ...sRemove,
        board: {
          [c022]: { id: 'w0', owner: 'white', king: false },
          [c033]: { id: 'b0', owner: 'black', king: false },
          [c200]: { id: 'r0', owner: 'red', king: false },
        },
      },
      'black',
      2000
    );
    expect(rRemove.state.board[c033]).toBeUndefined();
    expect(rRemove.state.eliminatedPlayers).toEqual(['black']);

    // 2) neutral policy
    const sNeutral = createInitialGameState(
      makeSettings({ mode: '3p', onResignBehavior: 'neutral', timeControl: 'none' }),
      1000
    );
    const rNeutral = applyResign(
      {
        ...sNeutral,
        board: {
          [c022]: { id: 'w0', owner: 'white', king: false },
          [c033]: { id: 'b0', owner: 'black', king: false },
          [c200]: { id: 'r0', owner: 'red', king: false },
        },
      },
      'black',
      2000
    );
    expect(rNeutral.state.board[c033]?.owner).toBe('neutral');

    // White can capture the neutral piece!
    const whiteMoves = getLegalMoves('3p', rNeutral.state.board, 'white', rNeutral.state.settings);
    expect(whiteMoves.length).toBe(2);
    expect(whiteMoves.every((m) => m.captures[0] === c033)).toBe(true);
  });

  it('deducts server clock, adds increment, resolves timeouts, and handles 3p draw offers', () => {
    const state = createInitialGameState(
      makeSettings({ mode: '2p', timeControl: '3+2' }),
      10_000
    );
    expect(state.clocksMs?.white).toBe(180_000);

    const legal = getLegalMoves('2p', state.board, 'white', state.settings);
    // White moves after 5 seconds -> 180_000 - 5_000 + 2_000 = 177_000
    const afterMove = applyMove(state, 'white', legal[0], 15_000);
    expect(afterMove.state.clocksMs?.white).toBe(177_000);
    expect(afterMove.state.currentTurn).toBe('black');

    // Black times out after 181 seconds
    const timeoutRes = checkAndApplyTimeout(afterMove.state, 15_000 + 181_000);
    expect(timeoutRes.timedOut).toBe(true);
    expect(timeoutRes.result.state.finished).toBe(true);
    expect(timeoutRes.result.state.winner).toBe('white');
    expect(timeoutRes.result.state.endReason).toBe('timeout');

    // 3p draw agreement requires ALL active players
    const s3 = createInitialGameState(makeSettings({ mode: '3p', timeControl: 'none' }), 1000);
    const d1 = applyDrawOffer(s3, 'white').state;
    const d2 = applyDrawResponse(d1, 'black', true).state;
    expect(d2.finished).toBe(false);
    const d3 = applyDrawResponse(d2, 'red', true).state;
    expect(d3.finished).toBe(true);
    expect(d3.winner).toBeNull();
    expect(d3.endReason).toBe('draw_agreement');
  });

  it('promotes a White man mid-capture on an opponent baseline in 3p and continues capturing as a flying king', () => {
    const settings = makeSettings({
      mode: '3p',
      variant: 'russian',
      mandatoryCapture: true,
      timeControl: 'none',
    });
    // White man on (sector=1, row=2, col=2) [progress=5] jumps Black on (1,1,1) [progress=6]
    // -> lands on (1,0,0) [progress=7 -> PROMOTION!!] -> Wait: from (1,0,0) corner there's only 1 diagonal back through (1,1,1) (captured).
    // Instead use (1,2,4) -> jump (1,1,3) -> land (1,0,2) [PROMOTION!!], then as flying king fly (1,0,2) -> (1,1,1)? No, (1,0,2) has TWO diagonals:
    //   v3 -> (1,1,1), v2 -> (1,1,3) (already captured!).
    //   So put a Red man on (1,2,0) (with (1,1,1) empty? Wait: (1,0,2) -> (1,1,1) -> (1,2,0) — let's check: (1,2,0) is on outer edge, can't jump behind (1,2,0)!).
    //   Put a Red man on (1,1,1) -> land on (1,2,0)!!
    //   Trace: White man at (1,2,4) -> jumps Black at (1,1,3) -> lands on (1,0,2) [PROMOTES to flying king!]
    //   -> IMMEDIATELY continues along other diagonal from (1,0,2), jumps Red at (1,1,1) -> lands on (1,2,0)!
    const wStart = findCellId('3p', 1, 2, 4);
    const b1 = findCellId('3p', 1, 1, 3);
    const promoSq = findCellId('3p', 1, 0, 2);
    const r1 = findCellId('3p', 1, 1, 1);
    const finalSq = findCellId('3p', 1, 2, 0);

    const board: Record<number, Piece> = {
      [wStart]: { id: 'w0', owner: 'white', king: false },
      [b1]: { id: 'b0', owner: 'black', king: false },
      [r1]: { id: 'r0', owner: 'red', king: false },
    };

    const moves = getLegalMoves('3p', board, 'white', settings);
    expect(moves.length).toBe(1);
    expect(moves[0].promoted).toBe(true);
    expect(moves[0].path).toEqual([wStart, promoSq, finalSq]);
    expect(moves[0].captures).toEqual([b1, r1]);
  });
});
