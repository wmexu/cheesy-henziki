'use client';

import React, { useEffect, useState } from 'react';
import type { ChatMediaPayload } from '@/lib/validation';
import { Icon } from './Icon';

interface MediaLightboxProps {
  media: ChatMediaPayload | null;
  onClose: () => void;
}

export function MediaLightbox({ media, onClose }: MediaLightboxProps) {
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setVideoFailed(false);
  }, [media]);

  useEffect(() => {
    if (!media) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [media, onClose]);

  if (!media) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="fixed top-4 right-4 h-9 w-9 flex items-center justify-center rounded-[2px] bg-[#312E2B] hover:bg-[#47443F] border border-[#45423E] text-[#E6E3DF] cursor-pointer"
      >
        <Icon name="close" size={20} />
      </button>

      <div
        className="max-w-[90vw] max-h-[86vh] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {media.__media === 'image' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={media.src}
            alt={media.alt || 'Image'}
            className="max-w-[90vw] max-h-[86vh] object-contain border border-[#45423E] rounded-[2px] bg-[#262421]"
          />
        ) : media.mp4Url && !videoFailed ? (
          <video
            src={media.mp4Url}
            poster={media.previewUrl || media.gifUrl}
            autoPlay
            loop
            muted
            playsInline
            onError={() => setVideoFailed(true)}
            className="max-w-[90vw] max-h-[86vh] object-contain border border-[#45423E] rounded-[2px] bg-[#262421]"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={media.gifUrl}
            alt={media.title || 'GIF'}
            className="max-w-[90vw] max-h-[86vh] object-contain border border-[#45423E] rounded-[2px] bg-[#262421]"
          />
        )}
      </div>
    </div>
  );
}
