// TICKETS: keuzemenu in #support, privékanaal per ticket, oppakken, sluiten, heropenen en verwijderen.
const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, MessageFlags, ModalBuilder,
  PermissionFlagsBits: P, SlashCommandBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
} = require('discord.js');
const { channels, roles, colors } = require('./config');
const { isStaff } = require('./permissions');
const { data, save } = require('./store');
const { ensure } = require('./panel');
const { saveLog } = require('./ticketlog');

// Elke soort ticket heeft eigen vragen: [id, vraag, lang antwoord?, verplicht?, voorbeeld]
const TYPES = {
  help: { label: 'Game help', emoji: '🙋', color: colors.blue, about: 'You are stuck or have a question', questions: [
    ['what', 'What do you need help with?', true, true, 'Explain it in a few sentences'],
    ['user', 'Your Roblox username', false, false, 'Only if it is about your account'],
  ] },
  bug: { label: 'Report a bug', emoji: '🐛', color: colors.pizza, about: 'Something in the game is broken', questions: [
    ['what', 'What goes wrong?', true, true, 'What did you expect, and what happened?'],
    ['how', 'How can we make it happen again?', true, false, '1. Go to... 2. Click on...'],
    ['device', 'Phone, PC or console?', false, false, 'For example: iPhone, Windows PC, Xbox'],
  ] },
  report: { label: 'Report a member', emoji: '🚨', color: colors.red, about: 'Someone breaks the rules', questions: [
    ['who', 'Who is it about?', false, true, 'Discord or Roblox username'],
    ['what', 'What happened?', true, true, 'Tip: you can add screenshots in the ticket'],
  ] },
  creator: { label: 'Creator or partner', emoji: '🎬', color: colors.pizza, about: 'You make videos or want to work together', questions: [
    ['link', 'Link to your channel or server', false, true, 'https://...'],
    ['what', 'What is your idea?', true, true, 'Tell us what you want to do'],
  ] },
  other: { label: 'Something else', emoji: '💬', color: colors.green, about: 'Everything that does not fit above', questions: [
    ['what', 'What is it about?', true, true, 'Explain it in a few sentences'],
  ] },
};
const opening = new Set(); // voorkomt twee tickets bij snel dubbelklikken
const busy = new Set(); // voorkomt dat twee mensen tegelijk hetzelfde ticket sluiten of verwijderen
const reply = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
const number = (t) => (t.n ? `#${String(t.n).padStart(4, '0')}` : '');
const button = (id, label, emoji, style = ButtonStyle.Secondary) =>
  new ButtonBuilder().setCustomId(`ticket:${id}`).setLabel(label).setEmoji(emoji).setStyle(style);
const row = (...items) => new ActionRowBuilder().addComponents(...items);

// Gegevens van een ticket. Het kanaalonderwerp is de reserve, als data.json ooit kwijt is.
function ticketOf(channel) {
  if (channel?.parentId !== channels.ticketCategory) return undefined;
  if (data.tickets[channel.id]) return data.tickets[channel.id];
  const old = /^ticket:(\d+) \| (\w+)/.exec(channel.topic ?? '');
  if (!old) return undefined;
  data.tickets[channel.id] = { user: old[1], type: TYPES[old[2]] ? old[2] : 'other', closed: channel.topic.includes('closed') };
  return data.tickets[channel.id];
}

function panel() {
  const menu = new StringSelectMenuBuilder().setCustomId('ticket:new').setPlaceholder('What can we help you with?')
    .addOptions(Object.entries(TYPES).map(([value, t]) => ({ value, label: t.label, description: t.about, emoji: t.emoji })));
  const embed = new EmbedBuilder().setColor(colors.pizza).setTitle('🎫 Need help?')
    .setDescription(
      'Open a private ticket. Only you and the Staff Team can read it.\n\n' +
      '**How it works**\n1️⃣ Pick a topic below\n2️⃣ Answer a few short questions\n3️⃣ We reply in your own ticket channel\n\n' +
      `❓ Quick question? Look in <#${channels.faq}> first.\n🔒 Never share your password, not even with staff.`)
    .setFooter({ text: 'You can have one open ticket at a time.' });
  return { embeds: [embed], components: [row(menu)] };
}
const ensurePanel = (guild) => ensure(guild, channels.support, '🎫 Need help?', panel());

// Het bovenste bericht in een ticket: antwoorden, status en knoppen.
function card(t) {
  const type = TYPES[t.type];
  const status = t.closed ? '🔒 Closed' : t.claimed ? `🛵 <@${t.claimed}> is helping you` : '🟡 Waiting for the team';
  const embed = new EmbedBuilder().setColor(t.closed ? 0x6b7280 : t.claimed ? colors.green : type.color)
    .setTitle(`${type.emoji} ${type.label} ${number(t)}`.trim())
    .setDescription(`Hi <@${t.user}>! Thanks for your message. You can add more details or screenshots below.`)
    .addFields((t.answers ?? []).map(([name, value]) => ({ name, value })))
    .addFields({ name: 'Status', value: status });
  const buttons = t.closed
    ? row(button('reopen', 'Reopen', '🔓'), button('delete', 'Delete', '🗑️', ButtonStyle.Danger))
    : row(button('claim', t.claimed ? 'Stop helping' : 'I will help', '🛵', t.claimed ? ButtonStyle.Secondary : ButtonStyle.Success), button('close', 'Close ticket', '🔒', ButtonStyle.Danger));
  return { embeds: [embed], components: [buttons] };
}
async function updateCard(channel, t) {
  if (!t.card) return;
  await channel.messages.edit(t.card, card(t)).catch((e) => console.error('Ticketkaart bijwerken mislukt:', e.message));
}

