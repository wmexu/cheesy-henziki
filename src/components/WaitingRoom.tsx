'use client';

import React, { useState } from 'react';
import type { ChatMessage, PlayerColor, RoomRecord } from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { interpolate } from '@/i18n/translations';
import { getColorsForMode, getMaxPlayersForMode } from '@/lib/validation';
import { ChatPanel } from './ChatPanel';
import { Icon } from './Icon';

interface WaitingRoomProps {
  room: RoomRecord;
  messages: ChatMessage[];
  playerId: string;
  onlineIds: Set<string>;
  onSendChat: (body: string) => Promise<void>;
  onSettingsAction: (payload: Record<string, unknown>) => Promise<void>;
}

const SWATCH_CLASS: Record<PlayerColor, string> = {
  white: 'bg-[#EFEBE2] border-[#B8B0A0]',
  black: 'bg-[#2E2C2A] border-[#66625C]',
  red: 'bg-[#9E2A2B] border-[#C95C5D]',
};

export function WaitingRoom({
  room,
  messages,
  playerId,
  onlineIds,
  onSendChat,
  onSettingsAction,
}: WaitingRoomProps) {
  const { t } = useI18n();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busy, setBusy] = useState(false);

  const me = room.players.find((p) => p.id === playerId);
  const isHost = Boolean(me?.isHost);
  const maxPlayers = getMaxPlayersForMode(room.settings.mode);
  const modeColors = getColorsForMode(room.settings.mode);
  const canStart = isHost && room.players.length >= maxPlayers;
  const hostCanPickColors = isHost && room.settings.colorAssignment === 'host';

  const colorLabel = (c: PlayerColor): string => {
    if (c === 'white') return t.colorWhite;
    if (c === 'black') return t.colorBlack;
    return t.colorRed;
  };

  const variantLabel = () => {
    if (room.settings.variant === 'russian') return t.variantRussian;
    if (room.settings.variant === 'english') return t.variantEnglish;
    return t.variantGiveaway;
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/lobby/${room.code}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const runAction = async (payload: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await onSettingsAction(payload);
    } finally {
      setBusy(false);
    }
  };

  const emptySlotCount = Math.max(0, maxPlayers - room.players.length);

  return (
    <main className="max-w-[960px] w-full mx-auto p-4 md:p-6 grid grid-cols-1 md:grid-cols-[1fr_290px] gap-4">
      {/* Left main column */}
      <div className="space-y-4">
        {/* Code & Invite header */}
        <section className="bg-[#312E2B] border border-[#45423E] rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9E9A94] mb-1">
              {t.lobbyCode}
            </div>
            <div className="text-[32px] leading-none font-bold tabular-nums tracking-[0.16em] text-[#E6E3DF]">
              {room.code}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="h-9 px-3 text-[13px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] rounded-[2px] text-[#E6E3DF] flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name={copiedCode ? 'check' : 'content_copy'} size={16} />
              <span>{copiedCode ? t.copied : t.copyCode}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="h-9 px-3 text-[13px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] rounded-[2px] text-[#E6E3DF] flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name={copiedLink ? 'check' : 'link'} size={16} />
              <span>{copiedLink ? t.copied : t.copyLink}</span>
            </button>
          </div>
        </section>

        {/* Player slots */}
        <section className="bg-[#312E2B] border border-[#45423E] rounded-[2px]">
          <div className="px-4 py-2.5 border-b border-[#45423E] bg-[#2B2926] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Icon name="group" size={16} className="text-[#9E9A94]" />
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#9E9A94]">
                {t.playersSection} ({room.players.length}/{maxPlayers})
              </h2>
            </div>

            {hostCanPickColors && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction({ action: 'shuffle_colors' })}
                className="h-7 px-2.5 text-[12px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] rounded-[2px] text-[#E6E3DF] flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="shuffle" size={14} />
                <span>{t.shuffleColors}</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[#45423E]">
            {room.players.map((p) => {
              const isOnline = onlineIds.has(p.id) || p.id === playerId;
              return (
                <div
                  key={p.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      title={colorLabel(p.color)}
                      className={`w-4 h-4 rounded-full border shrink-0 ${SWATCH_CLASS[p.color]}`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-medium text-[#E6E3DF] truncate">
                          {p.displayName}
                        </span>
                        {p.isHost && (
                          <span className="px-1.5 py-0.5 text-[11px] bg-[#C99A3B]/20 text-[#C99A3B] border border-[#C99A3B]/40 rounded-[2px]">
                            {t.hostBadge}
                          </span>
                        )}
                        {p.id === playerId && (
                          <span className="px-1.5 py-0.5 text-[11px] bg-[#3C3935] text-[#E6E3DF] rounded-[2px]">
                            {t.youBadge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[12px] text-[#9E9A94] mt-0.5">
                        <span>{colorLabel(p.color)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isOnline ? 'bg-[#629924]' : 'bg-[#66625C]'
                            }`}
                          />
                          {isOnline ? t.online : t.offline}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {hostCanPickColors && (
                      <div className="flex items-center gap-1 bg-[#262421] p-1 rounded-[2px] border border-[#45423E]">
                        {modeColors.map((c) => (
                          <button
                            key={c}
                            type="button"
                            disabled={busy}
                            title={colorLabel(c)}
                            onClick={() =>
                              runAction({
                                action: 'assign_color',
                                targetPlayerId: p.id,
                                color: c,
                              })
                            }
                            className={`w-5 h-5 rounded-[2px] flex items-center justify-center cursor-pointer ${
                              p.color === c
                                ? 'ring-1 ring-[#629924] bg-[#3C3935]'
                                : 'opacity-60 hover:opacity-100'
                            }`}
                          >
                            <span
                              className={`w-3 h-3 rounded-full border ${SWATCH_CLASS[c]}`}
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    {isHost && !p.isHost && (
                      <button
                        type="button"
                        disabled={busy}
                        title={t.kick}
                        onClick={() =>
                          runAction({ action: 'kick', targetPlayerId: p.id })
                        }
                        className="h-7 px-2 text-[12px] bg-[#3C3935] hover:bg-[#A83B3B] border border-[#45423E] hover:border-[#A83B3B] rounded-[2px] text-[#E6E3DF] flex items-center gap-1 cursor-pointer"
                      >
                        <Icon name="person_remove" size={14} />
                        <span>{t.kick}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {Array.from({ length: emptySlotCount }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="px-4 py-3 flex items-center gap-3 text-[#9E9A94]"
              >
                <span className="w-4 h-4 rounded-full border border-dashed border-[#5A5650]" />
                <span className="text-[13px]">{t.emptySlot}</span>
              </div>
            ))}
          </div>

          {room.settings.colorAssignment === 'random' && (
            <div className="px-4 py-2 border-t border-[#45423E] bg-[#2B2926] text-[12px] text-[#9E9A94]">
              {t.randomColorsNotice}
            </div>
          )}
        </section>

        {/* Compact rules summary */}
        <section className="bg-[#312E2B] border border-[#45423E] rounded-[2px] p-4">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#9E9A94] mb-3">
            {t.rulesSummary}
          </h3>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-[13px]">
            <div>
              <dt className="text-[11px] text-[#9E9A94]">{t.settingPlayers}</dt>
              <dd className="text-[#E6E3DF] font-medium">
                {room.settings.mode === '3p' ? t.mode3p : t.mode2p}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#9E9A94]">{t.settingVariant}</dt>
              <dd className="text-[#E6E3DF] font-medium">{variantLabel()}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#9E9A94]">{t.settingTimeControl}</dt>
              <dd className="text-[#E6E3DF] font-medium tabular-nums">
                {room.settings.timeControl === 'none'
                  ? t.timeNone
                  : room.settings.timeControl}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#9E9A94]">
                {t.settingMandatoryCapture}
              </dt>
              <dd className="text-[#E6E3DF] font-medium">
                {room.settings.mandatoryCapture ? t.mandatoryOn : t.mandatoryOff}
              </dd>
            </div>
            {room.settings.mandatoryCapture && (
              <div>
                <dt className="text-[11px] text-[#9E9A94]">{t.settingMajorityRule}</dt>
                <dd className="text-[#E6E3DF] font-medium">
                  {room.settings.majorityRule === 'max'
                    ? t.majorityMax
                    : t.majorityAny}
                </dd>
              </div>
            )}
            {room.settings.mode === '3p' && (
              <>
                <div>
                  <dt className="text-[11px] text-[#9E9A94]">
                    {t.settingTurnDirection}
                  </dt>
                  <dd className="text-[#E6E3DF] font-medium">
                    {room.settings.turnDirection === 'cw' ? t.turnCw : t.turnCcw}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#9E9A94]">
                    {t.settingWinCondition}
                  </dt>
                  <dd className="text-[#E6E3DF] font-medium">
                    {room.settings.winCondition === 'last_standing'
                      ? t.winLastStanding
                      : t.winFirstEliminated}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#9E9A94]">{t.settingOnResign}</dt>
                  <dd className="text-[#E6E3DF] font-medium">
                    {room.settings.onResignBehavior === 'remove'
                      ? t.resignRemove
                      : t.resignNeutral}
                  </dd>
                </div>
              </>
            )}
            <div>
              <dt className="text-[11px] text-[#9E9A94]">{t.showHintsLabel}</dt>
              <dd className="text-[#E6E3DF] font-medium">
                {room.settings.showHints ? t.on : t.off}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#9E9A94]">{t.chatEnabledLabel}</dt>
              <dd className="text-[#E6E3DF] font-medium">
                {room.settings.chatEnabled ? t.on : t.off}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#9E9A94]">{t.disasterCardsLabel}</dt>
              <dd className="text-[#E6E3DF] font-medium">
                {room.settings.disasterCardsEnabled !== false ? t.on : t.off}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#9E9A94]">{t.musicLabel}</dt>
              <dd className="text-[#E6E3DF] font-medium">
                {room.settings.musicEnabled !== false ? t.on : t.off}
              </dd>
            </div>
          </dl>
        </section>

        {/* Start Game footer */}
        <div className="flex items-center justify-between gap-3">
          {isHost ? (
            <button
              type="button"
              disabled={!canStart || busy}
              onClick={() => runAction({ action: 'start' })}
              className="h-10 px-5 text-[14px] font-semibold bg-[#629924] hover:bg-[#6EA82A] disabled:bg-[#3C3935] disabled:text-[#9E9A94] text-white rounded-[2px] flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Icon name="play_arrow" size={20} />
              <span>
                {canStart
                  ? t.startGame
                  : interpolate(t.waitingForPlayers, {
                      current: room.players.length,
                      max: maxPlayers,
                    })}
              </span>
            </button>
          ) : (
            <div className="h-10 px-4 bg-[#312E2B] border border-[#45423E] rounded-[2px] text-[13px] text-[#9E9A94] flex items-center">
              {room.players.length < maxPlayers
                ? interpolate(t.waitingForPlayers, {
                    current: room.players.length,
                    max: maxPlayers,
                  })
                : t.waitingForHost}
            </div>
          )}
        </div>
      </div>

      {/* Right column: lobby chat */}
      <ChatPanel
        messages={messages}
        onSend={onSendChat}
        className="h-[440px] md:h-[560px]"
      />
    </main>
  );
}
