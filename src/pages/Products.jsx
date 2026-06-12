import { useState, useEffect } from "react";

const EMPTY = {
  product_name: "", brand: "", model_number: "",
  warranty: "", hsn_code: "", price: "", stock_quantity: "",
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { loadProducts(); }, []);

  async function loadProducts() {
    setProducts(await window.api.getProducts());
  }

  async function saveProduct() {
    if (editingId) {
      await window.api.updateProduct({ ...form, id: editingId });
      setEditingId(null);
    } else {
      await window.api.addProduct(form);
    }
    setForm(EMPTY); setShowForm(false); loadProducts();
  }

  function editProduct(p) {
    setEditingId(p.id);
    setForm({ product_name: p.product_name, brand: p.brand, model_number: p.model_number,
      warranty: p.warranty, hsn_code: p.hsn_code, price: p.price, stock_quantity: p.stock_quantity });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function removeProduct(id) {
    if (!window.confirm("Delete this product?")) return;
    await window.api.deleteProduct(id); loadProducts();
  }

  const filtered = products.filter(p =>
    p.product_name?.toLowerCase().includes(search.toLowerCase()) ||
    p.brand?.toLowerCase().includes(search.toLowerCase())
  );

  const f = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const FIELDS = [
    ["Product Name", "product_name", "text"],
    ["Brand",        "brand",        "text"],
    ["Model Number", "model_number", "text"],
    ["Warranty",     "warranty",     "text"],
    ["HSN Code",     "hsn_code",     "text"],
    ["Price (₹)",    "price",        "number"],
    ["Stock Qty",    "stock_quantity","number"],
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Products</h1>
          <p>{products.length} products in inventory</p>
        </div>
        <button className="btn btn-primary"
          onClick={() => { setShowForm(!showForm); setEditingId(null); setForm(EMPTY); }}>
          {showForm ? "✕ Cancel" : "+ Add Product"}
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <span className="card-title">{editingId ? "✏️ Edit Product" : "➕ New Product"}</span>
          </div>
          <div className="form-grid">
            {FIELDS.map(([lbl, key, type]) => (
              <div className="form-group" key={key}>
                <label>{lbl}</label>
                <input className="form-input" type={type} placeholder={lbl}
                  value={form[key]} onChange={f(key)} />
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn btn-primary" onClick={saveProduct}>
              {editingId ? "✅ Update Product" : "💾 Save Product"}
            </button>
            <button className="btn btn-ghost"
              onClick={() => { setShowForm(false); setEditingId(null); setForm(EMPTY); }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <span className="card-title">Inventory</span>
          <div className="search-input-wrap">
            <span className="search-icon">🔍</span>
            <input className="form-input" placeholder="Search products..."
              value={search} onChange={e => setSearch(e.target.value)} style={{ width: 220 }} />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th><th>Product Name</th><th>Brand</th><th>Model</th>
                <th>HSN</th><th>Price</th><th>Stock</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8}>
                  <div className="empty-state">
                    <span className="empty-icon">📦</span><p>No products found</p>
                  </div>
                </td></tr>
              ) : filtered.map(p => {
                const stock = Number(p.stock_quantity);
                return (
                  <tr key={p.id}>
                    <td style={{ color: "var(--text-muted)" }}>{p.id}</td>
                    <td style={{ fontWeight: 500 }}>{p.product_name}</td>
                    <td>{p.brand}</td>
                    <td style={{ color: "var(--text-muted)", fontSize: 12 }}>{p.model_number}</td>
                    <td style={{ color: "var(--text-muted)", fontSize: 12 }}>{p.hsn_code}</td>
                    <td className="num" style={{ color: "var(--amber)", fontWeight: 700 }}>₹{p.price}</td>
                    <td>
                      <span className={`badge ${stock <= 5 ? "badge-red" : stock <= 20 ? "badge-amber" : "badge-green"}`}>
                        {p.stock_quantity}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => editProduct(p)}>✏️ Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => removeProduct(p.id)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
