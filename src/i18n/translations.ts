export type Locale = 'ru' | 'en';

export interface Translations {
  brand: string;
  tagline: string;
  // Home
  joinLobby: string;
  createLobby: string;
  joinModalTitle: string;
  roomCodeLabel: string;
  displayNameLabel: string;
  displayNamePlaceholder: string;
  enterLobby: string;
  cancel: string;
  invalidCodeError: string;
  invalidNameError: string;
  roomNotFoundError: string;
  roomFullError: string;
  gameStartedError: string;
  // Create page
  createPageTitle: string;
  backHome: string;
  settingHostName: string;
  settingPlayers: string;
  mode2p: string;
  mode3p: string;
  settingVariant: string;
  variantRussian: string;
  variantEnglish: string;
  variantGiveaway: string;
  settingMandatoryCapture: string;
  mandatoryOn: string;
  mandatoryOff: string;
  settingMajorityRule: string;
  majorityAny: string;
  majorityMax: string;
  settingTimeControl: string;
  timeNone: string;
  settingTurnDirection: string;
  turnCw: string;
  turnCcw: string;
  settingWinCondition: string;
  winLastStanding: string;
  winFirstEliminated: string;
  settingOnResign: string;
  resignRemove: string;
  resignNeutral: string;
  settingExtras: string;
  colorAssignmentLabel: string;
  colorRandom: string;
  colorHost: string;
  showHintsLabel: string;
  chatEnabledLabel: string;
  on: string;
  off: string;
  createButton: string;
  creating: string;
  // Waiting room
  waitingRoomTitle: string;
  lobbyCode: string;
  copyCode: string;
  copyLink: string;
  copied: string;
  playersSection: string;
  emptySlot: string;
  hostBadge: string;
  youBadge: string;
  online: string;
  offline: string;
  kick: string;
  shuffleColors: string;
  randomColorsNotice: string;
  rulesSummary: string;
  startGame: string;
  waitingForPlayers: string;
  waitingForHost: string;
  joinPromptTitle: string;
  joinPromptSubtitle: string;
  joinGameButton: string;
  spectatorModeNotice: string;
  kickedNotice: string;
  // Colors
  colorWhite: string;
  colorBlack: string;
  colorRed: string;
  colorNeutral: string;
  // Game screen
  playersCount2: string;
  playersCount3: string;
  yourTurn: string;
  turnOf: string;
  mustCapture: string;
  eliminatedBadge: string;
  spectatingBadge: string;
  viewingHistory: string;
  returnToLive: string;
  actionPrev: string;
  actionNext: string;
  actionDraw: string;
  actionResign: string;
  actionFlip: string;
  confirmResign: string;
  drawOfferBanner: string;
  acceptDraw: string;
  declineDraw: string;
  drawOfferPending: string;
  // Chat
  chatTitle: string;
  chatPlaceholder: string;
  chatSend: string;
  chatDisabled: string;
  chatEmpty: string;
  // Game over modal
  gameOverTitle: string;
  winnerLabel: string;
  drawResult: string;
  capturesStat: string;
  piecesLeftStat: string;
  rematch: string;
  toHome: string;
  // End reasons
  reasonElimination: string;
  reasonNoMoves: string;
  reasonResign: string;
  reasonTimeout: string;
  reasonDrawAgreement: string;
  reasonDrawRule: string;
  reasonGiveawayWin: string;
  reasonFirstEliminatedCount: string;
  // Top bar tooltips
  soundOn: string;
  soundOff: string;
  fullscreen: string;
  exitFullscreen: string;
  // System chat events
  sysJoined: string;
  sysKicked: string;
  sysStarted: string;
  sysRematch: string;
  sysPromoted: string;
  sysEliminated: string;
  sysResigned: string;
  sysTimeout: string;
  sysWinner: string;
  sysDraw: string;
  sysDrawOffered: string;
  sysDrawDeclined: string;
  sysCardActivated: string;
  sysCardsDealt: string;
  sysMeteorHit: string;
  sysMineHit: string;
  // Chat media & GIFs
  mediaGifTab: string;
  mediaImageTab: string;
  dropImageTitle: string;
  dropImageHint: string;
  imageTooLargeError: string;
  gifSearchPlaceholder: string;
  gifCatFavorites: string;
  gifCatTrending: string;
  gifCatGreetings: string;
  gifCatReactions: string;
  gifCatVictory: string;
  gifCatLaugh: string;
  gifCatAngry: string;
  gifCatThinking: string;
  gifCatCat: string;
  gifNoFavorites: string;
  gifNoResults: string;
  gifLoading: string;
  favoriteAdd: string;
  favoriteRemove: string;
  // Disaster Cards & Wiki
  disasterCardsLabel: string;
  cardsButton: string;
  cardsHandEmpty: string;
  cardsNextDeal: string;
  cardsPlayHint: string;
  cardsWikiTitle: string;
  cardsWikiSearch: string;
  cardsCatAll: string;
  cardsCatVisual: string;
  cardsCatRare: string;
  cardsCatUltra: string;
  cardsCatPhysical: string;
  cardsActivatedBy: string;
  cardsDoubleStepNotice: string;
  cardsBlitzNotice: string;
  // Music
  musicLabel: string;
  musicQueueLabel: string;
  musicTrackSlot: string;
  musicRandom: string;
  musicAuthorPrefix: string;
  musicMute: string;
  musicUnmute: string;
  musicLike: string;
  musicUnlike: string;
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  ru: {
    brand: 'tri.draughts',
    tagline: 'Онлайн-шашки на 2 и 3 игроков',
    joinLobby: 'Присоединиться к лобби',
    createLobby: 'Создать лобби',
    joinModalTitle: 'Вход в лобби',
    roomCodeLabel: '4-значный код лобби',
    displayNameLabel: 'Имя игрока',
    displayNamePlaceholder: 'От 2 до 20 символов',
    enterLobby: 'Войти',
    cancel: 'Отмена',
    invalidCodeError: 'Введите 4 цифры кода',
    invalidNameError: 'Имя должно быть от 2 до 20 символов',
    roomNotFoundError: 'Лобби с таким кодом не найдено',
    roomFullError: 'В этом лобби уже нет свободных мест',
    gameStartedError: 'Партия в этом лобби уже началась',
    createPageTitle: 'Создание лобби',
    backHome: 'На главную',
    settingHostName: 'Имя хоста',
    settingPlayers: 'Количество игроков',
    mode2p: '2 игрока (8×8)',
    mode3p: '3 игрока (Гексагон 96 клеток)',
    settingVariant: 'Вариант правил',
    variantRussian: 'Русские шашки',
    variantEnglish: 'Английские (Checkers)',
    variantGiveaway: 'Поддавки',
    settingMandatoryCapture: 'Обязательное взятие',
    mandatoryOn: 'Включено',
    mandatoryOff: 'Свободный ход',
    settingMajorityRule: 'Правило большинства',
    majorityAny: 'Любая цепочка',
    majorityMax: 'Максимум шашек',
    settingTimeControl: 'Контроль времени',
    timeNone: 'Без таймера',
    settingTurnDirection: 'Направление ходов',
    turnCw: 'По часовой',
    turnCcw: 'Против часовой',
    settingWinCondition: 'Условие победы',
    winLastStanding: 'Последний выживший',
    winFirstEliminated: 'До первого выбывшего (по шашкам)',
    settingOnResign: 'При сдаче / выходе',
    resignRemove: 'Убрать шашки с доски',
    resignNeutral: 'Оставить нейтральными',
    settingExtras: 'Дополнительно',
    colorAssignmentLabel: 'Выбор цвета',
    colorRandom: 'Случайно',
    colorHost: 'Хост выбирает',
    showHintsLabel: 'Подсветка ходов',
    chatEnabledLabel: 'Чат в партии',
    on: 'Вкл',
    off: 'Выкл',
    createButton: 'Создать лобби',
    creating: 'Создание...',
    waitingRoomTitle: 'Комната ожидания',
    lobbyCode: 'Код лобби',
    copyCode: 'Копировать код',
    copyLink: 'Копировать ссылку',
    copied: 'Скопировано',
    playersSection: 'Игроки',
    emptySlot: 'Ожидание игрока...',
    hostBadge: 'Хост',
    youBadge: 'Вы',
    online: 'В сети',
    offline: 'Не в сети',
    kick: 'Кикнуть',
    shuffleColors: 'Перемешать цвета',
    randomColorsNotice: 'Цвета распределятся случайно при старте',
    rulesSummary: 'Правила партии',
    startGame: 'Начать игру',
    waitingForPlayers: 'Ожидание игроков ({current}/{max})',
    waitingForHost: 'Ожидание старта от хоста...',
    joinPromptTitle: 'Вход в комнату #{code}',
    joinPromptSubtitle: 'Укажите имя для участия в партии',
    joinGameButton: 'Присоединиться',
    spectatorModeNotice: 'Вы наблюдаете за партией как зритель',
    kickedNotice: 'Хост исключил вас из лобби.',
    colorWhite: 'Белые',
    colorBlack: 'Чёрные',
    colorRed: 'Красные',
    colorNeutral: 'Нейтральные',
    playersCount2: '2 игрока',
    playersCount3: '3 игрока',
    yourTurn: 'Ваш ход',
    turnOf: 'Ход: {name}',
    mustCapture: 'Обязательное взятие',
    eliminatedBadge: 'Выбыл',
    spectatingBadge: 'Зритель',
    viewingHistory: 'Просмотр истории ({ply}/{total})',
    returnToLive: 'К текущему ходу',
    actionPrev: 'Назад',
    actionNext: 'Вперёд',
    actionDraw: 'Ничья',
    actionResign: 'Сдаться',
    actionFlip: 'Повернуть',
    confirmResign: 'Сдаться?',
    drawOfferBanner: '{name} предлагает ничью',
    acceptDraw: 'Принять',
    declineDraw: 'Отклонить',
    drawOfferPending: 'Предложение ничьей отправлено',
    chatTitle: 'Чат',
    chatPlaceholder: 'Сообщение...',
    chatSend: 'Отправить',
    chatDisabled: 'Чат отключён в настройках партии',
    chatEmpty: 'Сообщений пока нет',
    gameOverTitle: 'Партия завершена',
    winnerLabel: 'Победитель',
    drawResult: 'Ничья',
    capturesStat: 'Сбито',
    piecesLeftStat: 'Осталось',
    rematch: 'Реванш',
    toHome: 'На главную',
    reasonElimination: 'Все шашки соперников сбиты',
    reasonNoMoves: 'Нет доступных ходов',
    reasonResign: 'Сдача соперника',
    reasonTimeout: 'Истекло время',
    reasonDrawAgreement: 'Ничья по соглашению',
    reasonDrawRule: 'Ничья по правилу ходов дамок',
    reasonGiveawayWin: 'Победа в поддавки',
    reasonFirstEliminatedCount: 'По числу шашек после первого выбывшего',
    soundOn: 'Звук включён',
    soundOff: 'Звук выключен',
    fullscreen: 'Полный экран',
    exitFullscreen: 'Выйти из полного экрана',
    sysJoined: '{name} вошёл в лобби',
    sysKicked: '{name} исключён из лобби',
    sysStarted: 'Партия началась',
    sysRematch: '{name} предложил реванш — возврат в лобби',
    sysPromoted: '{name} провёл дамку',
    sysEliminated: '{name} выбыл из партии',
    sysResigned: '{name} сдался',
    sysTimeout: 'У игрока {name} закончилось время',
    sysWinner: 'Победа: {name}',
    sysDraw: 'Партия завершилась вничью',
    sysDrawOffered: '{name} предлагает ничью',
    sysDrawDeclined: '{name} отклонил ничью',
    sysCardActivated: '{name} активировал карту: {card}',
    sysCardsDealt: 'Всем активным игрокам выдана карта катастроф',
    sysMeteorHit: 'Метеорит поразил цель!',
    sysMineHit: '{name} подорвался на мине!',
    mediaGifTab: 'GIF',
    mediaImageTab: 'Картинка',
    dropImageTitle: 'Перетащите фото или нажмите',
    dropImageHint: 'PNG, JPG, WebP, GIF',
    imageTooLargeError: 'Не удалось сжать изображение',
    gifSearchPlaceholder: 'Поиск по всему каталогу GIF...',
    gifCatFavorites: 'Избранное',
    gifCatTrending: 'Тренды',
    gifCatGreetings: 'Приветствия',
    gifCatReactions: 'Реакции',
    gifCatVictory: 'Победа / GG',
    gifCatLaugh: 'Смех',
    gifCatAngry: 'Ярость',
    gifCatThinking: 'Раздумья',
    gifCatCat: 'Коты',
    gifNoFavorites: 'Наведите на GIF и нажмите ★ чтобы добавить в избранное',
    gifNoResults: 'Ничего не найдено',
    gifLoading: 'Загрузка GIF...',
    favoriteAdd: 'В избранное',
    favoriteRemove: 'Убрать из избранного',
    disasterCardsLabel: 'Карты катастроф (каждые 3 круга)',
    cardsButton: 'Карты',
    cardsHandEmpty: 'Карт пока нет — раздача каждые 3 круга',
    cardsNextDeal: 'До раздачи: {rounds} кр.',
    cardsPlayHint: 'Нажмите на карту для активации',
    cardsWikiTitle: 'Энциклопедия карт (56)',
    cardsWikiSearch: 'Поиск по названию или эффекту...',
    cardsCatAll: 'Все (56)',
    cardsCatVisual: 'Визуальные (27)',
    cardsCatRare: 'Редкие · 5% (7)',
    cardsCatUltra: 'Ультра-хаос · 0.1% (2)',
    cardsCatPhysical: 'Поле (20)',
    cardsActivatedBy: 'Активировал: {name}',
    cardsDoubleStepNotice: 'Двойной шаг: сделайте 2-й тихий ход',
    cardsBlitzNotice: 'Цейтнот: {sec}с',
    musicLabel: 'Фоновая музыка',
    musicQueueLabel: 'Очередь треков (4–48)',
    musicTrackSlot: 'Трек #{n}',
    musicRandom: 'Случайно',
    musicAuthorPrefix: 'Автор:',
    musicMute: 'Выключить музыку',
    musicUnmute: 'Включить музыку',
    musicLike: 'Нравится',
    musicUnlike: 'Убрать лайк',
  },
  en: {
    brand: 'tri.draughts',
    tagline: 'Online draughts for 2 and 3 players',
    joinLobby: 'Join Lobby',
    createLobby: 'Create Lobby',
    joinModalTitle: 'Join Lobby',
    roomCodeLabel: '4-digit lobby code',
    displayNameLabel: 'Display Name',
    displayNamePlaceholder: '2 to 20 characters',
    enterLobby: 'Join',
    cancel: 'Cancel',
    invalidCodeError: 'Enter a 4-digit code',
    invalidNameError: 'Name must be 2 to 20 characters',
    roomNotFoundError: 'Lobby code not found',
    roomFullError: 'This lobby is already full',
    gameStartedError: 'This game has already started',
    createPageTitle: 'Create Lobby',
    backHome: 'Home',
    settingHostName: 'Host Display Name',
    settingPlayers: 'Players',
    mode2p: '2 players (8×8)',
    mode3p: '3 players (Hexagon 96 cells)',
    settingVariant: 'Rule Variant',
    variantRussian: 'Russian Draughts',
    variantEnglish: 'English (Checkers)',
    variantGiveaway: 'Giveaway (Anti)',
    settingMandatoryCapture: 'Mandatory Capture',
    mandatoryOn: 'Enabled',
    mandatoryOff: 'Free Move',
    settingMajorityRule: 'Majority Rule',
    majorityAny: 'Any chain',
    majorityMax: 'Maximum captures',
    settingTimeControl: 'Time Control',
    timeNone: 'No clock',
    settingTurnDirection: 'Turn Order',
    turnCw: 'Clockwise',
    turnCcw: 'Counter-clockwise',
    settingWinCondition: 'Win Condition',
    winLastStanding: 'Last standing',
    winFirstEliminated: 'First eliminated (by pieces)',
    settingOnResign: 'On Resign / Leave',
    resignRemove: 'Remove pieces',
    resignNeutral: 'Keep as neutral',
    settingExtras: 'Additional Options',
    colorAssignmentLabel: 'Color Assignment',
    colorRandom: 'Random',
    colorHost: 'Host chooses',
    showHintsLabel: 'Move Highlights',
    chatEnabledLabel: 'In-game Chat',
    on: 'On',
    off: 'Off',
    createButton: 'Create Lobby',
    creating: 'Creating...',
    waitingRoomTitle: 'Waiting Room',
    lobbyCode: 'Lobby Code',
    copyCode: 'Copy Code',
    copyLink: 'Copy Invite Link',
    copied: 'Copied',
    playersSection: 'Players',
    emptySlot: 'Waiting for player...',
    hostBadge: 'Host',
    youBadge: 'You',
    online: 'Online',
    offline: 'Offline',
    kick: 'Kick',
    shuffleColors: 'Shuffle Colors',
    randomColorsNotice: 'Colors will be assigned randomly on start',
    rulesSummary: 'Match Rules',
    startGame: 'Start Game',
    waitingForPlayers: 'Waiting for players ({current}/{max})',
    waitingForHost: 'Waiting for host to start...',
    joinPromptTitle: 'Join Room #{code}',
    joinPromptSubtitle: 'Enter your display name to join this lobby',
    joinGameButton: 'Join Lobby',
    spectatorModeNotice: 'You are watching this match as a spectator',
    kickedNotice: 'You were removed from the lobby by the host.',
    colorWhite: 'White',
    colorBlack: 'Black',
    colorRed: 'Red',
    colorNeutral: 'Neutral',
    playersCount2: '2 players',
    playersCount3: '3 players',
    yourTurn: 'Your turn',
    turnOf: 'Turn: {name}',
    mustCapture: 'Capture required',
    eliminatedBadge: 'Eliminated',
    spectatingBadge: 'Spectator',
    viewingHistory: 'Viewing move {ply} / {total}',
    returnToLive: 'Back to live',
    actionPrev: 'Back',
    actionNext: 'Forward',
    actionDraw: 'Draw',
    actionResign: 'Resign',
    actionFlip: 'Rotate',
    confirmResign: 'Confirm?',
    drawOfferBanner: '{name} offers a draw',
    acceptDraw: 'Accept',
    declineDraw: 'Decline',
    drawOfferPending: 'Draw offer sent',
    chatTitle: 'Chat',
    chatPlaceholder: 'Message...',
    chatSend: 'Send',
    chatDisabled: 'Chat is disabled for this match',
    chatEmpty: 'No messages yet',
    gameOverTitle: 'Game Over',
    winnerLabel: 'Winner',
    drawResult: 'Draw',
    capturesStat: 'Captured',
    piecesLeftStat: 'Pieces left',
    rematch: 'Rematch',
    toHome: 'Home',
    reasonElimination: 'All opponent pieces captured',
    reasonNoMoves: 'No legal moves remaining',
    reasonResign: 'Opponent resigned',
    reasonTimeout: 'Out of time',
    reasonDrawAgreement: 'Draw by agreement',
    reasonDrawRule: 'Draw by quiet king move rule',
    reasonGiveawayWin: 'Giveaway victory',
    reasonFirstEliminatedCount: 'Piece count after first elimination',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    sysJoined: '{name} joined the lobby',
    sysKicked: '{name} was removed from the lobby',
    sysStarted: 'Match started',
    sysRematch: '{name} started a rematch — back to lobby',
    sysPromoted: '{name} crowned a king',
    sysEliminated: '{name} was eliminated',
    sysResigned: '{name} resigned',
    sysTimeout: '{name} ran out of time',
    sysWinner: 'Winner: {name}',
    sysDraw: 'The game ended in a draw',
    sysDrawOffered: '{name} offered a draw',
    sysDrawDeclined: '{name} declined the draw',
    sysCardActivated: '{name} activated card: {card}',
    sysCardsDealt: 'Every active player received 1 disaster card',
    sysMeteorHit: 'Meteor strike impacted the board!',
    sysMineHit: '{name} stepped on a landmine!',
    mediaGifTab: 'GIF',
    mediaImageTab: 'Image',
    dropImageTitle: 'Drop image or click to browse',
    dropImageHint: 'PNG, JPG, WebP, GIF',
    imageTooLargeError: 'Could not compress image',
    gifSearchPlaceholder: 'Search full GIF catalog...',
    gifCatFavorites: 'Favorites',
    gifCatTrending: 'Trending',
    gifCatGreetings: 'Greetings',
    gifCatReactions: 'Reactions',
    gifCatVictory: 'Victory / GG',
    gifCatLaugh: 'Laugh',
    gifCatAngry: 'Rage',
    gifCatThinking: 'Thinking',
    gifCatCat: 'Cats',
    gifNoFavorites: 'Hover any GIF and click ★ to save it to Favorites',
    gifNoResults: 'No GIFs found',
    gifLoading: 'Loading GIFs...',
    favoriteAdd: 'Add to favorites',
    favoriteRemove: 'Remove from favorites',
    disasterCardsLabel: 'Disaster Cards (every 3 rounds)',
    cardsButton: 'Cards',
    cardsHandEmpty: 'No cards yet — dealt every 3 rounds',
    cardsNextDeal: 'Next deal: {rounds} rd',
    cardsPlayHint: 'Click a card to activate it',
    cardsWikiTitle: 'Disaster Cards Wiki (56)',
    cardsWikiSearch: 'Search by name or effect...',
    cardsCatAll: 'All (56)',
    cardsCatVisual: 'Visual (27)',
    cardsCatRare: 'Rare · 5% (7)',
    cardsCatUltra: 'Ultra Chaos · 0.1% (2)',
    cardsCatPhysical: 'Physical (20)',
    cardsActivatedBy: 'Activated by {name}',
    cardsDoubleStepNotice: 'Double Step: make your 2nd quiet move',
    cardsBlitzNotice: 'Blitz: {sec}s',
    musicLabel: 'Background Music',
    musicQueueLabel: 'Track Queue (4–48)',
    musicTrackSlot: 'Track #{n}',
    musicRandom: 'Random',
    musicAuthorPrefix: 'Author:',
    musicMute: 'Mute music',
    musicUnmute: 'Unmute music',
    musicLike: 'Like track',
    musicUnlike: 'Unlike track',
  },
};

export function interpolate(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
}
