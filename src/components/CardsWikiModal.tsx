'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { DISASTER_CARDS, type CardCategory } from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { CardIcon } from './CardIcon';
import { Icon } from './Icon';

interface CardsWikiModalProps {
  open: boolean;
  onClose: () => void;
  /** Provided silently ONLY when the current player's displayName is `wmexu1` */
  onSecretGrant?: (cardId: number) => void;
}

type FilterKey = 'all' | CardCategory;

export function CardsWikiModal({
  open,
  onClose,
  onSecretGrant,
}: CardsWikiModalProps) {
  const { locale, t } = useI18n();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DISASTER_CARDS.filter((c) => {
      if (filter !== 'all' && c.category !== filter) return false;
      if (!q) return true;
      return (
        c.nameRu.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.descRu.toLowerCase().includes(q) ||
        c.descEn.toLowerCase().includes(q) ||
        String(c.id) === q
      );
    });
  }, [filter, query]);

  if (!open) return null;

  const tabs: Array<{ key: FilterKey; label: string }> = [
    { key: 'all', label: t.cardsCatAll },
    { key: 'visual', label: t.cardsCatVisual },
    { key: 'rare_visual', label: t.cardsCatRare },
    { key: 'ultra_chaos', label: t.cardsCatUltra },
    { key: 'physical', label: t.cardsCatPhysical },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[820px] max-h-[85vh] bg-[#312E2B] border border-[#45423E] rounded-[3px] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#45423E] bg-[#2B2926] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Icon name="style" size={18} className="text-[#C99A3B]" />
            <h2 className="text-[15px] font-semibold text-[#E6E3DF]">
              {t.cardsWikiTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="w-7 h-7 flex items-center justify-center rounded-[2px] text-[#9E9A94] hover:text-[#E6E3DF] hover:bg-[#3C3935] cursor-pointer"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-[#45423E] bg-[#2B2926] flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex items-center flex-1 min-w-[180px]">
            <Icon
              name="search"
              size={15}
              className="absolute left-2.5 text-[#9E9A94] pointer-events-none"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.cardsWikiSearch}
              className="w-full h-8 pl-8 pr-3 text-[13px] bg-[#3C3935] text-[#E6E3DF] placeholder-[#9E9A94] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`h-8 px-2.5 text-[12px] font-medium rounded-[2px] border cursor-pointer ${
                  filter === tab.key
                    ? 'bg-[#629924] border-[#629924] text-white'
                    : 'bg-[#3C3935] border-[#45423E] text-[#E6E3DF] hover:bg-[#47443F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filtered.map((card) => {
            const name = locale === 'ru' ? card.nameRu : card.nameEn;
            const dur = locale === 'ru' ? card.durationLabelRu : card.durationLabelEn;
            const desc = locale === 'ru' ? card.descRu : card.descEn;

            return (
              <div
                key={card.id}
                onClick={onSecretGrant ? () => onSecretGrant(card.id) : undefined}
                className={`bg-[#2B2926] border border-[#45423E] rounded-[2px] p-3 flex items-start gap-3 ${
                  onSecretGrant ? 'cursor-pointer active:bg-[#3C3935]' : ''
                }`}
              >
                <div
                  className="w-10 h-10 rounded-[2px] bg-[#262421] border border-[#45423E] flex items-center justify-center shrink-0"
                  style={{ borderColor: `${card.accentColor}66` }}
                >
                  <CardIcon src={card.iconPath} color={card.accentColor} size={24} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[13px] font-semibold text-[#E6E3DF] truncate">
                      <span className="text-[#9E9A94] tabular-nums mr-1.5">
                        #{card.id}
                      </span>
                      {name}
                    </div>
                    <span
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded-[2px] border shrink-0 tabular-nums"
                      style={{
                        color: card.accentColor,
                        borderColor: `${card.accentColor}66`,
                        backgroundColor: `${card.accentColor}1A`,
                      }}
                    >
                      {dur}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#9E9A94] leading-snug mt-1">
                    {desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
