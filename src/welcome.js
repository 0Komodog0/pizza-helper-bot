// WELCOME: geeft elk nieuw lid de rol Courier en plaatst een welkomstbericht.
const { EmbedBuilder } = require('discord.js');
const { roles, channels, colors } = require('./config');

async function onJoin(member) {
  if (member.user.bot) return;
  await member.roles.add(roles.courier).catch((e) => console.error('Rol geven mislukt:', e.message));
  const channel = await member.guild.channels.fetch(channels.general);
  await channel.send({
    content: `${member}`,
    allowedMentions: { users: [member.id] },
    embeds: [
      new EmbedBuilder()
        .setColor(colors.pizza)
        .setTitle('🍕 A new courier has arrived!')
        .setDescription(
          `Welcome, ${member}! Grab your scooter and don't drop the pizza.\n\n` +
            `📜 Read <#${channels.rules}> first\n🎫 Need help? Go to <#${channels.support}>`,
        )
        .setThumbnail(member.user.displayAvatarURL()),
    ],
  });
}

module.exports = { onJoin };
