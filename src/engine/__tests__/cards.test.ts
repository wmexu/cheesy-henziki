import { describe, expect, it } from 'vitest';
import {
  activateDisasterCard,
  applyCardEffectById,
  applyMove,
  checkAndApplyBlitzAutoMove,
  countPiecesByColor,
  createInitialGameState,
  DEFAULT_ROOM_SETTINGS,
  DISASTER_CARDS,
  findCellId,
  getCenterCellIds,
  getLegalMovesForState,
  grantDisasterCard,
  type GameState,
  type Piece,
  type RoomSettings,
} from '../index';
import {
  buildSyncedPlaylistOrder,
  MUSIC_CATALOG,
  resolveSyncedTrack,
} from '../../lib/musicCatalog';

function makeSettings(overrides: Partial<RoomSettings> = {}): RoomSettings {
  return {
    ...DEFAULT_ROOM_SETTINGS,
    timeControl: 'none',
    disasterCardsEnabled: true,
    ...overrides,
  };
}

describe('50 Disaster Cards Catalog & Round Dealing', () => {
  it('contains all 56 unique cards with doubled durations, 10+5 default time control, and valid categories', () => {
    expect(DEFAULT_ROOM_SETTINGS.timeControl).toBe('10+5');
    expect(DISASTER_CARDS.length).toBe(56);
    const ids = new Set(DISASTER_CARDS.map((c) => c.id));
    expect(ids.size).toBe(56);
    expect(DISASTER_CARDS.filter((c) => c.category === 'visual').length).toBe(27);
    expect(DISASTER_CARDS.filter((c) => c.category === 'rare_visual').length).toBe(7);
    expect(DISASTER_CARDS.filter((c) => c.category === 'ultra_chaos').length).toBe(2);
    expect(DISASTER_CARDS.filter((c) => c.category === 'physical').length).toBe(20);
    // Spot-check 2x durations on existing cards
    expect(DISASTER_CARDS.find((c) => c.id === 1)?.durationSec).toBe(12);
    expect(DISASTER_CARDS.find((c) => c.id === 28)?.durationSec).toBe(120);
    expect(DISASTER_CARDS.find((c) => c.id === 31)?.durationRounds).toBe(4);
    expect(DISASTER_CARDS.find((c) => c.id === 46)?.durationRounds).toBe(6);
  });

  it('deals 1 disaster card to every active player every 3 full rounds (when returning to first player)', () => {
    let state = createInitialGameState(makeSettings({ mode: '2p' }), 1000, () => 0.4);
    expect(state.cards?.hands.white.length).toBe(0);
    expect(state.cards?.hands.black.length).toBe(0);

    // Play 6 plies = 3 full rounds (W->B, W->B, W->B -> returns to White!)
    let t = 2000;
    for (let ply = 0; ply < 6; ply++) {
      const legal = getLegalMovesForState(state, state.currentTurn);
      const res = applyMove(state, state.currentTurn, legal[0], t, () => 0.4);
      state = res.state;
      t += 1000;
      if (ply < 5) {
        expect(state.cards?.hands.white.length).toBe(0);
      }
    }

    expect(state.cards?.completedRounds).toBe(3);
    expect(state.currentTurn).toBe('white');
    expect(state.cards?.hands.white.length).toBe(1);
    expect(state.cards?.hands.black.length).toBe(1);

    // Activating the dealt card removes it from hand and sets lastActivation
    const instId = state.cards!.hands.white[0].instanceId;
    const actRes = activateDisasterCard(state, 'white', instId, t, () => 0.4);
    expect(actRes.state.cards?.hands.white.length).toBe(0);
    expect(actRes.state.cards?.lastActivation?.activatedBy).toBe('white');
  });
});

