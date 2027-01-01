// BOOSTS: plaatst een bedankje in #boosts met wie de server boost.
// Discord zet bij elke boost zelf een kale regel in #boosts. De bot vervangt die door een mooi bericht.
const { EmbedBuilder, MessageType } = require('discord.js');
const { channels } = require('./config');

const boostTypes = [MessageType.GuildBoost, MessageType.GuildBoostTier1, MessageType.GuildBoostTier2, MessageType.GuildBoostTier3];

async function onMessage(message) {
  if (!boostTypes.includes(message.type)) return;
  const { guild, author } = message;
  const fresh = await guild.fetch(); // actueel aantal boosts
  const channel = await guild.channels.fetch(channels.boosts);
  await channel.send({
    content: `${author}`,
    allowedMentions: { users: [author.id] },
    embeds: [
      new EmbedBuilder()
        .setColor(0xf47fff)
        .setTitle('💎 New server boost!')
        .setDescription(
          `${author} just boosted the server. Thank you! 🍕\n\n` +
            `Total boosts: **${fresh.premiumSubscriptionCount ?? 0}**\nServer level: **${fresh.premiumTier}**`,
        )
        .setThumbnail(author.displayAvatarURL()),
    ],
  });
  // pas weghalen als het eigen bericht er staat, zodat er nooit een boost verdwijnt
  await message.delete().catch((e) => console.error('Kale boostregel weghalen mislukt:', e.message));
}

module.exports = { onMessage };
