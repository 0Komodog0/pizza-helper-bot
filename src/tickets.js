// TICKETS: knop in #support, privékanaal per ticket, sluiten en verwijderen.
const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, MessageFlags,
  ModalBuilder, PermissionFlagsBits: P, TextInputBuilder, TextInputStyle,
} = require('discord.js');
const { channels, roles, colors } = require('./config');
const { isStaff } = require('./permissions');

const TYPES = {
  help: { label: 'Get help', emoji: '🙋', style: ButtonStyle.Primary },
  report: { label: 'Report a member', emoji: '🚨', style: ButtonStyle.Danger },
  other: { label: 'Something else', emoji: '💬', style: ButtonStyle.Secondary },
};
const opening = new Set(); // voorkomt twee tickets bij snel dubbelklikken
const reply = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
// Het onderwerp van een ticketkanaal onthoudt wie het ticket opende.
const ownerOf = (channel) =>
  channel?.parentId === channels.ticketCategory ? /^ticket:(\d+)/.exec(channel.topic ?? '')?.[1] : undefined;

function panel() {
  const row = new ActionRowBuilder().addComponents(
    Object.entries(TYPES).map(([id, t]) =>
      new ButtonBuilder().setCustomId(`ticket:new:${id}`).setLabel(t.label).setEmoji(t.emoji).setStyle(t.style)),
  );
  const embed = new EmbedBuilder()
    .setColor(colors.blue)
    .setTitle('🎫 Need help?')
    .setDescription('Open a private ticket. Only you and the Staff Team can read it.\n\nNever share your password, not even with staff.');
  return { embeds: [embed], components: [row] };
}

// Plaatst het paneel één keer, als het er nog niet staat.
async function ensurePanel(guild) {
  const channel = await guild.channels.fetch(channels.support);
  const messages = await channel.messages.fetch({ limit: 50 });
  if (messages.some((m) => m.author.id === guild.client.user.id && m.components.length)) return;
  await channel.send(panel());
}

async function findOpen(guild, userId) {
  const all = await guild.channels.fetch();
  return all.find((c) => c && ownerOf(c) === userId && !c.topic.includes('closed'));
}

async function askReason(i, type) {
  const open = await findOpen(i.guild, i.user.id);
  if (open) return reply(i, `You already have an open ticket: ${open}`);
  const input = new TextInputBuilder()
    .setCustomId('reason').setLabel('What is it about?').setStyle(TextInputStyle.Paragraph)
    .setMinLength(5).setMaxLength(1000).setRequired(true);
  return i.showModal(
    new ModalBuilder().setCustomId(`ticket:create:${type}`).setTitle(TYPES[type].label)
      .addComponents(new ActionRowBuilder().addComponents(input)),
  );
}

async function create(i, type) {
  if (opening.has(i.user.id)) return reply(i, 'Your ticket is already being made.');
  opening.add(i.user.id);
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const open = await findOpen(i.guild, i.user.id);
    if (open) return await i.editReply(`You already have an open ticket: ${open}`);
    const access = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks];
    const name = i.user.username.toLowerCase().replace(/[^a-z0-9_-]/g, '') || i.user.id;
    const channel = await i.guild.channels.create({
      name: `ticket-${name}`.slice(0, 90),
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
    await channel.send({
      content: `${i.user} <@&${roles.staff}>`,
      allowedMentions: { users: [i.user.id], roles: [roles.staff] },
      embeds: [
        new EmbedBuilder().setColor(colors.blue).setTitle(`${TYPES[type].emoji} ${TYPES[type].label}`)
          .setDescription(i.fields.getTextInputValue('reason'))
          .setFooter({ text: 'The team will reply here as soon as they can.' }),
      ],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ticket:close').setLabel('Close ticket').setEmoji('🔒').setStyle(ButtonStyle.Secondary))],
    });
    return await i.editReply(`Your ticket is open: ${channel}`);
  } finally {
    opening.delete(i.user.id);
  }
}

async function close(i) {
  const userId = ownerOf(i.channel);
  if (!userId) return reply(i, 'This is not a ticket.');
  if (i.user.id !== userId && !isStaff(i.member)) return reply(i, 'You cannot close this ticket.');
  if (i.channel.topic.includes('closed')) return reply(i, 'This ticket is already closed.');
  await i.deferReply();
  await i.channel.permissionOverwrites.delete(userId).catch((e) => { if (e.code !== 10009) throw e; });
  await i.channel.setTopic(`${i.channel.topic} | closed`);
  return i.editReply({
    content: `🔒 Closed by ${i.user}. Only the Staff Team can still read this.`,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket:delete').setLabel('Delete forever').setEmoji('🗑️').setStyle(ButtonStyle.Danger))],
  });
}

async function askDelete(i) {
  if (!ownerOf(i.channel) || !isStaff(i.member)) return reply(i, 'Only the Staff Team can delete tickets.');
  return i.reply({
    content: 'Delete this ticket and all its messages? This cannot be undone.',
    flags: MessageFlags.Ephemeral,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket:confirm-delete').setLabel('Yes, delete').setStyle(ButtonStyle.Danger))],
  });
}

async function confirmDelete(i) {
  if (!ownerOf(i.channel) || !isStaff(i.member)) return reply(i, 'Only the Staff Team can delete tickets.');
  if (!i.channel.topic.includes('closed')) return reply(i, 'Close the ticket first.');
  await i.deferUpdate();
  return i.channel.delete(`Ticket verwijderd door ${i.user.tag}`);
}

function handle(i) {
  const [, action, type] = i.customId.split(':');
  if (action === 'new' && TYPES[type]) return askReason(i, type);
  if (action === 'create' && TYPES[type]) return create(i, type);
  if (action === 'close') return close(i);
  if (action === 'delete') return askDelete(i);
  if (action === 'confirm-delete') return confirmDelete(i);
}

module.exports = { ensurePanel, handle };
