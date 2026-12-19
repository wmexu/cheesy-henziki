'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { JoinLobbyModal } from '@/components/JoinLobbyModal';
import { TopBar } from '@/components/TopBar';
import { useI18n } from '@/i18n/I18nProvider';

export default function HomePage() {
  const { t } = useI18n();
  const [joinOpen, setJoinOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#262421]">
      <TopBar />

      <main className="flex-1 flex items-center justify-center p-4">
        <section className="w-full max-w-[440px] bg-[#312E2B] border border-[#45423E] rounded-[3px] px-6 py-7 text-center">
          {/* Minimalist geometric board mark */}
          <div className="mx-auto mb-3.5 w-10 h-10 flex items-center justify-center">
            <svg viewBox="-24 -24 48 48" width="38" height="38" aria-hidden="true">
              <polygon
                points="-11,19 -22,0 -11,-19 11,-19 22,0 11,19"
                fill="#5C432D"
                stroke="#9E7853"
                strokeWidth="1.5"
              />
              <polygon points="-11,19 0,0 11,19" fill="#D7BA95" opacity="0.9" />
              <polygon points="-11,-19 0,0 -22,0" fill="#9E7853" />
              <polygon points="11,-19 0,0 22,0" fill="#9E7853" />
              <circle cx="0" cy="11" r="3.6" fill="#EFEBE2" stroke="#B8B0A0" strokeWidth="0.7" />
              <circle cx="-9.5" cy="-5.5" r="3.6" fill="#2E2C2A" stroke="#5A5650" strokeWidth="0.7" />
              <circle cx="9.5" cy="-5.5" r="3.6" fill="#9E2A2B" stroke="#C95C5D" strokeWidth="0.7" />
            </svg>
          </div>

          <h1 className="text-[22px] font-semibold tracking-tight text-[#E6E3DF]">
            {t.brand}
          </h1>
          <p className="mt-1 text-[13px] text-[#9E9A94]">{t.tagline}</p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setJoinOpen(true)}
              className="h-9 px-4 text-[13px] font-medium bg-[#3C3935] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="login" size={16} />
              <span>{t.joinLobby}</span>
            </button>

            <Link
              href="/create"
              className="h-9 px-4 text-[13px] font-semibold bg-[#629924] hover:bg-[#6EA82A] text-white rounded-[2px] inline-flex items-center gap-1.5"
            >
              <Icon name="add" size={17} />
              <span>{t.createLobby}</span>
            </Link>
          </div>
        </section>
      </main>

      <JoinLobbyModal open={joinOpen} onClose={() => setJoinOpen(false)} />
    </div>
  );
}
