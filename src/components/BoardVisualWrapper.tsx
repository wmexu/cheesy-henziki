'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ActiveVisualEffect } from '@/engine';
import type { TsunamiBoardState } from './boardEffectsTypes';

interface BoardVisualWrapperProps {
  activeVisualIds: Set<number>;
  activeVisualEffects: ActiveVisualEffect[];
  selectedNormalizedPos: { xPct: number; yPct: number } | null;
  tsunami: TsunamiBoardState | null;
  children: React.ReactNode;
}

export function BoardVisualWrapper({
  activeVisualIds,
  selectedNormalizedPos,
  tsunami,
  children,
}: BoardVisualWrapperProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cursorPct, setCursorPct] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [cursorPx, setCursorPx] = useState<{ x: number; y: number } | null>(null);
  const [jitter, setJitter] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [floatTransform, setFloatTransform] = useState<string>('');
  const forwardingClickRef = useRef(false);

  const hasEarthquake = activeVisualIds.has(1);
  const hasFog = activeVisualIds.has(2);
  const hasBlackout = activeVisualIds.has(3);
  const hasColorblind = activeVisualIds.has(4);
  const hasInvert = activeVisualIds.has(5);
  const hasMyopia = activeVisualIds.has(11);
  const hasGiantZoom = activeVisualIds.has(14);
  const hasMicroBoard = activeVisualIds.has(15);
  const hasMirror = activeVisualIds.has(16);
  const hasTunnel = activeVisualIds.has(18);
  const hasWarped = activeVisualIds.has(19);
  const hasShakyHands = activeVisualIds.has(20);
  const hasStatic = activeVisualIds.has(21);
  const hasRain = activeVisualIds.has(22);
  const hasDust = activeVisualIds.has(23);
  const hasPolarNight = activeVisualIds.has(28);
  const hasFloating = activeVisualIds.has(54);

  // Card #20 Shaky Hands: continuous ±12px visual jitter
  useEffect(() => {
    if (!hasShakyHands) {
      setJitter({ dx: 0, dy: 0 });
      return;
    }
    const id = setInterval(() => {
      setJitter({
        dx: Math.round((Math.random() * 2 - 1) * 12),
        dy: Math.round((Math.random() * 2 - 1) * 12),
      });
    }, 85);
    return () => clearInterval(id);
  }, [hasShakyHands]);

  // Card #54 Floating (60s): realistic buoyant ocean-swell bobbing & pitching WITHOUT rendering water!
  useEffect(() => {
    if (!hasFloating) {
      setFloatTransform('');
      return;
    }
    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const tx = Math.sin(t * 0.72) * 11 + Math.sin(t * 0.31 + 1.1) * 5;
      const ty = Math.cos(t * 0.94) * 9 + Math.sin(t * 0.44) * 4;
      const rx = Math.sin(t * 0.66) * 6.5;
      const ry = Math.cos(t * 0.52 + 0.6) * 7.5;
      const rz = Math.sin(t * 0.39) * 2.8;
      setFloatTransform(
        `perspective(960px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(
          2
        )}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`
      );
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasFloating]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    setCursorPx({ x: relX, y: relY });
    setCursorPct({
      x: Math.max(0, Math.min(100, (relX / rect.width) * 100)),
      y: Math.max(0, Math.min(100, (relY / rect.height) * 100)),
    });
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hasShakyHands || forwardingClickRef.current) return;
    const targetX = e.clientX + jitter.dx;
    const targetY = e.clientY + jitter.dy;
    const hit = document.elementFromPoint(targetX, targetY);
    if (hit && containerRef.current?.contains(hit) && hit !== e.target) {
      e.stopPropagation();
      e.preventDefault();
      forwardingClickRef.current = true;
      hit.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          clientX: targetX,
          clientY: targetY,
        })
      );
      forwardingClickRef.current = false;
    }
  };

  const filters: string[] = [];
  if (hasColorblind) filters.push('grayscale(1) contrast(1.25)');
  if (hasInvert) filters.push('invert(1)');
  if (hasMyopia) filters.push('blur(3.5px)');

  const transforms: string[] = [];
  if (floatTransform) transforms.push(floatTransform);
  if (hasWarped) transforms.push('perspective(700px) rotateX(50deg) skewX(12deg)');
  if (hasMirror) transforms.push('scaleX(-1)');
  if (hasMicroBoard) {
    transforms.push('scale(0.45)');
  } else if (hasGiantZoom) {
    const panX = (50 - cursorPct.x) * 0.42;
    const panY = (50 - cursorPct.y) * 0.42;
    transforms.push(`scale(1.45) translate(${panX.toFixed(1)}%, ${panY.toFixed(1)}%)`);
  }

  const boardStyle: React.CSSProperties = {
    filter: filters.length > 0 ? filters.join(' ') : undefined,
    transform: transforms.length > 0 ? transforms.join(' ') : undefined,
    transition: hasFloating ? 'filter 180ms ease-out' : 'transform 220ms ease-out, filter 180ms ease-out',
  };

  const polarSelectedMask = selectedNormalizedPos
    ? `, radial-gradient(circle 19% at ${selectedNormalizedPos.xPct}% ${selectedNormalizedPos.yPct}%, transparent 0%, transparent 55%, rgba(14,13,12,0.96) 100%)`
    : '';

  // Tsunami wave visual geometry (sweeps strictly right -> left during buildup & sweep)
  const showWave = tsunami && (tsunami.phase === 'buildup' || tsunami.phase === 'sweep');
  const waveLeftPct =
    tsunami?.phase === 'buildup'
      ? 96 - (tsunami.elapsedMs / 3000) * 6 // gently swells at right rim during 3s buildup
      : tsunami?.phase === 'sweep'
      ? tsunami.waveFrontNorm * 100
      : -120;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setCursorPx(null)}
      onClickCapture={handleClickCapture}
      className={`relative w-full h-full max-w-[min(86vh,760px)] max-h-full aspect-square flex items-center justify-center overflow-hidden ${
        hasEarthquake ? 'fx-earthquake' : ''
      } ${hasShakyHands ? 'cursor-none' : ''}`}
    >
      <div className="w-full h-full flex items-center justify-center" style={boardStyle}>
        {children}
      </div>

      {/* #11 Myopia: sharp unblurred spotlight following cursor */}
      {hasMyopia && (
        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{
            transform: transforms.length > 0 ? transforms.join(' ') : undefined,
            filter:
              [
                hasColorblind ? 'grayscale(1) contrast(1.25)' : '',
                hasInvert ? 'invert(1)' : '',
              ]
                .filter(Boolean)
                .join(' ') || undefined,
            clipPath: `circle(11% at ${cursorPct.x}% ${cursorPct.y}%)`,
          }}
        >
          {children}
        </div>
      )}

      {/* #53 Tsunami & #56 Mega Tsunami: realistic layered right-to-left breaking wave */}
      {showWave && tsunami && (
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden z-20"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="absolute top-0 bottom-0 h-full"
            style={{
              left: `${waveLeftPct}%`,
              width: '135%',
            }}
          >
            {/* Outer foam leading edge */}
            <path
              d="M 42,0 C 12,110 56,220 20,340 C -8,450 48,570 16,690 C -6,805 44,910 24,1000 L 1000,1000 L 1000,0 Z"
              fill={tsunami.isMega ? 'rgba(196, 220, 234, 0.85)' : 'rgba(214, 231, 240, 0.82)'}
            />
            {/* Secondary turbulent crest */}
            <path
              d="M 74,0 C 48,125 94,250 58,370 C 26,480 86,600 54,720 C 32,830 82,920 60,1000 L 1000,1000 L 1000,0 Z"
              fill={tsunami.isMega ? 'rgba(34, 79, 108, 0.88)' : 'rgba(54, 108, 140, 0.84)'}
            />
            {/* Deep ocean water body */}
            <path
              d="M 132,0 C 102,140 156,280 116,420 C 82,540 148,660 114,790 C 94,885 142,950 124,1000 L 1000,1000 L 1000,0 Z"
              fill={tsunami.isMega ? 'rgba(20, 48, 68, 0.94)' : 'rgba(34, 72, 98, 0.90)'}
            />
            {/* Subtle horizontal current streaks inside water body */}
            <g
              stroke={tsunami.isMega ? 'rgba(176, 208, 226, 0.25)' : 'rgba(204, 226, 238, 0.28)'}
              strokeWidth="4"
              fill="none"
            >
              <path d="M 110,160 Q 260,145 430,165" />
              <path d="M 95,350 Q 240,370 460,345" />
              <path d="M 120,540 Q 290,520 510,550" />
              <path d="M 100,730 Q 250,750 440,725" />
              <path d="M 115,890 Q 280,875 480,895" />
            </g>
          </svg>
        </div>
      )}

      {/* #2 Fog */}
      {hasFog && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle 36% at 50% 50%, rgba(196, 192, 184, 0.94) 0%, rgba(196, 192, 184, 0.86) 62%, transparent 100%)`,
            WebkitMaskImage: `radial-gradient(circle 13% at ${cursorPct.x}% ${cursorPct.y}%, transparent 0%, transparent 55%, black 100%)`,
            maskImage: `radial-gradient(circle 13% at ${cursorPct.x}% ${cursorPct.y}%, transparent 0%, transparent 55%, black 100%)`,
          }}
        />
      )}

      {/* #3 Blackout */}
      {hasBlackout && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle 13% at ${cursorPct.x}% ${cursorPct.y}%, transparent 0%, transparent 55%, rgba(12, 11, 10, 0.92) 100%)`,
          }}
        />
      )}

      {/* #28 Polar Night */}
      {hasPolarNight && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle 20% at ${cursorPct.x}% ${cursorPct.y}%, transparent 0%, transparent 58%, rgba(10, 10, 12, 0.96) 100%)${polarSelectedMask}`,
          }}
        />
      )}

      {/* #18 Tunnel Vision */}
      {hasTunnel && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle 34% at 50% 50%, transparent 0%, transparent 72%, rgba(20, 18, 16, 0.96) 92%)',
          }}
        />
      )}

      {/* #21 Static Noise */}
      {hasStatic && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
          aria-hidden="true"
        >
          <filter id="triStaticNoise">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#triStaticNoise)" />
        </svg>
      )}

      {/* #22 Downpour */}
      {hasRain && <div className="absolute inset-0 pointer-events-none fx-rain" />}

      {/* #23 Dust Storm */}
      {hasDust && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            className="w-[100%] h-full fx-dust-veil"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(194, 164, 118, 0.78) 28%, rgba(194, 164, 118, 0.84) 72%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* #20 Shaky Hands */}
      {hasShakyHands && cursorPx && (
        <div
          className="absolute pointer-events-none z-20"
          style={{
            left: cursorPx.x + jitter.dx - 8,
            top: cursorPx.y + jitter.dy - 8,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" stroke="#E6E3DF" strokeWidth="1.5" />
            <circle cx="8" cy="8" r="2" fill="#C99A3B" />
          </svg>
        </div>
      )}
    </div>
  );
}
