const Database = require("better-sqlite3");

const db = new Database("billing.db");

db.prepare(`
CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT,
    customer_id INTEGER,
    subtotal REAL,
    tax_percent REAL,
    tax_amount REAL,
    old_amount REAL,
    grand_total REAL,
    amount_paid REAL,
    balance_due REAL,
    invoice_date DATETIME DEFAULT CURRENT_TIMESTAMP
)
`).run();

db.prepare(`
CREATE TABLE IF NOT EXISTS invoice_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER,
    product_id INTEGER,
    quantity INTEGER,
    rate REAL,
    amount REAL
)
`).run();

function getCustomers() {
    return db.prepare(
        "SELECT * FROM customers"
    ).all();
}

function getProducts() {
    return db.prepare(
        "SELECT * FROM products"
    ).all();
}

module.exports = {
    getCustomers,
    getProducts
};