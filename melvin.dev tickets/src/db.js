const Database = require('better-sqlite3');

class TicketDatabase {
  constructor(dbPath = 'tickets.db') {
    this.db = new Database(dbPath);
    this.setup();
  }

  setup() {
    this.db.prepare(`CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value INTEGER)` ).run();
    this.db.prepare(`CREATE TABLE IF NOT EXISTS ticket_categories (ticket_type TEXT PRIMARY KEY, category_id INTEGER)` ).run();
    this.db.prepare(`CREATE TABLE IF NOT EXISTS support_roles (ticket_type TEXT PRIMARY KEY, role_id INTEGER)` ).run();
    this.db.prepare(`CREATE TABLE IF NOT EXISTS panels (message_id INTEGER, channel_id INTEGER)` ).run();
    this.db.prepare(`CREATE TABLE IF NOT EXISTS transcript_config (guild_id INTEGER PRIMARY KEY, channel_id INTEGER)` ).run();
    this.db.prepare(`CREATE TABLE IF NOT EXISTS ticket_claims (channel_id INTEGER PRIMARY KEY, claimer_id INTEGER, creator_id INTEGER)` ).run();
    this.db.prepare(`INSERT OR IGNORE INTO config (key, value) VALUES (?, ?)` ).run('ticket_counter', 0);
  }

  get_ticket_counter() {
    const row = this.db.prepare(`SELECT value FROM config WHERE key = ?`).get('ticket_counter');
    return row ? row.value : 0;
  }

  increment_counter() {
    this.db.prepare(`UPDATE config SET value = value + 1 WHERE key = ?`).run('ticket_counter');
    const row = this.db.prepare(`SELECT value FROM config WHERE key = ?`).get('ticket_counter');
    return row ? row.value : null;
  }

  get_category(ticket_type) {
    const row = this.db.prepare(`SELECT category_id FROM ticket_categories WHERE ticket_type = ?`).get(ticket_type);
    return row ? row.category_id : null;
  }

  get_support_role(ticket_type) {
    const row = this.db.prepare(`SELECT role_id FROM support_roles WHERE ticket_type = ?`).get(ticket_type);
    return row ? row.role_id : null;
  }

  set_ticket_access(ticket_type, role_id, category_id) {
    this.db.prepare(`INSERT OR REPLACE INTO support_roles (ticket_type, role_id) VALUES (?, ?)` ).run(ticket_type, role_id);
    this.db.prepare(`INSERT OR REPLACE INTO ticket_categories (ticket_type, category_id) VALUES (?, ?)` ).run(ticket_type, category_id);
  }

  save_panel(message_id, channel_id) {
    this.db.prepare(`DELETE FROM panels WHERE channel_id = ?`).run(channel_id);
    this.db.prepare(`INSERT INTO panels (message_id, channel_id) VALUES (?, ?)` ).run(message_id, channel_id);
  }

  get_panels() {
    return this.db.prepare(`SELECT message_id, channel_id FROM panels`).all();
  }

  get_panels_in_channel(channel_id) {
    return this.db.prepare(`SELECT message_id FROM panels WHERE channel_id = ?`).all(channel_id).map(r => r.message_id);
  }

  set_transcript_channel(guild_id, channel_id) {
    this.db.prepare(`INSERT OR REPLACE INTO transcript_config (guild_id, channel_id) VALUES (?, ?)` ).run(guild_id, channel_id);
  }

  get_transcript_channel(guild_id) {
    const row = this.db.prepare(`SELECT channel_id FROM transcript_config WHERE guild_id = ?`).get(guild_id);
    return row ? row.channel_id : null;
  }

  set_ticket_claim(channel_id, claimer_id, creator_id) {
    this.db.prepare(`INSERT OR REPLACE INTO ticket_claims (channel_id, claimer_id, creator_id) VALUES (?, ?, ?)` ).run(channel_id, claimer_id, creator_id);
  }

  get_ticket_claim(channel_id) {
    const row = this.db.prepare(`SELECT claimer_id, creator_id FROM ticket_claims WHERE channel_id = ?`).get(channel_id);
    return row ? { claimer_id: row.claimer_id, creator_id: row.creator_id } : { claimer_id: null, creator_id: null };
  }
}

module.exports = { TicketDatabase };
