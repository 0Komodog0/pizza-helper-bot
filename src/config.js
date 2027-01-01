// CONFIG: alle instellingen van de bot op één plek (server, kanalen en rollen).
// De token staat hier NIET in. Die staat in het bestand .env en is geheim.
module.exports = {
  guildId: '1588551663986155623',
  channels: {
    welcome: '1588553320228716585',
    general: '1588551664435073201',
    rules: '1588553321009127566',
    'bug-reports': '1588553328814727168',
    support: '1588556620365963304',
    ticketCategory: '1588556621720584373',
    ticketLogs: '1588590073807507586',
    staffReports: '1588554682895171768',
    announcements: '1588553322238050376',
    updates: '1588556210922324000',
    'sneak-peeks': '1588553943443574958',
    pickRoles: '1588553941979766926',
    faq: '1588557142875443362',
    giveaways: '1588557144129544192',
    polls: '1588557145031577600',
    levels: '1588568146938171493',
    boosts: '1588556212423753782',
  },
  roles: {
    owner: '1588553900686835725',
    staff: '1588553902301782158',
    developer: '1588553903387975802',
    moderator: '1588553905560617142',
    tester: '1588553906860990566',
    creator: '1588553908110753812',
    topCourier: '1588554665920954409',
    courier: '1588554667590156309',
  },
  // Levelrollen, van hoog naar laag. Een lid heeft alleen de hoogste die is gehaald.
  levelRoles: [
    { level: 50, id: '1588568138239180840', name: 'Pizza Legend' },
    { level: 40, id: '1588568139036229662', name: 'City Champion' },
    { level: 30, id: '1588568139778498610', name: 'Pizza Boss' },
    { level: 25, id: '1588568140588122204', name: 'Delivery Expert' },
    { level: 20, id: '1588568141980499988', name: 'Speedy Courier' },
    { level: 15, id: '1588568142244876491', name: 'Scooter Rider' },
    { level: 10, id: '1588568143964413962', name: 'Dough Roller' },
    { level: 5, id: '1588568144962912487', name: 'Pizza Rookie' },
  ],
  // Hoeveel punten (XP) je krijgt. Typen telt maximaal één keer per minuut, tegen spam.
  xp: { messageMin: 15, messageMax: 25, messageCooldownSeconds: 60, voicePerMinute: 8 },
  // Rollen die leden zelf kunnen kiezen met een knop in #reaction-roles.
  selfRoles: [
    { id: '1588557135841730610', label: 'Game News', emoji: '🔔' },
    { id: '1588557136781246536', label: 'Giveaways', emoji: '🎉' },
    { id: '1588557137691283537', label: 'Polls', emoji: '📊' },
    { id: '1588557138530275431', label: 'Mobile', emoji: '📱' },
    { id: '1588557139490771136', label: 'PC', emoji: '💻' },
    { id: '1588557140782612727', label: 'Console', emoji: '🎮' },
  ],
  // Welke zelfgekozen rol een ping krijgt bij nieuws, een giveaway of een poll.
  pingRoles: { news: '1588557135841730610', giveaways: '1588557136781246536', polls: '1588557137691283537' },
  // Rollen die het Staff Team via de bot mag geven.
  staffCanGive: ['tester', 'creator', 'topCourier', 'courier'],
  // Rollen die alleen de eigenaar van de server via de bot mag geven.
  ownerCanGive: ['staff', 'developer', 'moderator'],
  colors: { pizza: 0xff5a36, blue: 0x3ba7ff, green: 0x2ecc8f, red: 0xe74c3c },
};
