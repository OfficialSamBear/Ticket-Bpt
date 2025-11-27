const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket-access')
    .setDescription('Set support role for ticket type')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt => opt.setName('ticket_type').setDescription('Ticket type label').setRequired(true)
      .addChoices(
        { name: 'General Support', value: 'General Support' },
        { name: 'Staff Report', value: 'Staff Report' },
        { name: 'Management Ticket', value: 'Management Ticket' },
        { name: 'Partnership Ticket', value: 'Partnership Ticket' },
        { name: 'Store Support Ticket', value: 'Store Support Ticket' },
        { name: 'Internal Affairs', value: 'Internal Affairs' },
      )
    )
    .addRoleOption(opt => opt.setName('role').setDescription('Support role').setRequired(true))
    .addChannelOption(opt => opt.setName('category').setDescription('Ticket category').addChannelTypes(ChannelType.GuildCategory).setRequired(true)),
  async execute(interaction, { db }) {
    const ticketType = interaction.options.getString('ticket_type', true);
    const role = interaction.options.getRole('role', true);
    const category = interaction.options.getChannel('category', true);
    db.set_ticket_access(ticketType, role.id, category.id);
    await interaction.reply({ content: `Set ${role} as support for ${ticketType} tickets in category ${category.name}`, ephemeral: true });
  }
};
