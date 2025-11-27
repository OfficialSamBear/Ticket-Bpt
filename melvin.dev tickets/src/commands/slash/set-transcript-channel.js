const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set-transcript-channel')
    .setDescription('Set the channel where ticket transcripts will be sent')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Target text channel').addChannelTypes(ChannelType.GuildText).setRequired(true)),
  async execute(interaction, { db }) {
    const channel = interaction.options.getChannel('channel', true);
    db.set_transcript_channel(interaction.guild.id, channel.id);
    const embed = new EmbedBuilder().setTitle('Transcript Channel Set').setDescription(`Ticket transcripts will now be sent to ${channel}`).setColor(0x57F287).setTimestamp(new Date()).setFooter({ text: interaction.guild.name, iconURL: interaction.client.user.displayAvatarURL() });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
