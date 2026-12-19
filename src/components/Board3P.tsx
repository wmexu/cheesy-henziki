'use client';

import React, { useMemo } from 'react';
import { getHexGeometry, type Move, type Piece, type Point } from '@/engine';
import { CheckerPiece } from './CheckerPiece';

interface Board3PProps {
  board: Record<number, Piece>;
  rotationDeg: number; // 0 (White bottom), -120 (Black bottom), -240 (Red bottom)
  selectedCellId: number | null;
  targetCellIds: Set<number>;
  captureTargetCellIds: Set<number>;
  movableCellIds: Set<number>;
  pendingCapturedIds: Set<number>;
  lastMove: Move | null;
  showHints: boolean;
  interactive: boolean;
  onCellClick: (cellId: number) => void;
}

function pointsToString(pts: Point[]): string {
  return pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

function scalePoint(p: Point, factor: number): Point {
  return { x: p.x * factor, y: p.y * factor };
}

const SECTOR_ACCENT: Record<number, string> = {
  0: '#EFEBE2', // White baseline marker
  1: '#2E2C2A', // Black baseline marker
  2: '#9E2A2B', // Red baseline marker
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

  // Baseline colored inlay segments on the wooden frame for each sector
  const baselineBars = useMemo(() => {
    return [0, 1, 2].map((sector) => {
      const bl = scalePoint(geom.hexVertices[(2 * sector) % 6], 1.052);
      const br = scalePoint(geom.hexVertices[(2 * sector + 5) % 6], 1.052);
      // Trim 18% off ends for a sleek inlay look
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

  const pieceEntries = useMemo(() => {
    return Object.entries(board)
      .map(([idStr, piece]) => ({
        cellId: Number(idStr),
        piece,
        cell: geom.darkCells[Number(idStr)],
      }))
      .filter((entry) => Boolean(entry.cell));
  }, [board, geom]);

  const lastMoveCells = useMemo(() => {
    if (!lastMove) return new Set<number>();
    return new Set<number>([lastMove.from, lastMove.to]);
  }, [lastMove]);

  return (
    <svg
      viewBox="-226 -212 452 424"
      className="w-full h-full max-w-full max-h-full select-none block"
      role="img"
      aria-label="3-Player Hexagonal Draughts Board"
    >
      <g transform={`rotate(${normRot})`}>
        {/* Wooden hexagonal frame */}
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

        {/* Subtle sector color bars inlaid into the outer wooden rim */}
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

        {/* 96 bilinear 6-kite cells */}
        {geom.allCells.map((cell) => {
          const pts = pointsToString(cell.vertices);
          const isSelected = cell.isDark && selectedCellId === cell.id;
          const isTarget = cell.isDark && targetCellIds.has(cell.id);
          const isCaptureTarget = cell.isDark && captureTargetCellIds.has(cell.id);
          const isLastMove = cell.isDark && lastMoveCells.has(cell.id);
          const isMovable = cell.isDark && movableCellIds.has(cell.id);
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
                fill={cell.isDark ? '#9E7853' : '#D7BA95'}
                stroke="#6E5238"
                strokeWidth={0.45}
              />

              {isLastMove && (
                <polygon points={pts} fill="rgba(201, 154, 59, 0.34)" />
              )}

              {isSelected && (
                <polygon points={pts} fill="rgba(98, 153, 36, 0.45)" />
              )}

              {isTarget && showHints && (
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

        {/* Decorative inlaid Y-shaped wooden seam separating the 3 sectors (per reference #2) */}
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

        {/* Clean center rosette hub at O = (0, 0) */}
        <circle
          cx={0}
          cy={0}
          r={3.2}
          fill="#5C432D"
          stroke="#C9AF8B"
          strokeWidth={0.8}
          pointerEvents="none"
        />

        {/* Pieces layer (stable IDs for smooth 140ms glides) */}
        {pieceEntries.map(({ cellId, piece, cell }) => {
          const isSelected = selectedCellId === cellId;
          const isDimmed = pendingCapturedIds.has(cellId);
          const isMovable = interactive && movableCellIds.has(cellId);

          return (
            <g
              key={piece.id}
              className={`piece-anim ${isMovable || isSelected ? 'cursor-pointer' : ''}`}
              style={{
                transform: `translate(${cell.center.x}px, ${cell.center.y}px)`,
              }}
              onClick={interactive ? () => onCellClick(cellId) : undefined}
            >
              <CheckerPiece
                owner={piece.owner}
                king={piece.king}
                radius={geom.uniformPieceRadius}
                counterRotateDeg={-normRot}
                dimmed={isDimmed}
                selected={isSelected}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
