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
