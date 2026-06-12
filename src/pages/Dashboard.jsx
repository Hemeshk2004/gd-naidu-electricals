import { useEffect, useState } from "react";

export default function Dashboard({ onNavigate }) {
  const [stats, setStats] = useState({
    products: 0, customers: 0, invoices: 0, outstanding: 0,
    todaySales: 0, totalSales: 0,
  });
  const [recentInvoices, setRecentInvoices] = useState([]);

  useEffect(() => { loadDashboard(); }, []);

  async function loadDashboard() {
    const [products, customers, invoices] = await Promise.all([
      window.api.getProducts(),
      window.api.getCustomers(),
      window.api.getInvoices(),
    ]);
    const outstanding = customers.reduce(
      (sum, c) => sum + Number(c.outstanding_balance || 0), 0
    );
    let todaySales = 0, totalSales = 0;
    try {
      const ds = await window.api.getDashboardStats();
      todaySales = ds.todaySales || 0;
      totalSales = ds.totalSales || 0;
    } catch (_) {}

    setStats({ products: products.length, customers: customers.length,
      invoices: invoices.length, outstanding, todaySales, totalSales });
    setRecentInvoices(invoices.slice(0, 6));
  }

  const CARDS = [
    { label: "Total Products",  value: stats.products,  icon: "📦", color: "blue",  prefix: "" },
    { label: "Customers",       value: stats.customers, icon: "👥", color: "teal",  prefix: "" },
    { label: "Total Invoices",  value: stats.invoices,  icon: "📋", color: "amber", prefix: "" },
    { label: "Outstanding Due", value: stats.outstanding.toFixed(2), icon: "⚠️", color: "red",   prefix: "₹" },
    { label: "Today's Sales",   value: Number(stats.todaySales).toFixed(2), icon: "📈", color: "green", prefix: "₹" },
    { label: "Total Revenue",   value: Number(stats.totalSales).toFixed(2),  icon: "💰", color: "amber", prefix: "₹" },
  ];

  return (
    <div>
      {/* Stat Cards */}
      <div className="stats-grid">
        {CARDS.map(card => (
          <div key={card.label} className="stat-card">
            <div className={`stat-icon ${card.color}`}>{card.icon}</div>
            <div className="stat-value">{card.prefix}{card.value}</div>
            <div className="stat-label">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Recent Invoices */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Recent Invoices</span>
          <button className="btn btn-ghost btn-sm" onClick={() => onNavigate("invoices")}>
            View All →
          </button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Invoice No</th><th>Customer</th><th>Grand Total</th>
                <th>Paid</th><th>Balance</th><th>Status</th><th>Date</th>
              </tr>
            </thead>
            <tbody>
              {recentInvoices.length === 0 ? (
                <tr><td colSpan={7}>
                  <div className="empty-state">
                    <span className="empty-icon">🧾</span>
                    <p>No invoices yet — create your first bill!</p>
                  </div>
                </td></tr>
              ) : recentInvoices.map(inv => {
                const bal = Number(inv.balance_due);
                return (
                  <tr key={inv.id}>
                    <td><span className="badge badge-blue">{inv.invoice_number}</span></td>
                    <td style={{ fontWeight: 500 }}>{inv.customer_name}</td>
                    <td className="num">₹{Number(inv.grand_total).toFixed(2)}</td>
                    <td className="num">₹{Number(inv.amount_paid).toFixed(2)}</td>
                    <td className="num">₹{bal.toFixed(2)}</td>
                    <td>
                      <span className={`badge ${bal <= 0 ? "badge-green" : "badge-red"}`}>
                        {bal <= 0 ? "✓ Paid" : "⚠ Due"}
                      </span>
                    </td>
                    <td style={{ color: "var(--text-muted)", fontSize: 12 }}>{inv.invoice_date}</td>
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
