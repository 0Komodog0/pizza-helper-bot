// TICKETLOG: bewaart een verslag van elk gesloten ticket in het kanaal ticket-logs (alleen voor staff).
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { channels } = require('./config');
const { save } = require('./store');

const MAX = 1000; // hooguit zoveel berichten per verslag

async function transcript(channel) {
  const all = [];
  let before;
  while (all.length < MAX) {
    const page = [...(await channel.messages.fetch({ limit: 100, before, cache: false })).values()];
    all.push(...page);
    if (page.length < 100) break;
    before = page.at(-1).id;
  }
  return all.reverse().map((m) => {
    const time = m.createdAt.toISOString().slice(0, 16).replace('T', ' ');
    const cards = m.embeds.map((e) => [e.title, ...(e.fields ?? []).map((f) => `${f.name}: ${f.value}`)].filter(Boolean).join('\n  '));
    const files = [...m.attachments.values()].map((a) => `[file] ${a.name} ${a.url}`);
    return `[${time} UTC] ${m.author.username}: ${[m.content, ...cards, ...files].filter(Boolean).join('\n  ')}`;
  }).join('\n');
}

// Maakt het verslag, of werkt het bij als het er al staat.
async function saveLog(channel, t, type) {
  const name = `ticket-${String(t.n ?? 0).padStart(4, '0')}`;
  const embed = new EmbedBuilder().setColor(0x6b7280).setTitle(`${type.emoji} ${type.label} ${t.n ? `#${String(t.n).padStart(4, '0')}` : ''}`.trim())
    .addFields(
      { name: 'Opened by', value: `<@${t.user}>`, inline: true },
      { name: 'Helped by', value: t.claimed ? `<@${t.claimed}>` : 'Nobody', inline: true },
      { name: 'Closed by', value: t.closedBy ? `<@${t.closedBy}>` : 'Unknown', inline: true },
      { name: 'Reason', value: t.reason ?? 'No reason given' },
    );
  if (t.opened) embed.setTimestamp(t.opened).setFooter({ text: 'Opened' });
  const files = [new AttachmentBuilder(Buffer.from(await transcript(channel), 'utf8'), { name: `${name}.txt` })];
  const log = await channel.guild.channels.fetch(channels.ticketLogs);
  const old = t.log && await log.messages.fetch(t.log).catch(() => null);
  if (old) await old.edit({ embeds: [embed], files, attachments: [] });
  else t.log = (await log.send({ embeds: [embed], files })).id;
  save();
}
module.exports = { saveLog };