describe('Physical Disaster Cards Engine Rules (#31-#50)', () => {
  it('#31 Sinkhole blocks landing and jumping over collapsed cells', () => {
    const base = createInitialGameState(makeSettings({ mode: '2p' }), 1000);
    const c3 = findCellId('2p', 0, 2, 2);
    const d4 = findCellId('2p', 0, 3, 3);
    const b4 = findCellId('2p', 0, 3, 1);

    const state = {
      ...base,
      board: {
        [c3]: { id: 'w0', owner: 'white' as const, king: false },
      },
      cards: {
        ...base.cards!,
        activePhysical: [
          {
            instanceId: 'sh1',
            cardId: 31,
            activatedBy: 'white' as const,
            startedAtRound: 0,
            expiresAtRound: 2,
            cells: [d4],
          },
        ],
      },
    };

    const legal = getLegalMovesForState(state, 'white');
    expect(legal.map((m) => m.to)).toEqual([b4]);
  });

  it('#32 Meteor destroys any piece still standing on targeted squares after 1 full round', () => {
    const base = createInitialGameState(makeSettings({ mode: '2p' }), 1000);
    const a1 = findCellId('2p', 0, 0, 0);
    const c3 = findCellId('2p', 0, 2, 2);
    const f6 = findCellId('2p', 0, 5, 5);
    const h8 = findCellId('2p', 0, 7, 7);

    // Put Meteor crosshair on a1 (White won't move a1)
    let state: GameState = {
      ...base,
      board: {
        [a1]: { id: 'w0', owner: 'white' as const, king: false },
        [c3]: { id: 'w1', owner: 'white' as const, king: false },
        [f6]: { id: 'b0', owner: 'black' as const, king: false },
        [h8]: { id: 'b1', owner: 'black' as const, king: false },
      },
      cards: {
        ...base.cards!,
        activePhysical: [
          {
            instanceId: 'm1',
            cardId: 32,
            activatedBy: 'white' as const,
            startedAtRound: 0,
            expiresAtRound: 2,
            triggerAtRound: 1,
            triggered: false,
            cells: [a1],
          },
        ],
      },
    };

    // White moves c3, then Black moves f6 -> completes 1 full round -> Meteor hits a1!
    const wMove = getLegalMovesForState(state, 'white').find((m) => m.from === c3)!;
    state = applyMove(state, 'white', wMove, 2000).state;
    expect(state.board[a1]).toBeDefined(); // Still alive mid-round

    const bMove = getLegalMovesForState(state, 'black').find((m) => m.from === f6)!;
    const res = applyMove(state, 'black', bMove, 3000);
    expect(res.state.board[a1]).toBeUndefined(); // Destroyed by Meteor!
    expect(res.events.some((e) => e.type === 'meteor_hit')).toBe(true);
  });

  it('#34 Black Ice slides simple men diagonally until edge or piece, #35 Truce disables captures, #36 Blood Harvest enforces max + backward captures in English', () => {
    const a1 = findCellId('2p', 0, 0, 0);
    const h8 = findCellId('2p', 0, 7, 7);
    const base = createInitialGameState(makeSettings({ mode: '2p' }), 1000);

    // #34 Black Ice: White man at a1 slides all the way to h8 and promotes!
    const iceState = applyCardEffectById(
      { ...base, board: { [a1]: { id: 'w0', owner: 'white', king: false } } },
      'white',
      34,
      'ice1',
      2000
    ).state;
    const iceMoves = getLegalMovesForState(iceState, 'white');
    expect(iceMoves.length).toBe(1);
    expect(iceMoves[0].to).toBe(h8);
    expect(iceMoves[0].promoted).toBe(true);

    // #35 Truce: disables capture even when enemy is adjacent
    const c3 = findCellId('2p', 0, 2, 2);
    const d4 = findCellId('2p', 0, 3, 3);
    const truceState = applyCardEffectById(
      {
        ...base,
        board: {
          [c3]: { id: 'w0', owner: 'white', king: false },
          [d4]: { id: 'b0', owner: 'black', king: false },
        },
      },
      'white',
      35,
      'tr1',
      2000
    ).state;
    const truceMoves = getLegalMovesForState(truceState, 'white');
    expect(truceMoves.every((m) => m.captures.length === 0)).toBe(true);

    // #36 Blood Harvest: English man captures BACKWARD!
    const engBase = createInitialGameState(
      makeSettings({ mode: '2p', variant: 'english' }),
      1000
    );
    const harvestState = applyCardEffectById(
      {
        ...engBase,
        board: {
          [d4]: { id: 'w0', owner: 'white', king: false },
          [c3]: { id: 'b0', owner: 'black', king: false },
        },
      },
      'white',
      36,
      'bh1',
      2000
    ).state;
    const harvestMoves = getLegalMovesForState(harvestState, 'white');
    expect(harvestMoves.length).toBe(1);
    expect(harvestMoves[0].captures).toEqual([c3]);
  });

  it('#40 Center Vortex, #41 Quarantine, #42 Headwind, and #49 Armor enforce exact field restrictions', () => {
    const base = createInitialGameState(makeSettings({ mode: '2p' }), 1000);
    const centerIds = getCenterCellIds('2p');
    expect(centerIds.length).toBe(4);
    expect(getCenterCellIds('3p').length).toBe(6);

    // #40 Center Vortex: piece on d4 (center) cannot move quietly
    const d4 = findCellId('2p', 0, 3, 3);
    const vortexState = applyCardEffectById(
      { ...base, board: { [d4]: { id: 'w0', owner: 'white', king: false } } },
      'white',
      40,
      'vx1',
      2000
    ).state;
    expect(getLegalMovesForState(vortexState, 'white').length).toBe(0);

    // #41 Quarantine: piece outside center (c3) cannot step into d4 (center)
    const c3 = findCellId('2p', 0, 2, 2);
    const b4 = findCellId('2p', 0, 3, 1);
    const quarState = applyCardEffectById(
      { ...base, board: { [c3]: { id: 'w0', owner: 'white', king: false } } },
      'white',
      41,
      'qr1',
      2000
    ).state;
    expect(getLegalMovesForState(quarState, 'white').map((m) => m.to)).toEqual([b4]);

    // #42 Headwind: White man at c3 moves strictly backward to b2 / d2
    const b2 = findCellId('2p', 0, 1, 1);
    const d2 = findCellId('2p', 0, 1, 3);
    const windState = applyCardEffectById(
      { ...base, board: { [c3]: { id: 'w0', owner: 'white', king: false } } },
      'white',
      42,
      'hw1',
      2000
    ).state;
    expect(getLegalMovesForState(windState, 'white').map((m) => m.to).sort((a, b) => a - b)).toEqual(
      [b2, d2].sort((a, b) => a - b)
    );

    // #49 Armor: armored Black piece cannot be captured by White
    const armorState = {
      ...base,
      board: {
        [c3]: { id: 'w0', owner: 'white' as const, king: false },
        [d4]: { id: 'b0', owner: 'black' as const, king: false },
      },
      cards: {
        ...base.cards!,
        activePhysical: [
          {
            instanceId: 'ar1',
            cardId: 49,
            activatedBy: 'black' as const,
            startedAtRound: 0,
            expiresAtRound: 1,
            pieceIds: ['b0'],
          },
        ],
      },
    };
    const armorMoves = getLegalMovesForState(armorState, 'white');
    expect(armorMoves.every((m) => m.captures.length === 0)).toBe(true);
  });

  it('#44 Portal teleports, #45 Blitz Rush auto-moves after 7s, #46 Landmine destroys on landing, #47 reverses 3p turn order, #48 Double Step grants 2 quiet moves, #50 Reinforcement respawns baseline man', () => {
    const base = createInitialGameState(makeSettings({ mode: '2p' }), 1000);
    const c3 = findCellId('2p', 0, 2, 2);
    const b4 = findCellId('2p', 0, 3, 1);
    const g5 = findCellId('2p', 0, 4, 6);
    const h8 = findCellId('2p', 0, 7, 7);

    // #44 Portal: moving c3 -> b4 teleports instantly to g5
    const portalState = {
      ...base,
      board: {
        [c3]: { id: 'w0', owner: 'white' as const, king: false },
        [h8]: { id: 'b0', owner: 'black' as const, king: false },
      },
      cards: {
        ...base.cards!,
        activePhysical: [
          {
            instanceId: 'p1',
            cardId: 44,
            activatedBy: 'white' as const,
            startedAtRound: 0,
            expiresAtRound: 2,
            cells: [b4, g5],
          },
        ],
      },
    };
    const pRes = applyMove(
      portalState,
      'white',
      { from: c3, to: b4, path: [c3, b4], captures: [], promoted: false },
      2000
    );
    expect(pRes.state.board[b4]).toBeUndefined();
    expect(pRes.state.board[g5]?.id).toBe('w0');

    // #46 Landmine: landing on b4 destroys piece & mine
    const mineState = {
      ...base,
      board: {
        [c3]: { id: 'w0', owner: 'white' as const, king: false },
        [findCellId('2p', 0, 0, 0)]: { id: 'w1', owner: 'white' as const, king: false },
        [h8]: { id: 'b0', owner: 'black' as const, king: false },
      },
      cards: {
        ...base.cards!,
        activePhysical: [
          {
            instanceId: 'mn1',
            cardId: 46,
            activatedBy: 'black' as const,
            startedAtRound: 0,
            expiresAtRound: 3,
            cells: [b4],
          },
        ],
      },
    };
    const mRes = applyMove(
      mineState,
      'white',
      { from: c3, to: b4, path: [c3, b4], captures: [], promoted: false },
      2000
    );
    expect(mRes.state.board[b4]).toBeUndefined();
    expect(mRes.events.some((e) => e.type === 'mine_hit')).toBe(true);

    // #45 Blitz Rush: auto-plays a random legal move after 7s without defeating player
    const blitz = applyCardEffectById(base, 'white', 45, 'bz1', 10_000).state;
    expect(blitz.cards?.turnDeadlineAt).toBe(17_000);
    const blitzRes = checkAndApplyBlitzAutoMove(blitz, 17_500, () => 0);
    expect(blitzRes.autoMoved).toBe(true);
    expect(blitzRes.result.state.finished).toBe(false);
    expect(blitzRes.result.state.currentTurn).toBe('black');

    // #47 Turn Reversal in 3p reverses turnOrder
    const base3 = createInitialGameState(
      makeSettings({ mode: '3p', turnDirection: 'cw' }),
      1000
    );
    expect(base3.turnOrder).toEqual(['white', 'black', 'red']);
    const rev3 = applyCardEffectById(base3, 'white', 47, 'rv1', 2000).state;
    expect(rev3.turnOrder).toEqual(['white', 'red', 'black']);

    // #48 Double Step: White keeps turn after 1st quiet move, hands off after 2nd
    const dsState = applyCardEffectById(base, 'white', 48, 'ds1', 2000).state;
    const ds1 = applyMove(
      dsState,
      'white',
      getLegalMovesForState(dsState, 'white')[0],
      3000
    ).state;
    expect(ds1.currentTurn).toBe('white');
    expect(ds1.cards?.doubleStepBonusRemaining).toBe(1);
    const ds2 = applyMove(
      ds1,
      'white',
      getLegalMovesForState(ds1, 'white')[0],
      4000
    ).state;
    expect(ds2.currentTurn).toBe('black');
    expect(ds2.cards?.doubleStepBonusRemaining).toBe(0);

    // #50 Reinforcement: respawns 1 man on baseline for player with < 12 pieces
    const sparseBoard: Record<number, Piece> = {
      [c3]: { id: 'w0', owner: 'white', king: false },
      [h8]: { id: 'b0', owner: 'black', king: false },
    };
    const rfRes = applyCardEffectById(
      { ...base, board: sparseBoard },
      'white',
      50,
      'rf1',
      2000,
      () => 0
    ).state;
    const counts = countPiecesByColor(rfRes.board);
    expect(counts.white).toBe(2);
    expect(counts.black).toBe(2);
  });

  it('implements #52 Meteor Strike, #53 Tsunami, #55 Ultra All Kings (10s), #56 Mega Tsunami chaotic shuffle, and silent grantDisasterCard', () => {
    const base = createInitialGameState(makeSettings({ mode: '2p' }), 1000);

    // Silent grantDisasterCard adds exact card with zero lastActivation
    const granted = grantDisasterCard(base, 'white', 55);
    expect(granted.cards?.hands.white.length).toBe(1);
    expect(granted.cards?.hands.white[0].cardId).toBe(55);
    expect(granted.cards?.lastActivation).toBeNull();

    // #52 Meteor Strike destroys 2 pieces immediately and stores impactCells
    const m52 = applyCardEffectById(base, 'white', 52, 'm52', 5000, () => 0.1).state;
    expect(Object.keys(m52.board).length).toBe(22);
    const eff52 = m52.cards?.activeVisual.find((v) => v.cardId === 52);
    expect(eff52?.impactCells?.length).toBe(2);

    // #55 Ultra Chaos: All Kings gives a simple man real flying-king moves for 10s, expiring right after!
    const a1 = findCellId('2p', 0, 0, 0);
    const h8 = findCellId('2p', 0, 7, 7);
    const oneManBoard: Record<number, Piece> = {
      [a1]: { id: 'w0', owner: 'white', king: false },
    };
    const akState = applyCardEffectById(
      { ...base, board: oneManBoard },
      'white',
      55,
      'ak1',
      10_000
    ).state;
    // At t = 15_000 (within 10s), man flies all the way from a1 to h8 like a real king!
    const kingMoves = getLegalMovesForState(akState, 'white', 15_000);
    expect(kingMoves.some((m) => m.to === h8)).toBe(true);
    // At t = 21_000 (after 10s), man is back to a normal 1-step man!
    const normalMoves = getLegalMovesForState(akState, 'white', 21_000);
    expect(normalMoves.some((m) => m.to === h8)).toBe(false);
    expect(normalMoves.length).toBe(1);

    // #56 Mega Tsunami shuffles all 24 pieces chaotically so immediate captures exist across the board!
    const megaRes = applyCardEffectById(base, 'white', 56, 'mg1', 5000, () => 0.25).state;
    expect(Object.keys(megaRes.board).length).toBe(24);
    const wCaps = getLegalMovesForState(megaRes, 'white', 5000).filter(
      (m) => m.captures.length > 0
    );
    const bCaps = getLegalMovesForState(megaRes, 'black', 5000).filter(
      (m) => m.captures.length > 0
    );
    expect(wCaps.length + bCaps.length).toBeGreaterThan(0);
  });
});

describe('Synchronized Infinitode 2 Background Music Catalog', () => {
  it('contains tracks #4..#48 (45 tracks), respects host queue, and syncs exact track + second across clients', () => {
    expect(MUSIC_CATALOG.length).toBe(45);
    expect(MUSIC_CATALOG[0].playlistPos).toBe(4);
    expect(MUSIC_CATALOG[MUSIC_CATALOG.length - 1].playlistPos).toBe(48);
    expect(MUSIC_CATALOG.some((t) => t.title.includes('4mat - chip shop'))).toBe(true);

    const order = buildSyncedPlaylistOrder([8, 2], () => 0.5);
    expect(order[0]).toBe(8);
    expect(order[1]).toBe(2);
    expect(order.length).toBe(45);

    // Track #8 (chip shop) is 142s long: at +50s -> track 8 at 50s; at +150s -> track 2 at 8s!
    const posA = resolveSyncedTrack(100_000, order, 150_000);
    expect(posA.track.num).toBe(8);
    expect(posA.offsetSec).toBeCloseTo(50, 2);

    const posB = resolveSyncedTrack(100_000, order, 250_000);
    expect(posB.track.num).toBe(2);
    expect(posB.offsetSec).toBeCloseTo(8, 2);
  });
});
