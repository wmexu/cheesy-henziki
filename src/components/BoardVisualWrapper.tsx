'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ActiveVisualEffect } from '@/engine';

interface BoardVisualWrapperProps {
  activeVisualIds: Set<number>;
  activeVisualEffects: ActiveVisualEffect[];
  selectedNormalizedPos: { xPct: number; yPct: number } | null;
  children: React.ReactNode;
}

export function BoardVisualWrapper({
  activeVisualIds,
  selectedNormalizedPos,
  children,
}: BoardVisualWrapperProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cursorPct, setCursorPct] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [cursorPx, setCursorPx] = useState<{ x: number; y: number } | null>(null);
  const [jitter, setJitter] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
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

  // Card #20 Shaky Hands: re-target click to jittered screen coordinate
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

  // Compose board filter & transform cleanly
  const filters: string[] = [];
  if (hasColorblind) filters.push('grayscale(1) contrast(1.25)');
  if (hasInvert) filters.push('invert(1)');
  if (hasMyopia) filters.push('blur(3.5px)');

  const transforms: string[] = [];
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
    transition: 'transform 220ms ease-out, filter 180ms ease-out',
  };

  const polarSelectedMask = selectedNormalizedPos
    ? `, radial-gradient(circle 19% at ${selectedNormalizedPos.xPct}% ${selectedNormalizedPos.yPct}%, transparent 0%, transparent 55%, rgba(14,13,12,0.96) 100%)`
    : '';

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
      {/* Main board layer */}
      <div className="w-full h-full flex items-center justify-center" style={boardStyle}>
        {children}
      </div>

      {/* #11 Myopia: sharp unblurred spotlight following cursor */}
      {hasMyopia && (
        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{
            transform: transforms.length > 0 ? transforms.join(' ') : undefined,
            filter: [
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

      {/* #2 Fog: dense matte fog over central third clearing near cursor */}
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

      {/* #3 Blackout: 92% dark mask with tight flashlight around cursor */}
      {hasBlackout && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle 13% at ${cursorPct.x}% ${cursorPct.y}%, transparent 0%, transparent 55%, rgba(12, 11, 10, 0.92) 100%)`,
          }}
        />
      )}

      {/* #28 Polar Night (60s Rare): deep blackout with 2-cell light around cursor & selected piece */}
      {hasPolarNight && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle 20% at ${cursorPct.x}% ${cursorPct.y}%, transparent 0%, transparent 58%, rgba(10, 10, 12, 0.96) 100%)${polarSelectedMask}`,
          }}
        />
      )}

      {/* #18 Tunnel Vision: hard circular vignette hiding outer baselines & flanks */}
      {hasTunnel && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle 34% at 50% 50%, transparent 0%, transparent 72%, rgba(20, 18, 16, 0.96) 92%)',
          }}
        />
      )}

      {/* #21 Static Noise: non-flashing grainy CRT static SVG filter */}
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

      {/* #22 Downpour: slanted dense rain streaks */}
      {hasRain && (
        <div className="absolute inset-0 pointer-events-none fx-rain" />
      )}

      {/* #23 Dust Storm: sandy semi-opaque veil sweeping left/right */}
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

      {/* #20 Shaky Hands: jittered custom crosshair cursor */}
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
