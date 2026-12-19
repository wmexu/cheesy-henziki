'use client';

import React from 'react';
import { getDisasterCardDef, type CardInstance } from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { interpolate } from '@/i18n/translations';
import { CardIcon } from './CardIcon';
import { Icon } from './Icon';

interface DisasterCardsTrayProps {
  open: boolean;
  hand: CardInstance[];
  completedRounds: number;
  canPlay: boolean;
  busy: boolean;
  onPlayCard: (instanceId: string) => void;
  onOpenWiki: () => void;
  onClose: () => void;
}

export function DisasterCardsTray({
  open,
  hand,
  completedRounds,
  canPlay,
  busy,
  onPlayCard,
  onOpenWiki,
  onClose,
}: DisasterCardsTrayProps) {
  const { locale, t } = useI18n();
  const roundsUntilNext = 3 - (completedRounds % 3);

  return (
    <div
      className={`absolute left-0 right-0 bottom-0 z-30 transition-all duration-200 ease-out ${
        open
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : 'translate-y-6 opacity-0 pointer-events-none'
      }`}
    >
      <div className="relative mx-auto max-w-[560px] bg-[#2B2926] border border-[#45423E] rounded-[3px] px-4 pt-3 pb-4">
        {/* Top strip */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-[12px]">
            <Icon name="style" size={16} className="text-[#C99A3B]" />
            <span className="font-semibold text-[#E6E3DF]">
              {t.cardsButton} ({hand.length})
            </span>
            <span className="text-[#9E9A94] tabular-nums">
              · {interpolate(t.cardsNextDeal, { rounds: roundsUntilNext })}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="w-6 h-6 flex items-center justify-center rounded-[2px] text-[#9E9A94] hover:text-[#E6E3DF] hover:bg-[#3C3935] cursor-pointer"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {/* UNO-style fanned card hand */}
        {hand.length === 0 ? (
          <div className="py-7 text-center text-[12px] text-[#9E9A94]">
            {t.cardsHandEmpty}
          </div>
        ) : (
          <>
            <div className="flex items-end justify-center pt-3 pb-2 px-6 min-h-[178px] overflow-x-auto">
              {hand.map((inst, idx) => {
                const def = getDisasterCardDef(inst.cardId);
                if (!def) return null;
                const name = locale === 'ru' ? def.nameRu : def.nameEn;
                const dur = locale === 'ru' ? def.durationLabelRu : def.durationLabelEn;
                const desc = locale === 'ru' ? def.descRu : def.descEn;

                // Subtle UNO hand fan geometry
                const mid = (hand.length - 1) / 2;
                const offset = idx - mid;
                const rot = offset * 6;
                const yArc = Math.abs(offset) * 6;

                return (
                  <button
                    key={inst.instanceId}
                    type="button"
                    disabled={!canPlay || busy}
                    onClick={() => onPlayCard(inst.instanceId)}
                    style={{
                      transform: `translateY(${yArc}px) rotate(${rot}deg)`,
                      marginLeft: idx === 0 ? 0 : -14,
                      borderColor: def.accentColor,
                    }}
                    className="group relative w-[132px] h-[168px] shrink-0 bg-[#312E2B] hover:bg-[#3C3935] border-2 rounded-[3px] p-2.5 flex flex-col justify-between text-left transition-transform duration-150 hover:!-translate-y-4 hover:!rotate-0 hover:z-20 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {/* Top header */}
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-semibold tabular-nums text-[#9E9A94]">
                        #{def.id}
                      </span>
                      <span
                        className="text-[9px] font-semibold px-1 py-0.5 rounded-[2px] truncate max-w-[82px]"
                        style={{
                          color: def.accentColor,
                          backgroundColor: `${def.accentColor}22`,
                        }}
                      >
                        {dur}
                      </span>
                    </div>

                    {/* Centered recolored Game-Icon */}
                    <div className="my-1.5 flex items-center justify-center">
                      <div className="w-11 h-11 rounded-[2px] bg-[#262421] border border-[#45423E] flex items-center justify-center">
                        <CardIcon src={def.iconPath} color={def.accentColor} size={28} />
                      </div>
                    </div>

                    {/* Name & short effect */}
                    <div>
                      <div className="text-[12px] font-semibold text-[#E6E3DF] leading-tight truncate">
                        {name}
                      </div>
                      <p className="text-[10px] text-[#9E9A94] leading-tight mt-0.5 line-clamp-2">
                        {desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            {canPlay && (
              <div className="text-center text-[11px] text-[#9E9A94] mt-1">
                {t.cardsPlayHint}
              </div>
            )}
          </>
        )}

        {/* Burger menu icon in bottom-right corner -> opens 50-card Wiki */}
        <button
          type="button"
          onClick={onOpenWiki}
          title={t.cardsWikiTitle}
          aria-label={t.cardsWikiTitle}
          className="absolute bottom-2.5 right-2.5 w-8 h-8 flex items-center justify-center rounded-[2px] bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] cursor-pointer"
        >
          <Icon name="menu" size={18} />
        </button>
      </div>
    </div>
  );
}
