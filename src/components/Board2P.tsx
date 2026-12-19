'use client';

import React, { useMemo } from 'react';
import { get2PGeometry, type Move, type Piece } from '@/engine';
import { CheckerPiece } from './CheckerPiece';

interface Board2PProps {
  board: Record<number, Piece>;
  rotationDeg: number; // 0 or 180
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
  onCellClick,
}: Board2PProps) {
  const geom = useMemo(() => get2PGeometry(), []);
  const normRot = ((rotationDeg % 360) + 360) % 360;
  const isFlipped = normRot === 180;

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
      viewBox="-28 -28 856 856"
      className="w-full h-full max-w-full max-h-full select-none block"
      role="img"
      aria-label="8x8 Draughts Board"
    >
      {/* Flat wooden outer frame */}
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

      {/* Rotatable board surface + pieces */}
      <g transform={`rotate(${normRot} 400 400)`}>
        {geom.allCells.map((cell) => {
          const x = cell.col * geom.cellSize;
          const y = (7 - cell.row) * geom.cellSize;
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
              <rect
                x={x}
                y={y}
                width={geom.cellSize}
                height={geom.cellSize}
                fill={cell.isDark ? '#9E7853' : '#D7BA95'}
              />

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

              {isTarget && showHints && (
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

        {/* Pieces layer (stable keys for smooth 140ms glides) */}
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

      {/* Upright coordinate labels on the wooden frame */}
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
