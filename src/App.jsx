import { useState } from "react";
import Dashboard   from "./pages/Dashboard";
import Products    from "./pages/Products";
import Customers   from "./pages/Customers";
import Billing     from "./pages/Billing";
import MonthlyBill from "./pages/MonthlyBill";
import Invoices    from "./pages/Invoices";
import Reports     from "./pages/Reports";
import Backup      from "./pages/Backup";

const NAV = [
  { id: "dashboard",    icon: "⚡", label: "Dashboard",        section: "OVERVIEW" },
  { id: "billing",      icon: "🧾", label: "Billing",          section: "OPERATIONS" },
  { id: "monthlybill",  icon: "📅", label: "Monthly Bill",     section: null },
  { id: "invoices",     icon: "📋", label: "Invoices",         section: null },
  { id: "products",     icon: "📦", label: "Products",         section: "MANAGE" },
  { id: "customers",    icon: "👥", label: "Customers",        section: null },
  { id: "reports",      icon: "📊", label: "Reports",          section: null },
  { id: "backup",       icon: "💾", label: "Backup & Restore", section: "SYSTEM" },
];

const PAGE_META = {
  dashboard:   { title: "Dashboard",        sub: "Overview & key metrics" },
  billing:     { title: "New Bill",          sub: "Create a new invoice" },
  monthlybill: { title: "Monthly Bill",      sub: "Day-wise billing — one consolidated invoice" },
  invoices:    { title: "Invoices",          sub: "Invoice history & records" },
  products:    { title: "Products",          sub: "Inventory management" },
  customers:   { title: "Customers",         sub: "Customer records" },
  reports:     { title: "Reports",           sub: "Sales & analytics" },
  backup:      { title: "Backup & Restore",  sub: "Database management" },
};

export default function App() {
  const [page, setPage] = useState("dashboard");
  const meta = PAGE_META[page];

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      {/* ── SIDEBAR ── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-mark">
            <div className="bolt">⚡</div>
            <h3>GD Naidu<br />Electricals</h3>
          </div>
          <p>Billing &amp; Inventory System</p>
        </div>

        <nav className="sidebar-nav">
          {NAV.map((item) => (
            <div key={item.id}>
              {item.section && (
                <div className="nav-section-label">{item.section}</div>
              )}
              <button
                className={`nav-btn ${page === item.id ? "active" : ""}`}
                onClick={() => setPage(item.id)}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.label}
              </button>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <p>v2.0 · GD Naidu Electricals</p>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main className="main">
        <div className="topbar">
          <div className="topbar-left">
            <h2>{meta.title}</h2>
            <p>{meta.sub}</p>
          </div>
          <div className="topbar-right">
            <span className="topbar-badge">⚡ Live</span>
          </div>
        </div>

        <div className="page-content">
          {page === "dashboard"   && <Dashboard onNavigate={setPage} />}
          {page === "products"    && <Products />}
          {page === "customers"   && <Customers />}
          {page === "billing"     && <Billing />}
          {page === "monthlybill" && <MonthlyBill />}
          {page === "invoices"    && <Invoices />}
          {page === "reports"     && <Reports />}
          {page === "backup"      && <Backup />}
        </div>
      </main>
    </div>
  );
}
