const db = require("./db");

function getCustomers() {
    return db.prepare("SELECT * FROM customers").all();
}

function getProducts() {
    return db.prepare("SELECT * FROM products").all();
}

function getInvoices() {
    return db.prepare(`
        SELECT
            invoices.*,
            customers.name AS customer_name,
            customers.phone,
            customers.address
        FROM invoices
        LEFT JOIN customers ON invoices.customer_id = customers.id
        ORDER BY invoices.id DESC
    `).all();
}

function generateInvoiceNumber() {
    const year  = new Date().getFullYear();
    const count = db.prepare("SELECT COUNT(*) as total FROM invoices").get();
    const next  = String(count.total + 1).padStart(4, "0");
    return `INV-${year}-${next}`;
}

/**
 * saveInvoice
 * data.invoice_type = 'regular' | 'monthly'
 * data.saved_at     = local IST datetime string from the frontend
 *                     e.g. "15/06/2025, 03:45 PM"
 *                     Always pass this from the renderer — never rely on
 *                     SQLite CURRENT_TIMESTAMP which is UTC and shows wrong time.
 */
function saveInvoice(data) {
    const invoiceNumber = generateInvoiceNumber();
    const invoiceType   = data.invoice_type || "regular";
    // Use the local datetime string sent from the renderer.
    // Fallback: Node's toLocaleString which also reads the system clock in local time.
    const savedAt       = data.saved_at || new Date().toLocaleString("en-IN");

    const invoiceResult = db.prepare(`
        INSERT INTO invoices
        (invoice_number, customer_id, subtotal, tax_percent, tax_amount,
         due_amount, grand_total, amount_paid, balance_due, invoice_type, invoice_date)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
    `).run(
        invoiceNumber,
        data.customer_id,
        data.subtotal,
        data.tax_percent || 0,
        data.tax_amount  || 0,
        data.due_amount  || 0,
        data.grand_total,
        data.amount_paid,
        data.balance_due,
        invoiceType,
        savedAt
    );

    const invoiceId = invoiceResult.lastInsertRowid;

    const itemStmt = db.prepare(`
        INSERT INTO invoice_items
        (invoice_id, product_id, product_name, brand, model_number, quantity, rate, amount, bill_date)
        VALUES (?,?,?,?,?,?,?,?,?)
    `);

    const stockStmt = db.prepare(`
        UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?
    `);

    const tx = db.transaction(() => {
        for (const item of data.items) {
            itemStmt.run(
                invoiceId,
                item.id           || null,
                item.product_name || "",
                item.brand        || "",
                item.model_number || "",
                item.quantity,
                item.price,
                item.amount,
                item.bill_date    || ""
            );
            if (item.id) {
                stockStmt.run(item.quantity, item.id);
            }
        }
    });
    tx();

    db.prepare(`
        UPDATE customers SET outstanding_balance = ? WHERE id = ?
    `).run(data.balance_due, data.customer_id);

    return { success: true, invoiceId, invoiceNumber, invoiceType, savedAt };
}

function getInvoiceById(id) {
    return db.prepare(`
        SELECT invoices.*, customers.name as customer_name, customers.phone, customers.address
        FROM invoices
        LEFT JOIN customers ON invoices.customer_id = customers.id
        WHERE invoices.id = ?
    `).get(id);
}

function getInvoiceItems(invoiceId) {
    return db.prepare(`
        SELECT invoice_items.*, products.product_name AS pname, products.brand AS pbrand, products.model_number AS pmodel
        FROM invoice_items
        LEFT JOIN products ON invoice_items.product_id = products.id
        WHERE invoice_items.invoice_id = ?
        ORDER BY invoice_items.id ASC
    `).all(invoiceId);
}

function getDashboardStats() {
    const totalSales    = db.prepare(`SELECT IFNULL(SUM(grand_total),0) as total FROM invoices`).get();
    const todaySales    = db.prepare(`SELECT IFNULL(SUM(grand_total),0) as total FROM invoices WHERE DATE(invoice_date) = DATE('now')`).get();
    const totalInvoices = db.prepare(`SELECT COUNT(*) as total FROM invoices`).get();
    const outstanding   = db.prepare(`SELECT IFNULL(SUM(outstanding_balance),0) as total FROM customers`).get();
    return {
        totalSales:    totalSales.total,
        todaySales:    todaySales.total,
        totalInvoices: totalInvoices.total,
        outstanding:   outstanding.total,
    };
}

function getCustomerDueReport() {
    return db.prepare(`
        SELECT name, phone, outstanding_balance FROM customers
        WHERE outstanding_balance > 0
        ORDER BY outstanding_balance DESC
    `).all();
}

function getLowStockProducts() {
    return db.prepare(`SELECT * FROM products WHERE stock_quantity <= 5 ORDER BY stock_quantity ASC`).all();
}

function searchInvoices(search) {
    return db.prepare(`
        SELECT invoices.*, customers.name as customer_name, customers.phone, customers.address
        FROM invoices
        LEFT JOIN customers ON customers.id = invoices.customer_id
        WHERE invoice_number LIKE ? OR customers.name LIKE ?
        ORDER BY invoices.id DESC
    `).all(`%${search}%`, `%${search}%`);
}

function deleteInvoices(ids) {
    if (!ids || ids.length === 0) return { success: false };
    const placeholders = ids.map(() => "?").join(",");
    const deleteTx = db.transaction((idList) => {
        db.prepare(`DELETE FROM invoice_items WHERE invoice_id IN (${placeholders})`).run(...idList);
        db.prepare(`DELETE FROM invoices WHERE id IN (${placeholders})`).run(...idList);
    });
    deleteTx(ids);
    return { success: true, deleted: ids.length };
}

module.exports = {
    getCustomers,
    getProducts,
    getInvoices,
    getInvoiceById,
    getInvoiceItems,
    getDashboardStats,
    getCustomerDueReport,
    getLowStockProducts,
    searchInvoices,
    saveInvoice,
    deleteInvoices,
};
