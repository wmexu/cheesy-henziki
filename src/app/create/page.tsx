'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DEFAULT_ROOM_SETTINGS,
  type RoomSettings,
  type TimeControlId,
} from '@/engine';
import { MUSIC_CATALOG } from '@/lib/musicCatalog';
import { interpolate } from '@/i18n/translations';
import { Icon } from '@/components/Icon';
import { TopBar } from '@/components/TopBar';
import { useI18n } from '@/i18n/I18nProvider';
import {
  getOrCreatePlayerId,
  getStoredDisplayName,
  saveDisplayName,
} from '@/lib/identity';

const TIME_OPTIONS: TimeControlId[] = ['none', '3+2', '5+0', '5+3', '10+5', '15+0'];

function SegmentButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 px-3 text-[13px] font-medium rounded-[2px] border cursor-pointer transition-colors ${
        active
          ? 'bg-[#629924] border-[#629924] text-white'
          : 'bg-[#3C3935] hover:bg-[#47443F] border-[#45423E] text-[#E6E3DF]'
      }`}
    >
      {children}
    </button>
  );
}

export default function CreateLobbyPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [displayName, setDisplayName] = useState('');
  const [settings, setSettings] = useState<RoomSettings>({ ...DEFAULT_ROOM_SETTINGS });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setDisplayName(getStoredDisplayName());
  }, []);

  const update = <K extends keyof RoomSettings>(key: K, value: RoomSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const musicQueue = settings.musicQueue ?? [];
  const handleQueueChange = (slotIdx: number, rawVal: string) => {
    const next = [...musicQueue];
    if (rawVal === 'random') {
      // Setting a slot back to Random trims this slot and any trailing slots cleanly
      next.splice(slotIdx);
    } else {
      const trackNum = Number(rawVal);
      if (!Number.isInteger(trackNum)) return;
      next[slotIdx] = trackNum;
    }
    update('musicQueue', next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 20) {
      setError(t.invalidNameError);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const playerId = getOrCreatePlayerId();
      saveDisplayName(trimmed);

      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: trimmed,
          playerId,
          settings,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.room?.code) {
        setError(data?.error || 'Failed to create lobby');
        setSubmitting(false);
        return;
      }

      router.push(`/lobby/${data.room.code}`);
    } catch {
      setError('Failed to create lobby');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#262421]">
      <TopBar subtitle={t.createPageTitle} />

      <main className="flex-1 w-full max-w-[680px] mx-auto p-4 md:p-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-[18px] font-semibold text-[#E6E3DF]">
            {t.createPageTitle}
          </h1>
          <Link
            href="/"
            className="h-8 px-2.5 text-[12px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] rounded-[2px] inline-flex items-center gap-1"
          >
            <Icon name="arrow_back" size={15} />
            <span>{t.backHome}</span>
          </Link>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#312E2B] border border-[#45423E] rounded-[3px] divide-y divide-[#45423E]"
        >
          {/* 1. Host Display Name */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
            <label className="text-[13px] font-medium text-[#E6E3DF]">
              {t.settingHostName}
            </label>
            <input
              type="text"
              required
              maxLength={20}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setError(null);
              }}
              placeholder={t.displayNamePlaceholder}
              className="h-9 px-3 text-[14px] bg-[#3C3935] text-[#E6E3DF] placeholder-[#9E9A94] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924]"
            />
          </div>

          {/* 2. Players / Mode */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
            <span className="text-[13px] font-medium text-[#E6E3DF]">
              {t.settingPlayers}
            </span>
            <div className="flex flex-wrap gap-2">
              <SegmentButton
                active={settings.mode === '2p'}
                onClick={() => update('mode', '2p')}
              >
                {t.mode2p}
              </SegmentButton>
              <SegmentButton
                active={settings.mode === '3p'}
                onClick={() => update('mode', '3p')}
              >
                {t.mode3p}
              </SegmentButton>
            </div>
          </div>

          {/* 3. Rule Variant */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
            <span className="text-[13px] font-medium text-[#E6E3DF]">
              {t.settingVariant}
            </span>
            <div className="flex flex-wrap gap-2">
              <SegmentButton
                active={settings.variant === 'russian'}
                onClick={() => update('variant', 'russian')}
              >
                {t.variantRussian}
              </SegmentButton>
              <SegmentButton
                active={settings.variant === 'english'}
                onClick={() => update('variant', 'english')}
              >
                {t.variantEnglish}
              </SegmentButton>
              <SegmentButton
                active={settings.variant === 'giveaway'}
                onClick={() => update('variant', 'giveaway')}
              >
                {t.variantGiveaway}
              </SegmentButton>
            </div>
          </div>

          {/* 4. Mandatory Capture */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
            <span className="text-[13px] font-medium text-[#E6E3DF]">
              {t.settingMandatoryCapture}
            </span>
            <div className="flex flex-wrap gap-2">
              <SegmentButton
                active={settings.mandatoryCapture}
                onClick={() => update('mandatoryCapture', true)}
              >
                {t.mandatoryOn}
              </SegmentButton>
              <SegmentButton
                active={!settings.mandatoryCapture}
                onClick={() => update('mandatoryCapture', false)}
              >
                {t.mandatoryOff}
              </SegmentButton>
            </div>
          </div>

          {/* 5. Majority Rule (when mandatory capture is enabled) */}
          <div
            className={`p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center ${
              settings.mandatoryCapture ? '' : 'opacity-45 pointer-events-none'
            }`}
          >
            <span className="text-[13px] font-medium text-[#E6E3DF]">
              {t.settingMajorityRule}
            </span>
            <div className="flex flex-wrap gap-2">
              <SegmentButton
                active={settings.majorityRule === 'any'}
                onClick={() => update('majorityRule', 'any')}
              >
                {t.majorityAny}
              </SegmentButton>
              <SegmentButton
                active={settings.majorityRule === 'max'}
                onClick={() => update('majorityRule', 'max')}
              >
                {t.majorityMax}
              </SegmentButton>
            </div>
          </div>

          {/* 6. Time Control */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
            <span className="text-[13px] font-medium text-[#E6E3DF]">
              {t.settingTimeControl}
            </span>
            <div className="flex flex-wrap gap-1.5 tabular-nums">
              {TIME_OPTIONS.map((tc) => (
                <SegmentButton
                  key={tc}
                  active={settings.timeControl === tc}
                  onClick={() => update('timeControl', tc)}
                >
                  {tc === 'none' ? t.timeNone : tc}
                </SegmentButton>
              ))}
            </div>
          </div>

          {/* 7, 8, 9: 3-Player specific rules */}
          {settings.mode === '3p' && (
            <>
              {/* 7. Turn Direction */}
              <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
                <span className="text-[13px] font-medium text-[#E6E3DF]">
                  {t.settingTurnDirection}
                </span>
                <div className="flex flex-wrap gap-2">
                  <SegmentButton
                    active={settings.turnDirection === 'cw'}
                    onClick={() => update('turnDirection', 'cw')}
                  >
                    {t.turnCw}
                  </SegmentButton>
                  <SegmentButton
                    active={settings.turnDirection === 'ccw'}
                    onClick={() => update('turnDirection', 'ccw')}
                  >
                    {t.turnCcw}
                  </SegmentButton>
                </div>
              </div>

              {/* 8. Win Condition */}
              <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
                <span className="text-[13px] font-medium text-[#E6E3DF]">
                  {t.settingWinCondition}
                </span>
                <div className="flex flex-wrap gap-2">
                  <SegmentButton
                    active={settings.winCondition === 'last_standing'}
                    onClick={() => update('winCondition', 'last_standing')}
                  >
                    {t.winLastStanding}
                  </SegmentButton>
                  <SegmentButton
                    active={settings.winCondition === 'first_eliminated'}
                    onClick={() => update('winCondition', 'first_eliminated')}
                  >
                    {t.winFirstEliminated}
                  </SegmentButton>
                </div>
              </div>

              {/* 9. On Resign / Leave */}
              <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
                <span className="text-[13px] font-medium text-[#E6E3DF]">
                  {t.settingOnResign}
                </span>
                <div className="flex flex-wrap gap-2">
                  <SegmentButton
                    active={settings.onResignBehavior === 'remove'}
                    onClick={() => update('onResignBehavior', 'remove')}
                  >
                    {t.resignRemove}
                  </SegmentButton>
                  <SegmentButton
                    active={settings.onResignBehavior === 'neutral'}
                    onClick={() => update('onResignBehavior', 'neutral')}
                  >
                    {t.resignNeutral}
                  </SegmentButton>
                </div>
              </div>
            </>
          )}

          {/* 10. Additional toggles (Color Assignment, Move Hints, In-game Chat) */}
          <div className="p-4 space-y-3">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[#9E9A94]">
              {t.settingExtras}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
              <span className="text-[13px] text-[#E6E3DF]">
                {t.colorAssignmentLabel}
              </span>
              <div className="flex flex-wrap gap-2">
                <SegmentButton
                  active={settings.colorAssignment === 'host'}
                  onClick={() => update('colorAssignment', 'host')}
                >
                  {t.colorHost}
                </SegmentButton>
                <SegmentButton
                  active={settings.colorAssignment === 'random'}
                  onClick={() => update('colorAssignment', 'random')}
                >
                  {t.colorRandom}
                </SegmentButton>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
              <span className="text-[13px] text-[#E6E3DF]">{t.showHintsLabel}</span>
              <div className="flex flex-wrap gap-2">
                <SegmentButton
                  active={settings.showHints}
                  onClick={() => update('showHints', true)}
                >
                  {t.on}
                </SegmentButton>
                <SegmentButton
                  active={!settings.showHints}
                  onClick={() => update('showHints', false)}
                >
                  {t.off}
                </SegmentButton>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
              <span className="text-[13px] text-[#E6E3DF]">{t.chatEnabledLabel}</span>
              <div className="flex flex-wrap gap-2">
                <SegmentButton
                  active={settings.chatEnabled}
                  onClick={() => update('chatEnabled', true)}
                >
                  {t.on}
                </SegmentButton>
                <SegmentButton
                  active={!settings.chatEnabled}
                  onClick={() => update('chatEnabled', false)}
                >
                  {t.off}
                </SegmentButton>
              </div>
            </div>

            {/* Disaster Cards toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
              <span className="text-[13px] text-[#E6E3DF]">{t.disasterCardsLabel}</span>
              <div className="flex flex-wrap gap-2">
                <SegmentButton
                  active={settings.disasterCardsEnabled !== false}
                  onClick={() => update('disasterCardsEnabled', true)}
                >
                  {t.on}
                </SegmentButton>
                <SegmentButton
                  active={settings.disasterCardsEnabled === false}
                  onClick={() => update('disasterCardsEnabled', false)}
                >
                  {t.off}
                </SegmentButton>
              </div>
            </div>

            {/* Background Music toggle + cascading Material 3 track queue dropdowns (1..45) */}
            <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:items-center">
              <span className="text-[13px] text-[#E6E3DF]">{t.musicLabel}</span>
              <div className="flex flex-wrap gap-2">
                <SegmentButton
                  active={settings.musicEnabled !== false}
                  onClick={() => update('musicEnabled', true)}
                >
                  {t.on}
                </SegmentButton>
                <SegmentButton
                  active={settings.musicEnabled === false}
                  onClick={() => update('musicEnabled', false)}
                >
                  {t.off}
                </SegmentButton>
              </div>
            </div>

            {settings.musicEnabled !== false && (
              <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] gap-2 sm:items-start">
                <span className="text-[13px] text-[#9E9A94] pt-1.5">
                  {t.musicQueueLabel}
                </span>
                <div className="space-y-2 min-w-0">
                  {Array.from({ length: Math.min(musicQueue.length + 1, 10) }).map(
                    (_, slotIdx) => {
                      const chosenNum = musicQueue[slotIdx];
                      const usedBefore = new Set(musicQueue.slice(0, slotIdx));
                      return (
                        <div key={slotIdx} className="flex items-center gap-2 min-w-0">
                          <span className="text-[12px] text-[#9E9A94] tabular-nums w-16 shrink-0">
                            {interpolate(t.musicTrackSlot, { n: slotIdx + 1 })}
                          </span>
                          <select
                            value={chosenNum !== undefined ? String(chosenNum) : 'random'}
                            onChange={(e) => handleQueueChange(slotIdx, e.target.value)}
                            className="w-[220px] max-w-full min-w-0 truncate h-8 px-2.5 text-[13px] bg-[#3C3935] text-[#E6E3DF] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924] cursor-pointer"
                          >
                            <option value="random">{t.musicRandom}</option>
                            {MUSIC_CATALOG.filter(
                              (tr) => !usedBefore.has(tr.num) || tr.num === chosenNum
                            ).map((tr) => (
                              <option key={tr.num} value={String(tr.num)}>
                                {tr.num}. {tr.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Submit footer */}
          <div className="p-4 bg-[#2B2926] flex flex-wrap items-center justify-between gap-3">
            {error ? (
              <span className="text-[13px] text-[#E6A3A3]">{error}</span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 text-[14px] font-semibold bg-[#629924] hover:bg-[#6EA82A] disabled:opacity-50 text-white rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="add" size={18} />
              <span>{submitting ? t.creating : t.createButton}</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
