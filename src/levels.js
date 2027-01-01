// LEVELS: geeft XP voor typen en praten in voice, met een eigen rol per mijlpaal.
// De bot leest niet wat iemand typt, alleen dát iemand een bericht stuurt.
const { randomInt } = require('node:crypto');
const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { channels, levelRoles, xp: XP, colors } = require('./config');
const { data, saveSoon } = require('./store');

const lastMessage = new Map(); // wanneer iemand voor het laatst XP kreeg voor typen
const needed = (level) => 5 * level * level + 50 * level + 100; // XP van dit level naar het volgende

function progress(total) {
  let level = 0;
  let rest = total;
  while (rest >= needed(level)) rest -= needed(level++);
  return { level, rest, next: needed(level) };
}
const totalOf = (id) => data.xp[id] ?? 0;
const roleFor = (level) => levelRoles.find((r) => level >= r.level);

// Geeft de hoogste behaalde levelrol en haalt de lagere weg.
async function syncRoles(member) {
  const target = roleFor(progress(totalOf(member.id)).level);
  for (const role of levelRoles) {
    const has = member.roles.cache.has(role.id);
    if (role === target && !has) await member.roles.add(role.id);
    else if (role !== target && has) await member.roles.remove(role.id);
  }
  return target;
}

async function addXp(member, amount) {
  const before = progress(totalOf(member.id)).level;
  data.xp[member.id] = totalOf(member.id) + amount;
  saveSoon();
  const { level } = progress(data.xp[member.id]);
  if (level === before) return;
  const role = await syncRoles(member);
  const isNew = role && role !== roleFor(before);
  const channel = await member.guild.channels.fetch(channels.levels);
  await channel.send({
    content: `${member}`,
    allowedMentions: { users: [member.id] },
    embeds: [new EmbedBuilder().setColor(isNew ? colors.pizza : colors.blue)
      .setDescription(`🍕 ${member} reached **level ${level}**!${isNew ? `\n🎖️ New role: <@&${role.id}>` : ''}`)],
  });
}

async function onMessage(message) {
  if (message.author.bot || message.system || message.webhookId) return;
  if (message.channel.parentId === channels.ticketCategory) return;
  const now = Date.now();
  if (now - (lastMessage.get(message.author.id) ?? 0) < XP.messageCooldownSeconds * 1000) return;
  lastMessage.set(message.author.id, now);
  const member = message.member ?? await message.guild.members.fetch(message.author.id);
  await addXp(member, randomInt(XP.messageMin, XP.messageMax + 1));
}

// Voice telt alleen als je met minstens één ander bent en niet op stil of doof staat.
async function voiceMinute(guild) {
  const rooms = new Map();
  for (const state of guild.voiceStates.cache.values()) {
    if (!state.channelId || state.channelId === guild.afkChannelId || state.mute || state.deaf) continue;
    const member = state.member ?? await guild.members.fetch(state.id);
    if (member.user.bot) continue;
    rooms.set(state.channelId, [...(rooms.get(state.channelId) ?? []), member]);
  }
  for (const members of rooms.values()) {
    if (members.length < 2) continue;
    for (const member of members) {
      await addXp(member, XP.voicePerMinute).catch((e) => console.error('Voice-XP mislukt:', e.message));
    }
  }
}
const startVoiceTimer = (guild) =>
  setInterval(() => voiceMinute(guild).catch((e) => console.error('Voice-XP mislukt:', e.message)), 60_000);

const ranking = () => Object.entries(data.xp).sort((a, b) => b[1] - a[1]);

const definitions = [
  new SlashCommandBuilder().setName('level').setDescription('See your level, or the level of someone else').setDMPermission(false)
    .addUserOption((o) => o.setName('member').setDescription('Who?')).toJSON(),
  new SlashCommandBuilder().setName('leaderboard').setDescription('See the 10 most active members').setDMPermission(false).toJSON(),
];
const run = {
  level(i) {
    const user = i.options.getUser('member') ?? i.user;
    if (user.bot) return i.reply({ content: 'Bots do not have a level.', flags: MessageFlags.Ephemeral });
    const { level, rest, next } = progress(totalOf(user.id));
    const filled = Math.floor((rest / next) * 10);
    const upcoming = [...levelRoles].reverse().find((r) => r.level > level);
    const place = ranking().findIndex(([id]) => id === user.id) + 1;
    return i.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [new EmbedBuilder().setColor(colors.pizza).setThumbnail(user.displayAvatarURL()).setDescription(
        `${user} is **level ${level}**${place ? ` and number **${place}** in the server` : ''}\n\n` +
        `${'🟧'.repeat(filled)}${'⬛'.repeat(10 - filled)}\n${rest} / ${next} XP\n\n` +
        (upcoming ? `Next role: <@&${upcoming.id}>` : '🏆 All roles unlocked!'))],
    });
  },
  leaderboard(i) {
    const top = ranking().slice(0, 10);
    const lines = top.map(([id, total], n) => `${['🥇', '🥈', '🥉'][n] ?? `**${n + 1}.**`} <@${id}> · level **${progress(total).level}**`);
    return i.reply({ embeds: [new EmbedBuilder().setColor(colors.pizza).setTitle('🏆 Most active couriers')
      .setDescription(lines.join('\n') || 'Nobody has XP yet. Start chatting!')] });
  },
};
module.exports = { definitions, run, onMessage, voiceMinute, startVoiceTimer, syncRoles, addXp, progress };
