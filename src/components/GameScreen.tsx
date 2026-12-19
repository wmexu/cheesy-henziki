'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  countPiecesByColor,
  extractCardModifiers,
  getBoardGraph,
  getCenterCellIds,
  getDisasterCardDef,
  getLegalMovesForState,
  isPromotionCell,
  type ChatMessage,
  type GameEndReason,
  type GameState,
  type Move,
  type Piece,
  type PlayerColor,
  type RoomPlayer,
  type RoomRecord,
} from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { interpolate } from '@/i18n/translations';
import { playCaptureSound, playMoveSound } from '@/lib/audio';
import { Board2P } from './Board2P';
import { Board3P } from './Board3P';
import type {
  BoardEffectOverlays,
  MeteorStrikeOverlay,
  TsunamiBoardState,
} from './boardEffectsTypes';
import { BoardVisualWrapper } from './BoardVisualWrapper';
import { CardActivationBanner } from './CardActivationBanner';
import { CardIcon } from './CardIcon';
import { CardsWikiModal } from './CardsWikiModal';
import { ChatPanel } from './ChatPanel';
import { DisasterCardsTray } from './DisasterCardsTray';
import { Icon } from './Icon';
import { PlayerCard } from './PlayerCard';
import { SyncedMusicPlayer } from './SyncedMusicPlayer';

interface GameScreenProps {
  room: RoomRecord;
  state: GameState;
  messages: ChatMessage[];
  playerId: string;
  onlineIds: Set<string>;
  serverClockOffsetMs: number;
  onMove: (move: Move) => void;
  onPlayCard: (instanceId: string) => Promise<void>;
  onSecretGrantCard: (cardId: number) => Promise<void>;
  onGameAction: (
    type:
      | 'resign'
      | 'offer_draw'
      | 'accept_draw'
      | 'decline_draw'
      | 'claim_timeout'
      | 'claim_blitz'
  ) => Promise<void>;
  onRematch: () => Promise<void>;
  onSendChat: (body: string) => Promise<void>;
}

interface PendingSelection {
  originCellId: number;
  steps: number[];
  capturedSoFar: number[];
  candidates: Move[];
}

function getBaseRotation(mode: '2p' | '3p', color: PlayerColor | undefined): number {
  if (mode === '2p') {
    return color === 'black' ? 180 : 0;
  }
  if (color === 'black') return -120;
  if (color === 'red') return -240;
  return 0;
}

