'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getDisasterCardDef, type ChatMessage, type PlayerColor } from '@/engine';
import { useI18n } from '@/i18n/I18nProvider';
import { interpolate } from '@/i18n/translations';
import {
  fileToCompressedBase64,
  loadFavoriteGifs,
  toggleFavoriteGif,
  type FavoriteGif,
} from '@/lib/mediaClient';
import {
  parseChatMedia,
  type ChatGifPayload,
  type ChatMediaPayload,
} from '@/lib/validation';
import { Icon } from './Icon';
import { MediaLightbox } from './MediaLightbox';

interface ChatPanelProps {
  messages: ChatMessage[];
  disabled?: boolean;
  anonymized?: boolean;
  onSend: (body: string) => Promise<void> | void;
  className?: string;
}

const DOT_BG: Record<PlayerColor, string> = {
  white: 'bg-[#EFEBE2] border-[#B8B0A0]',
  black: 'bg-[#2E2C2A] border-[#5A5650]',
  red: 'bg-[#9E2A2B] border-[#C95C5D]',
};

type GifCategoryKey =
  | 'favorites'
  | 'trending'
  | 'greetings'
  | 'reactions'
  | 'victory'
  | 'laugh'
  | 'angry'
  | 'thinking'
  | 'cat';

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function LiveGifTile({
  gif,
  isFav,
  onClick,
  onToggleFav,
  favAddLabel,
  favRemoveLabel,
  compact = false,
}: {
  gif: FavoriteGif;
  isFav: boolean;
  onClick: () => void;
  onToggleFav: (e: React.MouseEvent) => void;
  favAddLabel: string;
  favRemoveLabel: string;
  compact?: boolean;
}) {
  const [videoErr, setVideoErr] = useState(false);

  return (
    <div
      className={`group relative overflow-hidden rounded-[2px] border border-[#45423E] bg-[#262421] cursor-pointer ${
        compact ? 'h-[82px]' : 'max-w-full'
      }`}
      onClick={onClick}
    >
      {gif.mp4Url && !videoErr ? (
        <video
          src={gif.mp4Url}
          poster={gif.previewUrl || gif.gifUrl}
          autoPlay
          loop
          muted
          playsInline
          onError={() => setVideoErr(true)}
          className={
            compact
              ? 'w-full h-full object-cover block'
              : 'w-full max-h-[190px] object-contain block'
          }
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={gif.gifUrl}
          alt={gif.title || 'GIF'}
          loading="lazy"
          className={
            compact
              ? 'w-full h-full object-cover block'
              : 'w-full max-h-[190px] object-contain block'
          }
        />
      )}

      {/* Top-left hover favorite star inside GIF */}
      <button
        type="button"
        onClick={onToggleFav}
        title={isFav ? favRemoveLabel : favAddLabel}
        aria-label={isFav ? favRemoveLabel : favAddLabel}
        className={`absolute top-1 left-1 w-6 h-6 flex items-center justify-center rounded-[2px] bg-[#262421]/85 border border-[#45423E] cursor-pointer transition-opacity ${
          isFav
            ? 'opacity-100 text-[#E5B93B]'
            : 'opacity-0 group-hover:opacity-100 text-[#E6E3DF] hover:text-[#E5B93B]'
        }`}
      >
        <Icon name={isFav ? 'star' : 'star_outline'} size={15} />
      </button>
    </div>
  );
}

