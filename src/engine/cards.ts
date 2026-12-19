import type { GameMode, Piece, PlayerColor } from './types';

export type CardCategory = 'visual' | 'rare_visual' | 'physical' | 'ultra_chaos';
export type CardRarity = 'common' | 'rare' | 'event' | 'ultra';

export interface DisasterCardDef {
  id: number; // 1..56
  category: CardCategory;
  rarity: CardRarity;
  /** Visual / timed effect duration in seconds */
  durationSec?: number;
  /** Physical duration in rounds (0 = instant) */
  durationRounds?: number;
  /** Icon path inside /public/card-icons/ */
  iconPath: string;
  /** Accent hex color used to recolor the white Game-Icon SVG */
  accentColor: string;
  nameRu: string;
  nameEn: string;
  durationLabelRu: string;
  durationLabelEn: string;
  descRu: string;
  descEn: string;
}

const VISUAL_COLOR = '#C99A3B';
const RARE_COLOR = '#B86BDB';
const PHYSICAL_COLOR = '#629924';
const ULTRA_COLOR = '#D94848';

function iconFor(id: number): string {
  return `/card-icons/card-${String(id).padStart(2, '0')}.svg`;
}

export const DISASTER_CARDS: DisasterCardDef[] = [
  // ================= VISUAL EFFECTS (2x duration: 8–30 sec) — 27 cards =================
  {
    id: 1, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(1), accentColor: VISUAL_COLOR,
    nameRu: 'Землетрясение', nameEn: 'Earthquake', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Доска ощутимо вибрирует по осям X/Y — по нужной клетке приходится попадать в движении.',
    descEn: 'The board shakes aggressively along X/Y — you must click squares while it trembles.',
  },
  {
    id: 2, category: 'visual', rarity: 'common', durationSec: 20, iconPath: iconFor(2), accentColor: VISUAL_COLOR,
    nameRu: 'Туман', nameEn: 'Fog', durationLabelRu: '20 с', durationLabelEn: '20s',
    descRu: 'Центральная треть доски (в 3p — зона вокруг розетки O) закрыта плотной матовой дымкой; рассеивается только в малом радиусе вокруг курсора.',
    descEn: 'Dense matte fog hides the central third of the board (around center O in 3p), clearing only in a small radius around the cursor.',
  },
  {
    id: 3, category: 'visual', rarity: 'common', durationSec: 10, iconPath: iconFor(3), accentColor: VISUAL_COLOR,
    nameRu: 'Блэкаут', nameEn: 'Blackout', durationLabelRu: '10 с', durationLabelEn: '10s',
    descRu: 'Поле затемняется на 92%, виден только узкий круг «фонарика» вокруг курсора.',
    descEn: 'The board darkens by 92%, leaving only a tight flashlight circle around your cursor.',
  },
  {
    id: 4, category: 'visual', rarity: 'common', durationSec: 24, iconPath: iconFor(4), accentColor: VISUAL_COLOR,
    nameRu: 'Дальтонизм', nameEn: 'Colorblind', durationLabelRu: '24 с', durationLabelEn: '24s',
    descRu: 'Вся доска и шашки переходят в строгий ч/б контраст — цвета приходится различать по оттенку серого и памяти.',
    descEn: 'The entire board and pieces turn high-contrast monochrome — distinguish colors by shade and memory.',
  },
  {
    id: 5, category: 'visual', rarity: 'common', durationSec: 20, iconPath: iconFor(5), accentColor: VISUAL_COLOR,
    nameRu: 'Инверсия', nameEn: 'Inversion', durationLabelRu: '20 с', durationLabelEn: '20s',
    descRu: 'Полный негатив палитры доски и шашек (invert(1)), сбивающий привычную картинку.',
    descEn: 'Full color negative (invert(1)) across the board and pieces.',
  },
  {
    id: 6, category: 'visual', rarity: 'common', durationSec: 16, iconPath: iconFor(6), accentColor: VISUAL_COLOR,
    nameRu: 'Мираж', nameEn: 'Mirage', durationLabelRu: '16 с', durationLabelEn: '16s',
    descRu: 'На 3–4 пустых тёмных клетках рисуются ложные шашки; исчезают сразу при клике.',
    descEn: '3–4 phantom pieces appear on empty dark squares and vanish the moment you click them.',
  },
  {
    id: 7, category: 'visual', rarity: 'common', durationSec: 24, iconPath: iconFor(7), accentColor: VISUAL_COLOR,
    nameRu: 'Перевёртыш', nameEn: 'Upside Down', durationLabelRu: '24 с', durationLabelEn: '24s',
    descRu: 'Доска разворачивается на 180° вверх ногами для всех игроков.',
    descEn: 'Flips the board 180° upside down for all players.',
  },
  {
    id: 8, category: 'visual', rarity: 'common', durationSec: 20, iconPath: iconFor(8), accentColor: VISUAL_COLOR,
    nameRu: 'Центрифуга', nameEn: 'Centrifuge', durationLabelRu: '20 с', durationLabelEn: '20s',
    descRu: 'Доска непрерывно совершает плавные полные обороты 360°; клики по SVG остаются точными.',
    descEn: 'Continuously rotates the board full 360° turns; SVG clicks remain hit-accurate.',
  },
  {
    id: 9, category: 'visual', rarity: 'common', durationSec: 30, iconPath: iconFor(9), accentColor: VISUAL_COLOR,
    nameRu: 'Слепой таймер', nameEn: 'Blind Clock', durationLabelRu: '30 с', durationLabelEn: '30s',
    descRu: 'Все часы скрыты под --:--, реальный отсчёт времени идёт в фоне.',
    descEn: 'Masks all timers as --:-- while real countdown continues in the background.',
  },
  {
    id: 10, category: 'visual', rarity: 'common', durationSec: 14, iconPath: iconFor(10), accentColor: VISUAL_COLOR,
    nameRu: 'Двоение', nameEn: 'Double Vision', durationLabelRu: '14 с', durationLabelEn: '14s',
    descRu: 'Поверх фигур рендерится полупрозрачный дубль со смещением на 10 px.',
    descEn: 'Renders a translucent duplicate of every piece offset by 10 px.',
  },
  {
    id: 11, category: 'visual', rarity: 'common', durationSec: 16, iconPath: iconFor(11), accentColor: VISUAL_COLOR,
    nameRu: 'Близорукость', nameEn: 'Myopia', durationLabelRu: '16 с', durationLabelEn: '16s',
    descRu: 'Доска размыта (blur(3.5px)), чёткость остаётся только на клетке под курсором.',
    descEn: 'Blurs the board (blur(3.5px)), staying sharp only right under the cursor.',
  },
  {
    id: 12, category: 'visual', rarity: 'common', durationSec: 20, iconPath: iconFor(12), accentColor: VISUAL_COLOR,
    nameRu: 'Камуфляж', nameEn: 'Camouflage', durationLabelRu: '20 с', durationLabelEn: '20s',
    descRu: 'Все шашки визуально красятся в оттенок, почти сливающийся с тёмными клетками.',
    descEn: 'Camouflages every piece to nearly blend into the dark wooden squares.',
  },
  {
    id: 13, category: 'visual', rarity: 'common', durationSec: 30, iconPath: iconFor(13), accentColor: VISUAL_COLOR,
    nameRu: 'Без подсказок', nameEn: 'No Hints', durationLabelRu: '30 с', durationLabelEn: '30s',
    descRu: 'Выключается подсветка доступных ходов, выбранной шашки и последнего хода.',
    descEn: 'Disables legal move hints, selection highlight, and last-move markers.',
  },
  {
    id: 14, category: 'visual', rarity: 'common', durationSec: 16, iconPath: iconFor(14), accentColor: VISUAL_COLOR,
    nameRu: 'Гигантский зум', nameEn: 'Giant Zoom', durationLabelRu: '16 с', durationLabelEn: '16s',
    descRu: 'Камера приближает доску до 145% с центром на последнем ходе; края нужно просматривать смещением мыши.',
    descEn: 'Zooms the board to 145% centered on the last move; pan toward edges with your mouse.',
  },
  {
    id: 15, category: 'visual', rarity: 'common', durationSec: 20, iconPath: iconFor(15), accentColor: VISUAL_COLOR,
    nameRu: 'Микродоска', nameEn: 'Micro Board', durationLabelRu: '20 с', durationLabelEn: '20s',
    descRu: 'Игровое поле сжимается до 45% размера в центре экрана.',
    descEn: 'Shrinks the entire board down to 45% size in the center of the play area.',
  },
  {
    id: 16, category: 'visual', rarity: 'common', durationSec: 24, iconPath: iconFor(16), accentColor: VISUAL_COLOR,
    nameRu: 'Зеркало', nameEn: 'Mirror', durationLabelRu: '24 с', durationLabelEn: '24s',
    descRu: 'Горизонтальное отзеркаливание поля (scaleX(-1)) — левый и правый фланги меняются местами.',
    descEn: 'Mirrors the board horizontally (scaleX(-1)), swapping left and right flanks.',
  },
  {
    id: 17, category: 'visual', rarity: 'common', durationSec: 24, iconPath: iconFor(17), accentColor: VISUAL_COLOR,
    nameRu: 'Ложные короны', nameEn: 'False Crowns', durationLabelRu: '24 с', durationLabelEn: '24s',
    descRu: 'Значок дамки отрисовывается на абсолютно всех шашках; настоящих приходится помнить.',
    descEn: 'Draws a king crown on every single piece — remember who the real kings are.',
  },
  {
    id: 18, category: 'visual', rarity: 'common', durationSec: 18, iconPath: iconFor(18), accentColor: VISUAL_COLOR,
    nameRu: 'Туннель', nameEn: 'Tunnel Vision', durationLabelRu: '18 с', durationLabelEn: '18s',
    descRu: 'Жёсткая круглая виньетка скрывает базовые ряды и фланги по периметру доски.',
    descEn: 'A tight circular vignette hides outer baseline rows and flanks.',
  },
  {
    id: 19, category: 'visual', rarity: 'common', durationSec: 16, iconPath: iconFor(19), accentColor: VISUAL_COLOR,
    nameRu: 'Кривое зеркало', nameEn: 'Warped Mirror', durationLabelRu: '16 с', durationLabelEn: '16s',
    descRu: 'Сильный перспективный наклон доски (rotateX(52deg) skewX(12deg)), искажающий диагонали.',
    descEn: 'Strong 3D perspective tilt (rotateX(52deg) skewX(12deg)) warping diagonals.',
  },
  {
    id: 20, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(20), accentColor: VISUAL_COLOR,
    nameRu: 'Дрожь рук', nameEn: 'Shaky Hands', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Визуальный курсор над доской дергается на ±12 px (клик регистрируется в смещённой точке).',
    descEn: 'Visual cursor jitters by ±12 px over the board, registering clicks at the jittered offset.',
  },
  {
    id: 21, category: 'visual', rarity: 'common', durationSec: 14, iconPath: iconFor(21), accentColor: VISUAL_COLOR,
    nameRu: 'Шум эфира', nameEn: 'Static Noise', durationLabelRu: '14 с', durationLabelEn: '14s',
    descRu: 'Поверх поля ложится плотная зернистая рябь старого монитора без вспышек.',
    descEn: 'Overlays dense non-flashing CRT film grain static across the board.',
  },
  {
    id: 22, category: 'visual', rarity: 'common', durationSec: 20, iconPath: iconFor(22), accentColor: VISUAL_COLOR,
    nameRu: 'Ливень', nameEn: 'Downpour', durationLabelRu: '20 с', durationLabelEn: '20s',
    descRu: 'Плотные косые полосы дождя поверх доски режут восприятие диагоналей.',
    descEn: 'Dense slanted rain streaks pour across the board, cutting across diagonals.',
  },
  {
    id: 23, category: 'visual', rarity: 'common', durationSec: 24, iconPath: iconFor(23), accentColor: VISUAL_COLOR,
    nameRu: 'Пыльная буря', nameEn: 'Dust Storm', durationLabelRu: '24 с', durationLabelEn: '24s',
    descRu: 'Песочная полупрозрачная пелена периодически закрывает левую или правую половину поля.',
    descEn: 'A sandy veil sweeps back and forth, obscuring the left or right half of the board.',
  },
  {
    id: 24, category: 'visual', rarity: 'common', durationSec: 30, iconPath: iconFor(24), accentColor: VISUAL_COLOR,
    nameRu: 'Анонимность', nameEn: 'Anonymity', durationLabelRu: '30 с', durationLabelEn: '30s',
    descRu: 'Ники в карточках и чате заменяются на ???, счётчики шашек скрываются.',
    descEn: 'Replaces player names in cards and chat with ??? and hides piece counts.',
  },
  {
    id: 25, category: 'visual', rarity: 'common', durationSec: 14, iconPath: iconFor(25), accentColor: VISUAL_COLOR,
    nameRu: 'Смещение сетки', nameEn: 'Grid Shift', durationLabelRu: '14 с', durationLabelEn: '14s',
    descRu: 'Отрисовка клеток сдвигается на четверть шага, тогда как шашки стоят на реальных координатах.',
    descEn: 'Shifts board cell rendering by a quarter tile while pieces stay on real coordinates.',
  },
  {
    id: 26, category: 'visual', rarity: 'common', durationSec: 8, iconPath: iconFor(26), accentColor: VISUAL_COLOR,
    nameRu: 'Застывший кадр', nameEn: 'Freeze Frame', durationLabelRu: '8 с', durationLabelEn: '8s',
    descRu: 'Картинка поля фризится на 8 секунд; ходы принимаются сервером и проявляются сразу после отвисания.',
    descEn: 'Freezes the visual board for 8 seconds while moves still execute and reveal afterward.',
  },
  {
    id: 27, category: 'visual', rarity: 'common', durationSec: 24, iconPath: iconFor(27), accentColor: VISUAL_COLOR,
    nameRu: 'Подмена цветов', nameEn: 'Color Swap', durationLabelRu: '24 с', durationLabelEn: '24s',
    descRu: 'Цвета шашек визуально сдвигаются по кругу (твои выглядят как чужие, чужие — как твои), реальная принадлежность не меняется.',
    descEn: 'Cyclically swaps visual piece colors without changing actual ownership.',
  },

  // ================= RARE 5% CARDS — 7 cards (#28–#30 doubled to 120s + #51–#54) =================
  {
    id: 28, category: 'rare_visual', rarity: 'rare', durationSec: 120, iconPath: iconFor(28), accentColor: RARE_COLOR,
    nameRu: 'Полярная ночь', nameEn: 'Polar Night', durationLabelRu: '120 с · 5%', durationLabelEn: '120s · 5%',
    descRu: 'Глубокое затемнение всего поля на 2 минуты; освещён только радиус в 2 клетки вокруг курсора и выбранной шашки.',
    descEn: 'Deep blackout for 2 full minutes; only a 2-square radius around cursor and selected piece is lit.',
  },
  {
    id: 29, category: 'rare_visual', rarity: 'rare', durationSec: 120, iconPath: iconFor(29), accentColor: RARE_COLOR,
    nameRu: 'Слепая партия', nameEn: 'Blind Match', durationLabelRu: '120 с · 5%', durationLabelEn: '120s · 5%',
    descRu: 'На 2 минуты исчезают значки дамок, подсветки, таймеры и история ходов — остаются только чистая доска и однотипные диски шашек.',
    descEn: 'Strips crowns, hints, clocks, and move history for 2 minutes — pure board and plain discs.',
  },
  {
    id: 30, category: 'rare_visual', rarity: 'rare', durationSec: 120, iconPath: iconFor(30), accentColor: RARE_COLOR,
    nameRu: 'Вечный дрейф', nameEn: 'Eternal Drift', durationLabelRu: '120 с · 5%', durationLabelEn: '120s · 5%',
    descRu: 'Доска плавно и безостановочно вращается 2 минуты (1 полный оборот за 30 сек), не давая привыкнуть к диагоналям.',
    descEn: 'Continuously rotates the board for 2 minutes (1 full 360° turn every 30s).',
  },

  // ================= PHYSICAL FIELD EVENTS (2x duration) — 20 cards =================
  {
    id: 31, category: 'physical', rarity: 'event', durationRounds: 4, iconPath: iconFor(31), accentColor: PHYSICAL_COLOR,
    nameRu: 'Провал', nameEn: 'Sinkhole', durationLabelRu: '4 круга', durationLabelEn: '4 rounds',
    descRu: '2 случайные пустые тёмные клетки проваливаются: вставать на них и перепрыгивать через них нельзя.',
    descEn: '2 random empty dark squares collapse into voids — cannot land on or jump over them.',
  },
  {
    id: 32, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(32), accentColor: PHYSICAL_COLOR,
    nameRu: 'Метеорит', nameEn: 'Meteor', durationLabelRu: 'Через 2 круга', durationLabelEn: 'In 2 rounds',
    descRu: 'На 2 случайных клетках появляется прицел; ровно через 2 полных круга удар уничтожает любую шашку, не успевшую уйти.',
    descEn: 'Crosshairs lock onto 2 random squares; after 2 full rounds, impact destroys any piece still there.',
  },
  {
    id: 33, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(33), accentColor: PHYSICAL_COLOR,
    nameRu: 'Заморозка', nameEn: 'Freeze', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: '1 случайная шашка каждого игрока (не единственная ходящая) покрывается льдом — не двигается, но её можно сбить.',
    descEn: '1 random piece per player freezes in ice — cannot move, but can still be captured.',
  },
  {
    id: 34, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(34), accentColor: PHYSICAL_COLOR,
    nameRu: 'Гололёд', nameEn: 'Black Ice', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'При тихом ходе простые шашки скользят по диагонали до упора (до края поля или первой шашки), без боя.',
    descEn: 'On quiet moves, men slide forward diagonally until hitting the board edge or another piece.',
  },
  {
    id: 35, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(35), accentColor: PHYSICAL_COLOR,
    nameRu: 'Перемирие', nameEn: 'Truce', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'Взятия полностью запрещены для всех игроков — разрешены только тихие ходы.',
    descEn: 'Captures are completely disabled for all players — only quiet moves allowed.',
  },
  {
    id: 36, category: 'physical', rarity: 'event', durationRounds: 4, iconPath: iconFor(36), accentColor: PHYSICAL_COLOR,
    nameRu: 'Кровавая жатва', nameEn: 'Blood Harvest', durationLabelRu: '4 круга', durationLabelEn: '4 rounds',
    descRu: 'Включается строгое правило большинства, а простые шашки бьют и назад (даже в английских правилах).',
    descEn: 'Enforces strict maximum-capture majority rule and backward man captures (even in English rules).',
  },
  {
    id: 37, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(37), accentColor: PHYSICAL_COLOR,
    nameRu: 'Разжалование', nameEn: 'Demotion', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'Все дамки на поле временно теряют статус и ходят как простые шашки (если дамок нет — карта не выпадает).',
    descEn: 'All kings temporarily lose king powers and move as regular men.',
  },
  {
    id: 38, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(38), accentColor: PHYSICAL_COLOR,
    nameRu: 'Временная корона', nameEn: 'Temp Crown', durationLabelRu: '2 хода', durationLabelEn: '2 turns',
    descRu: 'У каждого игрока 1 случайная простая шашка получает права дамки ровно на его следующие 2 хода.',
    descEn: '1 random man per player temporarily gains king powers for their next 2 turns.',
  },
  {
    id: 39, category: 'physical', rarity: 'event', durationRounds: 0, iconPath: iconFor(39), accentColor: PHYSICAL_COLOR,
    nameRu: 'Рокировка', nameEn: 'Castling Swap', durationLabelRu: 'Мгновенно', durationLabelEn: 'Instant',
    descRu: '2 случайные простые шашки разных игроков (не на дамочных рядах) меняются клетками друг с другом.',
    descEn: '2 random non-promoted men from different players instantly swap squares.',
  },
  {
    id: 40, category: 'physical', rarity: 'event', durationRounds: 4, iconPath: iconFor(40), accentColor: PHYSICAL_COLOR,
    nameRu: 'Воронка центра', nameEn: 'Center Vortex', durationLabelRu: '4 круга', durationLabelEn: '4 rounds',
    descRu: 'С центральных клеток (4 в центре в 2p / 6 у розетки O в 3p) нельзя уйти тихим ходом — только взятием.',
    descEn: 'Pieces on center squares (4 center in 2p / 6 near O in 3p) can only leave by capturing.',
  },
  {
    id: 41, category: 'physical', rarity: 'event', durationRounds: 4, iconPath: iconFor(41), accentColor: PHYSICAL_COLOR,
    nameRu: 'Карантин', nameEn: 'Quarantine', durationLabelRu: '4 круга', durationLabelEn: '4 rounds',
    descRu: 'Вход и пролёт через центральные клетки закрыт барьером; шашки, уже стоящие там, могут выйти.',
    descEn: 'A barrier blocks entering or crossing center squares; pieces already inside may exit.',
  },
  {
    id: 42, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(42), accentColor: PHYSICAL_COLOR,
    nameRu: 'Встречный ветер', nameEn: 'Headwind', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'Тихие ходы простых шашек идут только на 1 клетку назад; бой работает как обычно (если ходов назад нет — разрешаются обычные).',
    descEn: 'Quiet man moves go 1 step backward; captures work normally (falls back to forward if none).',
  },
  {
    id: 43, category: 'physical', rarity: 'event', durationRounds: 0, iconPath: iconFor(43), accentColor: PHYSICAL_COLOR,
    nameRu: 'Сдвиг плит', nameEn: 'Tectonic Shift', durationLabelRu: 'Мгновенно', durationLabelEn: 'Instant',
    descRu: 'Все шашки на одном случайном ряду сдвигаются на 1 тёмную клетку по диагонали, если целевая клетка пуста и не дамочная.',
    descEn: 'Shifts all pieces on a random row 1 diagonal square if the target is empty and not a king row.',
  },
  {
    id: 44, category: 'physical', rarity: 'event', durationRounds: 4, iconPath: iconFor(44), accentColor: PHYSICAL_COLOR,
    nameRu: 'Портал', nameEn: 'Portal', durationLabelRu: '4 круга', durationLabelEn: '4 rounds',
    descRu: 'На двух пустых тёмных клетках появляются парные метки: шашка, завершившая ход на одной, сразу переносится на вторую (если она пуста).',
    descEn: 'Links 2 empty dark squares: ending a move on one instantly teleports the piece to the other (if empty).',
  },
  {
    id: 45, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(45), accentColor: PHYSICAL_COLOR,
    nameRu: 'Цейтнот', nameEn: 'Blitz Rush', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'Лимит на каждый ход жёстко режется до 7 секунд; при просрочке сервер делает случайный легальный ход (без поражения).',
    descEn: 'Caps every turn at 7 seconds for 2 rounds; expiring triggers an automatic random legal move without defeat.',
  },
  {
    id: 46, category: 'physical', rarity: 'event', durationRounds: 6, iconPath: iconFor(46), accentColor: PHYSICAL_COLOR,
    nameRu: 'Мина', nameEn: 'Landmine', durationLabelRu: '6 кругов', durationLabelEn: '6 rounds',
    descRu: 'На случайной пустой тёмной клетке ставится видимая мина: первая шашка, вставшая на неё, уничтожается вместе с миной (перепрыгнуть при бое можно).',
    descEn: 'Places a visible mine on an empty square: the first piece to land on it explodes (jumping over is safe).',
  },
  {
    id: 47, category: 'physical', rarity: 'event', durationRounds: 0, iconPath: iconFor(47), accentColor: PHYSICAL_COLOR,
    nameRu: 'Реверс круга', nameEn: 'Turn Reversal', durationLabelRu: 'Мгновенно', durationLabelEn: 'Instant',
    descRu: 'В 3p навсегда разворачивает направление очереди хода; в 2p меняет местами остаток времени на часах (без таймера — пропускается).',
    descEn: 'Permanently reverses turn order in 3p; swaps remaining clock times in 2p (skipped without timer).',
  },
  {
    id: 48, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(48), accentColor: PHYSICAL_COLOR,
    nameRu: 'Двойной шаг', nameEn: 'Double Step', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'Каждый игрок делает 2 тихих хода подряд за один свой ход; любое взятие завершает ход стандартно.',
    descEn: 'Each player makes 2 consecutive quiet moves per turn; any capture ends the turn normally.',
  },
  {
    id: 49, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(49), accentColor: PHYSICAL_COLOR,
    nameRu: 'Броня', nameEn: 'Armor', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: '1 случайная шашка каждого игрока получает щит — её нельзя сбить и перепрыгнуть до конца действия.',
    descEn: '1 random piece per player gains a shield — cannot be captured or jumped over until it expires.',
  },
  {
    id: 50, category: 'physical', rarity: 'event', durationRounds: 0, iconPath: iconFor(50), accentColor: PHYSICAL_COLOR,
    nameRu: 'Подкрепление', nameEn: 'Reinforcement', durationLabelRu: 'Мгновенно', durationLabelEn: 'Instant',
    descRu: 'Каждому игроку, потерявшему хотя бы 1 шашку, на случайную свободную клетку его базового ряда (row 0) возвращается 1 простая шашка.',
    descEn: 'Each player missing at least 1 piece regains 1 man on a random empty baseline square (row 0).',
  },

  // ================= NEW RARE 5% CARDS (#51–#54) =================
  {
    id: 51, category: 'rare_visual', rarity: 'rare', durationSec: 10, iconPath: iconFor(51), accentColor: RARE_COLOR,
    nameRu: 'Спиннер', nameEn: 'Spinner', durationLabelRu: '10 с · 5%', durationLabelEn: '10s · 5%',
    descRu: 'Вся доска раскручивается с мощным ускорением до бешеной скорости и плавно замедляется за 10 секунд.',
    descEn: 'Spins the entire board with rapid acceleration to extreme speed and smooth deceleration over 10 seconds.',
  },
  {
    id: 52, category: 'rare_visual', rarity: 'rare', durationSec: 3, iconPath: iconFor(52), accentColor: RARE_COLOR,
    nameRu: 'Метеориты', nameEn: 'Meteor Strike', durationLabelRu: 'Мгновенно · 5%', durationLabelEn: 'Instant · 5%',
    descRu: 'В 2 случайные шашки на поле прямо с неба прилетают 2 метеорита, мгновенно уничтожая их и оставляя кратеры.',
    descEn: '2 rocky meteors streak across the board and instantly obliterate 2 random pieces.',
  },
  {
    id: 53, category: 'rare_visual', rarity: 'rare', durationSec: 13, iconPath: iconFor(53), accentColor: RARE_COLOR,
    nameRu: 'Цунами', nameEn: 'Tsunami', durationLabelRu: 'Событие · 5%', durationLabelEn: 'Event · 5%',
    descRu: 'Через 3 секунды справа налево проходит волна и смывает все шашки с доски; спустя 2 секунды они парами падают обратно на свои места.',
    descEn: 'After 3s a wave sweeps right-to-left washing every piece off the board; 2s later they drop back in pairs to their original squares.',
  },
  {
    id: 54, category: 'rare_visual', rarity: 'rare', durationSec: 60, iconPath: iconFor(54), accentColor: RARE_COLOR,
    nameRu: 'Плавание', nameEn: 'Floating', durationLabelRu: '60 с · 5%', durationLabelEn: '60s · 5%',
    descRu: 'Вся доска в течение минуты плавно покачивается и дрейфует, словно лежит на водной глади (без самой воды).',
    descEn: 'The board gently bobs, pitches, and drifts for 60 seconds as if floating on water (no water rendered).',
  },

  // ================= ULTRA CHAOS 0.1% CARDS (#55–#56) =================
  {
    id: 55, category: 'ultra_chaos', rarity: 'ultra', durationSec: 10, iconPath: iconFor(55), accentColor: ULTRA_COLOR,
    nameRu: 'Абсолютная коронация', nameEn: 'Ultra Chaos: All Kings', durationLabelRu: '10 с · 0.1%', durationLabelEn: '10s · 0.1%',
    descRu: 'УЛЬТРА-ХАОС: все простые шашки на доске становятся настоящими дамками ровно на 10 секунд.',
    descEn: 'ULTRA CHAOS: every regular piece on the board becomes a real king for 10 seconds.',
  },
  {
    id: 56, category: 'ultra_chaos', rarity: 'ultra', durationSec: 13, iconPath: iconFor(56), accentColor: ULTRA_COLOR,
    nameRu: 'Мега-цунами', nameEn: 'Ultra Chaos: Mega Tsunami', durationLabelRu: 'Хаос · 0.1%', durationLabelEn: 'Chaos · 0.1%',
    descRu: 'УЛЬТРА-ХАОС: волна смывает все шашки и сбрасывает их парами на случайные клетки так, чтобы как минимум половина сразу оказалась в зоне боя.',
    descEn: 'ULTRA CHAOS: a colossal wave washes all pieces off and drops them back in pairs onto chaotic squares where at least half face immediate captures.',
  },
];

