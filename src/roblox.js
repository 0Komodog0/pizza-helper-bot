// ROBLOX: /roblox toont de link naar de game, /setlink verandert hem (alleen eigenaar).
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { data, save } = require('./store');
const { isOwner } = require('./permissions');

// Alleen echte Roblox-links, zodat er nooit een neplink in de server komt.
function cleanUrl(text) {
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  const ok = url.protocol === 'https:' && /^(www\.)?roblox\.com$/.test(url.hostname) && !url.username && !url.port;
  return ok ? url.href : null;
}

const definitions = [
  new SlashCommandBuilder().setName('roblox').setDescription('Get the link to the game').setDMPermission(false).toJSON(),
  new SlashCommandBuilder().setName('setlink').setDescription('Owner: change the link to the game').setDMPermission(false)
    .addStringOption((o) => o.setName('url').setDescription('The roblox.com link').setRequired(true).setMaxLength(300)).toJSON(),
];
const run = {
  roblox(i) {
    if (!data.robloxUrl) return i.reply({ content: '🛵 The game link is coming soon!', flags: MessageFlags.Ephemeral });
    return i.reply({
      content: '🍕 **Pizza Delivery Chaos**: grab your scooter!',
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setLabel('Play on Roblox').setStyle(ButtonStyle.Link).setURL(data.robloxUrl))],
    });
  },
  setlink(i) {
    const flags = MessageFlags.Ephemeral;
    if (!isOwner(i.member)) return i.reply({ content: 'Only the server owner can do this.', flags });
    const url = cleanUrl(i.options.getString('url'));
    if (!url) return i.reply({ content: 'Use a link that starts with https://www.roblox.com/', flags });
    data.robloxUrl = url;
    save();
    return i.reply({ content: `Saved: <${url}>`, flags });
  },
};
module.exports = { definitions, run, cleanUrl };
