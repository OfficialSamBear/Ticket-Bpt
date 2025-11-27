const { Client, GatewayIntentBits, Partials, Collection, Events, REST, Routes, ActivityType, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { TicketDatabase } = require('./db');
const { buildTicketSelectRow, buildControlsRow, handleTicketSelect, handleClaim, handleClose, handleCloseConfirm, panelEmbed } = require('./components/ticket');
const config = require('../config');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel]
});

const db = new TicketDatabase(path.join(process.cwd(), 'tickets.db'));
client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands', 'slash');
const commandFiles = fs.existsSync(commandsPath) ? fs.readdirSync(commandsPath).filter(file => file.endsWith('.js')) : [];
const jsonCommands = [];
for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if (command?.data && command?.execute) {
    client.commands.set(command.data.name, command);
    jsonCommands.push(command.data.toJSON());
  }
}

client.once(Events.ClientReady, async (c) => {
  console.log(`✅ Logged in as ${c.user.tag}`);
  for (const { message_id, channel_id } of db.get_panels()) {
    const channel = await client.channels.fetch(channel_id).catch(() => null);
    if (!channel) continue;
    const message = await channel.messages.fetch(message_id).catch(() => null);
    if (message) {
      const row = buildTicketSelectRow();
      await message.edit({ components: [row] }).catch(() => {});
    }
  }

  const openTickets = c.channels.cache.filter(ch => ch.type === 0 && ch.name?.startsWith('ticket-') && !ch.name?.startsWith('closed-')).size;
  await c.user.setPresence({ activities: [{ name: `${openTickets} Tickets`, type: ActivityType.Watching }] });

  const rest = new REST({ version: '10' }).setToken(config.token);
  try {
    if (config.guildId) {
      await rest.put(Routes.applicationGuildCommands(config.clientId || c.user.id, config.guildId), { body: jsonCommands });
      console.log(`✅ Registered ${jsonCommands.length} guild commands`);
    } else {
      await rest.put(Routes.applicationCommands(config.clientId || c.user.id), { body: jsonCommands });
      console.log(`✅ Registered ${jsonCommands.length} global commands`);
    }
  } catch (e) {
    console.error('❌ Command registration failed:', e);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction, { db, buildTicketSelectRow, buildControlsRow, panelEmbed, footerText: config.footerText });
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === 'persistent_ticket_select') {
      return handleTicketSelect(interaction, db);
    }

    if (interaction.isButton()) {
      if (interaction.customId === 'persistent_claim_ticket') return handleClaim(interaction, db);
      if (interaction.customId === 'persistent_close_ticket') return handleClose(interaction, db);
      if (interaction.customId === 'confirm_close_yes') return handleCloseConfirm(interaction, db, true);
      if (interaction.customId === 'confirm_close_no') return handleCloseConfirm(interaction, db, false);
    }
  } catch (e) {
    console.error('Interaction error:', e);
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content: 'An error occurred.' }).catch(() => {});
    } else {
      await interaction.reply({ content: 'An error occurred.', ephemeral: true }).catch(() => {});
    }
  }
});

client.login(config.token);
