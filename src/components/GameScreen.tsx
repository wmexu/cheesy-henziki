'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  countPiecesByColor,
  getBoardGraph,
  getLegalMoves,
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
import { playCaptureSound } from '@/lib/audio';
import { Board2P } from './Board2P';
import { Board3P } from './Board3P';
import { ChatPanel } from './ChatPanel';
import { Icon } from './Icon';
import { PlayerCard } from './PlayerCard';

interface GameScreenProps {
  room: RoomRecord;
  state: GameState;
  messages: ChatMessage[];
  playerId: string;
  onlineIds: Set<string>;
  serverClockOffsetMs: number;
  onMove: (move: Move) => void;
  onGameAction: (
    type: 'resign' | 'offer_draw' | 'accept_draw' | 'decline_draw' | 'claim_timeout'
  ) => Promise<void>;
  onRematch: () => Promise<void>;
  onSendChat: (body: string) => Promise<void>;
}

interface PendingSelection {
  originCellId: number;
  steps: number[]; // [from, ...hopsSoFar]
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
  onGameAction,
  onRematch,
  onSendChat,
}: GameScreenProps) {
  const { t } = useI18n();
  const me = room.players.find((p) => p.id === playerId);
  const myColor = me?.color;
  const isEliminated = myColor ? state.eliminatedPlayers.includes(myColor) : false;
  const isActivePlayer = Boolean(
    myColor && state.activePlayers.includes(myColor) && !state.finished
  );
  const isMyTurn = isActivePlayer && state.currentTurn === myColor;

  const [extraRotSteps, setExtraRotSteps] = useState(0);
  const [selection, setSelection] = useState<PendingSelection | null>(null);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [confirmingResign, setConfirmingResign] = useState(false);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const timeoutClaimedVersionRef = useRef<number>(-1);

  const isViewingHistory = viewPly !== null;

  // Reset partial selection whenever board version / turn changes
  useEffect(() => {
    setSelection(null);
    setConfirmingResign(false);
  }, [room.version, state.currentTurn, state.finished]);

  // Escape cancels uncommitted selection
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelection(null);
        setConfirmingResign(false);
      } else if (e.key === 'ArrowLeft') {
        setViewPly((prev) => {
          if (state.history.length === 0) return null;
          if (prev === null) return Math.max(0, state.history.length - 1);
          return Math.max(0, prev - 1);
        });
      } else if (e.key === 'ArrowRight') {
        setViewPly((prev) => {
          if (prev === null) return null;
          if (prev + 1 >= state.history.length) return null;
          return prev + 1;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.history.length]);

  // Smooth clock ticker (100ms) + authoritative timeout claim when clock hits 0
  useEffect(() => {
    if (state.finished || !state.clocksMs || state.lastMoveAt === null) return;
    const interval = setInterval(() => {
      const now = Date.now();
      setTickNow(now);

      const serverEst = now + serverClockOffsetMs;
      const remaining =
        state.clocksMs![state.currentTurn] - Math.max(0, serverEst - state.lastMoveAt!);
      if (remaining <= 0 && timeoutClaimedVersionRef.current !== room.version) {
        timeoutClaimedVersionRef.current = room.version;
        onGameAction('claim_timeout').catch(() => {});
      }
    }, 100);
    return () => clearInterval(interval);
  }, [state.finished, state.clocksMs, state.lastMoveAt, state.currentTurn, room.version, serverClockOffsetMs, onGameAction]);

  const liveClocks = useMemo(() => {
    if (!state.clocksMs) return null;
    const next = { ...state.clocksMs };
    if (!state.finished && state.lastMoveAt !== null) {
      const serverEst = tickNow + serverClockOffsetMs;
      const elapsed = Math.max(0, serverEst - state.lastMoveAt);
      next[state.currentTurn] = Math.max(0, next[state.currentTurn] - elapsed);
    }
    return next;
  }, [state.clocksMs, state.finished, state.lastMoveAt, state.currentTurn, tickNow, serverClockOffsetMs]);

  const legalMoves = useMemo(() => {
    if (!isMyTurn || isViewingHistory) return [];
    return getLegalMoves(state.mode, state.board, myColor!, state.settings);
  }, [isMyTurn, isViewingHistory, state.mode, state.board, myColor, state.settings]);

  const hasMandatoryCapture = useMemo(
    () =>
      isMyTurn &&
      state.settings.mandatoryCapture &&
      legalMoves.length > 0 &&
      legalMoves[0].captures.length > 0,
    [isMyTurn, state.settings.mandatoryCapture, legalMoves]
  );

  const movableCellIds = useMemo(() => {
    const set = new Set<number>();
    for (const m of legalMoves) {
      set.add(m.from);
    }
    return set;
  }, [legalMoves]);

  // Compute displayed board (supports both history review and in-progress multi-step capture)
  const displayedBoard: Record<number, Piece> = useMemo(() => {
    if (isViewingHistory) {
      if (viewPly === 0) return state.initialBoard;
      return state.history[viewPly - 1]?.boardAfter ?? state.board;
    }

    if (!selection || selection.steps.length <= 1) {
      return state.board;
    }

    // Visually move the piece along the intermediate hops while keeping Turkish-strike captured pieces dimmed
    const copy: Record<number, Piece> = { ...state.board };
    const originPiece = copy[selection.originCellId];
    if (!originPiece) return state.board;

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
  }, [isViewingHistory, viewPly, state.initialBoard, state.history, state.board, selection, state.mode, state.settings.variant]);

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
        if (m.captures.length > 0) {
          capTargets.add(nextCell);
        }
      }
    }
    return { targetCellIds: targets, captureTargetCellIds: capTargets };
  }, [selection]);

  const pendingCapturedIds = useMemo(
    () => new Set<number>(selection?.capturedSoFar ?? []),
    [selection]
  );

  const handleCellClick = useCallback(
    (cellId: number) => {
      if (!isMyTurn || isViewingHistory) return;

      // 1) If a piece is already selected and user clicked a valid next-step target
      if (selection && targetCellIds.has(cellId)) {
        const nextStepIdx = selection.steps.length;
        const matching = selection.candidates.filter(
          (m) => m.path[nextStepIdx] === cellId
        );

        // If exact move completed, commit immediately!
        const completed = matching.find((m) => m.path.length === nextStepIdx + 1);
        if (completed && matching.length === 1) {
          setSelection(null);
          onMove(completed);
          return;
        }

        // Otherwise advance one hop in a multi-capture chain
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

      // 2) If user clicked their own movable piece (and isn't locked mid-hop, or clicks another movable piece to switch)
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

      // 3) Clicking anywhere else cancels current selection
      setSelection(null);
    },
    [isMyTurn, isViewingHistory, selection, targetCellIds, movableCellIds, legalMoves, onMove]
  );

  const rotationDeg =
    getBaseRotation(state.mode, myColor) +
    extraRotSteps * (state.mode === '3p' ? 120 : 180);

  const pieceCounts = useMemo(
    () => countPiecesByColor(displayedBoard),
    [displayedBoard]
  );

  // Order player cards: opponents on top, self at the bottom (draughts.io style)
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
    state.history.length > 0 && (viewPly === null || viewPly > 0);
  const canGoNext = viewPly !== null;

  const handlePrev = () => {
    if (!canGoPrev) return;
    if (viewPly === null) {
      setViewPly(Math.max(0, state.history.length - 1));
    } else {
      setViewPly(Math.max(0, viewPly - 1));
    }
  };

  const handleNext = () => {
    if (!canGoNext) return;
    if (viewPly + 1 >= state.history.length) {
      setViewPly(null);
    } else {
      setViewPly(viewPly + 1);
    }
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

  return (
    <div className="w-full min-h-[calc(100vh-44px)] lg:h-[calc(100vh-44px)] lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_212px_280px] gap-3 p-3 bg-[#262421]">
      {/* Left / Center Zone: Board + compact status & action bar */}
      <div className="relative flex flex-col items-center justify-between min-h-0 gap-2">
        {/* Board container scaled cleanly to available viewport */}
        <div className="flex-1 w-full min-h-[320px] lg:min-h-0 flex items-center justify-center relative">
          <div className="w-full h-full max-w-[min(86vh,760px)] max-h-full aspect-square flex items-center justify-center">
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
                onCellClick={handleCellClick}
              />
            )}
          </div>

          {/* Game Over modal centered over board (flat, zero backdrop-blur) */}
          {state.finished && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-4 z-20">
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

                {/* Per-player capture & piece stats */}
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

        {/* Status strip + draughts.io-style compact bottom control bar */}
        <div className="w-full max-w-[540px] shrink-0 space-y-1.5">
          {/* Status / Draw Offer / History banner */}
          <div className="min-h-[34px] px-3 py-1.5 bg-[#2B2926] border border-[#45423E] rounded-[2px] flex flex-wrap items-center justify-between gap-2 text-[12px]">
            {showIncomingDrawBanner ? (
              <>
                <span className="text-[#C99A3B] font-medium">
                  {interpolate(t.drawOfferBanner, {
                    name: drawOfferPlayer?.displayName ?? state.drawOffer!.offeredBy,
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
                <div className="flex items-center gap-2">
                  {!me ? (
                    <span className="text-[#9E9A94]">{t.spectatingBadge}</span>
                  ) : isEliminated ? (
                    <span className="text-[#C99A3B]">{t.eliminatedBadge}</span>
                  ) : isMyTurn ? (
                    <span className="text-[#629924] font-semibold">{t.yourTurn}</span>
                  ) : (
                    <span className="text-[#E6E3DF]">
                      {interpolate(t.turnOf, {
                        name: currentTurnPlayer?.displayName ?? state.currentTurn,
                      })}
                    </span>
                  )}

                  {hasMandatoryCapture && (
                    <span className="px-1.5 py-0.5 text-[11px] bg-[#C99A3B]/20 text-[#C99A3B] border border-[#C99A3B]/40 rounded-[2px]">
                      {t.mustCapture}
                    </span>
                  )}
                </div>

                {state.drawOffer && iAlreadyAcceptedDraw && (
                  <span className="text-[#C99A3B] text-[11px]">
                    {t.drawOfferPending}
                  </span>
                )}

                {state.history.length > 0 && !state.drawOffer && (
                  <span className="text-[#9E9A94] tabular-nums">
                    #{state.history.length} ·{' '}
                    {state.history[state.history.length - 1].notation}
                  </span>
                )}
              </>
            )}
          </div>

          {/* Action buttons bar (draughts.io flat bottom deck) */}
          <div className="grid grid-cols-5 bg-[#312E2B] border border-[#45423E] rounded-[2px] divide-x divide-[#45423E]">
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

      {/* Middle narrow column: Compact player cards */}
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
              />
            ))}
        </div>

        {/* Self player card anchored at the bottom (matching draughts.io reference) */}
        {me && (
          <PlayerCard
            player={me}
            pieceCount={pieceCounts[me.color] ?? 0}
            clockMs={liveClocks ? liveClocks[me.color] : null}
            isActiveTurn={!state.finished && state.currentTurn === me.color}
            isEliminated={state.eliminatedPlayers.includes(me.color)}
            isSelf={true}
            isOnline={true}
          />
        )}
      </div>

      {/* Right column (~280px): Chat */}
      <ChatPanel
        messages={messages}
        disabled={!state.settings.chatEnabled}
        onSend={onSendChat}
        className="h-[340px] lg:h-full"
      />
    </div>
  );
}
