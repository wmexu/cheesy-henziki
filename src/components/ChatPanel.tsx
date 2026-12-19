'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage, PlayerColor } from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { interpolate } from '@/i18n/translations';
import { Icon } from './Icon';

interface ChatPanelProps {
  messages: ChatMessage[];
  disabled?: boolean;
  onSend: (body: string) => Promise<void> | void;
  className?: string;
}

const DOT_BG: Record<PlayerColor, string> = {
  white: 'bg-[#EFEBE2] border-[#B8B0A0]',
  black: 'bg-[#2E2C2A] border-[#5A5650]',
  red: 'bg-[#9E2A2B] border-[#C95C5D]',
};

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ChatPanel({
  messages,
  disabled = false,
  onSend,
  className = '',
}: ChatPanelProps) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const formatSystemBody = (raw: string): string => {
    try {
      const parsed = JSON.parse(raw) as {
        __sys?: string;
        name?: string;
        color?: string;
        reason?: string;
      };
      if (!parsed || !parsed.__sys) return raw;
      const name = parsed.name || parsed.color || '';
      switch (parsed.__sys) {
        case 'joined':
          return interpolate(t.sysJoined, { name });
        case 'kicked':
          return interpolate(t.sysKicked, { name });
        case 'started':
          return t.sysStarted;
        case 'rematch':
          return interpolate(t.sysRematch, { name });
        case 'promoted':
          return interpolate(t.sysPromoted, { name });
        case 'eliminated':
          return interpolate(t.sysEliminated, { name });
        case 'resigned':
          return interpolate(t.sysResigned, { name });
        case 'timeout':
          return interpolate(t.sysTimeout, { name });
        case 'winner':
          return interpolate(t.sysWinner, { name });
        case 'draw':
          return t.sysDraw;
        case 'draw_offered':
          return interpolate(t.sysDrawOffered, { name });
        case 'draw_declined':
          return interpolate(t.sysDrawDeclined, { name });
        default:
          return raw;
      }
    } catch {
      return raw;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled || sending) return;
    setSending(true);
    setText('');
    try {
      await onSend(trimmed);
    } finally {
      setSending(false);
    }
  };

  return (
    <aside
      className={`flex flex-col bg-[#312E2B] border border-[#45423E] rounded-[2px] min-h-0 ${className}`}
    >
      <div className="h-9 px-3 border-b border-[#45423E] bg-[#2B2926] flex items-center gap-2 shrink-0">
        <Icon name="chat" size={15} className="text-[#9E9A94]" />
        <span className="text-[12px] font-semibold uppercase tracking-wider text-[#9E9A94]">
          {t.chatTitle}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 min-h-0">
        {messages.length === 0 ? (
          <p className="text-[12px] text-[#9E9A94] text-center py-6">{t.chatEmpty}</p>
        ) : (
          messages.map((msg) => {
            if (msg.isSystem) {
              return (
                <div
                  key={msg.id}
                  className="text-[12px] text-[#9E9A94] leading-snug py-0.5 border-l-2 border-[#45423E] pl-2"
                >
                  <span>{formatSystemBody(msg.body)}</span>
                </div>
              );
            }
            return (
              <div key={msg.id} className="text-[13px] leading-snug break-words">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                        msg.color
                          ? DOT_BG[msg.color]
                          : 'bg-[#6B6761] border-[#827D76]'
                      }`}
                    />
                    <span className="font-medium text-[#E6E3DF] text-[12px] truncate">
                      {msg.displayName}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#9E9A94] tabular-nums shrink-0">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
                <p className="text-[#D8D4CE] pl-4">{msg.body}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {disabled ? (
        <div className="px-3 py-2.5 border-t border-[#45423E] bg-[#2B2926] text-[12px] text-[#9E9A94] text-center shrink-0">
          {t.chatDisabled}
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="p-2 border-t border-[#45423E] bg-[#2B2926] flex items-center gap-1.5 shrink-0"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={400}
            placeholder={t.chatPlaceholder}
            className="flex-1 min-w-0 h-8 px-2.5 text-[13px] bg-[#3C3935] text-[#E6E3DF] placeholder-[#9E9A94] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924]"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            title={t.chatSend}
            aria-label={t.chatSend}
            className="h-8 w-8 flex items-center justify-center rounded-[2px] bg-[#3C3935] hover:bg-[#47443F] disabled:opacity-45 border border-[#45423E] text-[#E6E3DF] cursor-pointer"
          >
            <Icon name="send" size={16} />
          </button>
        </form>
      )}
    </aside>
  );
}