export function GameScreen({
  room,
  state,
  messages,
  playerId,
  onlineIds,
  serverClockOffsetMs,
  onMove,
  onPlayCard,
  onSecretGrantCard,
  onGameAction,
  onRematch,
  onSendChat,
}: GameScreenProps) {
  const { locale, t } = useI18n();
  const me = room.players.find((p) => p.id === playerId);
  const myColor = me?.color;
  const isEliminated = myColor ? state.eliminatedPlayers.includes(myColor) : false;
  const isActivePlayer = Boolean(
    myColor && state.activePlayers.includes(myColor) && !state.finished
  );
  const isMyTurn = isActivePlayer && state.currentTurn === myColor;
  const cardsEnabled = state.cards?.enabled !== false;

  const [extraRotSteps, setExtraRotSteps] = useState(0);
  const [selection, setSelection] = useState<PendingSelection | null>(null);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [confirmingResign, setConfirmingResign] = useState(false);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [cardsTrayOpen, setCardsTrayOpen] = useState(false);
  const [wikiOpen, setWikiOpen] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [dismissedMirages, setDismissedMirages] = useState<Set<number>>(new Set());
  const [spinExtraDeg, setSpinExtraDeg] = useState(0);
  const [meteorStrikeState, setMeteorStrikeState] = useState<MeteorStrikeOverlay | null>(null);
  const [tsunamiState, setTsunamiState] = useState<TsunamiBoardState | null>(null);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const tsunamiLastPairSoundRef = useRef<{ id: string; pairIdx: number }>({
    id: '',
    pairIdx: -1,
  });

  const timeoutClaimedVersionRef = useRef<number>(-1);
  const blitzClaimedDeadlineRef = useRef<number>(-1);
  const freezeSnapshotRef = useRef<{
    effectId: string;
    board: Record<number, Piece>;
  } | null>(null);

  const serverNowEst = tickNow + serverClockOffsetMs;

  // Compute currently live visual effects
  const activeVisualEffects = useMemo(() => {
    const list = state.cards?.activeVisual ?? [];
    return list.filter((v) => v.expiresAt > serverNowEst);
  }, [state.cards?.activeVisual, serverNowEst]);

  const activeVisualIds = useMemo(
    () => new Set(activeVisualEffects.map((v) => v.cardId)),
    [activeVisualEffects]
  );

  // Reset dismissed mirages when a new Mirage (#6) instance activates
  const mirageEffect = activeVisualEffects.find((v) => v.cardId === 6);
  const mirageInstId = mirageEffect?.instanceId ?? null;
  useEffect(() => {
    setDismissedMirages(new Set());
  }, [mirageInstId]);

  // Card #26 Freeze Frame: capture board snapshot for the 4-second freeze window
  const freezeEffect = activeVisualEffects.find((v) => v.cardId === 26);
  if (freezeEffect) {
    if (
      !freezeSnapshotRef.current ||
      freezeSnapshotRef.current.effectId !== freezeEffect.instanceId
    ) {
      freezeSnapshotRef.current = {
        effectId: freezeEffect.instanceId,
        board: state.board,
      };
    }
  } else if (freezeSnapshotRef.current) {
    freezeSnapshotRef.current = null;
  }

  // Smooth 60fps SVG rotation for #51 Spinner (10s accel/decel), #8 Centrifuge, and #30 Eternal Drift
  const spinnerEff = activeVisualEffects.find((v) => v.cardId === 51);
  const centrifugeEff = activeVisualEffects.find((v) => v.cardId === 8);
  const driftEff = activeVisualEffects.find((v) => v.cardId === 30);
  const spinSource = spinnerEff || centrifugeEff || driftEff;

  useEffect(() => {
    if (!spinSource) {
      setSpinExtraDeg(0);
      return;
    }
    let rafId = 0;
    const step = () => {
      const elapsed = Math.max(0, Date.now() + serverClockOffsetMs - spinSource.startedAt);
      if (spinSource.cardId === 51) {
        // #51 Spinner: 10s smooth physics acceleration to extreme speed + deceleration back to 0°
        const dur = 10_000;
        const p = Math.min(1, elapsed / dur);
        // Integral of sin^2(pi * p) * 2160 deg/s over 10s = 30 full revolutions!
        const angle = 2160 * 10 * (0.5 * p - Math.sin(2 * Math.PI * p) / (4 * Math.PI));
        setSpinExtraDeg(angle % 360);
      } else {
        const periodMs = spinSource.cardId === 8 ? 10_000 : 30_000;
        setSpinExtraDeg(((elapsed % periodMs) / periodMs) * 360);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [spinSource, serverClockOffsetMs]);

  // Smooth 60fps #52 Meteor Strike animation
  const meteorStrikeEff = activeVisualEffects.find((v) => v.cardId === 52);
  useEffect(() => {
    if (!meteorStrikeEff || !meteorStrikeEff.impactCells?.length) {
      setMeteorStrikeState(null);
      return;
    }
    const cells = meteorStrikeEff.impactCells;
    const startedAt = meteorStrikeEff.startedAt;
    let rafId = 0;
    const step = () => {
      const elapsed = Math.max(0, Date.now() + serverClockOffsetMs - startedAt);
      if (elapsed > 3200) {
        setMeteorStrikeState(null);
        return;
      }
      setMeteorStrikeState({ cells, elapsedMs: elapsed });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [meteorStrikeEff, serverClockOffsetMs]);

  // Smooth 60fps #53 Tsunami & #56 Mega Tsunami choreography (3s buildup -> sweep -> 2s empty -> pair drops!)
  const tsunamiEff = activeVisualEffects.find(
    (v) => (v.cardId === 53 || v.cardId === 56) && v.tsunamiBeforeBoard && v.tsunamiAfterBoard
  );
  useEffect(() => {
    if (!tsunamiEff || !tsunamiEff.tsunamiBeforeBoard || !tsunamiEff.tsunamiAfterBoard) {
      setTsunamiState(null);
      return;
    }
    const beforeBoard = tsunamiEff.tsunamiBeforeBoard;
    const afterBoard = tsunamiEff.tsunamiAfterBoard;
    const isMega = tsunamiEff.cardId === 56;
    const startedAt = tsunamiEff.startedAt;
    const instId = tsunamiEff.instanceId;
    const totalPairs = Math.ceil(Object.keys(afterBoard).length / 2);
    const endMs = 8200 + totalPairs * 180 + 400;

    let rafId = 0;
    const step = () => {
      const elapsed = Math.max(0, Date.now() + serverClockOffsetMs - startedAt);
      if (elapsed >= endMs) {
        setTsunamiState(null);
        return;
      }

      let phase: TsunamiBoardState['phase'] = 'buildup';
      let waveFrontNorm = 1.08;
      if (elapsed < 3000) {
        phase = 'buildup';
      } else if (elapsed < 6200) {
        phase = 'sweep';
        const wp = (elapsed - 3000) / 3200;
        waveFrontNorm = 1.08 - wp * 1.28;
      } else if (elapsed < 8200) {
        phase = 'empty';
        waveFrontNorm = -0.25;
      } else {
        phase = 'drop';
        waveFrontNorm = -0.25;
        const landedPairIdx = Math.floor((elapsed - 8200 - 140) / 180);
        if (
          landedPairIdx >= 0 &&
          landedPairIdx < totalPairs &&
          (tsunamiLastPairSoundRef.current.id !== instId ||
            landedPairIdx > tsunamiLastPairSoundRef.current.pairIdx)
        ) {
          tsunamiLastPairSoundRef.current = { id: instId, pairIdx: landedPairIdx };
          playMoveSound();
        }
      }

      setTsunamiState({
        isMega,
        phase,
        waveFrontNorm,
        elapsedMs: elapsed,
        beforeBoard,
        afterBoard,
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [tsunamiEff, serverClockOffsetMs]);

  const isBlindMatch = activeVisualIds.has(29);
  const isBlindClock = activeVisualIds.has(9) || isBlindMatch;
  const isAnonymized = activeVisualIds.has(24);
  const isViewingHistory = viewPly !== null && !isBlindMatch;

  useEffect(() => {
    setSelection(null);
    setConfirmingResign(false);
  }, [room.version, state.currentTurn, state.finished]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelection(null);
        setConfirmingResign(false);
      } else if (e.key === 'ArrowLeft' && !isBlindMatch) {
        setViewPly((prev) => {
          if (state.history.length === 0) return null;
          if (prev === null) return Math.max(0, state.history.length - 1);
          return Math.max(0, prev - 1);
        });
      } else if (e.key === 'ArrowRight' && !isBlindMatch) {
        setViewPly((prev) => {
          if (prev === null) return null;
          if (prev + 1 >= state.history.length) return null;
          return prev + 1;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.history.length, isBlindMatch]);

  // Unified 100ms ticker for clocks, visual effect expiration, and Blitz Rush (#45) 7s deadline
  useEffect(() => {
    const needTick =
      (!state.finished && (Boolean(state.clocksMs) || Boolean(state.cards?.turnDeadlineAt))) ||
      (state.cards?.activeVisual?.length ?? 0) > 0;
    if (!needTick) return;

    const interval = setInterval(() => {
      const now = Date.now();
      setTickNow(now);

      const serverEst = now + serverClockOffsetMs;
      if (!state.finished && state.clocksMs && state.lastMoveAt !== null) {
        const remaining =
          state.clocksMs[state.currentTurn] - Math.max(0, serverEst - state.lastMoveAt);
        if (remaining <= 0 && timeoutClaimedVersionRef.current !== room.version) {
          timeoutClaimedVersionRef.current = room.version;
          onGameAction('claim_timeout').catch(() => {});
        }
      }

      const blitzDeadline = state.cards?.turnDeadlineAt;
      if (
        !state.finished &&
        blitzDeadline &&
        serverEst >= blitzDeadline &&
        blitzClaimedDeadlineRef.current !== blitzDeadline
      ) {
        blitzClaimedDeadlineRef.current = blitzDeadline;
        onGameAction('claim_blitz').catch(() => {});
      }
    }, 100);
    return () => clearInterval(interval);
  }, [
    state.finished,
    state.clocksMs,
    state.lastMoveAt,
    state.currentTurn,
    state.cards?.turnDeadlineAt,
    state.cards?.activeVisual?.length,
    room.version,
    serverClockOffsetMs,
    onGameAction,
  ]);

  const liveClocks = useMemo(() => {
    if (!state.clocksMs) return null;
    const next = { ...state.clocksMs };
    if (!state.finished && state.lastMoveAt !== null) {
      const elapsed = Math.max(0, serverNowEst - state.lastMoveAt);
      next[state.currentTurn] = Math.max(0, next[state.currentTurn] - elapsed);
    }
    return next;
  }, [state.clocksMs, state.finished, state.lastMoveAt, state.currentTurn, serverNowEst]);

  const blitzRemainingSec = useMemo(() => {
    const dl = state.cards?.turnDeadlineAt;
    if (state.finished || !dl) return null;
    return Math.max(0, Math.ceil((dl - serverNowEst) / 1000));
  }, [state.finished, state.cards?.turnDeadlineAt, serverNowEst]);

  const legalMoves = useMemo(() => {
    if (!isMyTurn || isViewingHistory) return [];
    return getLegalMovesForState(state, myColor!, serverNowEst);
  }, [isMyTurn, isViewingHistory, state, myColor, serverNowEst]);

  const hasMandatoryCapture = useMemo(() => {
    if (!isMyTurn || legalMoves.length === 0) return false;
    const mods = extractCardModifiers(state, myColor!, serverNowEst);
    return (
      (state.settings.mandatoryCapture || mods.bloodHarvest) &&
      !mods.truce &&
      legalMoves[0].captures.length > 0
    );
  }, [isMyTurn, state, myColor, legalMoves, serverNowEst]);

  const movableCellIds = useMemo(() => {
    const set = new Set<number>();
    for (const m of legalMoves) set.add(m.from);
    return set;
  }, [legalMoves]);

  const displayedBoard: Record<number, Piece> = useMemo(() => {
    if (isViewingHistory) {
      if (viewPly === 0) return state.initialBoard;
      return state.history[viewPly - 1]?.boardAfter ?? state.board;
    }

    // Card #26 Freeze Frame freezes visible board snapshot for 4s
    const baseBoard = freezeSnapshotRef.current
      ? freezeSnapshotRef.current.board
      : state.board;

    if (!selection || selection.steps.length <= 1) {
      return baseBoard;
    }

    const copy: Record<number, Piece> = { ...baseBoard };
    const originPiece = copy[selection.originCellId];
    if (!originPiece) return baseBoard;

    delete copy[selection.originCellId];
    const currentPos = selection.steps[selection.steps.length - 1];
    const graph = getBoardGraph(state.mode);
    const becameKing =
      originPiece.king ||
      (state.settings.variant !== 'english' &&
        selection.steps.some((cid) =>
          isPromotionCell(state.mode, originPiece.owner as PlayerColor, graph.cells[cid])
        ));

    copy[currentPos] = {
      ...originPiece,
      king: becameKing,
    };
    return copy;
  }, [
    isViewingHistory,
    viewPly,
    state.initialBoard,
    state.history,
    state.board,
    selection,
    state.mode,
    state.settings.variant,
  ]);

  const displayedLastMove: Move | null = useMemo(() => {
    if (isViewingHistory) {
      if (viewPly === 0) return null;
      return state.history[viewPly - 1]?.move ?? null;
    }
    return state.lastMove;
  }, [isViewingHistory, viewPly, state.history, state.lastMove]);

  const selectedCellId = useMemo(() => {
    if (!selection) return null;
    return selection.steps[selection.steps.length - 1];
  }, [selection]);

  const { targetCellIds, captureTargetCellIds } = useMemo(() => {
    const targets = new Set<number>();
    const capTargets = new Set<number>();
    if (!selection) return { targetCellIds: targets, captureTargetCellIds: capTargets };

    const nextStepIdx = selection.steps.length;
    for (const m of selection.candidates) {
      const nextCell = m.path[nextStepIdx];
      if (nextCell !== undefined) {
        targets.add(nextCell);
        if (m.captures.length > 0) capTargets.add(nextCell);
      }
    }
    return { targetCellIds: targets, captureTargetCellIds: capTargets };
  }, [selection]);

  const pendingCapturedIds = useMemo(
    () => new Set<number>(selection?.capturedSoFar ?? []),
    [selection]
  );

  // Build unified physical + SVG visual overlays for Board2P / Board3P
  const boardEffects: BoardEffectOverlays = useMemo(() => {
    const physical = state.cards?.activePhysical ?? [];
    const sinkholes = new Set<number>();
    const meteorCells = new Set<number>();
    const portalCells = new Set<number>();
    const mineCells = new Set<number>();
    const frozenPieceIds = new Set<string>();
    const armoredPieceIds = new Set<string>();
    const tempCrownPieceIds = new Set<string>();
    let centerZoneKind: 'vortex' | 'quarantine' | null = null;

    for (const eff of physical) {
      if (eff.cardId === 31) eff.cells?.forEach((c) => sinkholes.add(c));
      if (eff.cardId === 32 && !eff.triggered) eff.cells?.forEach((c) => meteorCells.add(c));
      if (eff.cardId === 33) eff.pieceIds?.forEach((id) => frozenPieceIds.add(id));
      if (eff.cardId === 38) eff.pieceIds?.forEach((id) => tempCrownPieceIds.add(id));
      if (eff.cardId === 40 && !centerZoneKind) centerZoneKind = 'vortex';
      if (eff.cardId === 41) centerZoneKind = 'quarantine';
      if (eff.cardId === 44) eff.cells?.forEach((c) => portalCells.add(c));
      if (eff.cardId === 46) eff.cells?.forEach((c) => mineCells.add(c));
      if (eff.cardId === 49) eff.pieceIds?.forEach((id) => armoredPieceIds.add(id));
    }

    const centerZoneCells = new Set<number>(
      centerZoneKind ? getCenterCellIds(state.mode) : []
    );

    const miragePieces = (mirageEffect?.miragePieces ?? []).filter(
      (mp) => !dismissedMirages.has(mp.cellId)
    );

    return {
      sinkholes,
      meteorCells,
      portalCells,
      mineCells,
      centerZoneCells,
      centerZoneKind,
      frozenPieceIds,
      armoredPieceIds,
      tempCrownPieceIds,
      miragePieces,
      onDismissMirage: (cid: number) =>
        setDismissedMirages((prev) => new Set([...prev, cid])),
      doubleVision: activeVisualIds.has(10),
      camouflage: activeVisualIds.has(12),
      falseCrowns: activeVisualIds.has(17),
      allKings: activeVisualIds.has(55),
      blindMatch: isBlindMatch,
      gridShift: activeVisualIds.has(25),
      colorSwap: activeVisualIds.has(27),
      hideLastMove: activeVisualIds.has(13),
      meteorStrike: meteorStrikeState,
      tsunami: tsunamiState,
    };
  }, [
    state.cards?.activePhysical,
    state.mode,
    mirageEffect,
    dismissedMirages,
    activeVisualIds,
    isBlindMatch,
    meteorStrikeState,
    tsunamiState,
  ]);

  const handleCellClick = useCallback(
    (cellId: number) => {
      if (!isMyTurn || isViewingHistory) return;

      if (selection && targetCellIds.has(cellId)) {
        const nextStepIdx = selection.steps.length;
        const matching = selection.candidates.filter(
          (m) => m.path[nextStepIdx] === cellId
        );

        const completed = matching.find((m) => m.path.length === nextStepIdx + 1);
        if (completed && matching.length === 1) {
          setSelection(null);
          onMove(completed);
          return;
        }

        if (matching.length > 0) {
          const capPieceId = matching[0].captures[nextStepIdx - 1];
          const nextCaptured =
            capPieceId !== undefined
              ? [...selection.capturedSoFar, capPieceId]
              : selection.capturedSoFar;
          playCaptureSound();
          setSelection({
            originCellId: selection.originCellId,
            steps: [...selection.steps, cellId],
            capturedSoFar: nextCaptured,
            candidates: matching,
          });
          return;
        }
      }

      if (movableCellIds.has(cellId)) {
        if (selection && selection.originCellId === cellId && selection.steps.length === 1) {
          setSelection(null);
          return;
        }
        const candidates = legalMoves.filter((m) => m.from === cellId);
        setSelection({
          originCellId: cellId,
          steps: [cellId],
          capturedSoFar: [],
          candidates,
        });
        return;
      }

      setSelection(null);
    },
    [isMyTurn, isViewingHistory, selection, targetCellIds, movableCellIds, legalMoves, onMove]
  );

  const upsideDownDeg = activeVisualIds.has(7) ? 180 : 0;
  const rotationDeg =
    getBaseRotation(state.mode, myColor) +
    extraRotSteps * (state.mode === '3p' ? 120 : 180) +
    upsideDownDeg +
    spinExtraDeg;

  // Approximate selected piece normalized position for #28 Polar Night dual spotlight
  const selectedNormalizedPos = useMemo(() => {
    if (selectedCellId === null) return null;
    const graph = getBoardGraph(state.mode);
    const cell = graph.cells[selectedCellId];
    if (!cell) return null;
    const rad = (((rotationDeg % 360) + 360) % 360) * (Math.PI / 180);
    if (state.mode === '2p') {
      const dx = cell.center.x - 400;
      const dy = cell.center.y - 400;
      const rx = dx * Math.cos(rad) - dy * Math.sin(rad) + 400;
      const ry = dx * Math.sin(rad) + dy * Math.cos(rad) + 400;
      return { xPct: ((rx + 28) / 856) * 100, yPct: ((ry + 28) / 856) * 100 };
    }
    const rx = cell.center.x * Math.cos(rad) - cell.center.y * Math.sin(rad);
    const ry = cell.center.x * Math.sin(rad) + cell.center.y * Math.cos(rad);
    return { xPct: ((rx + 226) / 452) * 100, yPct: ((ry + 212) / 424) * 100 };
  }, [selectedCellId, state.mode, rotationDeg]);

  const pieceCounts = useMemo(
    () => countPiecesByColor(displayedBoard),
    [displayedBoard]
  );

  const orderedPlayers: RoomPlayer[] = useMemo(() => {
    const byColor = new Map(room.players.map((p) => [p.color, p]));
    const inOrder = state.turnOrder
      .map((c) => byColor.get(c))
      .filter((p): p is RoomPlayer => Boolean(p));
    if (!myColor) return inOrder;
    const others = inOrder.filter((p) => p.color !== myColor);
    const self = inOrder.find((p) => p.color === myColor);
    return self ? [...others, self] : inOrder;
  }, [room.players, state.turnOrder, myColor]);

  const myHand = myColor ? state.cards?.hands[myColor] ?? [] : [];

  // Compact active effects chips
  const activeChips = useMemo(() => {
    const activePhysical = state.cards?.activePhysical ?? [];
    const chips: Array<{ key: string; cardId: number; badge: string }> = [];
    for (const v of activeVisualEffects) {
      const remSec = Math.max(1, Math.ceil((v.expiresAt - serverNowEst) / 1000));
      chips.push({ key: `v_${v.instanceId}`, cardId: v.cardId, badge: `${remSec}s` });
    }
    for (const p of activePhysical) {
      const remRounds = Math.max(1, p.expiresAtRound - (state.cards?.completedRounds ?? 0));
      chips.push({
        key: `p_${p.instanceId}`,
        cardId: p.cardId,
        badge: `${remRounds}${locale === 'ru' ? ' кр' : ' rd'}`,
      });
    }
    return chips;
  }, [activeVisualEffects, state.cards?.activePhysical, serverNowEst, state.cards?.completedRounds, locale]);

  const currentTurnPlayer = room.players.find((p) => p.color === state.currentTurn);
  const drawOfferPlayer = state.drawOffer
    ? room.players.find((p) => p.color === state.drawOffer!.offeredBy)
    : null;
  const iAlreadyAcceptedDraw = Boolean(
    myColor && state.drawOffer?.acceptedBy.includes(myColor)
  );
  const showIncomingDrawBanner = Boolean(
    isActivePlayer && state.drawOffer && !iAlreadyAcceptedDraw
  );

  const endReasonText = (reason: GameEndReason | null): string => {
    switch (reason) {
      case 'elimination':
        return t.reasonElimination;
      case 'no_moves':
        return t.reasonNoMoves;
      case 'resign':
        return t.reasonResign;
      case 'timeout':
        return t.reasonTimeout;
      case 'draw_agreement':
        return t.reasonDrawAgreement;
      case 'draw_rule':
        return t.reasonDrawRule;
      case 'giveaway_win':
        return t.reasonGiveawayWin;
      case 'first_eliminated_count':
        return t.reasonFirstEliminatedCount;
      default:
        return '';
    }
  };

  const winnerPlayer = state.winner
    ? room.players.find((p) => p.color === state.winner)
    : null;

  const canGoPrev =
    !isBlindMatch && state.history.length > 0 && (viewPly === null || viewPly > 0);
  const canGoNext = !isBlindMatch && viewPly !== null;

  const handlePrev = () => {
    if (!canGoPrev) return;
    if (viewPly === null) setViewPly(Math.max(0, state.history.length - 1));
    else setViewPly(Math.max(0, viewPly - 1));
  };

  const handleNext = () => {
    if (!canGoNext) return;
    if (viewPly + 1 >= state.history.length) setViewPly(null);
    else setViewPly(viewPly + 1);
  };

  const handleResignClick = async () => {
    if (!isActivePlayer) return;
    if (!confirmingResign) {
      setConfirmingResign(true);
      return;
    }
    setConfirmingResign(false);
    await onGameAction('resign');
  };

  const handleDrawClick = async () => {
    if (!isActivePlayer) return;
    if (state.drawOffer && !iAlreadyAcceptedDraw) {
      await onGameAction('accept_draw');
    } else if (!state.drawOffer) {
      await onGameAction('offer_draw');
    }
  };

  const handleRematchClick = async () => {
    if (rematchBusy) return;
    setRematchBusy(true);
    try {
      await onRematch();
    } finally {
      setRematchBusy(false);
    }
  };

  const handlePlayCard = async (instanceId: string) => {
    if (cardBusy || !isActivePlayer) return;
    setCardBusy(true);
    try {
      await onPlayCard(instanceId);
      setCardsTrayOpen(false);
    } finally {
      setCardBusy(false);
    }
  };

  return (
    <div className="relative w-full min-h-[calc(100vh-44px)] lg:h-[calc(100vh-44px)] lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_212px_280px] gap-3 p-3 bg-[#262421]">
      {/* Subtle breathing green edge vignette across the entire area except navbar & right chat */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 bottom-0 right-0 lg:right-[292px] z-10 transition-opacity duration-300 ${
          isMyTurn && !state.finished && !isViewingHistory
            ? 'opacity-100'
            : 'opacity-0'
        }`}
      >
        <div className="absolute inset-0 turn-vignette" />
      </div>

      {/* Left / Center Zone: Board + floating music + card banners + UNO hand + controls */}
      <div className="relative flex flex-col items-center justify-between min-h-0 gap-2">
        {/* Board play zone */}
        <div className="flex-1 w-full min-h-[320px] lg:min-h-0 flex items-center justify-center relative">
          {/* Synchronized Background Music (Infinitode 2 tracks 4-48) */}
          <SyncedMusicPlayer
            music={state.music}
            serverClockOffsetMs={serverClockOffsetMs}
          />

          {/* Card Activation Notification + Real Freesound SFX */}
          <CardActivationBanner
            notice={state.cards?.lastActivation ?? null}
            players={room.players}
            anonymized={isAnonymized}
          />

          {/* Active Disaster Effects compact chips (top-right of play area) */}
          {activeChips.length > 0 && (
            <div className="absolute top-2 right-2 z-20 flex flex-col items-end gap-1 pointer-events-none">
              {activeChips.slice(0, 5).map((chip) => {
                const def = getDisasterCardDef(chip.cardId);
                if (!def) return null;
                return (
                  <div
                    key={chip.key}
                    className="px-2 py-1 bg-[#312E2B]/95 border rounded-[2px] flex items-center gap-1.5 text-[11px]"
                    style={{ borderColor: `${def.accentColor}99` }}
                  >
                    <CardIcon src={def.iconPath} color={def.accentColor} size={14} />
                    <span className="text-[#E6E3DF] font-medium">
                      {locale === 'ru' ? def.nameRu : def.nameEn}
                    </span>
                    <span className="text-[#9E9A94] tabular-nums">{chip.badge}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Wrapped SVG Board with all visual, rare 5%, ultra-chaos 0.1% & physical effects */}
          <BoardVisualWrapper
            activeVisualIds={activeVisualIds}
            activeVisualEffects={activeVisualEffects}
            selectedNormalizedPos={selectedNormalizedPos}
            tsunami={tsunamiState}
          >
            {state.mode === '3p' ? (
              <Board3P
                board={displayedBoard}
                rotationDeg={rotationDeg}
                selectedCellId={selectedCellId}
                targetCellIds={targetCellIds}
                captureTargetCellIds={captureTargetCellIds}
                movableCellIds={movableCellIds}
                pendingCapturedIds={pendingCapturedIds}
                lastMove={displayedLastMove}
                showHints={state.settings.showHints}
                interactive={isMyTurn && !isViewingHistory}
                effects={boardEffects}
                onCellClick={handleCellClick}
              />
            ) : (
              <Board2P
                board={displayedBoard}
                rotationDeg={rotationDeg}
                selectedCellId={selectedCellId}
                targetCellIds={targetCellIds}
                captureTargetCellIds={captureTargetCellIds}
                movableCellIds={movableCellIds}
                pendingCapturedIds={pendingCapturedIds}
                lastMove={displayedLastMove}
                showHints={state.settings.showHints}
                interactive={isMyTurn && !isViewingHistory}
                effects={boardEffects}
                onCellClick={handleCellClick}
              />
            )}
          </BoardVisualWrapper>

          {/* UNO-Style Cards Hand Tray sliding up from bottom */}
          {cardsEnabled && (
            <DisasterCardsTray
              open={cardsTrayOpen}
              hand={myHand}
              completedRounds={state.cards?.completedRounds ?? 0}
              canPlay={isActivePlayer}
              busy={cardBusy}
              onPlayCard={(id) => void handlePlayCard(id)}
              onOpenWiki={() => setWikiOpen(true)}
              onClose={() => setCardsTrayOpen(false)}
            />
          )}

          {/* Game Over modal */}
          {state.finished && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-4 z-30">
              <div className="w-full max-w-[360px] bg-[#312E2B] border border-[#45423E] rounded-[3px] p-5">
                <div className="flex items-center gap-2 mb-1">
                  <Icon name="trophy" size={20} className="text-[#C99A3B]" />
                  <h2 className="text-[16px] font-semibold text-[#E6E3DF]">
                    {t.gameOverTitle}
                  </h2>
                </div>

                <div className="py-3 my-2 border-y border-[#45423E]">
                  <div className="text-[12px] text-[#9E9A94] mb-0.5">
                    {state.winner ? t.winnerLabel : t.drawResult}
                  </div>
                  <div className="text-[20px] font-bold text-[#E6E3DF]">
                    {winnerPlayer ? winnerPlayer.displayName : t.drawResult}
                  </div>
                  <div className="text-[13px] text-[#C99A3B] mt-1">
                    {endReasonText(state.endReason)}
                  </div>
                </div>

                <div className="space-y-1.5 mb-4">
                  {orderedPlayers.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-[13px] bg-[#2B2926] border border-[#45423E] px-2.5 py-1.5 rounded-[2px]"
                    >
                      <span className="text-[#E6E3DF] font-medium truncate">
                        {p.displayName}
                      </span>
                      <div className="flex items-center gap-3 text-[12px] text-[#9E9A94] tabular-nums shrink-0">
                        <span>
                          {t.capturesStat}:{' '}
                          <strong className="text-[#E6E3DF]">
                            {state.capturedBy[p.color] ?? 0}
                          </strong>
                        </span>
                        <span>
                          {t.piecesLeftStat}:{' '}
                          <strong className="text-[#E6E3DF]">
                            {pieceCounts[p.color] ?? 0}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {me && (
                    <button
                      type="button"
                      disabled={rematchBusy}
                      onClick={handleRematchClick}
                      className="flex-1 h-9 px-3 text-[13px] font-semibold bg-[#629924] hover:bg-[#6EA82A] disabled:opacity-50 text-white rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Icon name="replay" size={16} />
                      <span>{t.rematch}</span>
                    </button>
                  )}
                  <Link
                    href="/"
                    className="flex-1 h-9 px-3 text-[13px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] rounded-[2px] flex items-center justify-center gap-1.5"
                  >
                    <Icon name="home" size={16} />
                    <span>{t.toHome}</span>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Status strip + draughts.io compact bottom deck */}
        <div className="w-full max-w-[560px] shrink-0 space-y-1.5">
          <div className="min-h-[34px] px-3 py-1.5 bg-[#2B2926] border border-[#45423E] rounded-[2px] flex flex-wrap items-center justify-between gap-2 text-[12px]">
            {showIncomingDrawBanner ? (
              <>
                <span className="text-[#C99A3B] font-medium">
                  {interpolate(t.drawOfferBanner, {
                    name: isAnonymized
                      ? '???'
                      : drawOfferPlayer?.displayName ?? state.drawOffer!.offeredBy,
                  })}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onGameAction('accept_draw')}
                    className="h-6 px-2.5 bg-[#629924] hover:bg-[#6EA82A] text-white rounded-[2px] font-medium cursor-pointer"
                  >
                    {t.acceptDraw}
                  </button>
                  <button
                    type="button"
                    onClick={() => onGameAction('decline_draw')}
                    className="h-6 px-2.5 bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] rounded-[2px] font-medium cursor-pointer"
                  >
                    {t.declineDraw}
                  </button>
                </div>
              </>
            ) : isViewingHistory ? (
              <>
                <span className="text-[#C99A3B] tabular-nums">
                  {interpolate(t.viewingHistory, {
                    ply: viewPly,
                    total: state.history.length,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => setViewPly(null)}
                  className="h-6 px-2.5 bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] rounded-[2px] font-medium cursor-pointer"
                >
                  {t.returnToLive}
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {!me ? (
                    <span className="text-[#9E9A94]">{t.spectatingBadge}</span>
                  ) : isEliminated ? (
                    <span className="text-[#C99A3B]">{t.eliminatedBadge}</span>
                  ) : isMyTurn ? (
                    <span className="text-[#629924] font-semibold">{t.yourTurn}</span>
                  ) : (
                    <span className="text-[#E6E3DF]">
                      {interpolate(t.turnOf, {
                        name: isAnonymized
                          ? '???'
                          : currentTurnPlayer?.displayName ?? state.currentTurn,
                      })}
                    </span>
                  )}

                  {hasMandatoryCapture && (
                    <span className="px-1.5 py-0.5 text-[11px] bg-[#C99A3B]/20 text-[#C99A3B] border border-[#C99A3B]/40 rounded-[2px]">
                      {t.mustCapture}
                    </span>
                  )}

                  {isMyTurn && (state.cards?.doubleStepBonusRemaining ?? 0) > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] bg-[#629924]/25 text-[#A5DB6B] border border-[#629924]/50 rounded-[2px]">
                      {t.cardsDoubleStepNotice}
                    </span>
                  )}

                  {blitzRemainingSec !== null && (
                    <span className="px-1.5 py-0.5 text-[11px] font-semibold tabular-nums bg-[#A83B3B]/30 text-[#E6A3A3] border border-[#A83B3B] rounded-[2px] inline-flex items-center gap-1">
                      <Icon name="bolt" size={12} />
                      {interpolate(t.cardsBlitzNotice, { sec: blitzRemainingSec })}
                    </span>
                  )}
                </div>

                {state.drawOffer && iAlreadyAcceptedDraw && (
                  <span className="text-[#C99A3B] text-[11px]">
                    {t.drawOfferPending}
                  </span>
                )}

                {state.history.length > 0 && !state.drawOffer && !isBlindMatch && (
                  <span className="text-[#9E9A94] tabular-nums">
                    #{state.history.length} ·{' '}
                    {state.history[state.history.length - 1].notation}
                  </span>
                )}
              </>
            )}
          </div>

          {/* Action bar (includes Cards button when disaster cards are enabled) */}
          <div
            className={`grid bg-[#312E2B] border border-[#45423E] rounded-[2px] divide-x divide-[#45423E] ${
              cardsEnabled ? 'grid-cols-6' : 'grid-cols-5'
            }`}
          >
            {cardsEnabled && (
              <button
                type="button"
                onClick={() => setCardsTrayOpen((v) => !v)}
                className={`relative py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  cardsTrayOpen
                    ? 'bg-[#629924] text-white'
                    : 'text-[#E6E3DF] hover:bg-[#3C3935]'
                }`}
              >
                <div className="relative">
                  <Icon name="style" size={18} />
                  {myHand.length > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-[2px] bg-[#C99A3B] text-[#262421] text-[10px] font-bold tabular-nums flex items-center justify-center">
                      {myHand.length}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] ${
                    cardsTrayOpen ? 'text-white font-medium' : 'text-[#9E9A94]'
                  }`}
                >
                  {t.cardsButton}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={!canGoPrev}
              onClick={handlePrev}
              className="py-2 flex flex-col items-center justify-center gap-0.5 text-[#E6E3DF] hover:bg-[#3C3935] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default"
            >
              <Icon name="chevron_left" size={18} />
              <span className="text-[11px] text-[#9E9A94]">{t.actionPrev}</span>
            </button>

            <button
              type="button"
              disabled={!canGoNext}
              onClick={handleNext}
              className="py-2 flex flex-col items-center justify-center gap-0.5 text-[#E6E3DF] hover:bg-[#3C3935] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default"
            >
              <Icon name="chevron_right" size={18} />
              <span className="text-[11px] text-[#9E9A94]">{t.actionNext}</span>
            </button>

            <button
              type="button"
              disabled={!isActivePlayer || iAlreadyAcceptedDraw}
              onClick={handleDrawClick}
              className="py-2 flex flex-col items-center justify-center gap-0.5 text-[#E6E3DF] hover:bg-[#3C3935] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default"
            >
              <Icon name="handshake" size={18} />
              <span className="text-[11px] text-[#9E9A94]">{t.actionDraw}</span>
            </button>

            <button
              type="button"
              disabled={!isActivePlayer}
              onClick={handleResignClick}
              className={`py-2 flex flex-col items-center justify-center gap-0.5 disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default ${
                confirmingResign
                  ? 'bg-[#A83B3B] text-white'
                  : 'text-[#E6E3DF] hover:bg-[#3C3935]'
              }`}
            >
              <Icon name="flag" size={18} />
              <span
                className={`text-[11px] ${
                  confirmingResign ? 'text-white font-semibold' : 'text-[#9E9A94]'
                }`}
              >
                {confirmingResign ? t.confirmResign : t.actionResign}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setExtraRotSteps((s) => s + 1)}
              className="py-2 flex flex-col items-center justify-center gap-0.5 text-[#E6E3DF] hover:bg-[#3C3935] cursor-pointer"
            >
              <Icon name="screen_rotation" size={18} />
              <span className="text-[11px] text-[#9E9A94]">{t.actionFlip}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Middle narrow column: Player cards */}
      <div className="flex flex-col justify-between gap-2.5 min-h-0">
        <div className="space-y-2.5">
          {orderedPlayers
            .filter((p) => p.color !== myColor)
            .map((player) => (
              <PlayerCard
                key={player.id}
                player={player}
                pieceCount={pieceCounts[player.color] ?? 0}
                clockMs={liveClocks ? liveClocks[player.color] : null}
                isActiveTurn={!state.finished && state.currentTurn === player.color}
                isEliminated={state.eliminatedPlayers.includes(player.color)}
                isSelf={false}
                isOnline={onlineIds.has(player.id)}
                blindClock={isBlindClock}
                anonymized={isAnonymized}
              />
            ))}
        </div>

        {me && (
          <PlayerCard
            player={me}
            pieceCount={pieceCounts[me.color] ?? 0}
            clockMs={liveClocks ? liveClocks[me.color] : null}
            isActiveTurn={!state.finished && state.currentTurn === me.color}
            isEliminated={state.eliminatedPlayers.includes(me.color)}
            isSelf={true}
            isOnline={true}
            blindClock={isBlindClock}
            anonymized={isAnonymized}
          />
        )}
      </div>

      {/* Right column: Chat with Images, Drag-and-Drop, Live GIFs & Lightbox */}
      <ChatPanel
        messages={messages}
        disabled={!state.settings.chatEnabled}
        anonymized={isAnonymized}
        onSend={onSendChat}
        className="h-[340px] lg:h-full"
      />

      {/* Minimalistic 56-Card Wiki Modal (secretly clickable to grant cards ONLY for wmexu1) */}
      <CardsWikiModal
        open={wikiOpen}
        onClose={() => setWikiOpen(false)}
        onSecretGrant={
          me?.displayName.trim().toLowerCase() === 'wmexu1'
            ? (cardId) => void onSecretGrantCard(cardId)
            : undefined
        }
      />
    </div>
  );
}
