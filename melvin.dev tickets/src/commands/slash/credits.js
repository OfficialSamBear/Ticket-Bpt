const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('credits')
    .setDescription('View the credits of the bot'),
  async execute(interaction, { footerText }) {
    const embed = new EmbedBuilder()
      .setTitle(`${interaction.client.user.username}: Credits`)
      .setColor(0x5865f2)
      .addFields(
        { name: 'Creation Orginialty:', value: '<@1329574751852564480>, <@1282403949504102488>', inline: false },
        { name: 'Originality', value: '```<@1329574751852564480> and <@1282403949504102488> mind.```', inline: false },
        { name: 'Library', value: '```Node.js | discord.js | .js```', inline: false }
      )
      .setFooter({ text: footerText || `${interaction.guild.name}` , iconURL: interaction.client.user.displayAvatarURL() });
    await interaction.reply({ embeds: [embed] });
  }
};
