'use client';

import React, { useMemo } from 'react';
import { get2PGeometry, type Move, type Piece } from '@/engine';
import {
  computeTsunamiPieceTransform,
  mapVisualOwner,
  type BoardEffectOverlays,
} from './boardEffectsTypes';
import { CheckerPiece } from './CheckerPiece';
import { MeteorStrikeSvg } from './MeteorStrikeSvg';

interface Board2PProps {
  board: Record<number, Piece>;
  rotationDeg: number;
  selectedCellId: number | null;
  targetCellIds: Set<number>;
  captureTargetCellIds: Set<number>;
  movableCellIds: Set<number>;
  pendingCapturedIds: Set<number>;
  lastMove: Move | null;
  showHints: boolean;
  interactive: boolean;
  effects?: BoardEffectOverlays;
  onCellClick: (cellId: number) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export function Board2P({
  board,
  rotationDeg,
  selectedCellId,
  targetCellIds,
  captureTargetCellIds,
  movableCellIds,
  pendingCapturedIds,
  lastMove,
  showHints,
  interactive,
  effects,
  onCellClick,
}: Board2PProps) {
  const geom = useMemo(() => get2PGeometry(), []);
  const normRot = ((rotationDeg % 360) + 360) % 360;
  const isFlipped = Math.abs(normRot - 180) < 45;

  const activeBoard = useMemo(() => {
    const ts = effects?.tsunami;
    if (!ts) return board;
    if (ts.phase === 'buildup' || ts.phase === 'sweep') return ts.beforeBoard;
    if (ts.phase === 'empty') return {};
    return ts.afterBoard;
  }, [board, effects?.tsunami]);

  const pieceEntries = useMemo(() => {
    return Object.entries(activeBoard)
      .map(([idStr, piece]) => ({
        cellId: Number(idStr),
        piece,
        cell: geom.darkCells[Number(idStr)],
      }))
      .filter((entry) => Boolean(entry.cell))
      .sort((a, b) => a.cellId - b.cellId);
  }, [activeBoard, geom]);

  const lastMoveCells = useMemo(() => {
    if (!lastMove || effects?.hideLastMove || effects?.blindMatch) return new Set<number>();
    return new Set<number>([lastMove.from, lastMove.to]);
  }, [lastMove, effects?.hideLastMove, effects?.blindMatch]);

  const effectiveShowHints = showHints && !effects?.hideLastMove && !effects?.blindMatch;

  return (
    <svg
      viewBox="-28 -28 856 856"
      className="w-full h-full max-w-full max-h-full select-none block"
      role="img"
      aria-label="8x8 Draughts Board"
    >
      <rect
        x={-28}
        y={-28}
        width={856}
        height={856}
        rx={4}
        fill="#5C432D"
        stroke="#3B2A1B"
        strokeWidth={2}
      />
      <rect
        x={-2}
        y={-2}
        width={804}
        height={804}
        fill="none"
        stroke="#3B2A1B"
        strokeWidth={2}
      />

      <g transform={`rotate(${normRot} 400 400)`}>
        {/* Squares layer (shifted by quarter tile during #25 Grid Shift) */}
        <g transform={effects?.gridShift ? 'translate(25, 25)' : undefined}>
          {geom.allCells.map((cell) => {
            const x = cell.col * geom.cellSize;
            const y = (7 - cell.row) * geom.cellSize;
            const isSelected =
              cell.isDark && selectedCellId === cell.id && !effects?.hideLastMove && !effects?.blindMatch;
            const isTarget = cell.isDark && targetCellIds.has(cell.id);
            const isCaptureTarget = cell.isDark && captureTargetCellIds.has(cell.id);
            const isLastMove = cell.isDark && lastMoveCells.has(cell.id);
            const isMovable = cell.isDark && movableCellIds.has(cell.id);
            const isSinkhole = cell.isDark && Boolean(effects?.sinkholes.has(cell.id));
            const isMeteor = cell.isDark && Boolean(effects?.meteorCells.has(cell.id));
            const isPortal = cell.isDark && Boolean(effects?.portalCells.has(cell.id));
            const isMine = cell.isDark && Boolean(effects?.mineCells.has(cell.id));
            const isCenterZone =
              cell.isDark && Boolean(effects?.centerZoneCells.has(cell.id));
            const canClick =
              interactive && cell.isDark && (isMovable || isTarget || isSelected);

            return (
              <g
                key={cell.key}
                onClick={cell.isDark && interactive ? () => onCellClick(cell.id) : undefined}
                className={canClick ? 'cursor-pointer' : undefined}
              >
                <rect
                  x={x}
                  y={y}
                  width={geom.cellSize}
                  height={geom.cellSize}
                  fill={isSinkhole ? '#1B1917' : cell.isDark ? '#9E7853' : '#D7BA95'}
                />

                {/* #31 Sinkhole cracked void */}
                {isSinkhole && (
                  <g stroke="#4A4540" strokeWidth={3} pointerEvents="none">
                    <line x1={x + 12} y1={y + 12} x2={x + 88} y2={y + 88} />
                    <line x1={x + 88} y1={y + 12} x2={x + 12} y2={y + 88} />
                    <rect
                      x={x + 6}
                      y={y + 6}
                      width={88}
                      height={88}
                      fill="none"
                      stroke="#3A3530"
                      strokeWidth={3}
                    />
                  </g>
                )}

                {/* #40 Center Vortex / #41 Quarantine center highlight */}
                {isCenterZone && effects?.centerZoneKind && (
                  <rect
                    x={x + 4}
                    y={y + 4}
                    width={92}
                    height={92}
                    fill={
                      effects.centerZoneKind === 'quarantine'
                        ? 'rgba(168, 59, 59, 0.24)'
                        : 'rgba(201, 154, 59, 0.22)'
                    }
                    stroke={
                      effects.centerZoneKind === 'quarantine' ? '#A83B3B' : '#C99A3B'
                    }
                    strokeWidth={3}
                    strokeDasharray="8 6"
                    pointerEvents="none"
                  />
                )}

                {isLastMove && (
                  <rect
                    x={x}
                    y={y}
                    width={geom.cellSize}
                    height={geom.cellSize}
                    fill="rgba(201, 154, 59, 0.34)"
                  />
                )}

                {isSelected && (
                  <rect
                    x={x}
                    y={y}
                    width={geom.cellSize}
                    height={geom.cellSize}
                    fill="rgba(98, 153, 36, 0.45)"
                  />
                )}

                {/* #44 Portal ring */}
                {isPortal && (
                  <g pointerEvents="none">
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={30}
                      fill="rgba(126, 158, 232, 0.22)"
                      stroke="#7E9EE8"
                      strokeWidth={4}
                      strokeDasharray="10 5"
                    />
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={14}
                      fill="none"
                      stroke="#B4C8F5"
                      strokeWidth={3}
                    />
                  </g>
                )}

                {/* #46 Landmine visible marker */}
                {isMine && (
                  <g pointerEvents="none">
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={20}
                      fill="#2B2926"
                      stroke="#A83B3B"
                      strokeWidth={4}
                    />
                    <circle cx={cell.center.x} cy={cell.center.y} r={6} fill="#C94A3B" />
                  </g>
                )}

                {/* #32 Meteor crosshair */}
                {isMeteor && (
                  <g stroke="#C94A3B" strokeWidth={3.5} fill="none" pointerEvents="none">
                    <circle cx={cell.center.x} cy={cell.center.y} r={32} />
                    <line
                      x1={cell.center.x - 40}
                      y1={cell.center.y}
                      x2={cell.center.x + 40}
                      y2={cell.center.y}
                    />
                    <line
                      x1={cell.center.x}
                      y1={cell.center.y - 40}
                      x2={cell.center.x}
                      y2={cell.center.y + 40}
                    />
                  </g>
                )}

                {isTarget && effectiveShowHints && (
                  <>
                    <rect
                      x={x}
                      y={y}
                      width={geom.cellSize}
                      height={geom.cellSize}
                      fill="rgba(98, 153, 36, 0.22)"
                    />
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={isCaptureTarget ? 16 : 13}
                      fill={isCaptureTarget ? 'none' : 'rgba(98, 153, 36, 0.85)'}
                      stroke={isCaptureTarget ? '#629924' : 'none'}
                      strokeWidth={isCaptureTarget ? 6 : 0}
                    />
                  </>
                )}
              </g>
            );
          })}
        </g>

        {/* #6 Mirage phantom pieces (vanish immediately on click) */}
        {effects?.miragePieces.map((mp) => {
          const cell = geom.darkCells[mp.cellId];
          if (!cell || board[mp.cellId]) return null;
          return (
            <g
              key={`mirage-${mp.cellId}`}
              style={{
                transform: `translate(${cell.center.x}px, ${cell.center.y}px)`,
              }}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                effects.onDismissMirage?.(mp.cellId);
              }}
            >
              <CheckerPiece
                owner={mapVisualOwner(mp.owner, '2p', Boolean(effects.colorSwap))}
                king={
                  effects.blindMatch
                    ? false
                    : effects.falseCrowns
                    ? true
                    : mp.king
                }
                radius={geom.uniformPieceRadius}
                counterRotateDeg={-normRot}
                camouflage={effects.camouflage}
              />
            </g>
          );
        })}

