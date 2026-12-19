import React from 'react';
import type { Point } from '@/engine';

interface MeteorStrikeSvgProps {
  targets: Point[];
  elapsedMs: number;
  unitScale: number; // ~100 for 2P (800px board), ~26 for 3P (452px hex)
}

/**
 * Renders 2 realistic, grounded stone meteors (flat rocky facets, warm ash trail,
 * scorched crater + pebble debris + expanding dust ring — zero neon/AI glow).
 */
export function MeteorStrikeSvg({
  targets,
  elapsedMs,
  unitScale,
}: MeteorStrikeSvgProps) {
  const impactTime = 650;
  const totalTime = 3200;
  if (elapsedMs < 0 || elapsedMs > totalTime || targets.length === 0) return null;

  return (
    <g pointerEvents="none">
      {targets.map((pt, idx) => {
        // Stagger second meteor by 140ms for natural timing
        const t = elapsedMs - idx * 140;
        if (t < 0) return null;

        const r = unitScale * 0.34;

        // Approach phase: rocky boulder streaks from upper-right to target cell
        if (t < impactTime) {
          const p = Math.min(1, t / impactTime);
          const ease = p * p;
          const startX = pt.x + unitScale * 3.2;
          const startY = pt.y - unitScale * 3.8;
          const cx = startX + (pt.x - startX) * ease;
          const cy = startY + (pt.y - startY) * ease;
          const tailX = cx + unitScale * 1.15;
          const tailY = cy - unitScale * 1.35;
          const shadowScale = 0.25 + ease * 0.75;

          return (
            <g key={`meteor-fall-${idx}`}>
              {/* Ground impact shadow growing as rock approaches */}
              <ellipse
                cx={pt.x}
                cy={pt.y + r * 0.15}
                rx={r * shadowScale * 1.1}
                ry={r * shadowScale * 0.65}
                fill="rgba(20, 16, 13, 0.45)"
              />

              {/* Tapered charcoal-ash entry trail */}
              <polygon
                points={`${cx - r * 0.5},${cy - r * 0.3} ${cx + r * 0.5},${cy + r * 0.35} ${tailX},${tailY}`}
                fill="rgba(130, 108, 88, 0.5)"
              />
              <polygon
                points={`${cx - r * 0.28},${cy - r * 0.16} ${cx + r * 0.28},${cy + r * 0.18} ${
                  cx + (tailX - cx) * 0.55
                },${cy + (tailY - cy) * 0.55}`}
                fill="rgba(182, 92, 48, 0.65)"
              />

              {/* Jagged natural stone meteor */}
              <g transform={`translate(${cx}, ${cy}) rotate(${p * 140})`}>
                <polygon
                  points={`${-r},${-r * 0.2} ${-r * 0.55},${-r * 0.9} ${r * 0.35},${-r * 0.85} ${r * 0.95},${-r * 0.15} ${r * 0.65},${r * 0.78} ${-r * 0.35},${r * 0.88}`}
                  fill="#4B433C"
                  stroke="#2B2622"
                  strokeWidth={r * 0.12}
                />
                {/* Rock facet shading */}
                <polygon
                  points={`${-r * 0.55},${-r * 0.9} ${r * 0.35},${-r * 0.85} ${r * 0.1},${0} ${-r * 0.45},${-r * 0.15}`}
                  fill="#665C52"
                />
                <polygon
                  points={`${r * 0.1},${0} ${r * 0.95},${-r * 0.15} ${r * 0.65},${r * 0.78} ${-r * 0.1},${r * 0.45}`}
                  fill="#37312C"
                />
              </g>
            </g>
          );
        }

        // Impact & Crater phase: scorched crater, scattered rock chips & dust ring
        const impP = Math.min(1, (t - impactTime) / (totalTime - impactTime));
        const dustP = Math.min(1, (t - impactTime) / 750);
        const fade = impP > 0.7 ? Math.max(0, (1 - impP) / 0.3) : 1;

        return (
          <g key={`meteor-crater-${idx}`} opacity={fade}>
            {/* Expanding earthen dust puff ring */}
            {dustP < 1 && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r={r * (0.6 + dustP * 1.9)}
                fill="none"
                stroke="#B5A188"
                strokeWidth={r * 0.22 * (1 - dustP)}
                opacity={0.75 * (1 - dustP)}
              />
            )}

            {/* Charred impact crater */}
            <ellipse
              cx={pt.x}
              cy={pt.y}
              rx={r * 1.05}
              ry={r * 0.88}
              fill="#2B241E"
              stroke="#52463B"
              strokeWidth={r * 0.14}
            />
            <ellipse
              cx={pt.x}
              cy={pt.y}
              rx={r * 0.58}
              ry={r * 0.48}
              fill="#1E1915"
            />

            {/* Scattered small stone debris chips */}
            {[
              { a: 0.4, d: 1.25 },
              { a: 1.9, d: 1.35 },
              { a: 3.3, d: 1.2 },
              { a: 4.8, d: 1.4 },
            ].map((chip, ci) => {
              const dist = r * chip.d * Math.min(1, dustP * 1.6);
              const sx = pt.x + Math.cos(chip.a + idx) * dist;
              const sy = pt.y + Math.sin(chip.a + idx) * dist;
              return (
                <rect
                  key={ci}
                  x={sx - r * 0.14}
                  y={sy - r * 0.14}
                  width={r * 0.28}
                  height={r * 0.24}
                  fill="#5A5047"
                  transform={`rotate(${ci * 37}, ${sx}, ${sy})`}
                />
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
