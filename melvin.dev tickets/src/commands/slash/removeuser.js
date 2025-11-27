const { SlashCommandBuilder } = require('discord.js');
const { PermissionFlagsBits } = require('discord.js');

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
    .setName('removeuser')
    .setDescription('Remove a user from the current ticket')
    .addUserOption(opt => opt.setName('user').setDescription('User to remove').setRequired(true)),
  async execute(interaction, { db }) {
    const user = interaction.options.getUser('user', true);
    const member = await interaction.guild.members.fetch(user.id);

    if (!(await isTicketChannel(interaction.channel))) return interaction.reply({ content: 'This command can only be used in ticket channels.', ephemeral: true });
    if (!(await canManageTicket(interaction.member, interaction.channel, db))) return interaction.reply({ content: "You don't have permission to manage this ticket.", ephemeral: true });

    const rows = db.db.prepare('SELECT role_id FROM support_roles').all();
    const supportRoles = rows.map(r => r.role_id);
    if (member.roles.cache.some(r => supportRoles.includes(r.id))) return interaction.reply({ content: 'You cannot remove support team members.', ephemeral: true });

    await interaction.channel.permissionOverwrites.delete(member.id).catch(() => {});
    await interaction.reply({ embeds: [{ title: 'User Removed', description: `${member} has been removed from the ticket by ${interaction.user}`, color: 0xed4245, timestamp: new Date() }] });
  }
};
