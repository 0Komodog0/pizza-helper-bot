// COMMANDS: /help, /announce, /role, /timeout en /clear.
const {
  ActionRowBuilder, ChannelType, EmbedBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits: P,
  SlashCommandBuilder, TextInputBuilder, TextInputStyle,
} = require('discord.js');
const { channels, roles, staffCanGive, ownerCanGive, pingRoles, colors } = require('./config');
const { isOwner, isStaff, canModerate, isProtected } = require('./permissions');

const reply = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
const NEWS = ['announcements', 'updates', 'sneak-peeks'];
const LABELS = {
  tester: 'Tester', creator: 'Creator', topCourier: 'Top Courier', courier: 'Courier',
  staff: 'Staff Team', developer: 'Developer', moderator: 'Moderator',
};
const roleOption = (o) =>
  o.setName('role').setDescription('Which role?').setRequired(true)
    .addChoices([...staffCanGive, ...ownerCanGive].map((k) => ({ name: LABELS[k], value: k })));
const memberOption = (o) => o.setName('member').setDescription('Who?').setRequired(true);

const definitions = [
  new SlashCommandBuilder().setName('help').setDescription('See what this bot can do'),
  new SlashCommandBuilder().setName('announce').setDescription('Staff: post a news message')
    .addStringOption((o) => o.setName('channel').setDescription('Where?').setRequired(true)
      .addChoices(NEWS.map((n) => ({ name: n, value: n }))))
    .addBooleanOption((o) => o.setName('ping').setDescription('Notify everyone with the Game News role?')),
  new SlashCommandBuilder().setName('role').setDescription('Staff: give or take a role')
    .addSubcommand((s) => s.setName('give').setDescription('Give a role').addUserOption(memberOption).addStringOption(roleOption))
    .addSubcommand((s) => s.setName('take').setDescription('Take a role away').addUserOption(memberOption).addStringOption(roleOption)),
  new SlashCommandBuilder().setName('timeout').setDescription('Mods: mute a member for a while')
    .addUserOption(memberOption)
    .addIntegerOption((o) => o.setName('minutes').setDescription('How long? 0 ends the timeout').setRequired(true).setMinValue(0).setMaxValue(10080))
    .addStringOption((o) => o.setName('reason').setDescription('Why?').setMaxLength(300)),
  new SlashCommandBuilder().setName('clear').setDescription('Mods: delete recent messages in this channel')
    .addIntegerOption((o) => o.setName('amount').setDescription('How many?').setRequired(true).setMinValue(1).setMaxValue(50)),
].map((c) => c.setDMPermission(false).toJSON());

async function log(guild, text) {
  const channel = await guild.channels.fetch(channels.staffReports);
  await channel.send({ content: text }).catch((e) => console.error('Logboek mislukt:', e.message));
}

const run = {
  help: (i) => reply(i,
    `**🍕 Pizza Helper**\n🎫 Need help? Open a ticket in <#${channels.support}>.\n🎭 Pick your roles in <#${channels.pickRoles}>.\n\`/roblox\` get the game link\n\`/faq\` quick answers\n\`/level\` see your level\n\`/leaderboard\` see the top 10\n\n` +
    '**Staff Team**\n`/ticket add` and `/ticket remove` change who can read a ticket\n`/announce` post news\n`/role give` and `/role take` change roles\n`/giveaway` start, end or reroll\n`/poll` ask a question\n`/setlink` change the game link\n\n' +
    '**Moderators**\n`/timeout` mute someone for a while\n`/clear` delete recent messages'),

  announce(i) {
    if (!isStaff(i.member)) return reply(i, 'Only the Staff Team can do this.');
    const title = new TextInputBuilder().setCustomId('title').setLabel('Title').setStyle(TextInputStyle.Short).setMaxLength(200);
    const text = new TextInputBuilder().setCustomId('text').setLabel('Message').setStyle(TextInputStyle.Paragraph).setMaxLength(3900);
    return i.showModal(new ModalBuilder().setCustomId(`announce:${i.options.getString('channel')}:${i.options.getBoolean('ping') ? 'ping' : ''}`).setTitle('Post news')
      .addComponents(new ActionRowBuilder().addComponents(title), new ActionRowBuilder().addComponents(text)));
  },

  async role(i) {
    const key = i.options.getString('role');
    const member = i.options.getMember('member');
    const give = i.options.getSubcommand() === 'give';
    if (!isStaff(i.member)) return reply(i, 'Only the Staff Team can do this.');
    if (ownerCanGive.includes(key) && !isOwner(i.member)) return reply(i, 'Only the server owner can change that role.');
    if (!member) return reply(i, 'That person is not in this server.');
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await member.roles[give ? 'add' : 'remove'](roles[key], `Via /role door ${i.user.tag}`);
    await log(i.guild, `🎭 ${i.user} ${give ? 'gave' : 'took'} **${LABELS[key]}** ${give ? 'to' : 'from'} ${member}.`);
    return i.editReply(`Done: ${member} ${give ? 'now has' : 'no longer has'} **${LABELS[key]}**.`);
  },

  async timeout(i) {
    const member = i.options.getMember('member');
    const minutes = i.options.getInteger('minutes');
    const reason = i.options.getString('reason') ?? 'No reason given';
    if (!canModerate(i.member)) return reply(i, 'Only moderators can do this.');
    if (!member) return reply(i, 'That person is not in this server.');
    if (isProtected(member)) return reply(i, 'You cannot give a team member or bot a timeout.');
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await member.timeout(minutes ? minutes * 60_000 : null, `${i.user.tag}: ${reason}`);
    await log(i.guild, minutes ? `🔇 ${i.user} gave ${member} a timeout of ${minutes} min. Reason: ${reason}` : `🔊 ${i.user} ended the timeout of ${member}.`);
    return i.editReply('Done.');
  },

  async clear(i) {
    if (!canModerate(i.member) || !i.channel.permissionsFor(i.member).has(P.ManageMessages)) {
      if (!isOwner(i.member)) return reply(i, 'You cannot delete messages here.');
    }
    if (![ChannelType.GuildText, ChannelType.GuildVoice].includes(i.channel.type)) return reply(i, 'This does not work here.');
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const deleted = await i.channel.bulkDelete(i.options.getInteger('amount'), true);
    await log(i.guild, `🧹 ${i.user} deleted ${deleted.size} messages in ${i.channel}.`);
    return i.editReply(`Deleted ${deleted.size} messages. Messages older than 14 days stay.`);
  },
};

async function postNews(i) {
  const [, target, ping] = i.customId.split(':');
  if (!isStaff(i.member) || !NEWS.includes(target)) return reply(i, 'Only the Staff Team can do this.');
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const channel = await i.guild.channels.fetch(channels[target]);
  await channel.send({
    ...(ping ? { content: `<@&${pingRoles.news}>`, allowedMentions: { roles: [pingRoles.news] } } : {}),
    embeds: [new EmbedBuilder().setColor(colors.pizza)
    .setTitle(i.fields.getTextInputValue('title')).setDescription(i.fields.getTextInputValue('text')).setTimestamp()],
  });
  return i.editReply(`Posted in ${channel}.`);
}

module.exports = { definitions, run, postNews };
