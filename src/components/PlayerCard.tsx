'use client';

import React from 'react';
import type { PlayerColor, RoomPlayer } from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';

interface PlayerCardProps {
  player: RoomPlayer;
  pieceCount: number;
  clockMs: number | null;
  isActiveTurn: boolean;
  isEliminated: boolean;
  isSelf: boolean;
  isOnline: boolean;
  blindClock?: boolean;
  anonymized?: boolean;
}

const COLOR_DOT_STYLES: Record<PlayerColor, string> = {
  white: 'bg-[#EFEBE2] border-[#B8B0A0]',
  black: 'bg-[#2E2C2A] border-[#5A5650]',
  red: 'bg-[#9E2A2B] border-[#C95C5D]',
};

export function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.ceil(clamped / 1000);
  if (clamped > 0 && clamped < 10_000) {
    const secs = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:0${secs}.${tenths}`;
  }
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function PlayerCard({
  player,
  pieceCount,
  clockMs,
  isActiveTurn,
  isEliminated,
  isSelf,
  isOnline,
  blindClock = false,
  anonymized = false,
}: PlayerCardProps) {
  const { t } = useI18n();

  const isLowTime = clockMs !== null && clockMs > 0 && clockMs <= 30_000;
  const isCriticalTime = clockMs !== null && clockMs <= 10_000;

  return (
    <div
      className={`bg-[#312E2B] rounded-[2px] border p-2.5 transition-colors ${
        isActiveTurn && !isEliminated
          ? 'border-[#629924]'
          : 'border-[#45423E]'
      } ${isEliminated ? 'opacity-55' : ''}`}
    >
      {/* Active turn flat bar indicator */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-3.5 h-3.5 rounded-full border shrink-0 ${COLOR_DOT_STYLES[player.color]}`}
          />
          <span className="text-[13px] font-medium text-[#E6E3DF] truncate">
            {anonymized ? '???' : player.displayName}
          </span>
        </div>

        <span
          title={isOnline ? t.online : t.offline}
          className={`w-2 h-2 rounded-full shrink-0 ${
            isOnline ? 'bg-[#629924]' : 'bg-[#66625C]'
          }`}
        />
      </div>

      {/* Badges row */}
      {(isSelf || isEliminated) && (
        <div className="flex items-center gap-1.5 mb-2">
          {isSelf && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#3C3935] text-[#E6E3DF]">
              {t.youBadge}
            </span>
          )}
          {isEliminated && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#A83B3B]/30 text-[#E6A3A3] border border-[#A83B3B]/60">
              {t.eliminatedBadge}
            </span>
          )}
        </div>
      )}

      {/* Piece counter & timer row (draughts.io compact style) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13px] text-[#9E9A94] tabular-nums">
          <span
            className={`w-2.5 h-2.5 rounded-full border ${COLOR_DOT_STYLES[player.color]}`}
          />
          <span className="font-medium text-[#E6E3DF]">
            {anonymized ? '—' : pieceCount}
          </span>
        </div>

        {clockMs !== null && (
          <div
            className={`px-2 py-0.5 rounded-[2px] text-[14px] font-semibold tabular-nums border ${
              isActiveTurn && !isEliminated
                ? !blindClock && isCriticalTime
                  ? 'bg-[#A83B3B] border-[#A83B3B] text-white'
                  : !blindClock && isLowTime
                  ? 'bg-[#C99A3B] border-[#C99A3B] text-[#262421]'
                  : 'bg-[#629924] border-[#629924] text-white'
                : 'bg-[#262421] border-[#45423E] text-[#E6E3DF]'
            }`}
          >
            {blindClock ? '--:--' : formatClockMs(clockMs)}
          </div>
        )}
      </div>
    </div>
  );
}
