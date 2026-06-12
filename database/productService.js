const db = require("./db");

function getProducts() {
    return db.prepare(
        "SELECT * FROM products ORDER BY id DESC"
    ).all();
}

function getProductById(id) {

    return db.prepare(
        "SELECT * FROM products WHERE id=?"
    ).get(id);
}

function addProduct(product) {

    return db.prepare(`
    INSERT INTO products
    (
        product_name,
        brand,
        model_number,
        warranty,
        hsn_code,
        price,
        stock_quantity
    )
    VALUES
    (?,?,?,?,?,?,?)
    `).run(
        product.product_name,
        product.brand,
        product.model_number,
        product.warranty,
        product.hsn_code,
        product.price,
        product.stock_quantity
    );
}

function updateProduct(product) {

    return db.prepare(`
    UPDATE products
    SET
        product_name=?,
        brand=?,
        model_number=?,
        warranty=?,
        hsn_code=?,
        price=?,
        stock_quantity=?
    WHERE id=?
    `).run(
        product.product_name,
        product.brand,
        product.model_number,
        product.warranty,
        product.hsn_code,
        product.price,
        product.stock_quantity,
        product.id
    );
}

function updateStock(
    productId,
    quantitySold
) {

    return db.prepare(`
    UPDATE products
    SET stock_quantity =
        stock_quantity - ?
    WHERE id = ?
    `).run(
        quantitySold,
        productId
    );
}

function deleteProduct(id) {

    return db.prepare(
        "DELETE FROM products WHERE id=?"
    ).run(id);
}

module.exports = {
    getProducts,
    getProductById,
    addProduct,
    updateProduct,
    updateStock,
    deleteProduct
};