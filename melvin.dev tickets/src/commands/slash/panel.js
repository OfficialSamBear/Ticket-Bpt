const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('panel')
    .setDescription('Create a ticket panel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction, { db, buildTicketSelectRow, panelEmbed, footerText }) {
    try {
      const messages = await interaction.channel.messages.fetch({ limit: 50 });
      for (const m of messages.filter(m => m.author.id === interaction.client.user.id && m.embeds[0]?.title === 'Support Tickets').values()) {
        await m.delete().catch(() => {});
      }
    } catch (e) {}

    const embed = panelEmbed(interaction.guild.name, interaction.client.user.displayAvatarURL(), footerText);
    const row = buildTicketSelectRow();
    const message = await interaction.channel.send({ embeds: [embed], components: [row] });
    db.save_panel(message.id, message.channel.id);
    await interaction.reply({ content: 'Ticket panel created!', ephemeral: true });
  }
};
