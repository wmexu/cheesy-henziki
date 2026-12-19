'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/i18n/I18nProvider';
import {
  getOrCreatePlayerId,
  getStoredDisplayName,
  saveDisplayName,
} from '@/lib/identity';
import { Icon } from './Icon';

interface JoinLobbyModalProps {
  open: boolean;
  onClose: () => void;
}

export function JoinLobbyModal({ open, onClose }: JoinLobbyModalProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [digits, setDigits] = useState<[string, string, string, string]>(['', '', '', '']);
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([null, null, null, null]);

  useEffect(() => {
    if (open) {
      setDisplayName(getStoredDisplayName());
      setDigits(['', '', '', '']);
      setError(null);
      setTimeout(() => inputRefs.current[0]?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const setDigitAt = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits] as [string, string, string, string];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Support pasting or fast multi-digit entry
    const next = [...digits] as [string, string, string, string];
    for (let i = 0; i < cleaned.length && index + i < 4; i++) {
      next[index + i] = cleaned[i];
    }
    setDigits(next);
    setError(null);

    const nextFocus = Math.min(3, index + cleaned.length);
    if (index + cleaned.length < 4) {
      inputRefs.current[nextFocus]?.focus();
    } else {
      inputRefs.current[3]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits] as [string, string, string, string];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits] as [string, string, string, string];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && index < 3) {
      inputRefs.current[index + 1]?.focus();
      e.preventDefault();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const next: [string, string, string, string] = [
      pasted[0] ?? '',
      pasted[1] ?? '',
      pasted[2] ?? '',
      pasted[3] ?? '',
    ];
    setDigits(next);
    setError(null);
    const focusIdx = Math.min(3, pasted.length);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = digits.join('');
    const trimmedName = displayName.trim();

    if (!/^\d{4}$/.test(code)) {
      setError(t.invalidCodeError);
      return;
    }
    if (trimmedName.length < 2 || trimmedName.length > 20) {
      setError(t.invalidNameError);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const playerId = getOrCreatePlayerId();
      saveDisplayName(trimmedName);

      const res = await fetch(`/api/rooms/${code}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, displayName: trimmedName }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 404) {
          setError(t.roomNotFoundError);
        } else if (data?.code === 'room_full') {
          setError(t.roomFullError);
        } else if (data?.code === 'game_started') {
          setError(t.gameStartedError);
        } else {
          setError(data?.error || t.roomNotFoundError);
        }
        setLoading(false);
        return;
      }

      router.push(`/lobby/${code}`);
      onClose();
    } catch {
      setError(t.roomNotFoundError);
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[360px] bg-[#312E2B] border border-[#45423E] rounded-[3px] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[16px] font-semibold text-[#E6E3DF]">
            {t.joinModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="w-7 h-7 flex items-center justify-center rounded-[2px] text-[#9E9A94] hover:text-[#E6E3DF] hover:bg-[#3C3935] cursor-pointer"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#9E9A94] mb-2">
              {t.roomCodeLabel}
            </label>
            <div className="grid grid-cols-4 gap-2" onPaste={handlePaste}>
              {[0, 1, 2, 3].map((idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  value={digits[idx]}
                  onChange={(e) => setDigitAt(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="h-12 text-center text-[22px] font-semibold tabular-nums bg-[#3C3935] text-[#E6E3DF] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924]"
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#9E9A94] mb-1.5">
              {t.displayNameLabel}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setError(null);
              }}
              maxLength={20}
              placeholder={t.displayNamePlaceholder}
              className="w-full h-9 px-3 text-[14px] bg-[#3C3935] text-[#E6E3DF] placeholder-[#9E9A94] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924]"
            />
          </div>

          {error && (
            <div className="px-3 py-2 text-[12px] text-[#E6A3A3] bg-[#A83B3B]/20 border border-[#A83B3B] rounded-[2px]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 text-[13px] font-medium bg-[#3C3935] hover:bg-[#47443F] text-[#E6E3DF] border border-[#45423E] rounded-[2px] cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="h-9 px-4 text-[13px] font-medium bg-[#629924] hover:bg-[#6EA82A] disabled:opacity-50 text-white rounded-[2px] flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="login" size={16} />
              <span>{t.enterLobby}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
