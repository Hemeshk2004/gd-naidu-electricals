const db = require("./db");

function getCustomers() {
    return db.prepare(
        "SELECT * FROM customers ORDER BY id DESC"
    ).all();
}

function getCustomerById(id) {
    return db.prepare(
        "SELECT * FROM customers WHERE id=?"
    ).get(id);
}

function addCustomer(customer) {

    return db.prepare(`
    INSERT INTO customers
    (
        name,
        phone,
        address,
        outstanding_balance
    )
    VALUES
    (?,?,?,?)
    `).run(
        customer.name,
        customer.phone,
        customer.address,
        0
    );
}

function updateCustomer(customer) {

    return db.prepare(`
    UPDATE customers
    SET
        name=?,
        phone=?,
        address=?
    WHERE id=?
    `).run(
        customer.name,
        customer.phone,
        customer.address,
        customer.id
    );
}

function updateOutstandingBalance(
    customerId,
    balance
) {

    return db.prepare(`
    UPDATE customers
    SET outstanding_balance=?
    WHERE id=?
    `).run(
        balance,
        customerId
    );
}

function deleteCustomer(id) {

    return db.prepare(
        "DELETE FROM customers WHERE id=?"
    ).run(id);
}

module.exports = {
    getCustomers,
    getCustomerById,
    addCustomer,
    updateCustomer,
    updateOutstandingBalance,
    deleteCustomer
};