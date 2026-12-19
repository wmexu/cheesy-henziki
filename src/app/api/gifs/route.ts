import { NextResponse } from 'next/server';

export interface GifItem {
  id: string;
  title: string;
  gifUrl: string;
  mp4Url?: string;
  previewUrl: string;
}

const CACHE = new Map<string, { items: GifItem[]; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

const CATEGORY_QUERIES: Record<string, string> = {
  trending: 'reaction meme',
  greetings: 'hello hi wave',
  reactions: 'shocked wow clap',
  victory: 'victory gg win celebrate',
  laugh: 'laughing lol haha',
  angry: 'rage angry table flip',
  thinking: 'thinking hmm chess',
  cat: 'funny cat',
};

function toSlug(q: string): string {
  return q
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0400-\u04ff\s-]/g, '')
    .replace(/\s+/g, '-');
}

async function fetchFromTenor(query: string): Promise<GifItem[]> {
  const slug = encodeURIComponent(toSlug(query) || 'trending');
  const url = `https://tenor.com/search/${slug}-gifs`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    next: { revalidate: 300 },
  });
  if (!res.ok) return [];
  const html = await res.text();

  // Extract media.tenor.com GIFs and MP4s and pair them by base filename
  const gifMatches = [
    ...html.matchAll(
      /https:\/\/media\.tenor\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+)\.gif/g
    ),
  ];
  const mp4Matches = [
    ...html.matchAll(
      /https:\/\/media\.tenor\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+)\.mp4/g
    ),
  ];

  const mp4ByName = new Map<string, string>();
  for (const m of mp4Matches) {
    const fileBase = m[2];
    if (!mp4ByName.has(fileBase)) {
      mp4ByName.set(fileBase, m[0]);
    }
  }

  const seen = new Set<string>();
  const items: GifItem[] = [];
  for (const m of gifMatches) {
    const fullUrl = m[0];
    const token = m[1];
    const fileBase = m[2];
    if (seen.has(fileBase)) continue;
    seen.add(fileBase);

    const title = fileBase.replace(/[-_]+/g, ' ').slice(0, 60);
    items.push({
      id: `tenor_${token}`,
      title,
      gifUrl: fullUrl,
      mp4Url: mp4ByName.get(fileBase),
      previewUrl: fullUrl,
    });
    if (items.length >= 24) break;
  }

  return items;
}

async function fetchFromGiphy(query: string): Promise<GifItem[]> {
  const slug = encodeURIComponent(toSlug(query) || 'reaction');
  const url = `https://giphy.com/search/${slug}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
    },
    next: { revalidate: 300 },
  });
  if (!res.ok) return [];
  const html = await res.text();

  const ids = [
    ...new Set(
      [
        ...html.matchAll(
          /https:\/\/media\d*\.giphy\.com\/media\/(?:v1\.[^/]+\/)?([a-zA-Z0-9]{10,24})\//g
        ),
      ].map((m) => m[1])
    ),
  ];

  return ids.slice(0, 24).map((id) => ({
    id: `giphy_${id}`,
    title: query,
    gifUrl: `https://media.giphy.com/media/${id}/giphy.gif`,
    previewUrl: `https://media.giphy.com/media/${id}/200w.gif`,
  }));
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQ = (searchParams.get('q') ?? '').trim().slice(0, 80);
    const category = (searchParams.get('category') ?? 'trending').trim().toLowerCase();

    const effectiveQuery = rawQ || CATEGORY_QUERIES[category] || 'reaction meme';
    const cacheKey = effectiveQuery.toLowerCase();

    const cached = CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json({ items: cached.items, cached: true });
    }

    let items: GifItem[] = [];
    try {
      items = await fetchFromTenor(effectiveQuery);
    } catch {
      items = [];
    }

    if (items.length < 4) {
      try {
        const giphyItems = await fetchFromGiphy(effectiveQuery);
        if (giphyItems.length > items.length) {
          items = giphyItems;
        }
      } catch {
        // ignore fallback error
      }
    }

    if (items.length > 0) {
      CACHE.set(cacheKey, { items, expiresAt: Date.now() + CACHE_TTL_MS });
      if (CACHE.size > 120) {
        const firstKey = CACHE.keys().next().value;
        if (firstKey) CACHE.delete(firstKey);
      }
    }

    return NextResponse.json({ items });
  } catch (err) {
    console.error('GET /api/gifs error:', err);
    return NextResponse.json({ items: [] });
  }
}
