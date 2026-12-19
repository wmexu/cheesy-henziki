export interface MusicTrack {
  /** 1-based display number (1..45, mapping playlist tracks #4..#48) */
  num: number;
  /** Original 1-based position in the 66-track YouTube playlist (4..48) */
  playlistPos: number;
  youtubeId: string;
  title: string;
  author: string;
  durationSec: number;
}

/**
 * Infinitode 2 Soundtrack [Stereo] by Cinex (YouTube playlist PL9FjcKI-cWhUV6afvieWuV2sf3Ozlyjo4)
 * Strictly tracks #4 through #48 (excluding 1-3 and 49-66).
 */
export const MUSIC_CATALOG: MusicTrack[] = [
  { num: 1, playlistPos: 4, youtubeId: 'nBHXoV-5WwM', title: '[1.2] 4mat - Blank page [Stereo]', author: 'Cinex', durationSec: 565 },
  { num: 2, playlistPos: 5, youtubeId: '4Mz4dsx5s-E', title: '[1.3] Floppi - So close [Stereo]', author: 'Cinex', durationSec: 125 },
  { num: 3, playlistPos: 6, youtubeId: 'pH6iCVzq_yE', title: '[1.4] Organic - mitrax.chip [Stereo]', author: 'Cinex', durationSec: 99 },
  { num: 4, playlistPos: 7, youtubeId: 'f34f-MQWtHg', title: '[1.5 / DQ1] Zalza vs Floppi - Alanya Spring [Stereo]', author: 'Cinex', durationSec: 173 },
  { num: 5, playlistPos: 8, youtubeId: 'VdDuW0sUZ1w', title: '[1.6] Dubmood - ST Style [Stereo]', author: 'Cinex', durationSec: 116 },
  { num: 6, playlistPos: 9, youtubeId: 'gWksfieHh3E', title: '[1.7] Zalza - göte går på tivoli [Stereo]', author: 'Cinex', durationSec: 89 },
  { num: 7, playlistPos: 10, youtubeId: 'e5kCwF8OjDk', title: "[1.8] Bboll - Mr. Spock's cryo-bed [Stereo]", author: 'Cinex', durationSec: 87 },
  { num: 8, playlistPos: 11, youtubeId: 'Mwd8ouvvfV4', title: '[1.b1] 4mat - chip shop [Stereo]', author: 'Cinex', durationSec: 142 },
  { num: 9, playlistPos: 12, youtubeId: 'IoHkzc2CRwk', title: '[2.1] Ogge - kuk [Stereo]', author: 'Cinex', durationSec: 67 },
  { num: 10, playlistPos: 13, youtubeId: '_-7DtgHeDFY', title: '[2.2] Chromag - Shock therapy 23 [Stereo]', author: 'Cinex', durationSec: 73 },
  { num: 11, playlistPos: 14, youtubeId: 'PU9sWZ3LdsE', title: '[2.3] - Maktone - Class cracktro #15 [Stereo]', author: 'Cinex', durationSec: 66 },
  { num: 12, playlistPos: 15, youtubeId: 'ODCGv-UBY5E', title: '[2.4] rts & addict - Ghost [Stereo]', author: 'Cinex', durationSec: 77 },
  { num: 13, playlistPos: 16, youtubeId: 'oqvyidCUgfQ', title: '[2.5] radix & interpolm - Dragon atlas [Stereo]', author: 'Cinex', durationSec: 151 },
  { num: 14, playlistPos: 17, youtubeId: 'kKjQYAA5iZ0', title: "[2.6] grim & mel o'dee - Scissors mix [Stereo]", author: 'Cinex', durationSec: 79 },
  { num: 15, playlistPos: 18, youtubeId: 'brs5DeQ68mM', title: '[2.7] Hyochan - Sleepy sunflower [Stereo]', author: 'Cinex', durationSec: 119 },
  { num: 16, playlistPos: 19, youtubeId: 'HXB_JtKvnHw', title: '[2.8] Topaz - Ablib o Mintooz [Stereo]', author: 'Cinex', durationSec: 65 },
  { num: 17, playlistPos: 20, youtubeId: '82F6SH0eVwE', title: '[2.b1] Zalza - Dancing Midgets [Stereo]', author: 'Cinex', durationSec: 89 },
  { num: 18, playlistPos: 21, youtubeId: 'D2LlPk8lULI', title: '[3.1] Zaiko - Knas [Stereo]', author: 'Cinex', durationSec: 95 },
  { num: 19, playlistPos: 22, youtubeId: 'OjqtCEy9yR8', title: '[3.2] Mattis - bergsmätaren lever [Stereo]', author: 'Cinex', durationSec: 61 },
  { num: 20, playlistPos: 23, youtubeId: '1wvApPbrFrs', title: '[3.3] Carter - Dead feelings [Stereo]', author: 'Cinex', durationSec: 165 },
  { num: 21, playlistPos: 24, youtubeId: 'W3XuB5neKDg', title: '[3.4] Dubmood & Nadom - Chicago chiphop [Stereo]', author: 'Cinex', durationSec: 135 },
  { num: 22, playlistPos: 25, youtubeId: 'waE9hs1R32o', title: '[3.5] Dubmood - Paradox #2 [Stereo]', author: 'Cinex', durationSec: 133 },
  { num: 23, playlistPos: 26, youtubeId: 'i_PEFBH9TAw', title: '[3.6] edZeS & auricom - Related memories [Stereo]', author: 'Cinex', durationSec: 179 },
  { num: 24, playlistPos: 27, youtubeId: '_uCsmd9PElw', title: '[3.7] Dubmood - Team Haze Chiptune [Stereo]', author: 'Cinex', durationSec: 74 },
  { num: 25, playlistPos: 28, youtubeId: 'Ria2on1ysFA', title: '[3.8] rez & kenet - Unreeeal superhero 3 [Stereo]', author: 'Cinex', durationSec: 131 },
  { num: 26, playlistPos: 29, youtubeId: 'g-ic6haozJo', title: '[3.b1] Zalza - Kärleksmums [Stereo]', author: 'Cinex', durationSec: 195 },
  { num: 27, playlistPos: 30, youtubeId: '3blxkcI-0uU', title: '[4.1] Spots - plastic [Stereo]', author: 'Cinex', durationSec: 109 },
  { num: 28, playlistPos: 31, youtubeId: 'nah449FHFv4', title: '[4.2] Random voice - Monday [Stereo]', author: 'Cinex', durationSec: 65 },
  { num: 29, playlistPos: 32, youtubeId: 'qYzAg-o-AR4', title: '[4.3] Dubmood & Zabutom - Pamp Radion [Stereo]', author: 'Cinex', durationSec: 114 },
  { num: 30, playlistPos: 33, youtubeId: 'ZOwG4s1oYSk', title: '[4.4] dualtrax - The travel to Orion [Stereo]', author: 'Cinex', durationSec: 55 },
  { num: 31, playlistPos: 34, youtubeId: 'MH-9bd-15j8', title: '[4.5] dualtrax - Against the time [Stereo]', author: 'Cinex', durationSec: 69 },
  { num: 32, playlistPos: 35, youtubeId: 'H89UR5U37Zw', title: '[4.6] Ghidorah - Påskchip (easter egg) [Stereo]', author: 'Cinex', durationSec: 85 },
  { num: 33, playlistPos: 36, youtubeId: 'KaZwScsUPso', title: '[4.7] Zalza - My dirty old kamel [Stereo]', author: 'Cinex', durationSec: 85 },
  { num: 34, playlistPos: 37, youtubeId: '6f66xzZ4yO0', title: '[4.8] - LHS - RLD Installer #10 [Stereo]', author: 'Cinex', durationSec: 125 },
  { num: 35, playlistPos: 38, youtubeId: 'Yv9IiVe0IRI', title: '[4.b1] SaxxonPike - Return to Sender [Stereo]', author: 'Cinex', durationSec: 63 },
  { num: 36, playlistPos: 39, youtubeId: 'aNkIk4XVGCY', title: '[5.1] dualtrax - cro marihuana [Stereo]', author: 'Cinex', durationSec: 69 },
  { num: 37, playlistPos: 40, youtubeId: 'HLHneSZVeR0', title: '[5.2] Reed - civilian [Stereo]', author: 'Cinex', durationSec: 146 },
  { num: 38, playlistPos: 41, youtubeId: 'se-mKPb4mQE', title: '[5.3] Dalezy - our darkness [Stereo]', author: 'Cinex', durationSec: 83 },
  { num: 39, playlistPos: 42, youtubeId: 'y9K-IPKlJPE', title: '[5.4] Pikzel - MegaMan2 Dr Wily [Stereo]', author: 'Cinex', durationSec: 77 },
  { num: 40, playlistPos: 43, youtubeId: '1LEYbQ43fyk', title: '[5.5] nq/skrju - lerka [Stereo]', author: 'Cinex', durationSec: 119 },
  { num: 41, playlistPos: 44, youtubeId: 'PNbv6Y_O09E', title: '[5.6] Zalza - cherish [Stereo]', author: 'Cinex', durationSec: 82 },
  { num: 42, playlistPos: 45, youtubeId: 'z0qnerhSrB4', title: '[5.7] Stargazer - eyewash-josh [Stereo]', author: 'Cinex', durationSec: 87 },
  { num: 43, playlistPos: 46, youtubeId: 'GXFS4cwYRbw', title: '[5.8] Zabutom & Dubmood & BLZ - Chaos #1 [Stereo]', author: 'Cinex', durationSec: 141 },
  { num: 44, playlistPos: 47, youtubeId: 'p_QY7dkVEVM', title: '[5.b1] Zalza - Sid Matic [Stereo]', author: 'Cinex', durationSec: 57 },
  { num: 45, playlistPos: 48, youtubeId: 'P9ODZ4ijkNM', title: '[5.b2] Dubmood - 4everblue morninsky [Stereo]', author: 'Cinex', durationSec: 337 },
];

