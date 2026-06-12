/**
 * database/db.js
 */

const path    = require("path");
const fs      = require("fs");
const { app } = require("electron");
const Database = require("better-sqlite3");

const userDataPath = app.getPath("userData");
const DB_FILENAME  = app.isPackaged ? "billing.db" : "billing-dev.db";
const DB_PATH      = path.join(userDataPath, DB_FILENAME);

console.log(`[db] Running in ${app.isPackaged ? "PRODUCTION" : "DEV"} mode`);
console.log(`[db] Database path: ${DB_PATH}`);

const SEED_PATH = app.isPackaged
  ? path.join(process.resourcesPath, "billing.db")
  : path.join(__dirname, "..", "billing.db");

if (!fs.existsSync(DB_PATH)) {
  if (fs.existsSync(SEED_PATH)) {
    fs.copyFileSync(SEED_PATH, DB_PATH);
    console.log("[db] Copied seed DB →", DB_PATH);
  } else {
    console.log("[db] No seed DB found, starting fresh →", DB_PATH);
  }
}

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS customers (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    name                TEXT,
    phone               TEXT,
    address             TEXT,
    outstanding_balance REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS products (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    product_name   TEXT,
    brand          TEXT,
    model_number   TEXT,
    warranty       TEXT,
    hsn_code       TEXT,
    price          REAL,
    stock_quantity INTEGER
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT,
    customer_id    INTEGER,
    subtotal       REAL,
    tax_percent    REAL DEFAULT 0,
    tax_amount     REAL DEFAULT 0,
    due_amount     REAL DEFAULT 0,
    grand_total    REAL,
    amount_paid    REAL,
    balance_due    REAL,
    invoice_date   DATETIME DEFAULT CURRENT_TIMESTAMP,
    invoice_type   TEXT DEFAULT 'regular'
  );

  CREATE TABLE IF NOT EXISTS invoice_items (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id   INTEGER,
    product_id   INTEGER,
    product_name TEXT,
    brand        TEXT,
    model_number TEXT,
    quantity     INTEGER,
    rate         REAL,
    amount       REAL,
    bill_date    TEXT DEFAULT ''
  );
`);

/* ── safe migrations for existing DBs ── */
const safeAddColumn = (table, column, type, def) => {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type} DEFAULT ${def}`);
  } catch (_) { /* already exists */ }
};

safeAddColumn("invoices",      "tax_percent",   "REAL", 0);
safeAddColumn("invoices",      "due_amount",    "REAL", 0);
safeAddColumn("invoices",      "invoice_type",  "TEXT", "'regular'");
safeAddColumn("invoice_items", "product_name",  "TEXT", "''");
safeAddColumn("invoice_items", "brand",         "TEXT", "''");
safeAddColumn("invoice_items", "model_number",  "TEXT", "''");
safeAddColumn("invoice_items", "bill_date",     "TEXT", "''");

module.exports = db;
