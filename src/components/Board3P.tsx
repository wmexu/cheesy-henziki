'use client';

import React, { useMemo } from 'react';
import { getHexGeometry, type Move, type Piece, type Point } from '@/engine';
import {
  computeTsunamiPieceTransform,
  mapVisualOwner,
  type BoardEffectOverlays,
} from './boardEffectsTypes';
import { CheckerPiece } from './CheckerPiece';
import { MeteorStrikeSvg } from './MeteorStrikeSvg';

interface Board3PProps {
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

function pointsToString(pts: Point[]): string {
  return pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

function scalePoint(p: Point, factor: number): Point {
  return { x: p.x * factor, y: p.y * factor };
}

const SECTOR_ACCENT: Record<number, string> = {
  0: '#EFEBE2',
  1: '#2E2C2A',
  2: '#9E2A2B',
};

export function Board3P({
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
}: Board3PProps) {
  const geom = useMemo(() => getHexGeometry(), []);
  const normRot = ((rotationDeg % 360) + 360) % 360;

  const outerHexPts = useMemo(
    () => pointsToString(geom.hexVertices.map((v) => scalePoint(v, 1.09))),
    [geom]
  );
  const innerFramePts = useMemo(
    () => pointsToString(geom.hexVertices.map((v) => scalePoint(v, 1.015))),
    [geom]
  );

  const baselineBars = useMemo(() => {
    return [0, 1, 2].map((sector) => {
      const bl = scalePoint(geom.hexVertices[(2 * sector) % 6], 1.052);
      const br = scalePoint(geom.hexVertices[(2 * sector + 5) % 6], 1.052);
      const a: Point = {
        x: bl.x * 0.82 + br.x * 0.18,
        y: bl.y * 0.82 + br.y * 0.18,
      };
      const b: Point = {
        x: bl.x * 0.18 + br.x * 0.82,
        y: bl.y * 0.18 + br.y * 0.82,
      };
      return { sector, a, b, color: SECTOR_ACCENT[sector] };
    });
  }, [geom]);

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
      viewBox="-226 -212 452 424"
      className="w-full h-full max-w-full max-h-full select-none block"
      role="img"
      aria-label="3-Player Hexagonal Draughts Board"
    >
      <g transform={`rotate(${normRot})`}>
        <polygon
          points={outerHexPts}
          fill="#5C432D"
          stroke="#3A291B"
          strokeWidth={2.5}
          strokeLinejoin="miter"
        />
        <polygon
          points={innerFramePts}
          fill="none"
          stroke="#3A291B"
          strokeWidth={1.8}
        />

        {baselineBars.map((bar) => (
          <line
            key={bar.sector}
            x1={bar.a.x}
            y1={bar.a.y}
            x2={bar.b.x}
            y2={bar.b.y}
            stroke={bar.color}
            strokeWidth={3.2}
            strokeLinecap="round"
            opacity={0.85}
          />
        ))}

        {/* 96 bilinear cells (shifted slightly during #25 Grid Shift) */}
        <g transform={effects?.gridShift ? 'translate(6.5, 6.5)' : undefined}>
          {geom.allCells.map((cell) => {
            const pts = pointsToString(cell.vertices);
            const isSelected =
              cell.isDark &&
              selectedCellId === cell.id &&
              !effects?.hideLastMove &&
              !effects?.blindMatch;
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
                <polygon
                  points={pts}
                  fill={isSinkhole ? '#1B1917' : cell.isDark ? '#9E7853' : '#D7BA95'}
                  stroke="#6E5238"
                  strokeWidth={0.45}
                />

                {isSinkhole && (
                  <g stroke="#4A4540" strokeWidth={1.2} pointerEvents="none">
                    <line
                      x1={cell.vertices[0].x}
                      y1={cell.vertices[0].y}
                      x2={cell.vertices[2].x}
                      y2={cell.vertices[2].y}
                    />
                    <line
                      x1={cell.vertices[1].x}
                      y1={cell.vertices[1].y}
                      x2={cell.vertices[3].x}
                      y2={cell.vertices[3].y}
                    />
                  </g>
                )}

                {isCenterZone && effects?.centerZoneKind && (
                  <polygon
                    points={pts}
                    fill={
                      effects.centerZoneKind === 'quarantine'
                        ? 'rgba(168, 59, 59, 0.28)'
                        : 'rgba(201, 154, 59, 0.24)'
                    }
                    stroke={
                      effects.centerZoneKind === 'quarantine' ? '#A83B3B' : '#C99A3B'
                    }
                    strokeWidth={1.3}
                    strokeDasharray="3 2"
                    pointerEvents="none"
                  />
                )}

                {isLastMove && (
                  <polygon points={pts} fill="rgba(201, 154, 59, 0.34)" />
                )}

                {isSelected && (
                  <polygon points={pts} fill="rgba(98, 153, 36, 0.45)" />
                )}

                {isPortal && (
                  <g pointerEvents="none">
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={7.5}
                      fill="rgba(126, 158, 232, 0.25)"
                      stroke="#7E9EE8"
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={3.5}
                      fill="none"
                      stroke="#B4C8F5"
                      strokeWidth={1.1}
                    />
                  </g>
                )}

                {isMine && (
                  <g pointerEvents="none">
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={5.8}
                      fill="#2B2926"
                      stroke="#A83B3B"
                      strokeWidth={1.6}
                    />
                    <circle cx={cell.center.x} cy={cell.center.y} r={2} fill="#C94A3B" />
                  </g>
                )}

                {isMeteor && (
                  <g stroke="#C94A3B" strokeWidth={1.4} fill="none" pointerEvents="none">
                    <circle cx={cell.center.x} cy={cell.center.y} r={8.5} />
                    <line
                      x1={cell.center.x - 11}
                      y1={cell.center.y}
                      x2={cell.center.x + 11}
                      y2={cell.center.y}
                    />
                    <line
                      x1={cell.center.x}
                      y1={cell.center.y - 11}
                      x2={cell.center.x}
                      y2={cell.center.y + 11}
                    />
                  </g>
                )}

                {isTarget && effectiveShowHints && (
                  <>
                    <polygon points={pts} fill="rgba(98, 153, 36, 0.24)" />
                    <circle
                      cx={cell.center.x}
                      cy={cell.center.y}
                      r={isCaptureTarget ? 4.8 : 3.8}
                      fill={isCaptureTarget ? 'none' : 'rgba(98, 153, 36, 0.9)'}
                      stroke={isCaptureTarget ? '#629924' : 'none'}
                      strokeWidth={isCaptureTarget ? 2.2 : 0}
                    />
                  </>
                )}
              </g>
            );
          })}
        </g>

        {/* Decorative inlaid Y-seam */}
        {geom.seamEndpoints.map((end, idx) => (
          <g key={idx} pointerEvents="none">
            <line
              x1={0}
              y1={0}
              x2={end.x}
              y2={end.y}
              stroke="#5C432D"
              strokeWidth={3.6}
            />
            <line
              x1={0}
              y1={0}
              x2={end.x}
              y2={end.y}
              stroke="#C9AF8B"
              strokeWidth={1}
              strokeDasharray="3 2.5"
              opacity={0.75}
            />
          </g>
        ))}

        <circle
          cx={0}
          cy={0}
          r={3.2}
          fill="#5C432D"
          stroke="#C9AF8B"
          strokeWidth={0.8}
          pointerEvents="none"
        />

        {/* #6 Mirage phantom pieces */}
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
                owner={mapVisualOwner(mp.owner, '3p', Boolean(effects.colorSwap))}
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
            '3p',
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
            const screenX = cell.center.x * Math.cos(rad) - cell.center.y * Math.sin(rad);
            const normX = Math.max(0, Math.min(1, (screenX + 200) / 400));
            const kin = computeTsunamiPieceTransform(ts, normX, Math.floor(idx / 2), 420);
            if (!kin) return null;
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
                <g transform="translate(6, 3)" opacity={0.42} pointerEvents="none">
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
            unitScale={34}
          />
        )}
      </g>
    </svg>
  );
}
