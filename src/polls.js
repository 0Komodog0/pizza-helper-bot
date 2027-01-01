// POLLS: /poll plaatst een echte Discord-poll in #polls.
const { MessageFlags, PollLayoutType, SlashCommandBuilder } = require('discord.js');
const { channels, pingRoles } = require('./config');
const { isStaff } = require('./permissions');

const NUMBERS = [1, 2, 3, 4, 5];
const command = new SlashCommandBuilder().setName('poll').setDescription('Staff: ask the members a question').setDMPermission(false)
  .addStringOption((o) => o.setName('question').setDescription('What do you want to ask?').setRequired(true).setMaxLength(300));
for (const n of NUMBERS) {
  command.addStringOption((o) => o.setName(`answer${n}`).setDescription(`Answer ${n}`).setRequired(n <= 2).setMaxLength(55));
}
command.addIntegerOption((o) => o.setName('hours').setDescription('How long? Normally 24').setMinValue(1).setMaxValue(768))
  .addBooleanOption((o) => o.setName('multiple').setDescription('Can people pick more than one answer?'));

const run = {
  async poll(i) {
    if (!isStaff(i.member)) return i.reply({ content: 'Only the Staff Team can do this.', flags: MessageFlags.Ephemeral });
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const channel = await i.guild.channels.fetch(channels.polls);
    await channel.send({
      content: `<@&${pingRoles.polls}>`,
      allowedMentions: { roles: [pingRoles.polls] },
      poll: {
        question: { text: i.options.getString('question') },
        answers: NUMBERS.map((n) => i.options.getString(`answer${n}`)).filter(Boolean).map((text) => ({ text })),
        duration: i.options.getInteger('hours') ?? 24,
        allowMultiselect: i.options.getBoolean('multiple') ?? false,
        layoutType: PollLayoutType.Default,
      },
    });
    return i.editReply(`Posted in ${channel}.`);
  },
};
module.exports = { definitions: [command.toJSON()], run };
