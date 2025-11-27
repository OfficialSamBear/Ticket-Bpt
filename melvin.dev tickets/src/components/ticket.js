const { ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits, ChannelType, AttachmentBuilder } = require('discord.js');
const { TicketDatabase } = require('../db');
const config = require('../../config');

const TICKET_OPTIONS = [
  ['General Support', 'For inquiries related to general assistance', '💭'],
  ['Staff Report', 'Report concerns or issues with staff members', '❓'],
  ['Management Ticket', 'For escalated issues or feedback', '⚠️'],
  ['Partnership Ticket', 'For server partnership requests', '🤝'],
  ['Store Support Ticket', 'For store-related assistance', '🛒'],
  ['Internal Affairs', 'For escalted internal affairs investigations.', '🔒'],
];

function buildTicketSelectRow() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('persistent_ticket_select')
    .setPlaceholder('Select a category...')
    .addOptions(
      TICKET_OPTIONS.map(([label, desc, emoji]) => new StringSelectMenuOptionBuilder().setLabel(label).setDescription(desc).setEmoji(emoji).setValue(label))
    );
  return new ActionRowBuilder().addComponents(menu);
}

function buildControlsRow(db) {
  const claim = new ButtonBuilder().setCustomId('persistent_claim_ticket').setLabel('Claim Ticket').setStyle(ButtonStyle.Success);
  const close = new ButtonBuilder().setCustomId('persistent_close_ticket').setLabel('Close Ticket').setStyle(ButtonStyle.Danger);
  return new ActionRowBuilder().addComponents(claim, close);
}

function panelEmbed(guildName, botAvatarURL, footerText = '') {
  const embed = new EmbedBuilder()
    .setTitle('Support Tickets')
    .setColor(0xff0000)
    .setDescription(
      'If you need any assistance, please click the button corresponding to the type of ticket you wish to open.' +
      'Our support team is here to help with any issues or questions you may have. Below are the categories available to ensure your request reaches the right team quickly:'
    )
    .setFooter({ text: footerText || `${guildName}` , iconURL: botAvatarURL })
    .setImage('https://cdn.discordapp.com/attachments/1343299350163357726/1404243494670958652/TXRP_Updated_Banner.png?ex=689a7b2a&is=689929aa&hm=b031789909c78858233b4823973da146a885276cb437ef885b85f08019b96d60&');

  const descriptions = {
    'General Support': 'For inquiries related to general assistance or information.',
    'Staff Report': 'Use this to report concerns or issues with staff members. These tickets are handled with discretion.',
    'Management Ticket': 'For escalated issues or feedback that require the attention of management.',
    'Partnership Ticket': `For people looking to partner their server with ${guildName}, choose this option.`,
    'Store Support Ticket': 'For questions or assistance related to purchases, orders, or transactions in our store.',
    'Internal Affairs': 'For escalted internal affairs investigations.'
  };

  for (const [name,] of TICKET_OPTIONS) {
    embed.addFields({ name: `**\`${name}\`**`, value: descriptions[name], inline: false });
  }

  return embed;
}

async function handleTicketSelect(interaction, db) {
  const selected = interaction.values[0];
  const ticketNumber = db.increment_counter();
  if (!ticketNumber) return interaction.reply({ content: 'Error creating ticket. Please try again.', ephemeral: true });

  const categoryId = db.get_category(selected);
  const category = categoryId ? interaction.guild.channels.cache.get(categoryId) : null;

  const overwrites = [
    { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
    { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel], deny: [PermissionFlagsBits.SendMessages] }
  ];

  const supportRoleId = db.get_support_role(selected);
  if (supportRoleId) {
    overwrites.push({ id: supportRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] });
  }

  const formatted = String(ticketNumber).padStart(3, '0');
  const channel = await interaction.guild.channels.create({
    name: `ticket-${formatted}`,
    type: ChannelType.GuildText,
    parent: categoryId || undefined,
    permissionOverwrites: overwrites
  });

  db.set_ticket_claim(channel.id, null, interaction.user.id);

  const embed = new EmbedBuilder()
    .setTitle(`Ticket: ${selected}`)
    .setColor(0x5865f2)
    .setDescription('Support will be with you shortly. Please describe your issue.\n\nClick below to close the ticket when resolved.')
    .addFields(
      { name: 'Created by', value: `<@${interaction.user.id}>` },
      { name: 'Ticket ID', value: `#${formatted}` }
    )
    .setTimestamp(new Date())
    .setFooter({ text: config.footerText || interaction.guild.name, iconURL: interaction.client.user.displayAvatarURL() });

  const row = buildControlsRow();
  const content = supportRoleId ? `<@&${supportRoleId}>` : null;
  await channel.send({ content: content ?? undefined, embeds: [embed], components: [row] });
  await interaction.reply({ content: `Created ticket ${channel}`, ephemeral: true });
}

