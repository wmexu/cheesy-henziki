'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/i18n/I18nProvider';
import { Icon } from './Icon';
import { isAudioMuted, setAudioMuted } from '@/lib/audio';
import { stopAllCardSfx } from '@/lib/cardSfx';
import { getStoredSoundMuted, saveSoundMuted } from '@/lib/identity';

interface TopBarProps {
  subtitle?: string;
  roomCode?: string;
}

export function TopBar({ subtitle, roomCode }: TopBarProps) {
  const { locale, toggleLocale, t } = useI18n();
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const stored = getStoredSoundMuted();
    setAudioMuted(stored);
    setMuted(stored);

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = !isAudioMuted();
    setAudioMuted(next);
    if (next) stopAllCardSfx();
    saveSoundMuted(next);
    setMuted(next);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  return (
    <header className="h-[44px] w-full bg-[#312E2B] border-b border-[#45423E] px-3 flex items-center justify-between select-none shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href="/"
          className="text-[16px] font-semibold tracking-tight text-[#E6E3DF] hover:text-white transition-colors whitespace-nowrap"
        >
          {t.brand}
        </Link>

        {subtitle && (
          <>
            <span className="text-[#45423E]">|</span>
            <span className="text-[13px] text-[#9E9A94] truncate">{subtitle}</span>
          </>
        )}

        {roomCode && (
          <span className="px-2 py-0.5 text-[12px] font-medium tabular-nums bg-[#2B2926] border border-[#45423E] text-[#E6E3DF] rounded-[2px]">
            #{roomCode}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleToggleSound}
          title={muted ? t.soundOff : t.soundOn}
          aria-label={muted ? t.soundOff : t.soundOn}
          className="h-7 w-7 flex items-center justify-center rounded-[2px] bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] cursor-pointer"
        >
          <Icon name={muted ? 'volume_off' : 'volume_up'} size={16} />
        </button>

        <button
          type="button"
          onClick={toggleLocale}
          title="RU / EN"
          className="h-7 px-2 flex items-center gap-1 rounded-[2px] bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[12px] font-medium text-[#E6E3DF] cursor-pointer"
        >
          <Icon name="translate" size={14} />
          <span className="uppercase">{locale}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? t.exitFullscreen : t.fullscreen}
          aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
          className="h-7 w-7 flex items-center justify-center rounded-[2px] bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] cursor-pointer"
        >
          <Icon name={isFullscreen ? 'fullscreen_exit' : 'fullscreen'} size={16} />
        </button>
      </div>
    </header>
  );
}
