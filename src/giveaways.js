// GIVEAWAYS: starten, meedoen met een knop, eerlijk loten en opnieuw loten.
const { randomInt } = require('node:crypto');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { channels, pingRoles, colors } = require('./config');
const { data, save } = require('./store');
const { isStaff } = require('./permissions');

const flags = MessageFlags.Ephemeral;
const unix = (ms) => Math.floor(ms / 1000);

function view(g) {
  const embed = new EmbedBuilder().setColor(g.ended ? colors.red : colors.green).setTitle(`🎉 ${g.prize}`)
    .setDescription(g.ended
      ? `Ended <t:${unix(g.endsAt)}:R>\nWinners: ${g.won.length ? g.won.map((id) => `<@${id}>`).join(', ') : 'nobody joined'}`
      : `Press the button to join!\nEnds <t:${unix(g.endsAt)}:R>\nWinners: **${g.winners}**`)
    .setFooter({ text: `${g.entries.length} joined` });
  const button = new ButtonBuilder().setCustomId('giveaway:join').setLabel('Join').setEmoji('🎉')
    .setStyle(ButtonStyle.Success).setDisabled(g.ended);
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(button)] };
}

// Loot zonder dubbele winnaars. Wie de server heeft verlaten, doet niet mee.
async function draw(guild, entries, amount) {
  const pool = [...entries];
  const won = [];
  while (pool.length && won.length < amount) {
    const [id] = pool.splice(randomInt(pool.length), 1);
    const member = await guild.members.fetch(id).catch((e) => { if (e.code === 10007 || e.code === 10013) return null; throw e; });
    if (member) won.push(id);
  }
  return won;
}

async function announce(channel, g, won, text) {
  await channel.send({
    content: won.length ? `🎉 ${won.map((id) => `<@${id}>`).join(', ')} ${text} **${g.prize}**!` : `Nobody won **${g.prize}**.`,
    allowedMentions: { users: won },
  });
}

const busy = new Set(); // voorkomt dat dezelfde giveaway twee keer eindigt
async function finish(guild, id) {
  const g = data.giveaways[id];
  if (!g || g.ended || busy.has(id)) return;
  busy.add(id);
  try {
    const channel = await guild.channels.fetch(channels.giveaways);
    const won = await draw(guild, g.entries, g.winners);
    Object.assign(g, { ended: true, won, endsAt: Math.min(g.endsAt, Date.now()) });
    save();
    await channel.messages.edit(id, view(g)).catch((e) => console.error('Giveaway-bericht niet bijgewerkt:', e.message));
    await announce(channel, g, won, 'won');
  } finally {
    busy.delete(id);
  }
}

function startTimer(guild) {
  const check = async () => {
    for (const [id, g] of Object.entries(data.giveaways)) {
      if (!g.ended && g.endsAt <= Date.now()) await finish(guild, id).catch((e) => console.error('Giveaway mislukt:', e.message));
    }
  };
  check();
  return setInterval(check, 15_000);
}

async function join(i) {
  const g = data.giveaways[i.message.id];
  if (!g || g.ended || g.endsAt <= Date.now()) return i.reply({ content: 'This giveaway has ended.', flags });
  const index = g.entries.indexOf(i.user.id);
  if (index < 0) g.entries.push(i.user.id);
  else g.entries.splice(index, 1);
  save();
  await i.update(view(g));
  return i.followUp({ content: index < 0 ? '🎉 You joined. Good luck!' : 'You left this giveaway.', flags });
}

const idOption = (o) => o.setName('message_id').setDescription('Leave empty for the latest giveaway').setMaxLength(25);
const definitions = [
  new SlashCommandBuilder().setName('giveaway').setDescription('Staff: manage giveaways').setDMPermission(false)
    .addSubcommand((s) => s.setName('start').setDescription('Start a giveaway')
      .addStringOption((o) => o.setName('prize').setDescription('What can people win?').setRequired(true).setMaxLength(200))
      .addIntegerOption((o) => o.setName('minutes').setDescription('How long? 1440 is one day').setRequired(true).setMinValue(1).setMaxValue(43200))
      .addIntegerOption((o) => o.setName('winners').setDescription('How many winners?').setMinValue(1).setMaxValue(10)))
    .addSubcommand((s) => s.setName('end').setDescription('End a giveaway now').addStringOption(idOption))
    .addSubcommand((s) => s.setName('reroll').setDescription('Pick one new winner').addStringOption(idOption)).toJSON(),
];

const run = {
  async giveaway(i) {
    if (!isStaff(i.member)) return i.reply({ content: 'Only the Staff Team can do this.', flags });
    await i.deferReply({ flags });
    const sub = i.options.getSubcommand();
    const channel = await i.guild.channels.fetch(channels.giveaways);
    if (sub === 'start') {
      const g = {
        prize: i.options.getString('prize'), winners: i.options.getInteger('winners') ?? 1,
        endsAt: Date.now() + i.options.getInteger('minutes') * 60_000, entries: [], ended: false, won: [],
      };
      const message = await channel.send({
        content: `<@&${pingRoles.giveaways}>`, allowedMentions: { roles: [pingRoles.giveaways] }, ...view(g),
      });
      data.giveaways[message.id] = g;
      save();
      return i.editReply(`Started in ${channel}.`);
    }
    const wanted = i.options.getString('message_id');
    const id = wanted ?? Object.keys(data.giveaways).filter((k) => data.giveaways[k].ended === (sub === 'reroll')).sort((a, b) => (BigInt(a) < BigInt(b) ? 1 : -1))[0];
    const g = Object.hasOwn(data.giveaways, id ?? '') ? data.giveaways[id] : null;
    if (!g) return i.editReply('I cannot find that giveaway.');
    if (sub === 'end') {
      if (g.ended) return i.editReply('That giveaway has already ended.');
      await finish(i.guild, id);
      return i.editReply('Ended.');
    }
    if (!g.ended) return i.editReply('That giveaway is still running.');
    const won = await draw(i.guild, g.entries.filter((e) => !g.won.includes(e)), 1);
    if (!won.length) return i.editReply('There is nobody left to pick.');
    g.won.push(...won);
    save();
    await announce(channel, g, won, 'is a new winner of');
    return i.editReply('Picked a new winner.');
  },
};
module.exports = { definitions, run, join, finish, startTimer };
