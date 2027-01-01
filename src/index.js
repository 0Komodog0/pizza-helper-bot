// INDEX: start de bot, zet hem online en stuurt elke actie naar het juiste bestand.
const fs = require('node:fs');
const path = require('node:path');
// Leest de token uit .env, ook als een hostingdienst de bot start.
const envFile = path.join(__dirname, '..', '.env');
if (!process.env.DISCORD_TOKEN && fs.existsSync(envFile)) process.loadEnvFile(envFile);

const { ActivityType, Client, Events, GatewayIntentBits, MessageFlags } = require('discord.js');
const { guildId } = require('./config');
const welcome = require('./welcome');
const tickets = require('./tickets');
const commands = require('./commands');
const selfroles = require('./selfroles');
const faq = require('./faq');
const roblox = require('./roblox');
const giveaways = require('./giveaways');
const polls = require('./polls');
const version = require('./version');
const levels = require('./levels');
const boosts = require('./boosts');
const store = require('./store');

const definitions = [commands, faq, roblox, giveaways, polls, version, levels, tickets].flatMap((m) => m.definitions);
const run = Object.assign({}, commands.run, faq.run, roblox.run, giveaways.run, polls.run, version.run, levels.run, tickets.run);

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildVoiceStates, // voor het levelsysteem
  ],
  allowedMentions: { parse: [] }, // de bot pingt nooit per ongeluk iedereen
  presence: { status: 'online', activities: [{ name: 'Pizza Delivery Chaos', type: ActivityType.Playing }] },
});

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(guildId);
    await guild.commands.set(definitions);
    await tickets.ensurePanel(guild);
    await selfroles.ensurePanel(guild);
    await faq.ensurePanel(guild);
    giveaways.startTimer(guild);
    levels.startVoiceTimer(guild);
    console.log(`\n${client.user.tag} is ONLINE. Laat dit venster open. Sluit je het, dan gaat de bot offline.\n`);
  } catch (e) {
    console.error('De bot is online, maar het instellen ging niet goed:', e.message);
  }
});

client.on(Events.GuildMemberAdd, (member) => {
  if (member.guild.id === guildId) welcome.onJoin(member).catch((e) => console.error('Welkom mislukt:', e.message));
});

client.on(Events.MessageCreate, (message) => {
  if (message.guildId !== guildId) return;
  levels.onMessage(message).catch((e) => console.error('XP mislukt:', e.message));
  boosts.onMessage(message).catch((e) => console.error('Boostmelding mislukt:', e.message));
});

async function route(i) {
  if (i.guildId !== guildId) return;
  if (i.isChatInputCommand()) return run[i.commandName]?.(i);
  if (i.isModalSubmit() && i.customId.startsWith('announce:')) return commands.postNews(i);
  if (i.isButton() && i.customId.startsWith('selfrole:')) return selfroles.toggle(i);
  if (i.isButton() && i.customId === 'giveaway:join') return giveaways.join(i);
  if ((i.isButton() || i.isStringSelectMenu() || i.isModalSubmit()) && i.customId.startsWith('ticket:')) return tickets.handle(i);
}

client.on(Events.InteractionCreate, async (i) => {
  try {
    await route(i);
  } catch (e) {
    console.error('Actie mislukt:', e);
    const message = { content: 'Something went wrong. Please try again.', flags: MessageFlags.Ephemeral };
    if (i.deferred) await i.editReply({ content: message.content }).catch(() => {});
    else if (!i.replied) await i.reply(message).catch(() => {});
  }
});
client.on(Events.Error, (e) => console.error('Verbindingsfout:', e.message));

// Bij stoppen of herstarten eerst alles opslaan, zodat er geen XP verloren gaat.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    store.save();
    client.destroy().finally(() => process.exit(0));
  });
}

client.login(process.env.DISCORD_TOKEN).catch((e) => {
  if (e.code === 'TokenInvalid') console.error('\nDe token klopt niet. Zet de juiste token in het bestand .env.\n');
  else if (/disallowed intents/i.test(e.message)) console.error('\nZet in de Developer Portal bij Bot de "Server Members Intent" aan.\n');
  else console.error('\nStarten mislukt:', e.message, '\n');
  process.exit(1);
});
