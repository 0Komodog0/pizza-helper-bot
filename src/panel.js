// PANEL: plaatst een vast bericht één keer en werkt het bij als de tekst verandert.
async function ensure(guild, channelId, title, payload) {
  const channel = await guild.channels.fetch(channelId);
  const messages = await channel.messages.fetch({ limit: 50 });
  const old = messages.find((m) => m.author.id === guild.client.user.id && m.embeds[0]?.title === title);
  return old ? old.edit(payload) : channel.send(payload);
}
module.exports = { ensure };
