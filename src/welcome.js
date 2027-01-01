// WELCOME: geeft elk nieuw lid de rol Courier en plaatst een welkomstbericht in #welcome.
const { EmbedBuilder } = require('discord.js');
const { roles, channels, colors } = require('./config');
const { syncRoles } = require('./levels');

async function onJoin(member) {
  if (member.user.bot) return;
  await member.roles.add(roles.courier).catch((e) => console.error('Rol geven mislukt:', e.message));
  await syncRoles(member).catch((e) => console.error('Levelrol geven mislukt:', e.message)); // voor wie terugkomt
  const channel = await member.guild.channels.fetch(channels.welcome);
  await channel.send({
    content: `${member}`,
    allowedMentions: { users: [member.id] },
    embeds: [
      new EmbedBuilder()
        .setColor(colors.pizza)
        .setTitle('🍕 A new courier has arrived!')
        .setDescription(
          `Welcome, ${member}! Grab your scooter and don't drop the pizza.\n\n` +
            `📜 Read <#${channels.rules}> first\n🎭 Pick your roles in <#${channels.pickRoles}>\n💬 Say hi in <#${channels.general}>\n🎫 Need help? Go to <#${channels.support}>`,
        )
        .setThumbnail(member.user.displayAvatarURL()),
    ],
  });
}

module.exports = { onJoin };
