// VERSION: /version laat zien welke versie van de bot draait en sinds wanneer.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { version } = require('../package.json');

const definitions = [
  new SlashCommandBuilder().setName('version').setDescription('See which bot version is running').setDMPermission(false).toJSON(),
];
const run = {
  version: (i) => i.reply({
    content: `🍕 Pizza Helper **v${version}**\nOnline since <t:${Math.floor(i.client.readyTimestamp / 1000)}:R>`,
    flags: MessageFlags.Ephemeral,
  }),
};
module.exports = { definitions, run };
