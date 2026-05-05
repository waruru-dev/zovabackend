/**
 * db.js — SQLite database layer using better-sqlite3 (synchronous, fast, zero config)
 *
 * Tables:
 *   leads          — every validated email that passed the gate
 *   sample_domains — one row per domain that received a sample report
 *   events         — audit log of all key actions
 */

const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'zova.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');

// ─── Schema ───────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL UNIQUE,
    domain      TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sample_domains (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    domain        TEXT    NOT NULL UNIQUE,
    first_email   TEXT    NOT NULL,
    sent_at       TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    type       TEXT NOT NULL,
    email      TEXT,
    domain     TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// ─── Prepared statements ───────────────────────────────────────
const stmts = {
  upsertLead: db.prepare(`
    INSERT INTO leads (email, domain) VALUES (?, ?)
    ON CONFLICT(email) DO NOTHING
  `),

  getDomainSampleStatus: db.prepare(`
    SELECT domain, first_email, sent_at FROM sample_domains WHERE domain = ?
  `),

  markDomainSampleSent: db.prepare(`
    INSERT INTO sample_domains (domain, first_email) VALUES (?, ?)
    ON CONFLICT(domain) DO NOTHING
  `),

  unmarkDomainSample: db.prepare(`
    DELETE FROM sample_domains WHERE domain = ?
  `),

  logEvent: db.prepare(`
    INSERT INTO events (type, email, domain) VALUES (?, ?, ?)
  `),
};

// ─── Exported helpers ─────────────────────────────────────────

/**
 * Upsert a lead email (called when gate form is submitted).
 */
function upsertLead(email, domain) {
  stmts.upsertLead.run(email, domain);
}

/**
 * Returns the sample_domains row for a domain, or undefined if not found.
 */
function getDomainSampleStatus(domain) {
  return stmts.getDomainSampleStatus.get(domain);
}

/**
 * Mark a domain as having received a sample report.
 */
function markDomainSampleSent(domain, email) {
  stmts.markDomainSampleSent.run(domain, email);
}

/**
 * Rollback — remove domain mark if email sending fails.
 */
function unmarkDomainSample(domain) {
  stmts.unmarkDomainSample.run(domain);
}

/**
 * Log an audit event.
 */
function logEvent(type, email, domain) {
  stmts.logEvent.run(type, email, domain);
}

module.exports = {
  upsertLead,
  getDomainSampleStatus,
  markDomainSampleSent,
  unmarkDomainSample,
  logEvent,
};
