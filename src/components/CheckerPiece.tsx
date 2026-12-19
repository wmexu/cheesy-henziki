import React from 'react';
import type { PieceOwner } from '@/engine';

interface CheckerPieceProps {
  owner: PieceOwner;
  king: boolean;
  radius: number;
  /** Counter-rotation in degrees so king crown stays visually upright when board is rotated */
  counterRotateDeg?: number;
  dimmed?: boolean;
  selected?: boolean;
}

const PIECE_PALETTE: Record<
  PieceOwner,
  { fill: string; ring: string; rim: string; crown: string }
> = {
  white: {
    fill: '#EFEBE2',
    ring: '#D5CEC0',
    rim: '#ACA393',
    crown: '#5C432D',
  },
  black: {
    fill: '#2E2C2A',
    ring: '#4A4642',
    rim: '#1A1917',
    crown: '#D7BA95',
  },
  red: {
    fill: '#9E2A2B',
    ring: '#7A1D1E',
    rim: '#591415',
    crown: '#EFEBE2',
  },
  neutral: {
    fill: '#746F68',
    ring: '#5A5650',
    rim: '#423F3B',
    crown: '#D5CEC0',
  },
};

export function CheckerPiece({
  owner,
  king,
  radius,
  counterRotateDeg = 0,
  dimmed = false,
  selected = false,
}: CheckerPieceProps) {
  const p = PIECE_PALETTE[owner];
  const r = radius;
  const strokeThin = Math.max(0.7, r * 0.065);
  const strokeRing = Math.max(0.8, r * 0.085);

  // Geometric 3-peak flat crown scaled to radius
  const cw = r * 0.36;
  const ch = r * 0.28;
  const crownPoints = [
    `${-cw},${ch * 0.72}`,
    `${-cw * 1.05},${-ch * 0.45}`,
    `${-cw * 0.42},${ch * 0.08}`,
    `0,${-ch * 0.92}`,
    `${cw * 0.42},${ch * 0.08}`,
    `${cw * 1.05},${-ch * 0.45}`,
    `${cw},${ch * 0.72}`,
  ].join(' ');

  return (
    <g opacity={dimmed ? 0.38 : 1}>
      {/* Subtle flat physical thickness offset beneath disc */}
      <circle cx={0} cy={r * 0.09} r={r} fill="rgba(0,0,0,0.32)" />

      {/* Outer disc */}
      <circle
        cx={0}
        cy={0}
        r={r}
        fill={p.fill}
        stroke={selected ? '#629924' : p.rim}
        strokeWidth={selected ? strokeRing * 1.6 : strokeThin}
      />

      {/* Concentric carved wood rings (matching both draughts.io & wooden hex references) */}
      <circle
        cx={0}
        cy={0}
        r={r * 0.79}
        fill="none"
        stroke={p.ring}
        strokeWidth={strokeRing}
      />
      <circle
        cx={0}
        cy={0}
        r={r * 0.56}
        fill="none"
        stroke={p.ring}
        strokeWidth={strokeThin * 1.1}
      />

      {king && (
        <g transform={counterRotateDeg ? `rotate(${counterRotateDeg})` : undefined}>
          <polygon points={crownPoints} fill={p.crown} />
          <rect
            x={-cw}
            y={ch * 0.8}
            width={cw * 2}
            height={ch * 0.24}
            fill={p.crown}
          />
        </g>
      )}
    </g>
  );
}