export const MUSIC_TRACK_COUNT = MUSIC_CATALOG.length;

export function getMusicTrackByNum(num: number): MusicTrack {
  return MUSIC_CATALOG.find((t) => t.num === num) ?? MUSIC_CATALOG[0];
}

/**
 * Generates a full synchronized track order starting with the host's chosen queue
 * followed by a randomized permutation of all remaining tracks (1..45).
 */
export function buildSyncedPlaylistOrder(
  hostQueue: number[],
  rng: () => number = Math.random
): number[] {
  const validNums = new Set(MUSIC_CATALOG.map((t) => t.num));
  const chosen: number[] = [];
  const used = new Set<number>();

  for (const n of hostQueue) {
    if (validNums.has(n) && !used.has(n)) {
      chosen.push(n);
      used.add(n);
    }
  }

  const remaining = MUSIC_CATALOG.map((t) => t.num).filter((n) => !used.has(n));
  for (let i = remaining.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
  }

  return [...chosen, ...remaining];
}

export interface SyncedTrackPosition {
  track: MusicTrack;
  orderIndex: number;
  offsetSec: number;
}

/**
 * Deterministically computes the EXACT track and playback second for all clients
 * based solely on server `startedAt`, `playlistOrder`, and current synchronized timestamp.
 */
export function resolveSyncedTrack(
  startedAt: number,
  playlistOrder: number[],
  nowMs: number
): SyncedTrackPosition {
  const order = playlistOrder.length > 0 ? playlistOrder : [1];
  const tracks = order.map(getMusicTrackByNum);
  const totalSec = tracks.reduce((sum, t) => sum + Math.max(10, t.durationSec), 0);
  const elapsedSec = Math.max(0, (nowMs - startedAt) / 1000);
  let cursor = totalSec > 0 ? elapsedSec % totalSec : 0;

  for (let i = 0; i < tracks.length; i++) {
    const dur = Math.max(10, tracks[i].durationSec);
    if (cursor < dur) {
      return {
        track: tracks[i],
        orderIndex: i,
        offsetSec: cursor,
      };
    }
    cursor -= dur;
  }

  return { track: tracks[0], orderIndex: 0, offsetSec: 0 };
}