export const DISASTER_CARD_BY_ID: Record<number, DisasterCardDef> = Object.fromEntries(
  DISASTER_CARDS.map((c) => [c.id, c])
);

export function getDisasterCardDef(id: number): DisasterCardDef | undefined {
  return DISASTER_CARD_BY_ID[id];
}

export const ULTRA_CHAOS_CARD_IDS = [55, 56];
export const RARE_5PCT_CARD_IDS = [28, 29, 30, 51, 52, 53, 54];
export const COMMON_VISUAL_CARD_IDS = Array.from({ length: 27 }, (_, i) => i + 1);
export const PHYSICAL_CARD_IDS = Array.from({ length: 20 }, (_, i) => i + 31);

/**
 * Draws a single disaster card respecting exact drop odds:
 * - 0.1% (0.001) chance: Ultra Chaos cards (#55, #56)
 * - 5.0% (0.05)  chance: Rare 5% cards (#28, #29, #30, #51, #52, #53, #54)
 * - Remaining 94.9%: Common Visual (#1..#27) & Physical Field Events (#31..#50)
 */
export function drawRandomCardId(
  mode: GameMode,
  board: Record<number, Piece>,
  activePlayers: PlayerColor[],
  hasClock: boolean,
  rng: () => number = Math.random
): number {
  const roll = rng();
  if (roll < 0.001) {
    return ULTRA_CHAOS_CARD_IDS[Math.floor(rng() * ULTRA_CHAOS_CARD_IDS.length)];
  }
  if (roll < 0.051) {
    return RARE_5PCT_CARD_IDS[Math.floor(rng() * RARE_5PCT_CARD_IDS.length)];
  }

  const hasAnyKing = Object.values(board).some((p) => p.king && p.owner !== 'neutral');
  const counts: Record<PlayerColor, number> = { white: 0, black: 0, red: 0 };
  for (const p of Object.values(board)) {
    if (p.owner !== 'neutral') counts[p.owner]++;
  }
  const someoneLostPiece = activePlayers.some((c) => counts[c] < 12);

  const eligiblePhysical = PHYSICAL_CARD_IDS.filter((id) => {
    if (id === 37 && !hasAnyKing) return false;
    if (id === 47 && mode === '2p' && !hasClock) return false;
    if (id === 50 && !someoneLostPiece) return false;
    return true;
  });

  const pool = [...COMMON_VISUAL_CARD_IDS, ...eligiblePhysical];
  return pool[Math.floor(rng() * pool.length)];
}
