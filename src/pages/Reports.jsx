import { useEffect, useState } from "react";

export default function Reports() {
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString());

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    const [inv, cust, prod] = await Promise.all([
      window.api.getInvoices(),
      window.api.getCustomers(),
      window.api.getProducts(),
    ]);
    setInvoices(inv); setCustomers(cust); setProducts(prod);
  }

  // Filter invoices by month/year
  const filtered = invoices.filter(inv => {
    if (!inv.invoice_date) return true;
    const d = new Date(inv.invoice_date);
    const matchYear  = filterYear  ? d.getFullYear() === Number(filterYear)  : true;
    const matchMonth = filterMonth ? d.getMonth() + 1 === Number(filterMonth) : true;
    return matchYear && matchMonth;
  });

  const totalRevenue    = filtered.reduce((s, i) => s + Number(i.grand_total || 0), 0);
  const totalCollected  = filtered.reduce((s, i) => s + Number(i.amount_paid || 0), 0);
  const totalDue        = filtered.reduce((s, i) => s + Number(i.balance_due || 0), 0);
  const paidInvoices    = filtered.filter(i => Number(i.balance_due) <= 0).length;
  const pendingInvoices = filtered.filter(i => Number(i.balance_due) > 0).length;

  // Top customers by revenue
  const customerMap = {};
  filtered.forEach(inv => {
    if (!customerMap[inv.customer_name]) customerMap[inv.customer_name] = 0;
    customerMap[inv.customer_name] += Number(inv.grand_total || 0);
  });
  const topCustomers = Object.entries(customerMap)
    .sort((a, b) => b[1] - a[1]).slice(0, 5);

  // Low stock products
  const lowStock = products.filter(p => Number(p.stock_quantity) <= 10)
    .sort((a, b) => Number(a.stock_quantity) - Number(b.stock_quantity));

  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Reports</h1>
          <p>Sales & inventory analytics</p>
        </div>
        {/* Filter Controls */}
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
          <div className="form-group">
            <label>Month</label>
            <select className="form-select" value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)} style={{ width: 120 }}>
              <option value="">All Months</option>
              {MONTHS.map((m, i) => (
                <option key={i} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Year</label>
            <input className="form-input" type="number" value={filterYear}
              onChange={e => setFilterYear(e.target.value)} style={{ width: 100 }} />
          </div>
          <button className="btn btn-ghost btn-sm"
            onClick={() => { setFilterMonth(""); setFilterYear(""); }}>
            Reset
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        {[
          { label: "Total Revenue",    value: `₹${totalRevenue.toFixed(2)}`,   icon: "💰", color: "amber" },
          { label: "Amount Collected", value: `₹${totalCollected.toFixed(2)}`, icon: "✅", color: "green" },
          { label: "Amount Due",       value: `₹${totalDue.toFixed(2)}`,       icon: "⚠️", color: "red"   },
          { label: "Paid Invoices",    value: paidInvoices,                     icon: "📋", color: "teal"  },
          { label: "Pending Invoices", value: pendingInvoices,                  icon: "🕐", color: "blue"  },
        ].map(card => (
          <div key={card.label} className="stat-card">
            <div className={`stat-icon ${card.color}`}>{card.icon}</div>
            <div className="stat-value">{card.value}</div>
            <div className="stat-label">{card.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
        {/* Top Customers */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">🏆 Top Customers</span>
          </div>
          {topCustomers.length === 0 ? (
            <div className="empty-state"><span className="empty-icon">👥</span><p>No data</p></div>
          ) : (
            <div>
              {topCustomers.map(([name, total], i) => (
                <div key={name} style={{ display: "flex", alignItems: "center", gap: 12,
                  padding: "10px 0", borderBottom: i < topCustomers.length - 1 ? "1px solid var(--border)" : "none" }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%",
                    background: "var(--amber-dim)", color: "var(--amber)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                    {i + 1}
                  </div>
                  <div style={{ flex: 1, fontWeight: 500 }}>{name}</div>
                  <div style={{ color: "var(--amber)", fontWeight: 700 }}>₹{total.toFixed(2)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock Alert */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">⚠️ Low Stock Alert</span>
            <span className="badge badge-red">{lowStock.length} items</span>
          </div>
          {lowStock.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">✅</span>
              <p>All products well stocked</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Product</th><th>Brand</th><th>Stock</th></tr>
                </thead>
                <tbody>
                  {lowStock.map(p => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 500 }}>{p.product_name}</td>
                      <td style={{ color: "var(--text-muted)" }}>{p.brand}</td>
                      <td>
                        <span className={`badge ${Number(p.stock_quantity) === 0 ? "badge-red" : "badge-amber"}`}>
                          {p.stock_quantity}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Outstanding Customers */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">💳 Customers with Outstanding Balance</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>Customer</th><th>Phone</th><th>Outstanding Balance</th></tr>
            </thead>
            <tbody>
              {customers.filter(c => Number(c.outstanding_balance) > 0).length === 0 ? (
                <tr><td colSpan={4}>
                  <div className="empty-state">
                    <span className="empty-icon">🎉</span>
                    <p>No outstanding balances</p>
                  </div>
                </td></tr>
              ) : customers
                  .filter(c => Number(c.outstanding_balance) > 0)
                  .sort((a, b) => Number(b.outstanding_balance) - Number(a.outstanding_balance))
                  .map((c, i) => (
                    <tr key={c.id}>
                      <td style={{ color: "var(--text-muted)" }}>{i + 1}</td>
                      <td style={{ fontWeight: 500 }}>{c.name}</td>
                      <td>{c.phone}</td>
                      <td>
                        <span className="badge badge-red">
                          ₹{Number(c.outstanding_balance).toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  ))
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
