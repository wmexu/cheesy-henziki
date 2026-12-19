import type { GameMode, Piece, PlayerColor } from './types';

export type CardCategory = 'visual' | 'rare_visual' | 'physical';
export type CardRarity = 'common' | 'rare' | 'event';

export interface DisasterCardDef {
  id: number; // 1..50
  category: CardCategory;
  rarity: CardRarity;
  /** Visual duration in seconds (for visual & rare_visual) */
  durationSec?: number;
  /** Physical duration in rounds (0 = instant, 1..3 = rounds) */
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

function iconFor(id: number): string {
  return `/card-icons/card-${String(id).padStart(2, '0')}.svg`;
}

export const DISASTER_CARDS: DisasterCardDef[] = [
  // ================= VISUAL EFFECTS (3–15 sec) — 27 cards =================
  {
    id: 1, category: 'visual', rarity: 'common', durationSec: 6, iconPath: iconFor(1), accentColor: VISUAL_COLOR,
    nameRu: 'Землетрясение', nameEn: 'Earthquake', durationLabelRu: '6 с', durationLabelEn: '6s',
    descRu: 'Доска ощутимо вибрирует по осям X/Y — по нужной клетке приходится попадать в движении.',
    descEn: 'The board shakes aggressively along X/Y — you must click squares while it trembles.',
  },
  {
    id: 2, category: 'visual', rarity: 'common', durationSec: 10, iconPath: iconFor(2), accentColor: VISUAL_COLOR,
    nameRu: 'Туман', nameEn: 'Fog', durationLabelRu: '10 с', durationLabelEn: '10s',
    descRu: 'Центральная треть доски (в 3p — зона вокруг розетки O) закрыта плотной матовой дымкой; рассеивается только в малом радиусе вокруг курсора.',
    descEn: 'Dense matte fog hides the central third of the board (around center O in 3p), clearing only in a small radius around the cursor.',
  },
  {
    id: 3, category: 'visual', rarity: 'common', durationSec: 5, iconPath: iconFor(3), accentColor: VISUAL_COLOR,
    nameRu: 'Блэкаут', nameEn: 'Blackout', durationLabelRu: '5 с', durationLabelEn: '5s',
    descRu: 'Поле затемняется на 92%, виден только узкий круг «фонарика» вокруг курсора.',
    descEn: 'The board darkens by 92%, leaving only a tight flashlight circle around your cursor.',
  },
  {
    id: 4, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(4), accentColor: VISUAL_COLOR,
    nameRu: 'Дальтонизм', nameEn: 'Colorblind', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Вся доска и шашки переходят в строгий ч/б контраст — цвета приходится различать по оттенку серого и памяти.',
    descEn: 'The entire board and pieces turn high-contrast monochrome — distinguish colors by shade and memory.',
  },
  {
    id: 5, category: 'visual', rarity: 'common', durationSec: 10, iconPath: iconFor(5), accentColor: VISUAL_COLOR,
    nameRu: 'Инверсия', nameEn: 'Inversion', durationLabelRu: '10 с', durationLabelEn: '10s',
    descRu: 'Полный негатив палитры доски и шашек (invert(1)), сбивающий привычную картинку.',
    descEn: 'Full color negative (invert(1)) across the board and pieces.',
  },
  {
    id: 6, category: 'visual', rarity: 'common', durationSec: 8, iconPath: iconFor(6), accentColor: VISUAL_COLOR,
    nameRu: 'Мираж', nameEn: 'Mirage', durationLabelRu: '8 с', durationLabelEn: '8s',
    descRu: 'На 3–4 пустых тёмных клетках рисуются ложные шашки; исчезают сразу при клике.',
    descEn: '3–4 phantom pieces appear on empty dark squares and vanish the moment you click them.',
  },
  {
    id: 7, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(7), accentColor: VISUAL_COLOR,
    nameRu: 'Перевёртыш', nameEn: 'Upside Down', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Доска разворачивается на 180° вверх ногами для всех игроков.',
    descEn: 'Flips the board 180° upside down for all players.',
  },
  {
    id: 8, category: 'visual', rarity: 'common', durationSec: 10, iconPath: iconFor(8), accentColor: VISUAL_COLOR,
    nameRu: 'Центрифуга', nameEn: 'Centrifuge', durationLabelRu: '10 с', durationLabelEn: '10s',
    descRu: 'Доска непрерывно совершает полный оборот 360°; клики по SVG остаются точными.',
    descEn: 'Continuously rotates the board a full 360°; SVG clicks remain hit-accurate.',
  },
  {
    id: 9, category: 'visual', rarity: 'common', durationSec: 15, iconPath: iconFor(9), accentColor: VISUAL_COLOR,
    nameRu: 'Слепой таймер', nameEn: 'Blind Clock', durationLabelRu: '15 с', durationLabelEn: '15s',
    descRu: 'Все часы скрыты под --:--, реальный отсчёт времени идёт в фоне.',
    descEn: 'Masks all timers as --:-- while real countdown continues in the background.',
  },
  {
    id: 10, category: 'visual', rarity: 'common', durationSec: 7, iconPath: iconFor(10), accentColor: VISUAL_COLOR,
    nameRu: 'Двоение', nameEn: 'Double Vision', durationLabelRu: '7 с', durationLabelEn: '7s',
    descRu: 'Поверх фигур рендерится полупрозрачный дубль со смещением на 10 px.',
    descEn: 'Renders a translucent duplicate of every piece offset by 10 px.',
  },
  {
    id: 11, category: 'visual', rarity: 'common', durationSec: 8, iconPath: iconFor(11), accentColor: VISUAL_COLOR,
    nameRu: 'Близорукость', nameEn: 'Myopia', durationLabelRu: '8 с', durationLabelEn: '8s',
    descRu: 'Доска размыта (blur(3.5px)), чёткость остаётся только на клетке под курсором.',
    descEn: 'Blurs the board (blur(3.5px)), staying sharp only right under the cursor.',
  },
  {
    id: 12, category: 'visual', rarity: 'common', durationSec: 10, iconPath: iconFor(12), accentColor: VISUAL_COLOR,
    nameRu: 'Камуфляж', nameEn: 'Camouflage', durationLabelRu: '10 с', durationLabelEn: '10s',
    descRu: 'Все шашки визуально красятся в оттенок, почти сливающийся с тёмными клетками.',
    descEn: 'Camouflages every piece to nearly blend into the dark wooden squares.',
  },
  {
    id: 13, category: 'visual', rarity: 'common', durationSec: 15, iconPath: iconFor(13), accentColor: VISUAL_COLOR,
    nameRu: 'Без подсказок', nameEn: 'No Hints', durationLabelRu: '15 с', durationLabelEn: '15s',
    descRu: 'Выключается подсветка доступных ходов, выбранной шашки и последнего хода.',
    descEn: 'Disables legal move hints, selection highlight, and last-move markers.',
  },
  {
    id: 14, category: 'visual', rarity: 'common', durationSec: 8, iconPath: iconFor(14), accentColor: VISUAL_COLOR,
    nameRu: 'Гигантский зум', nameEn: 'Giant Zoom', durationLabelRu: '8 с', durationLabelEn: '8s',
    descRu: 'Камера приближает доску до 145% с центром на последнем ходе; края нужно просматривать смещением мыши.',
    descEn: 'Zooms the board to 145% centered on the last move; pan toward edges with your mouse.',
  },
  {
    id: 15, category: 'visual', rarity: 'common', durationSec: 10, iconPath: iconFor(15), accentColor: VISUAL_COLOR,
    nameRu: 'Микродоска', nameEn: 'Micro Board', durationLabelRu: '10 с', durationLabelEn: '10s',
    descRu: 'Игровое поле сжимается до 45% размера в центре экрана.',
    descEn: 'Shrinks the entire board down to 45% size in the center of the play area.',
  },
  {
    id: 16, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(16), accentColor: VISUAL_COLOR,
    nameRu: 'Зеркало', nameEn: 'Mirror', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Горизонтальное отзеркаливание поля (scaleX(-1)) — левый и правый фланги меняются местами.',
    descEn: 'Mirrors the board horizontally (scaleX(-1)), swapping left and right flanks.',
  },
  {
    id: 17, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(17), accentColor: VISUAL_COLOR,
    nameRu: 'Ложные короны', nameEn: 'False Crowns', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Значок дамки отрисовывается на абсолютно всех шашках; настоящих приходится помнить.',
    descEn: 'Draws a king crown on every single piece — remember who the real kings are.',
  },
  {
    id: 18, category: 'visual', rarity: 'common', durationSec: 9, iconPath: iconFor(18), accentColor: VISUAL_COLOR,
    nameRu: 'Туннель', nameEn: 'Tunnel Vision', durationLabelRu: '9 с', durationLabelEn: '9s',
    descRu: 'Жёсткая круглая виньетка скрывает базовые ряды и фланги по периметру доски.',
    descEn: 'A tight circular vignette hides outer baseline rows and flanks.',
  },
  {
    id: 19, category: 'visual', rarity: 'common', durationSec: 8, iconPath: iconFor(19), accentColor: VISUAL_COLOR,
    nameRu: 'Кривое зеркало', nameEn: 'Warped Mirror', durationLabelRu: '8 с', durationLabelEn: '8s',
    descRu: 'Сильный перспективный наклон доски (rotateX(52deg) skewX(12deg)), искажающий диагонали.',
    descEn: 'Strong 3D perspective tilt (rotateX(52deg) skewX(12deg)) warping diagonals.',
  },
  {
    id: 20, category: 'visual', rarity: 'common', durationSec: 6, iconPath: iconFor(20), accentColor: VISUAL_COLOR,
    nameRu: 'Дрожь рук', nameEn: 'Shaky Hands', durationLabelRu: '6 с', durationLabelEn: '6s',
    descRu: 'Визуальный курсор над доской дергается на ±12 px (клик регистрируется в смещённой точке).',
    descEn: 'Visual cursor jitters by ±12 px over the board, registering clicks at the jittered offset.',
  },
  {
    id: 21, category: 'visual', rarity: 'common', durationSec: 7, iconPath: iconFor(21), accentColor: VISUAL_COLOR,
    nameRu: 'Шум эфира', nameEn: 'Static Noise', durationLabelRu: '7 с', durationLabelEn: '7s',
    descRu: 'Поверх поля ложится плотная зернистая рябь старого монитора без вспышек.',
    descEn: 'Overlays dense non-flashing CRT film grain static across the board.',
  },
  {
    id: 22, category: 'visual', rarity: 'common', durationSec: 10, iconPath: iconFor(22), accentColor: VISUAL_COLOR,
    nameRu: 'Ливень', nameEn: 'Downpour', durationLabelRu: '10 с', durationLabelEn: '10s',
    descRu: 'Плотные косые полосы дождя поверх доски режут восприятие диагоналей.',
    descEn: 'Dense slanted rain streaks pour across the board, cutting across diagonals.',
  },
  {
    id: 23, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(23), accentColor: VISUAL_COLOR,
    nameRu: 'Пыльная буря', nameEn: 'Dust Storm', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Песочная полупрозрачная пелена периодически закрывает левую или правую половину поля.',
    descEn: 'A sandy veil sweeps back and forth, obscuring the left or right half of the board.',
  },
  {
    id: 24, category: 'visual', rarity: 'common', durationSec: 15, iconPath: iconFor(24), accentColor: VISUAL_COLOR,
    nameRu: 'Анонимность', nameEn: 'Anonymity', durationLabelRu: '15 с', durationLabelEn: '15s',
    descRu: 'Ники в карточках и чате заменяются на ???, счётчики шашек скрываются.',
    descEn: 'Replaces player names in cards and chat with ??? and hides piece counts.',
  },
  {
    id: 25, category: 'visual', rarity: 'common', durationSec: 7, iconPath: iconFor(25), accentColor: VISUAL_COLOR,
    nameRu: 'Смещение сетки', nameEn: 'Grid Shift', durationLabelRu: '7 с', durationLabelEn: '7s',
    descRu: 'Отрисовка клеток сдвигается на четверть шага, тогда как шашки стоят на реальных координатах.',
    descEn: 'Shifts board cell rendering by a quarter tile while pieces stay on real coordinates.',
  },
  {
    id: 26, category: 'visual', rarity: 'common', durationSec: 4, iconPath: iconFor(26), accentColor: VISUAL_COLOR,
    nameRu: 'Застывший кадр', nameEn: 'Freeze Frame', durationLabelRu: '4 с', durationLabelEn: '4s',
    descRu: 'Картинка поля фризится на 4 секунды; ходы принимаются сервером и проявляются сразу после отвисания.',
    descEn: 'Freezes the visual board for 4 seconds while moves still execute and reveal afterward.',
  },
  {
    id: 27, category: 'visual', rarity: 'common', durationSec: 12, iconPath: iconFor(27), accentColor: VISUAL_COLOR,
    nameRu: 'Подмена цветов', nameEn: 'Color Swap', durationLabelRu: '12 с', durationLabelEn: '12s',
    descRu: 'Цвета шашек визуально сдвигаются по кругу (твои выглядят как чужие, чужие — как твои), реальная принадлежность не меняется.',
    descEn: 'Cyclically swaps visual piece colors without changing actual ownership.',
  },

  // ================= RARE VISUAL EFFECTS (60 sec, 5% drop) — 3 cards =================
  {
    id: 28, category: 'rare_visual', rarity: 'rare', durationSec: 60, iconPath: iconFor(28), accentColor: RARE_COLOR,
    nameRu: 'Полярная ночь', nameEn: 'Polar Night', durationLabelRu: '60 с · Редкая (5%)', durationLabelEn: '60s · Rare (5%)',
    descRu: 'Глубокое затемнение всего поля на минуту; освещён только радиус в 2 клетки вокруг курсора и выбранной шашки.',
    descEn: 'Deep blackout for a full minute; only a 2-square radius around cursor and selected piece is lit.',
  },
  {
    id: 29, category: 'rare_visual', rarity: 'rare', durationSec: 60, iconPath: iconFor(29), accentColor: RARE_COLOR,
    nameRu: 'Слепая партия', nameEn: 'Blind Match', durationLabelRu: '60 с · Редкая (5%)', durationLabelEn: '60s · Rare (5%)',
    descRu: 'Исчезают значки дамок, подсветки, таймеры и история ходов — остаются только чистая доска и однотипные диски шашек.',
    descEn: 'Strips crowns, hints, clocks, and move history for 60 seconds — pure board and plain discs.',
  },
  {
    id: 30, category: 'rare_visual', rarity: 'rare', durationSec: 60, iconPath: iconFor(30), accentColor: RARE_COLOR,
    nameRu: 'Вечный дрейф', nameEn: 'Eternal Drift', durationLabelRu: '60 с · Редкая (5%)', durationLabelEn: '60s · Rare (5%)',
    descRu: 'Доска плавно и безостановочно вращается (1 полный оборот за 30 сек), не давая привыкнуть к диагоналям.',
    descEn: 'Continuously rotates the board for 60 seconds (1 full 360° turn every 30s).',
  },

  // ================= PHYSICAL FIELD EVENTS — 20 cards =================
  {
    id: 31, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(31), accentColor: PHYSICAL_COLOR,
    nameRu: 'Провал', nameEn: 'Sinkhole', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: '2 случайные пустые тёмные клетки проваливаются: вставать на них и перепрыгивать через них нельзя.',
    descEn: '2 random empty dark squares collapse into voids — cannot land on or jump over them.',
  },
  {
    id: 32, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(32), accentColor: PHYSICAL_COLOR,
    nameRu: 'Метеорит', nameEn: 'Meteor', durationLabelRu: 'Через 1 круг', durationLabelEn: 'In 1 round',
    descRu: 'На 2 случайных клетках появляется прицел; ровно через 1 полный круг удар уничтожает любую шашку, не успевшую уйти.',
    descEn: 'Crosshairs lock onto 2 random squares; after 1 full round, impact destroys any piece still there.',
  },
  {
    id: 33, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(33), accentColor: PHYSICAL_COLOR,
    nameRu: 'Заморозка', nameEn: 'Freeze', durationLabelRu: '1 круг', durationLabelEn: '1 round',
    descRu: '1 случайная шашка каждого игрока (не единственная ходящая) покрывается льдом — не двигается, но её можно сбить.',
    descEn: '1 random piece per player freezes in ice — cannot move, but can still be captured.',
  },
  {
    id: 34, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(34), accentColor: PHYSICAL_COLOR,
    nameRu: 'Гололёд', nameEn: 'Black Ice', durationLabelRu: '1 круг', durationLabelEn: '1 round',
    descRu: 'При тихом ходе простые шашки скользят по диагонали до упора (до края поля или первой шашки), без боя.',
    descEn: 'On quiet moves, men slide forward diagonally until hitting the board edge or another piece.',
  },
  {
    id: 35, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(35), accentColor: PHYSICAL_COLOR,
    nameRu: 'Перемирие', nameEn: 'Truce', durationLabelRu: '1 круг', durationLabelEn: '1 round',
    descRu: 'Взятия полностью запрещены для всех игроков — разрешены только тихие ходы.',
    descEn: 'Captures are completely disabled for all players — only quiet moves allowed.',
  },
  {
    id: 36, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(36), accentColor: PHYSICAL_COLOR,
    nameRu: 'Кровавая жатва', nameEn: 'Blood Harvest', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'Включается строгое правило большинства, а простые шашки бьют и назад (даже в английских правилах).',
    descEn: 'Enforces strict maximum-capture majority rule and backward man captures (even in English rules).',
  },
  {
    id: 37, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(37), accentColor: PHYSICAL_COLOR,
    nameRu: 'Разжалование', nameEn: 'Demotion', durationLabelRu: '1 круг', durationLabelEn: '1 round',
    descRu: 'Все дамки на поле временно теряют статус и ходят как простые шашки (если дамок нет — карта не выпадает).',
    descEn: 'All kings temporarily lose king powers and move as regular men.',
  },
  {
    id: 38, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(38), accentColor: PHYSICAL_COLOR,
    nameRu: 'Временная корона', nameEn: 'Temp Crown', durationLabelRu: '1 ход', durationLabelEn: '1 turn',
    descRu: 'У каждого игрока 1 случайная простая шашка получает права дамки ровно на его следующий ход.',
    descEn: '1 random man per player temporarily gains king powers for their next turn.',
  },
  {
    id: 39, category: 'physical', rarity: 'event', durationRounds: 0, iconPath: iconFor(39), accentColor: PHYSICAL_COLOR,
    nameRu: 'Рокировка', nameEn: 'Castling Swap', durationLabelRu: 'Мгновенно', durationLabelEn: 'Instant',
    descRu: '2 случайные простые шашки разных игроков (не на дамочных рядах) меняются клетками друг с другом.',
    descEn: '2 random non-promoted men from different players instantly swap squares.',
  },
  {
    id: 40, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(40), accentColor: PHYSICAL_COLOR,
    nameRu: 'Воронка центра', nameEn: 'Center Vortex', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'С центральных клеток (4 в центре в 2p / 6 у розетки O в 3p) нельзя уйти тихим ходом — только взятием.',
    descEn: 'Pieces on center squares (4 center in 2p / 6 near O in 3p) can only leave by capturing.',
  },
  {
    id: 41, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(41), accentColor: PHYSICAL_COLOR,
    nameRu: 'Карантин', nameEn: 'Quarantine', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'Вход и пролёт через центральные клетки закрыт барьером; шашки, уже стоящие там, могут выйти.',
    descEn: 'A barrier blocks entering or crossing center squares; pieces already inside may exit.',
  },
  {
    id: 42, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(42), accentColor: PHYSICAL_COLOR,
    nameRu: 'Встречный ветер', nameEn: 'Headwind', durationLabelRu: '1 круг', durationLabelEn: '1 round',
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
    id: 44, category: 'physical', rarity: 'event', durationRounds: 2, iconPath: iconFor(44), accentColor: PHYSICAL_COLOR,
    nameRu: 'Портал', nameEn: 'Portal', durationLabelRu: '2 круга', durationLabelEn: '2 rounds',
    descRu: 'На двух пустых тёмных клетках появляются парные метки: шашка, завершившая ход на одной, сразу переносится на вторую (если она пуста).',
    descEn: 'Links 2 empty dark squares: ending a move on one instantly teleports the piece to the other (if empty).',
  },
  {
    id: 45, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(45), accentColor: PHYSICAL_COLOR,
    nameRu: 'Цейтнот', nameEn: 'Blitz Rush', durationLabelRu: '1 круг', durationLabelEn: '1 round',
    descRu: 'Лимит на каждый ход жёстко режется до 7 секунд; при просрочке сервер делает случайный легальный ход (без поражения).',
    descEn: 'Caps every turn at 7 seconds; expiring triggers an automatic random legal move without defeat.',
  },
  {
    id: 46, category: 'physical', rarity: 'event', durationRounds: 3, iconPath: iconFor(46), accentColor: PHYSICAL_COLOR,
    nameRu: 'Мина', nameEn: 'Landmine', durationLabelRu: '3 круга', durationLabelEn: '3 rounds',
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
    id: 48, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(48), accentColor: PHYSICAL_COLOR,
    nameRu: 'Двойной шаг', nameEn: 'Double Step', durationLabelRu: '1 круг', durationLabelEn: '1 round',
    descRu: 'Каждый игрок делает 2 тихих хода подряд за один свой ход; любое взятие завершает ход стандартно.',
    descEn: 'Each player makes 2 consecutive quiet moves per turn; any capture ends the turn normally.',
  },
  {
    id: 49, category: 'physical', rarity: 'event', durationRounds: 1, iconPath: iconFor(49), accentColor: PHYSICAL_COLOR,
    nameRu: 'Броня', nameEn: 'Armor', durationLabelRu: '1 круг', durationLabelEn: '1 round',
    descRu: '1 случайная шашка каждого игрока получает щит — её нельзя сбить и перепрыгнуть до конца круга.',
    descEn: '1 random piece per player gains a shield — cannot be captured or jumped over until round end.',
  },
  {
    id: 50, category: 'physical', rarity: 'event', durationRounds: 0, iconPath: iconFor(50), accentColor: PHYSICAL_COLOR,
    nameRu: 'Подкрепление', nameEn: 'Reinforcement', durationLabelRu: 'Мгновенно', durationLabelEn: 'Instant',
    descRu: 'Каждому игроку, потерявшему хотя бы 1 шашку, на случайную свободную клетку его базового ряда (row 0) возвращается 1 простая шашка.',
    descEn: 'Each player missing at least 1 piece regains 1 man on a random empty baseline square (row 0).',
  },
];

export const DISASTER_CARD_BY_ID: Record<number, DisasterCardDef> = Object.fromEntries(
  DISASTER_CARDS.map((c) => [c.id, c])
);

export function getDisasterCardDef(id: number): DisasterCardDef | undefined {
  return DISASTER_CARD_BY_ID[id];
}

export const RARE_VISUAL_CARD_IDS = [28, 29, 30];
export const COMMON_VISUAL_CARD_IDS = Array.from({ length: 27 }, (_, i) => i + 1);
export const PHYSICAL_CARD_IDS = Array.from({ length: 20 }, (_, i) => i + 31);

/**
 * Draws a single disaster card respecting:
 * - 5% chance for rare 60s visual cards (#28..#30)
 * - 95% split between common visual (#1..#27) and physical (#31..#50)
 * - Dynamic eligibility checks (#37 requires >=1 king, #47 in 2p requires clock, #50 requires lost piece)
 */
export function drawRandomCardId(
  mode: GameMode,
  board: Record<number, Piece>,
  activePlayers: PlayerColor[],
  hasClock: boolean,
  rng: () => number = Math.random
): number {
  const roll = rng();
  if (roll < 0.05) {
    return RARE_VISUAL_CARD_IDS[Math.floor(rng() * RARE_VISUAL_CARD_IDS.length)];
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