        {/* Real pieces layer */}
        {pieceEntries.map(({ cellId, piece, cell }, idx) => {
          const isSelected =
            selectedCellId === cellId && !effects?.hideLastMove && !effects?.blindMatch;
          const isDimmed = pendingCapturedIds.has(cellId);
          const isMovable = interactive && movableCellIds.has(cellId);
          const visualOwner = mapVisualOwner(
            piece.owner,
            '2p',
            Boolean(effects?.colorSwap)
          );
          const showKing = effects?.blindMatch
            ? false
            : effects?.falseCrowns
            ? true
            : piece.king;
          const showTempCrown =
            !effects?.blindMatch &&
            (Boolean(effects?.allKings) ||
              Boolean(effects?.tempCrownPieceIds.has(piece.id)));

          // Tsunami wash-away / pair-drop kinematics (#53 & #56)
          let tx = cell.center.x;
          let ty = cell.center.y;
          let extraTransform = '';
          let pieceOpacity = 1;
          const ts = effects?.tsunami;
          if (ts) {
            const rad = (normRot * Math.PI) / 180;
            const relX = cell.center.x - 400;
            const relY = cell.center.y - 400;
            const screenX = relX * Math.cos(rad) - relY * Math.sin(rad) + 400;
            const normX = Math.max(0, Math.min(1, screenX / 800));
            const kin = computeTsunamiPieceTransform(ts, normX, Math.floor(idx / 2), 800);
            if (!kin) return null;
            // Convert screen-space dx/dy into rotated board-local coordinates
            const invRad = -rad;
            const ldx = kin.dx * Math.cos(invRad) - kin.dy * Math.sin(invRad);
            const ldy = kin.dx * Math.sin(invRad) + kin.dy * Math.cos(invRad);
            tx += ldx;
            ty += ldy;
            extraTransform = ` rotate(${kin.rotateDeg.toFixed(1)}deg) scale(${kin.scale.toFixed(3)})`;
            pieceOpacity = kin.opacity;
          }

          return (
            <g
              key={piece.id}
              className={`${ts ? '' : 'piece-anim'} ${isMovable || isSelected ? 'cursor-pointer' : ''}`}
              style={{
                transform: `translate(${tx}px, ${ty}px)${extraTransform}`,
                opacity: pieceOpacity,
              }}
              onClick={interactive && !ts ? () => onCellClick(cellId) : undefined}
            >
              <CheckerPiece
                owner={visualOwner}
                king={showKing}
                radius={geom.uniformPieceRadius}
                counterRotateDeg={-normRot}
                dimmed={isDimmed}
                camouflage={Boolean(effects?.camouflage)}
                frozen={Boolean(effects?.frozenPieceIds.has(piece.id))}
                armored={Boolean(effects?.armoredPieceIds.has(piece.id))}
                tempCrown={showTempCrown}
              />

              {/* #10 Double Vision translucent offset clone */}
              {effects?.doubleVision && (
                <g transform="translate(14, 7)" opacity={0.42} pointerEvents="none">
                  <CheckerPiece
                    owner={visualOwner}
                    king={showKing}
                    radius={geom.uniformPieceRadius}
                    counterRotateDeg={-normRot}
                    camouflage={Boolean(effects?.camouflage)}
                  />
                </g>
              )}
            </g>
          );
        })}

        {/* #52 Falling rocky meteors + craters */}
        {effects?.meteorStrike && (
          <MeteorStrikeSvg
            targets={effects.meteorStrike.cells
              .map((cid) => geom.darkCells[cid]?.center)
              .filter((p): p is { x: number; y: number } => Boolean(p))}
            elapsedMs={effects.meteorStrike.elapsedMs}
            unitScale={100}
          />
        )}
      </g>

      {/* Upright coordinate labels */}
      {FILES.map((file, idx) => {
        const displayIdx = isFlipped ? 7 - idx : idx;
        return (
          <text
            key={file}
            x={displayIdx * 100 + 50}
            y={818}
            textAnchor="middle"
            fill="#C7B299"
            fontSize={13}
            fontWeight={500}
          >
            {file}
          </text>
        );
      })}
      {RANKS.map((rank, idx) => {
        const displayRow = isFlipped ? idx : 7 - idx;
        return (
          <text
            key={rank}
            x={-15}
            y={displayRow * 100 + 54}
            textAnchor="middle"
            fill="#C7B299"
            fontSize={13}
            fontWeight={500}
          >
            {rank}
          </text>
        );
      })}
    </svg>
  );
}
