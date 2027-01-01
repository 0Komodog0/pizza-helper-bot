// FAQ: vragen en antwoorden voor #faq en /faq. Pas ze hieronder aan en herstart de bot.
const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { channels, colors } = require('./config');
const { ensure } = require('./panel');

const QUESTIONS = [
  ['What is Pizza Delivery Chaos?', 'A Roblox game where you pick up pizzas and deliver them on time by scooter. Fast and clean deliveries earn more money.'],
  ['Why does my pizza fall off?', 'Sharp turns, going too fast over speed bumps and hitting cars can all make you lose it. Slow down when it gets tricky!'],
  ['Can I play already?', 'The game is still being made. Use `/roblox` to see if the link is ready.'],
  ['Will it work on my phone?', 'Phone support is planned, but it is not ready yet.'],
  ['How do I get a role?', `Pick your own roles in <#${channels.pickRoles}>. Team roles are given out by the owner.`],
  ['I found a bug. What now?', `Post it in <#${channels['bug-reports']}>. A screenshot helps a lot.`],
  ['How do I talk to the team?', `Open a private ticket in <#${channels.support}>.`],
];
const TITLE = '❓ Frequently asked questions';

const ensurePanel = (guild) => ensure(guild, channels.faq, TITLE, {
  embeds: [new EmbedBuilder().setColor(colors.pizza).setTitle(TITLE)
    .addFields(QUESTIONS.map(([name, value]) => ({ name, value })))],
});

const definitions = [
  new SlashCommandBuilder().setName('faq').setDescription('Get a quick answer').setDMPermission(false)
    .addIntegerOption((o) => o.setName('question').setDescription('Which question?').setRequired(true)
      .addChoices(QUESTIONS.map(([name], value) => ({ name, value })))).toJSON(),
];
const run = {
  faq(i) {
    const [name, value] = QUESTIONS[i.options.getInteger('question')];
    return i.reply({ content: `**${name}**\n${value}`, flags: MessageFlags.Ephemeral });
  },
};
module.exports = { ensurePanel, definitions, run };
