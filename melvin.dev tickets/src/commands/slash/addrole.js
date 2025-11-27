const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

async function isTicketChannel(channel) {
  return channel?.name?.startsWith('ticket-') && !channel?.name?.startsWith('closed-');
}

async function canManageTicket(member, channel, db) {
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const rows = db.db.prepare('SELECT role_id FROM support_roles').all();
  const supportRoles = rows.map(r => r.role_id);
  if (member.roles.cache.some(r => supportRoles.includes(r.id))) return true;
  const messages = await channel.messages.fetch({ limit: 1 });
  const first = messages.last();
  const embed = first?.embeds?.[0];
  const creatorField = embed?.fields?.find(f => f.name === 'Created by');
  const match = creatorField?.value?.match(/<@!?([0-9]+)>/);
  return match && match[1] === member.id;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('addrole')
    .setDescription('Add a role to the current ticket')
    .addRoleOption(opt => opt.setName('role').setDescription('Role to add').setRequired(true)),
  async execute(interaction, { db }) {
    const role = interaction.options.getRole('role', true);

    if (role.id === interaction.guild.roles.everyone.id || role.managed) return interaction.reply({ content: 'You cannot add this role type.', ephemeral: true });
    if (!(await isTicketChannel(interaction.channel))) return interaction.reply({ content: 'This command can only be used in ticket channels.', ephemeral: true });
    if (!(await canManageTicket(interaction.member, interaction.channel, db))) return interaction.reply({ content: "You don't have permission to manage this ticket.", ephemeral: true });

    const { claimer_id } = db.get_ticket_claim(interaction.channel.id);
    if (claimer_id) return interaction.reply({ content: 'You cannot add roles after the ticket is claimed.', ephemeral: true });

    await interaction.channel.permissionOverwrites.edit(role.id, { ViewChannel: true, SendMessages: false });
    await interaction.reply({ embeds: [{ title: 'Role Added', description: `${role} has been added to the ticket by ${interaction.user}`, color: 0x57F287, timestamp: new Date() }] });
  }
};
