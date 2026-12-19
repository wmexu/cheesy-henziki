import React from 'react';
import type { PieceOwner } from '@/engine';

interface CheckerPieceProps {
  owner: PieceOwner;
  king: boolean;
  radius: number;
  counterRotateDeg?: number;
  dimmed?: boolean;
  selected?: boolean;
  camouflage?: boolean;
  frozen?: boolean;
  armored?: boolean;
  tempCrown?: boolean;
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

const CAMO_PALETTE = {
  fill: '#916D4B',
  ring: '#7E5E3F',
  rim: '#6D5035',
  crown: '#A8835E',
};

export function CheckerPiece({
  owner,
  king,
  radius,
  counterRotateDeg = 0,
  dimmed = false,
  selected = false,
  camouflage = false,
  frozen = false,
  armored = false,
  tempCrown = false,
}: CheckerPieceProps) {
  const p = camouflage ? CAMO_PALETTE : PIECE_PALETTE[owner];
  const r = radius;
  const strokeThin = Math.max(0.7, r * 0.065);
  const strokeRing = Math.max(0.8, r * 0.085);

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
      <circle cx={0} cy={r * 0.09} r={r} fill="rgba(0,0,0,0.32)" />

      {/* Outer disc */}
      <circle
        cx={0}
        cy={0}
        r={r}
        fill={p.fill}
        stroke={
          selected
            ? '#629924'
            : armored
            ? '#B5C0CC'
            : frozen
            ? '#7DC5E3'
            : p.rim
        }
        strokeWidth={
          selected || armored || frozen ? strokeRing * 1.8 : strokeThin
        }
      />

      {/* Concentric rings */}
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

      {/* Frozen ice overlay (#33) */}
      {frozen && (
        <g pointerEvents="none">
          <circle cx={0} cy={0} r={r * 0.94} fill="rgba(125, 197, 227, 0.26)" />
          <line
            x1={-r * 0.5}
            y1={-r * 0.5}
            x2={r * 0.5}
            y2={r * 0.5}
            stroke="#BCE8FA"
            strokeWidth={strokeThin * 1.2}
          />
          <line
            x1={r * 0.5}
            y1={-r * 0.5}
            x2={-r * 0.5}
            y2={r * 0.5}
            stroke="#BCE8FA"
            strokeWidth={strokeThin * 1.2}
          />
        </g>
      )}

      {/* Armored shield outer ring (#49) */}
      {armored && (
        <circle
          cx={0}
          cy={0}
          r={r * 1.08}
          fill="none"
          stroke="#B5C0CC"
          strokeWidth={strokeThin * 1.4}
          strokeDasharray={`${r * 0.45} ${r * 0.2}`}
          pointerEvents="none"
        />
      )}

      {(king || tempCrown) && (
        <g transform={counterRotateDeg ? `rotate(${counterRotateDeg})` : undefined}>
          <polygon
            points={crownPoints}
            fill={tempCrown && !king ? '#E5B93B' : p.crown}
          />
          <rect
            x={-cw}
            y={ch * 0.8}
            width={cw * 2}
            height={ch * 0.24}
            fill={tempCrown && !king ? '#E5B93B' : p.crown}
          />
        </g>
      )}
    </g>
  );
}