async function handleClaim(interaction, db) {
  const rows = db.db.prepare('SELECT role_id FROM support_roles').all();
  const supportRoles = rows.map(r => r.role_id);
  const isSupport = interaction.member.roles.cache.some(r => supportRoles.includes(r.id));
  if (!isSupport) return interaction.reply({ content: "You don't have permission to claim tickets.", ephemeral: true });

  const channelId = interaction.channel.id;
  let { creator_id } = db.get_ticket_claim(channelId);

  if (!creator_id) {
    const messages = await interaction.channel.messages.fetch({ limit: 1, after: undefined });
    const first = messages.last();
    if (first && first.embeds[0]) {
      const embed = first.embeds[0];
      const createdField = embed.fields?.find(f => f.name === 'Created by');
      if (createdField) {
        const match = createdField.value.match(/<@!?([0-9]+)>/);
        if (match) creator_id = match[1];
      }
    }
  }

  db.set_ticket_claim(channelId, interaction.user.id, creator_id || null);

  const overwrites = interaction.channel.permissionOverwrites.cache;
  for (const [id, perm] of overwrites) {
    const role = interaction.guild.roles.cache.get(id);
    if (role && ![interaction.guild.roles.everyone.id].includes(role.id)) {
      await interaction.channel.permissionOverwrites.edit(role, { SendMessages: false });
    }
  }

  if (creator_id) await interaction.channel.permissionOverwrites.edit(creator_id, { ViewChannel: true, SendMessages: true });
  await interaction.channel.permissionOverwrites.edit(interaction.user.id, { ViewChannel: true, SendMessages: true });
  await interaction.channel.permissionOverwrites.edit(interaction.client.user.id, { ViewChannel: true, SendMessages: true });
  await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone.id, { ViewChannel: false });

  await interaction.channel.setName(`${interaction.user.displayName || interaction.user.username}-dealing`);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('persistent_claim_ticket').setLabel(`Claimed By: ${interaction.user.username}`).setStyle(ButtonStyle.Success).setDisabled(true),
    new ButtonBuilder().setCustomId('persistent_close_ticket').setLabel('Close Ticket').setStyle(ButtonStyle.Danger)
  );
  await interaction.message.edit({ components: [row] });
  return interaction.reply({ content: `Ticket claimed by ${interaction.user}`, ephemeral: false });
}

async function handleClose(interaction, db) {
  const rows = db.db.prepare('SELECT role_id FROM support_roles').all();
  const supportRoles = rows.map(r => r.role_id);
  const isSupport = interaction.member.roles.cache.some(r => supportRoles.includes(r.id));
  const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);
  if (!(isSupport || isAdmin)) return interaction.reply({ content: "You don't have permission to close tickets.", ephemeral: true });

  const confirmRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('confirm_close_yes').setStyle(ButtonStyle.Success).setLabel('Yes'),
    new ButtonBuilder().setCustomId('confirm_close_no').setStyle(ButtonStyle.Danger).setLabel('No')
  );
  const embed = new EmbedBuilder().setTitle('Close Ticket').setDescription('Are you sure you want to close this ticket?').setColor(0x992d22);
  await interaction.reply({ embeds: [embed], components: [confirmRow], ephemeral: true });
}

async function handleCloseConfirm(interaction, db, yes) {
  if (!yes) {
    await interaction.message.delete().catch(() => {});
    return;
  }

  const messages = await interaction.channel.messages.fetch({ limit: 100 });
  const sorted = [...messages.values()].sort((a,b) => a.createdTimestamp - b.createdTimestamp);
  const lines = sorted.map(m => {
    const ts = new Date(m.createdTimestamp).toISOString();
    let content = m.content || '';
    if (m.embeds?.length) content += m.embeds.map(e => `\nEmbed: ${e.title || ''} - ${e.description || ''}`).join('');
    return `[${ts}] ${m.author.tag}: ${content}`;
  });
  const buffer = Buffer.from(lines.join('\n'), 'utf8');
  const file = new AttachmentBuilder(buffer, { name: `transcript-${interaction.channel.name}.txt` });

  const transcriptChannelId = db.get_transcript_channel(interaction.guild.id);
  if (transcriptChannelId) {
    const transcriptChannel = interaction.guild.channels.cache.get(transcriptChannelId);
    if (transcriptChannel) {
      const embed = new EmbedBuilder()
        .setTitle(`Ticket Transcript - ${interaction.channel.name}`)
        .setDescription(`Closed by <@${interaction.user.id}>`)
        .setColor(0x5865f2)
        .setTimestamp(new Date())
        .setFooter({ text: config.footerText || interaction.guild.name, iconURL: interaction.client.user.displayAvatarURL() });
      await transcriptChannel.send({ embeds: [embed], files: [file] });
    }
  }

  await interaction.editReply({ content: 'Ticket will be deleted in 5 seconds...', embeds: [], components: [] }).catch(() => {});
  setTimeout(async () => {
    await interaction.channel.delete().catch(() => {});
  }, 5000);
}

module.exports = {
  TICKET_OPTIONS,
  buildTicketSelectRow,
  buildControlsRow,
  panelEmbed,
  handleTicketSelect,
  handleClaim,
  handleClose,
  handleCloseConfirm,
};
