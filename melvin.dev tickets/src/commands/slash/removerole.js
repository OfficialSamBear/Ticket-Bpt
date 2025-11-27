const { SlashCommandBuilder } = require('discord.js');

async function isTicketChannel(channel) {
  return channel?.name?.startsWith('ticket-') && !channel?.name?.startsWith('closed-');
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('removerole')
    .setDescription('Remove a role from the current ticket')
    .addRoleOption(opt => opt.setName('role').setDescription('Role to remove').setRequired(true)),
  async execute(interaction, { db }) {
    const role = interaction.options.getRole('role', true);

    if (!(await isTicketChannel(interaction.channel))) return interaction.reply({ content: 'This command can only be used in ticket channels.', ephemeral: true });

    const rows = db.db.prepare('SELECT role_id FROM support_roles').all();
    const supportRoles = rows.map(r => r.role_id);
    if (supportRoles.includes(role.id)) return interaction.reply({ content: 'You cannot remove support team roles.', ephemeral: true });

    await interaction.channel.permissionOverwrites.delete(role.id).catch(() => {});
    await interaction.reply({ embeds: [{ title: 'Role Removed', description: `${role} has been removed from the ticket by ${interaction.user}`, color: 0xed4245, timestamp: new Date() }] });
  }
};
