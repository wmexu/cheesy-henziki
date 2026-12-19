'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  getDisasterCardDef,
  type CardActivationNotice,
  type RoomPlayer,
} from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { interpolate } from '@/i18n/translations';
import { playCardSfx } from '@/lib/cardSfx';
import { CardIcon } from './CardIcon';

interface CardActivationBannerProps {
  notice: CardActivationNotice | null;
  players: RoomPlayer[];
  anonymized?: boolean;
}

export function CardActivationBanner({
  notice,
  players,
  anonymized = false,
}: CardActivationBannerProps) {
  const { locale, t } = useI18n();
  const [visibleNotice, setVisibleNotice] = useState<CardActivationNotice | null>(null);
  const lastSeenIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!notice || notice.id === lastSeenIdRef.current) return;
    lastSeenIdRef.current = notice.id;

    // Only trigger for fresh activations (not stale historical notice on page reload > 15s old)
    if (Date.now() - notice.activatedAt > 15_000) return;

    setVisibleNotice(notice);
    playCardSfx(notice.cardId);

    const timer = setTimeout(() => {
      setVisibleNotice((cur) => (cur?.id === notice.id ? null : cur));
    }, 5500);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!visibleNotice) return null;

  const def = getDisasterCardDef(visibleNotice.cardId);
  if (!def) return null;

  const name = locale === 'ru' ? def.nameRu : def.nameEn;
  const dur = locale === 'ru' ? def.durationLabelRu : def.durationLabelEn;
  const desc = locale === 'ru' ? def.descRu : def.descEn;
  const actorName = anonymized
    ? '???'
    : players.find((p) => p.color === visibleNotice.activatedBy)?.displayName ??
      visibleNotice.activatedBy;

  return (
    <div
      onClick={() => setVisibleNotice(null)}
      className="absolute top-2 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-[400px] bg-[#312E2B] border-2 rounded-[2px] px-3 py-2.5 flex items-start gap-3 cursor-pointer animate-[fadeIn_160ms_ease-out]"
      style={{ borderColor: def.accentColor }}
    >
      <div className="w-10 h-10 rounded-[2px] bg-[#262421] border border-[#45423E] flex items-center justify-center shrink-0">
        <CardIcon src={def.iconPath} color={def.accentColor} size={26} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#E6E3DF] truncate">
            {name}
          </span>
          <span
            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] shrink-0 tabular-nums"
            style={{
              color: def.accentColor,
              backgroundColor: `${def.accentColor}22`,
            }}
          >
            {dur}
          </span>
        </div>
        <div className="text-[11px] text-[#C99A3B] mt-0.5">
          {interpolate(t.cardsActivatedBy, { name: actorName })}
        </div>
        <p className="text-[11px] text-[#D8D4CE] leading-snug mt-0.5">{desc}</p>
      </div>
    </div>
  );
}
