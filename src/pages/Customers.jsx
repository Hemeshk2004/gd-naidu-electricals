import { useEffect, useState } from "react";

const EMPTY = { name: "", phone: "", address: "" };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");

  // Inline balance editing state: { [customerId]: string }
  const [balanceEdits, setBalanceEdits] = useState({});
  // Which customer's balance is actively being edited
  const [editingBalanceId, setEditingBalanceId] = useState(null);
  const [balanceSaving, setBalanceSaving] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => { loadCustomers(); }, []);

  async function loadCustomers() {
    const list = await window.api.getCustomers();
    setCustomers(list);
    // seed balance edits map
    const map = {};
    list.forEach(c => { map[c.id] = String(Number(c.outstanding_balance || 0).toFixed(2)); });
    setBalanceEdits(map);
  }

  function showToast(msg, type = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function saveCustomer() {
    if (editingId) {
      await window.api.updateCustomer({ ...form, id: editingId });
      setEditingId(null);
    } else {
      await window.api.addCustomer(form);
    }
    setForm(EMPTY); setShowForm(false); loadCustomers();
  }

  function editCustomer(c) {
    setEditingId(c.id);
    setForm({ name: c.name, phone: c.phone, address: c.address });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function removeCustomer(id) {
    if (!window.confirm("Delete this customer?")) return;
    await window.api.deleteCustomer(id); loadCustomers();
  }

  /* ── Inline balance update ── */
  async function saveBalance(customerId) {
    const raw = balanceEdits[customerId];
    const val = parseFloat(raw);
    if (isNaN(val) || val < 0) { showToast("Enter a valid balance amount", "error"); return; }
    setBalanceSaving(customerId);
    try {
      await window.api.updateCustomerBalance({ id: customerId, balance: val });
      showToast("✅ Balance updated");
      setEditingBalanceId(null);
      await loadCustomers();
    } catch (e) {
      showToast("Failed to update balance: " + (e.message || ""), "error");
    }
    setBalanceSaving(null);
  }

  const filtered = customers.filter(c =>
    c.name?.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search)
  );

  const totalOutstanding = customers.reduce((s, c) => s + Number(c.outstanding_balance || 0), 0);
  const f = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div>
      {toast && (
        <div className={`alert ${toast.type === "error" ? "alert-error" : "alert-success"}`}>
          {toast.msg}
        </div>
      )}

      <div className="page-header">
        <div className="page-header-left">
          <h1>Customers</h1>
          <p>{customers.length} customers · ₹{totalOutstanding.toFixed(2)} total balance due</p>
        </div>
        <button className="btn btn-primary"
          onClick={() => { setShowForm(!showForm); setEditingId(null); setForm(EMPTY); }}>
          {showForm ? "✕ Cancel" : "+ Add Customer"}
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <span className="card-title">{editingId ? "✏️ Edit Customer" : "➕ New Customer"}</span>
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label>Customer Name</label>
              <input className="form-input" placeholder="Full name" value={form.name} onChange={f("name")} />
            </div>
            <div className="form-group">
              <label>Phone Number</label>
              <input className="form-input" placeholder="Mobile number" value={form.phone} onChange={f("phone")} />
            </div>
            <div className="form-group" style={{ gridColumn: "1 / -1" }}>
              <label>Address</label>
              <input className="form-input" placeholder="Full address" value={form.address} onChange={f("address")} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn btn-primary" onClick={saveCustomer}>
              {editingId ? "✅ Update" : "💾 Save Customer"}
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
          <span className="card-title">Customer List</span>
          <div className="search-input-wrap">
            <span className="search-icon">🔍</span>
            <input className="form-input" placeholder="Search by name or phone..."
              value={search} onChange={e => setSearch(e.target.value)} style={{ width: 240 }} />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Address</th>
                <th>Balance Due</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6}>
                  <div className="empty-state">
                    <span className="empty-icon">👥</span><p>No customers found</p>
                  </div>
                </td></tr>
              ) : filtered.map(c => {
                const isEditingBal = editingBalanceId === c.id;
                const isSaving     = balanceSaving === c.id;
                const balVal       = Number(c.outstanding_balance || 0);

                return (
                  <tr key={c.id}>
                    <td style={{ color: "var(--text-muted)" }}>{c.id}</td>
                    <td style={{ fontWeight: 500 }}>{c.name}</td>
                    <td>{c.phone}</td>
                    <td style={{ color: "var(--text-muted)", fontSize: 12, maxWidth: 200,
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {c.address}
                    </td>

                    {/* ── Editable Balance Due ── */}
                    <td style={{ minWidth: 160 }}>
                      {isEditingBal ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <input
                            type="number" min="0"
                            value={balanceEdits[c.id] ?? ""}
                            onFocus={e => e.target.select()}
                            onChange={e => setBalanceEdits(prev => ({ ...prev, [c.id]: e.target.value }))}
                            onKeyDown={e => {
                              if (e.key === "Enter")  saveBalance(c.id);
                              if (e.key === "Escape") setEditingBalanceId(null);
                            }}
                            autoFocus
                            style={{
                              width: 100, padding: "4px 8px",
                              background: "var(--surface3)", border: "1px solid var(--border2)",
                              borderRadius: 6, color: "var(--text-head)", fontWeight: 700,
                              fontSize: 13, outline: "none",
                            }}
                          />
                          <button className="btn btn-primary btn-sm"
                            onClick={() => saveBalance(c.id)} disabled={isSaving}
                            style={{ padding: "4px 10px", fontSize: 12 }}>
                            {isSaving ? "…" : "✓"}
                          </button>
                          <button className="btn btn-ghost btn-sm"
                            onClick={() => setEditingBalanceId(null)}
                            style={{ padding: "4px 8px", fontSize: 12 }}>✕</button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className={`badge ${balVal > 0 ? "badge-red" : "badge-green"}`}>
                            ₹{balVal.toFixed(2)}
                          </span>
                          <button
                            className="btn btn-ghost btn-sm"
                            title="Edit balance"
                            onClick={() => {
                              setEditingBalanceId(c.id);
                              setBalanceEdits(prev => ({ ...prev, [c.id]: String(balVal.toFixed(2)) }));
                            }}
                            style={{ padding: "2px 7px", fontSize: 12, color: "var(--text-muted)" }}>
                            ✏️
                          </button>
                        </div>
                      )}
                    </td>

                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => editCustomer(c)}>✏️ Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => removeCustomer(c.id)}>🗑️</button>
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
