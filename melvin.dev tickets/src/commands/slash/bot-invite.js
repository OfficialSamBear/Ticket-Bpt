const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bot-invite')
    .setDescription('Get the invite link for the bot'),
  async execute(interaction, { footerText }) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
      const embed = new EmbedBuilder().setTitle('Permission Denied').setDescription('You need administrator permissions to use this command.').setColor(0x992d22).setFooter({ text: footerText || interaction.guild.name, iconURL: interaction.client.user.displayAvatarURL() });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const url = `https://discord.com/oauth2/authorize?client_id=${interaction.client.user.id}&permissions=8&scope=bot%20applications.commands`;
    const embed = new EmbedBuilder()
      .setTitle('Bot Invite')
      .setDescription('Here is the invite for the bot')
      .addFields({ name: 'Invite Link', value: url })
      .setColor(0x5865f2)
      .setFooter({ text: footerText || interaction.guild.name, iconURL: interaction.client.user.displayAvatarURL() });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