export function ChatPanel({
  messages,
  disabled = false,
  anonymized = false,
  onSend,
  className = '',
}: ChatPanelProps) {
  const { locale, t } = useI18n();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'gif' | 'image'>('gif');
  const [inputDragOver, setInputDragOver] = useState(false);
  const [dropzoneDragOver, setDropzoneDragOver] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<ChatMediaPayload | null>(null);

  // GIF catalog & favorites state
  const [gifCategory, setGifCategory] = useState<GifCategoryKey>('favorites');
  const [gifQuery, setGifQuery] = useState('');
  const [gifItems, setGifItems] = useState<FavoriteGif[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteGif[]>([]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFavorites(loadFavoriteGifs());
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Fetch GIFs whenever picker is open on GIF tab and query/category changes
  useEffect(() => {
    if (!pickerOpen || pickerTab !== 'gif') return;
    const trimmedQ = gifQuery.trim();
    if (!trimmedQ && gifCategory === 'favorites') {
      setGifItems(favorites);
      setGifLoading(false);
      return;
    }

    let cancelled = false;
    setGifLoading(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (trimmedQ) params.set('q', trimmedQ);
        else params.set('category', gifCategory);
        const res = await fetch(`/api/gifs?${params.toString()}`);
        const data = await res.json();
        if (!cancelled) {
          setGifItems(Array.isArray(data.items) ? data.items : []);
        }
      } catch {
        if (!cancelled) setGifItems([]);
      } finally {
        if (!cancelled) setGifLoading(false);
      }
    }, trimmedQ ? 260 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pickerOpen, pickerTab, gifCategory, gifQuery, favorites]);

  const isGifFavorited = useCallback(
    (id: string, gifUrl: string) =>
      favorites.some((f) => f.id === id || f.gifUrl === gifUrl),
    [favorites]
  );

  const handleToggleFav = useCallback((gif: FavoriteGif, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = toggleFavoriteGif(gif);
    setFavorites(updated);
  }, []);

  const sendImageFile = useCallback(
    async (file: File) => {
      if (disabled || sending) return;
      setMediaError(null);
      setSending(true);
      try {
        const src = await fileToCompressedBase64(file);
        const payload = JSON.stringify({
          __media: 'image',
          src,
          alt: file.name.slice(0, 60),
        });
        await onSend(payload);
        setPickerOpen(false);
      } catch {
        setMediaError(t.imageTooLargeError);
      } finally {
        setSending(false);
      }
    },
    [disabled, sending, onSend, t.imageTooLargeError]
  );

  const sendGif = useCallback(
    async (gif: FavoriteGif) => {
      if (disabled || sending) return;
      setSending(true);
      try {
        const payload: ChatGifPayload = {
          __media: 'gif',
          id: gif.id,
          gifUrl: gif.gifUrl,
          mp4Url: gif.mp4Url,
          previewUrl: gif.previewUrl,
          title: gif.title,
        };
        await onSend(JSON.stringify(payload));
        setPickerOpen(false);
      } finally {
        setSending(false);
      }
    },
    [disabled, sending, onSend]
  );

  const formatSystemBody = (raw: string): string => {
    try {
      const parsed = JSON.parse(raw) as {
        __sys?: string;
        name?: string;
        color?: string;
        cardId?: number;
      };
      if (!parsed || !parsed.__sys) return raw;
      const name = anonymized ? '???' : parsed.name || parsed.color || '';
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
        case 'cards_dealt':
          return t.sysCardsDealt;
        case 'meteor_hit':
          return t.sysMeteorHit;
        case 'mine_hit':
          return interpolate(t.sysMineHit, { name });
        case 'card_activated': {
          const def = parsed.cardId ? getDisasterCardDef(Number(parsed.cardId)) : undefined;
          const cardName = def
            ? locale === 'ru'
              ? def.nameRu
              : def.nameEn
            : `#${parsed.cardId ?? ''}`;
          return interpolate(t.sysCardActivated, { name, card: cardName });
        }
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

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void sendImageFile(file);
          return;
        }
      }
    }
  };

  const handleDropFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = Array.from(files).find((f) => f.type.startsWith('image/'));
    if (file) {
      void sendImageFile(file);
    }
  };

  const gifCategories: Array<{ key: GifCategoryKey; label: string }> = [
    { key: 'favorites', label: t.gifCatFavorites },
    { key: 'trending', label: t.gifCatTrending },
    { key: 'greetings', label: t.gifCatGreetings },
    { key: 'reactions', label: t.gifCatReactions },
    { key: 'victory', label: t.gifCatVictory },
    { key: 'laugh', label: t.gifCatLaugh },
    { key: 'angry', label: t.gifCatAngry },
    { key: 'thinking', label: t.gifCatThinking },
    { key: 'cat', label: t.gifCatCat },
  ];

  return (
    <>
      <aside
        className={`relative flex flex-col bg-[#312E2B] border border-[#45423E] rounded-[2px] min-h-0 ${className}`}
      >
        <div className="h-9 px-3 border-b border-[#45423E] bg-[#2B2926] flex items-center gap-2 shrink-0">
          <Icon name="chat" size={15} className="text-[#9E9A94]" />
          <span className="text-[12px] font-semibold uppercase tracking-wider text-[#9E9A94]">
            {t.chatTitle}
          </span>
        </div>

        {/* Message feed */}
        <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5 min-h-0">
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

              const media = parseChatMedia(msg.body);
              const displaySender = anonymized ? '???' : msg.displayName;

              return (
                <div key={msg.id} className="text-[13px] leading-snug break-words">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                          msg.color
                            ? DOT_BG[msg.color]
                            : 'bg-[#6B6761] border-[#827D76]'
                        }`}
                      />
                      <span className="font-medium text-[#E6E3DF] text-[12px] truncate">
                        {displaySender}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#9E9A94] tabular-nums shrink-0">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>

                  {media ? (
                    <div className="pl-4">
                      {media.__media === 'image' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={media.src}
                          alt={media.alt || 'Image'}
                          onClick={() => setLightboxMedia(media)}
                          className="max-w-full max-h-[190px] object-contain rounded-[2px] border border-[#45423E] bg-[#262421] cursor-pointer block"
                        />
                      ) : (
                        <LiveGifTile
                          gif={{
                            id: media.id,
                            title: media.title || 'GIF',
                            gifUrl: media.gifUrl,
                            mp4Url: media.mp4Url,
                            previewUrl: media.previewUrl || media.gifUrl,
                          }}
                          isFav={isGifFavorited(media.id, media.gifUrl)}
                          onClick={() => setLightboxMedia(media)}
                          onToggleFav={(e) =>
                            handleToggleFav(
                              {
                                id: media.id,
                                title: media.title || 'GIF',
                                gifUrl: media.gifUrl,
                                mp4Url: media.mp4Url,
                                previewUrl: media.previewUrl || media.gifUrl,
                              },
                              e
                            )
                          }
                          favAddLabel={t.favoriteAdd}
                          favRemoveLabel={t.favoriteRemove}
                        />
                      )}
                    </div>
                  ) : (
                    <p className="text-[#D8D4CE] pl-4">{msg.body}</p>
                  )}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Attachment Popover (+ button -> GIF / Image) */}
        {pickerOpen && !disabled && (
          <div className="absolute bottom-[49px] left-2 right-2 z-30 bg-[#2B2926] border border-[#45423E] rounded-[2px] flex flex-col max-h-[340px]">
            {/* Variant tabs: GIF | Image */}
            <div className="flex items-center justify-between border-b border-[#45423E] px-2 py-1.5 bg-[#312E2B]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setPickerTab('gif');
                    setMediaError(null);
                  }}
                  className={`h-7 px-2.5 text-[12px] font-medium rounded-[2px] flex items-center gap-1 cursor-pointer ${
                    pickerTab === 'gif'
                      ? 'bg-[#629924] text-white'
                      : 'bg-[#3C3935] text-[#E6E3DF] hover:bg-[#47443F]'
                  }`}
                >
                  <Icon name="gif" size={16} />
                  <span>{t.mediaGifTab}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickerTab('image');
                    setMediaError(null);
                  }}
                  className={`h-7 px-2.5 text-[12px] font-medium rounded-[2px] flex items-center gap-1 cursor-pointer ${
                    pickerTab === 'image'
                      ? 'bg-[#629924] text-white'
                      : 'bg-[#3C3935] text-[#E6E3DF] hover:bg-[#47443F]'
                  }`}
                >
                  <Icon name="image" size={15} />
                  <span>{t.mediaImageTab}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="w-6 h-6 flex items-center justify-center text-[#9E9A94] hover:text-[#E6E3DF] cursor-pointer"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            {pickerTab === 'image' ? (
              <div className="p-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleDropFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                {/* Dropbox-style minimalistic dashed drop area */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropzoneDragOver(true);
                  }}
                  onDragLeave={() => setDropzoneDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDropzoneDragOver(false);
                    handleDropFiles(e.dataTransfer.files);
                  }}
                  className={`w-full h-[144px] border-2 border-dashed rounded-[2px] flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                    dropzoneDragOver
                      ? 'border-[#629924] bg-[#629924]/15 text-[#E6E3DF]'
                      : 'border-[#57534E] hover:border-[#9E9A94] bg-[#262421] text-[#9E9A94]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-[2px] bg-[#3C3935] border border-[#45423E] flex items-center justify-center text-[#E6E3DF]">
                    <Icon name="add" size={20} />
                  </div>
                  <span className="text-[12px] font-medium text-[#E6E3DF]">
                    {t.dropImageTitle}
                  </span>
                  <span className="text-[11px] text-[#9E9A94]">{t.dropImageHint}</span>
                </button>
                {mediaError && (
                  <p className="mt-2 text-[11px] text-[#E6A3A3] text-center">{mediaError}</p>
                )}
              </div>
            ) : (
              <div className="flex flex-col min-h-0 flex-1">
                {/* Search bar across full GIF catalog */}
                <div className="p-2 border-b border-[#45423E]">
                  <div className="relative flex items-center">
                    <Icon
                      name="search"
                      size={15}
                      className="absolute left-2 text-[#9E9A94] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={gifQuery}
                      onChange={(e) => setGifQuery(e.target.value)}
                      placeholder={t.gifSearchPlaceholder}
                      className="w-full h-7 pl-7 pr-2 text-[12px] bg-[#3C3935] text-[#E6E3DF] placeholder-[#9E9A94] border border-[#45423E] rounded-[2px] focus:outline-none focus:border-[#629924]"
                    />
                  </div>
                </div>

                {/* Category strip (Favorites first!) */}
                {!gifQuery.trim() && (
                  <div className="flex items-center gap-1 px-2 py-1.5 overflow-x-auto border-b border-[#45423E] shrink-0">
                    {gifCategories.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setGifCategory(cat.key)}
                        className={`px-2 py-1 text-[11px] font-medium rounded-[2px] whitespace-nowrap cursor-pointer border ${
                          gifCategory === cat.key
                            ? 'bg-[#629924] border-[#629924] text-white'
                            : 'bg-[#3C3935] border-[#45423E] text-[#D8D4CE] hover:bg-[#47443F]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* GIF grid */}
                <div className="flex-1 overflow-y-auto p-2 min-h-[160px]">
                  {gifLoading ? (
                    <div className="py-10 text-center text-[12px] text-[#9E9A94]">
                      {t.gifLoading}
                    </div>
                  ) : gifItems.length === 0 ? (
                    <div className="py-8 px-3 text-center text-[12px] text-[#9E9A94]">
                      {gifCategory === 'favorites' && !gifQuery.trim()
                        ? t.gifNoFavorites
                        : t.gifNoResults}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      {gifItems.map((gif) => (
                        <LiveGifTile
                          key={gif.id}
                          gif={gif}
                          compact
                          isFav={isGifFavorited(gif.id, gif.gifUrl)}
                          onClick={() => void sendGif(gif)}
                          onToggleFav={(e) => handleToggleFav(gif, e)}
                          favAddLabel={t.favoriteAdd}
                          favRemoveLabel={t.favoriteRemove}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chat Input Bar (also accepts direct drag-and-drop of images + paste!) */}
        {disabled ? (
          <div className="px-3 py-2.5 border-t border-[#45423E] bg-[#2B2926] text-[12px] text-[#9E9A94] text-center shrink-0">
            {t.chatDisabled}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            onDragOver={(e) => {
              e.preventDefault();
              setInputDragOver(true);
            }}
            onDragLeave={() => setInputDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setInputDragOver(false);
              handleDropFiles(e.dataTransfer.files);
            }}
            className={`p-2 border-t bg-[#2B2926] flex items-center gap-1.5 shrink-0 transition-colors ${
              inputDragOver ? 'border-[#629924] bg-[#629924]/15' : 'border-[#45423E]'
            }`}
          >
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              title={`${t.mediaGifTab} / ${t.mediaImageTab}`}
              aria-label="Attach GIF or Image"
              className={`h-8 w-8 flex items-center justify-center rounded-[2px] border cursor-pointer shrink-0 ${
                pickerOpen
                  ? 'bg-[#629924] border-[#629924] text-white'
                  : 'bg-[#3C3935] hover:bg-[#47443F] border-[#45423E] text-[#E6E3DF]'
              }`}
            >
              <Icon name="add" size={18} />
            </button>

            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onPaste={handleInputPaste}
              maxLength={400}
              placeholder={inputDragOver ? t.dropImageTitle : t.chatPlaceholder}
              className={`flex-1 min-w-0 h-8 px-2.5 text-[13px] bg-[#3C3935] text-[#E6E3DF] placeholder-[#9E9A94] border rounded-[2px] focus:outline-none focus:border-[#629924] ${
                inputDragOver ? 'border-dashed border-[#629924]' : 'border-[#45423E]'
              }`}
            />

            <button
              type="submit"
              disabled={!text.trim() || sending}
              title={t.chatSend}
              aria-label={t.chatSend}
              className="h-8 w-8 flex items-center justify-center rounded-[2px] bg-[#3C3935] hover:bg-[#47443F] disabled:opacity-45 border border-[#45423E] text-[#E6E3DF] cursor-pointer shrink-0"
            >
              <Icon name="send" size={16} />
            </button>
          </form>
        )}
      </aside>

      <MediaLightbox media={lightboxMedia} onClose={() => setLightboxMedia(null)} />
    </>
  );
}