async function findOpen(guild, userId) {
  const all = await guild.channels.fetch();
  return all.find((c) => { const t = c && ticketOf(c); return t && t.user === userId && !t.closed; });
}

async function ask(i, type) {
  const open = await findOpen(i.guild, i.user.id);
  if (open) await reply(i, `You already have an open ticket: ${open}`);
  else {
    const inputs = TYPES[type].questions.map(([id, label, long, required, hint]) => row(
      new TextInputBuilder().setCustomId(id).setLabel(label).setPlaceholder(hint).setRequired(required)
        .setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setMaxLength(long ? 1000 : 200)));
    await i.showModal(new ModalBuilder().setCustomId(`ticket:create:${type}`).setTitle(TYPES[type].label).addComponents(...inputs));
  }
  // Zet het menu terug, zodat je hetzelfde onderwerp nog een keer kunt kiezen.
  await i.message?.edit(panel()).catch(() => {});
}

const access = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks];
const allowed = Object.fromEntries(['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'AttachFiles', 'EmbedLinks'].map((k) => [k, true]));

async function create(i, type) {
  if (opening.has(i.user.id)) return reply(i, 'Your ticket is already being made.');
  opening.add(i.user.id);
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const open = await findOpen(i.guild, i.user.id);
    if (open) return await i.editReply(`You already have an open ticket: ${open}`);
    const answers = TYPES[type].questions
      .map(([id, label]) => [label, i.fields.getTextInputValue(id).trim()]).filter(([, value]) => value);
    const t = { n: ++data.ticketCount, user: i.user.id, type, answers, opened: Date.now(), closed: false };
    save();
    const channel = await i.guild.channels.create({
      name: `${TYPES[type].emoji}│ticket-${String(t.n).padStart(4, '0')}`,
      type: ChannelType.GuildText,
      parent: channels.ticketCategory,
      topic: `ticket:${i.user.id} | ${type}`,
      permissionOverwrites: [
        { id: i.guild.id, deny: [P.ViewChannel] },
        { id: i.client.user.id, allow: access },
        { id: roles.staff, allow: access },
        { id: i.user.id, allow: access },
      ],
    });
    data.tickets[channel.id] = t;
    const message = await channel.send({
      content: `${i.user} <@&${roles.staff}>`,
      allowedMentions: { users: [i.user.id], roles: [roles.staff] },
      ...card(t),
    });
    t.card = message.id;
    save();
    await message.pin().catch(() => {});
    return await i.editReply(`✅ Your ticket is open: ${channel}`);
  } finally {
    opening.delete(i.user.id);
  }
}

async function claim(i, t) {
  if (!isStaff(i.member)) return reply(i, 'Only the Staff Team can do this.');
  if (t.closed) return reply(i, 'This ticket is closed.');
  if (t.claimed && t.claimed !== i.user.id) return reply(i, `<@${t.claimed}> is already helping here.`);
  t.claimed = t.claimed ? null : i.user.id;
  save();
  await i.update(card(t));
  return i.followUp(t.claimed ? `🛵 ${i.user} is going to help you.` : '🟡 This ticket is waiting for the team again.');
}

function askClose(i, t) {
  if (i.user.id !== t.user && !isStaff(i.member)) return reply(i, 'You cannot close this ticket.');
  if (t.closed) return reply(i, 'This ticket is already closed.');
  const input = new TextInputBuilder().setCustomId('reason').setLabel('How was it solved?').setPlaceholder('You can leave this empty')
    .setStyle(TextInputStyle.Paragraph).setMaxLength(500).setRequired(false);
  return i.showModal(new ModalBuilder().setCustomId('ticket:closed').setTitle('Close ticket').addComponents(row(input)));
}

async function close(i, t) {
  if (i.user.id !== t.user && !isStaff(i.member)) return reply(i, 'You cannot close this ticket.');
  if (t.closed) return reply(i, 'This ticket is already closed.');
  await i.deferReply();
  Object.assign(t, { closed: true, closedBy: i.user.id, reason: i.fields.getTextInputValue('reason').trim() || 'No reason given' });
  try {
    await i.channel.permissionOverwrites.delete(t.user).catch((e) => { if (e.code !== 10009) throw e; });
  } catch (e) {
    t.closed = false;
    throw e;
  }
  save();
  await i.editReply(`🔒 Closed by ${i.user}. Only the Staff Team can still read this.\n**Reason:** ${t.reason}`);
  await updateCard(i.channel, t);
  await saveLog(i.channel, t, TYPES[t.type]).catch((e) => console.error('Ticketverslag mislukt:', e.message));
  // Privébericht met de afloop. Lukt niet als iemand privéberichten uit heeft staan.
  const user = await i.client.users.fetch(t.user).catch(() => null);
  await user?.send({ embeds: [new EmbedBuilder().setColor(colors.pizza).setTitle(`🔒 Your ticket ${number(t)} is closed`)
    .setDescription(`**${TYPES[t.type].label}** in ${i.guild.name}\n**Reason:** ${t.reason}\n\nStill need help? Open a new ticket in <#${channels.support}>.`)] }).catch(() => {});
}

async function reopen(i, t) {
  if (!isStaff(i.member)) return reply(i, 'Only the Staff Team can do this.');
  if (!t.closed) return reply(i, 'This ticket is already open.');
  const member = await i.guild.members.fetch(t.user).catch(() => null);
  if (!member) return reply(i, 'This member has left the server.');
  const open = await findOpen(i.guild, t.user);
  if (open) return reply(i, `This member already has another open ticket: ${open}`);
  await i.deferUpdate();
  await i.channel.permissionOverwrites.edit(t.user, allowed);
  Object.assign(t, { closed: false, closedBy: null, reason: null });
  save();
  await i.editReply(card(t));
  return i.followUp({ content: `🔓 ${member}, your ticket is open again.`, allowedMentions: { users: [t.user] } });
}

function askDelete(i, t) {
  if (!isStaff(i.member)) return reply(i, 'Only the Staff Team can delete tickets.');
  if (!t.closed) return reply(i, 'Close the ticket first.');
  return i.reply({
    content: 'Delete this ticket channel? A copy of the chat stays in the ticket log.',
    flags: MessageFlags.Ephemeral,
    components: [row(button('confirm-delete', 'Yes, delete', '🗑️', ButtonStyle.Danger))],
  });
}

async function confirmDelete(i, t) {
  if (!isStaff(i.member)) return reply(i, 'Only the Staff Team can delete tickets.');
  if (!t.closed) return reply(i, 'Close the ticket first.');
  await i.deferUpdate();
  try {
    await saveLog(i.channel, t, TYPES[t.type]); // eerst het verslag bijwerken, dan pas verwijderen
  } catch (e) {
    console.error('Ticketverslag mislukt:', e.message);
    return i.editReply({ content: 'I could not save a copy of the chat, so I did not delete anything. Please try again.', components: [] });
  }
  await i.channel.delete(`Ticket verwijderd door ${i.user.tag}`);
  delete data.tickets[i.channel.id];
  save();
}

// Voert een actie maar één keer tegelijk uit per ticket.
async function once(i, t, action) {
  if (busy.has(i.channel.id)) return reply(i, 'One moment, this ticket is being changed.');
  busy.add(i.channel.id);
  try { return await action(i, t); } finally { busy.delete(i.channel.id); }
}

function handle(i) {
  const [, action, type] = i.customId.split(':');
  // Knoppen van het oude paneel (ticket:new:help) blijven ook werken.
  if (action === 'new') { const k = i.values?.[0] ?? type; return TYPES[k] && ask(i, k); }
  if (action === 'create' && TYPES[type]) return create(i, type);
  const t = ticketOf(i.channel);
  if (!t) return reply(i, 'This is not a ticket.');
  if (action === 'claim') return once(i, t, claim);
  if (action === 'close') return askClose(i, t);
  if (action === 'closed') return once(i, t, close);
  if (action === 'reopen') return once(i, t, reopen);
  if (action === 'delete') return askDelete(i, t);
  if (action === 'confirm-delete') return once(i, t, confirmDelete);
}

const who = (o) => o.setName('member').setDescription('Who?').setRequired(true);
const definitions = [
  new SlashCommandBuilder().setName('ticket').setDescription('Staff: change who can read this ticket').setDMPermission(false)
    .addSubcommand((s) => s.setName('add').setDescription('Let someone read and write in this ticket').addUserOption(who))
    .addSubcommand((s) => s.setName('remove').setDescription('Take someone out of this ticket').addUserOption(who)).toJSON(),
];
const run = {
  async ticket(i) {
    const t = ticketOf(i.channel);
    const member = i.options.getMember('member');
    if (!t) return reply(i, 'Use this inside a ticket.');
    if (!isStaff(i.member)) return reply(i, 'Only the Staff Team can do this.');
    if (!member) return reply(i, 'That person is not in this server.');
    if (member.id === t.user || member.user.bot) return reply(i, 'You cannot change this person.');
    if (t.closed) return reply(i, 'This ticket is closed.');
    const add = i.options.getSubcommand() === 'add';
    await i.deferReply();
    if (add) await i.channel.permissionOverwrites.edit(member.id, allowed);
    else await i.channel.permissionOverwrites.delete(member.id).catch((e) => { if (e.code !== 10009) throw e; });
    return i.editReply({ content: add ? `➕ ${member} can now read this ticket.` : `➖ ${member} was taken out of this ticket.`, allowedMentions: { users: add ? [member.id] : [] } });
  },
};

module.exports = { ensurePanel, handle, definitions, run, panel, card, TYPES };
