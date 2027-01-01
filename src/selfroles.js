// SELFROLES: knoppen in #reaction-roles waarmee leden zelf rollen aan- en uitzetten.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } = require('discord.js');
const { channels, selfRoles, colors } = require('./config');
const { ensure } = require('./panel');

const TITLE = '🎛️ Pick your roles';

function ensurePanel(guild) {
  const buttons = selfRoles.map((r) =>
    new ButtonBuilder().setCustomId(`selfrole:${r.id}`).setLabel(r.label).setEmoji(r.emoji).setStyle(ButtonStyle.Secondary));
  return ensure(guild, channels.pickRoles, TITLE, {
    embeds: [new EmbedBuilder().setColor(colors.green).setTitle(TITLE).setDescription(
      'Press a button to get a role. Press again to remove it.\n\n' +
      '**Notifications**\n🔔 Game News, 🎉 Giveaways, 📊 Polls\n\n**What do you play on?**\n📱 Mobile, 💻 PC, 🎮 Console')],
    components: [
      new ActionRowBuilder().addComponents(buttons.slice(0, 3)),
      new ActionRowBuilder().addComponents(buttons.slice(3)),
    ],
  });
}

async function toggle(i) {
  const role = selfRoles.find((r) => r.id === i.customId.split(':')[1]);
  if (!role) return; // alleen rollen uit de lijst zijn toegestaan
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const has = i.member.roles.cache.has(role.id);
  await i.member.roles[has ? 'remove' : 'add'](role.id);
  return i.editReply(has ? `${role.emoji} **${role.label}** removed.` : `${role.emoji} You now have **${role.label}**.`);
}
module.exports = { ensurePanel, toggle };
