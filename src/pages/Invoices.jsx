import { useEffect, useState } from "react";
import { buildInvoiceHTML, printHTML as printRegularHTML, invoiceRecordToParams, parseSavedAt } from "../utils/invoicePrinter";
import { buildMonthlyInvoiceHTML, printHTML as printMonthlyHTML } from "../utils/monthlyInvoicePrinter";

/* ── Reconstruct day-grouped structure from flat invoice_items for monthly reprints ── */
function groupItemsByDate(items) {
  const map = {};
  items.forEach(it => {
    const d = it.bill_date || "Unknown Date";
    if (!map[d]) map[d] = [];
    map[d].push(it);
  });
  // return sorted array of { date, items }
  return Object.entries(map)
    .sort(([a], [b]) => {
      // sort DD/MM/YYYY dates chronologically
      const parse = s => {
        const p = s.split("/");
        return p.length === 3 ? new Date(`${p[2]}-${p[1]}-${p[0]}`) : new Date(0);
      };
      return parse(a) - parse(b);
    })
    .map(([date, items]) => ({ date, items }));
}

/* ── Print the correct invoice type ── */
function printInvoice(inv, items) {
  const { date, time } = parseSavedAt(inv.invoice_date);

  if (inv.invoice_type === "monthly") {
    const productTotal = Number(inv.subtotal   || 0);
    const taxAmount    = Number(inv.tax_amount  || 0);
    const newTotal     = productTotal + taxAmount;
    const oldBalance   = Number(inv.due_amount  || 0);
    const grandTotal   = Number(inv.grand_total || 0);

    const mappedItems = items.map(it => ({
      product_name: it.product_name || it.pname  || "",
      brand:        it.brand        || it.pbrand || "",
      model_number: it.model_number || it.pmodel || "",
      quantity:     it.quantity,
      price:        Number(it.rate  || it.price  || 0),
      amount:       Number(it.amount),
      bill_date:    it.bill_date || "",
    }));

    const days = groupItemsByDate(mappedItems);

    const html = buildMonthlyInvoiceHTML({
      invoiceNumber: inv.invoice_number,
      savedAt:       inv.invoice_date,   // parseSavedAt is called inside the builder
      customer: {
        name:    inv.customer_name || "",
        phone:   inv.phone         || "",
        address: inv.address       || "",
      },
      days,
      productTotal, taxAmount, newTotal, oldBalance, grandTotal,
      amountPaid: Number(inv.amount_paid || 0),
      balanceDue: Number(inv.balance_due || 0),
    });
    printMonthlyHTML(html);

  } else {
    // regular invoice — invoiceRecordToParams already calls parseSavedAt internally
    const params = invoiceRecordToParams(inv, items);
    printRegularHTML(buildInvoiceHTML(params));
  }
}

/* ── Format invoice_date for display in the table (handles both formats) ── */
function formatDate(raw) {
  if (!raw) return "—";
  const { date } = parseSavedAt(raw);
  return date;
}

/* ══════════════════════════════════════════════════
   INVOICES PAGE
══════════════════════════════════════════════════ */
export default function Invoices() {
  const [invoices,       setInvoices]       = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceItems,   setInvoiceItems]   = useState([]);
  const [search,         setSearch]         = useState("");
  const [selectedIds,    setSelectedIds]    = useState(new Set());
  const [confirmDelete,  setConfirmDelete]  = useState(false);
  const [deleteError,    setDeleteError]    = useState("");

  useEffect(() => { loadInvoices(); }, []);

  async function loadInvoices() {
    setInvoices(await window.api.getInvoices());
    setSelectedIds(new Set());
  }

  async function searchInvoice() {
    if (!search.trim()) { loadInvoices(); return; }
    setInvoices(await window.api.searchInvoices(search));
    setSelectedIds(new Set());
  }

  async function viewInvoice(id) {
    const [invoice, items] = await Promise.all([
      window.api.getInvoiceById(id),
      window.api.getInvoiceItems(id),
    ]);
    setSelectedInvoice(invoice);
    setInvoiceItems(items);
  }

  /* ── Selection ── */
  const allChecked  = invoices.length > 0 && selectedIds.size === invoices.length;
  const someChecked = selectedIds.size > 0 && !allChecked;

  function toggleAll() {
    setSelectedIds(allChecked ? new Set() : new Set(invoices.map(i => i.id)));
  }
  function toggleOne(id) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  /* ── Delete ── */
  async function handleDeleteConfirmed() {
    setDeleteError("");
    try {
      await window.api.deleteInvoices([...selectedIds]);
      setConfirmDelete(false);
      loadInvoices();
    } catch (err) {
      setDeleteError(err?.message || "Delete failed.");
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Invoices</h1>
          <p>{invoices.length} total invoices</p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Invoice History</span>
          <div className="search-bar">
            {selectedIds.size > 0 && (
              <button className="btn btn-sm"
                style={{ background: "rgba(248,113,113,0.15)", color: "var(--red)",
                  border: "1px solid rgba(248,113,113,0.35)", borderRadius: 7, fontWeight: 600 }}
                onClick={() => setConfirmDelete(true)}>
                🗑 Delete ({selectedIds.size})
              </button>
            )}
            <div className="search-input-wrap">
              <span className="search-icon">🔍</span>
              <input className="form-input" placeholder="Search invoice / customer..."
                value={search} onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === "Enter" && searchInvoice()}
                style={{ width: 240 }} />
            </div>
            <button className="btn btn-ghost btn-sm" onClick={searchInvoice}>Search</button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(""); loadInvoices(); }}>Reset</button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 36, textAlign: "center" }}>
                  <input type="checkbox" checked={allChecked}
                    ref={el => { if (el) el.indeterminate = someChecked; }}
                    onChange={toggleAll}
                    style={{ cursor: "pointer", accentColor: "var(--amber)" }} />
                </th>
                <th>Invoice No</th>
                <th>Type</th>
                <th>Customer</th>
                <th>Grand Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr><td colSpan={10}>
                  <div className="empty-state">
                    <span className="empty-icon">📋</span><p>No invoices found</p>
                  </div>
                </td></tr>
              ) : invoices.map(inv => {
                const bal       = Number(inv.balance_due);
                const isChecked = selectedIds.has(inv.id);
                const isMonthly = inv.invoice_type === "monthly";

                return (
                  <tr key={inv.id}
                    style={{ background: isChecked ? "rgba(248,113,113,0.07)" : undefined }}>
                    <td style={{ textAlign: "center" }}>
                      <input type="checkbox" checked={isChecked} onChange={() => toggleOne(inv.id)}
                        style={{ cursor: "pointer", accentColor: "var(--amber)" }} />
                    </td>
                    <td><span className="badge badge-blue">{inv.invoice_number}</span></td>
                    <td>
                      <span className={`badge ${isMonthly ? "badge-blue" : "badge-green"}`}
                        style={{ fontSize: 10 }}>
                        {isMonthly ? "📅 Monthly" : "🧾 Regular"}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{inv.customer_name}</td>
                    <td className="num" style={{ fontWeight: 600 }}>₹{Number(inv.grand_total).toFixed(2)}</td>
                    <td className="num">₹{Number(inv.amount_paid).toFixed(2)}</td>
                    <td className="num" style={{ color: bal > 0 ? "var(--red)" : "var(--green)" }}>
                      ₹{bal.toFixed(2)}
                    </td>
                    <td>
                      <span className={`badge ${bal <= 0 ? "badge-green" : "badge-red"}`}>
                        {bal <= 0 ? "✓ Paid" : "⚠ Due"}
                      </span>
                    </td>
                    <td style={{ color: "var(--text-muted)", fontSize: 12 }}>
                      {formatDate(inv.invoice_date)}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => viewInvoice(inv.id)}>
                          👁 View
                        </button>
                        <button className="btn btn-ghost btn-sm"
                          onClick={async () => {
                            const items = await window.api.getInvoiceItems(inv.id);
                            printInvoice(inv, items);
                          }}>
                          🖨️ Print
                        </button>
                        <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }}
                          onClick={() => { setSelectedIds(new Set([inv.id])); setConfirmDelete(true); }}>
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Delete Modal ── */}
      {confirmDelete && (
        <div className="invoice-modal-backdrop" onClick={() => setConfirmDelete(false)}>
          <div className="invoice-modal" onClick={e => e.stopPropagation()}
            style={{ maxWidth: 420, textAlign: "center", padding: "32px 28px" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🗑️</div>
            <div style={{ fontWeight: 700, fontSize: 17, color: "var(--text-head)", marginBottom: 8 }}>
              Delete {selectedIds.size} Invoice{selectedIds.size > 1 ? "s" : ""}?
            </div>
            <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 24 }}>
              This will permanently remove the selected invoice{selectedIds.size > 1 ? "s" : ""} and all their items. This cannot be undone.
            </div>
            {deleteError && (
              <div style={{ marginBottom: 16, padding: "10px 14px",
                background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.35)",
                borderRadius: 8, fontSize: 12, color: "var(--red)", textAlign: "left" }}>
                ⚠ {deleteError}
              </div>
            )}
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <button style={{ background: "var(--red)", color: "#fff", border: "none",
                borderRadius: 7, padding: "8px 22px", fontWeight: 700, cursor: "pointer" }}
                onClick={handleDeleteConfirmed}>Yes, Delete</button>
              <button className="btn btn-ghost"
                onClick={() => { setConfirmDelete(false); setDeleteError(""); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ── View Modal ── */}
      {selectedInvoice && (() => {
        const inv          = selectedInvoice;
        const isMonthly    = inv.invoice_type === "monthly";
        const productTotal = Number(inv.subtotal    || 0);
        const taxAmount    = Number(inv.tax_amount  || 0);
        const newTotal     = productTotal + taxAmount;
        const dueAmount    = Number(inv.due_amount  || 0);
        const grandTotal   = Number(inv.grand_total || 0);
        const amountPaid   = Number(inv.amount_paid || 0);
        const balanceDue   = Number(inv.balance_due || 0);

        // For monthly: group by bill_date for display
        const dayGroups = isMonthly ? groupItemsByDate(invoiceItems.map(it => ({
          ...it,
          product_name: it.product_name || it.pname || "",
          brand:        it.brand        || it.pbrand || "",
          bill_date:    it.bill_date    || "Unknown Date",
        }))) : null;

        return (
          <div className="invoice-modal-backdrop" onClick={() => setSelectedInvoice(null)}>
            <div className="invoice-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 700 }}>

              {/* Modal Header */}
              <div className="invoice-modal-header">
                <div className="invoice-modal-logo">
                  <div className="bolt-sm">{isMonthly ? "📅" : "⚡"}</div>
                  <div>
                    <div style={{ fontWeight: 700, color: "var(--text-head)", fontSize: 15 }}>
                      GD Naidu Electricals
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {isMonthly ? "Monthly Bill" : "Tax Invoice"}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 700, color: "var(--amber)", fontSize: 16 }}>{inv.invoice_number}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {parseSavedAt(inv.invoice_date).date}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                    🕐 {parseSavedAt(inv.invoice_date).time}
                  </div>
                  <span className={`badge ${balanceDue <= 0 ? "badge-green" : "badge-red"}`} style={{ marginTop: 4 }}>
                    {balanceDue <= 0 ? "✓ Paid" : "⚠ Pending"}
                  </span>
                </div>
              </div>

              {/* Customer Info */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18,
                padding: 14, background: "var(--surface2)", borderRadius: 10 }}>
                <div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase",
                    letterSpacing: "0.08em", marginBottom: 5 }}>Bill To</div>
                  <div style={{ fontWeight: 700, color: "var(--text-head)", fontSize: 15, marginBottom: 3 }}>
                    {inv.customer_name}
                  </div>
                  {inv.phone   && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>📞 {inv.phone}</div>}
                  {inv.address && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>📍 {inv.address}</div>}
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase",
                    letterSpacing: "0.08em", marginBottom: 5 }}>Invoice Info</div>
                  {[
                    ["Invoice No", inv.invoice_number],
                    ["Date",       parseSavedAt(inv.invoice_date).date],
                    ["Time",       parseSavedAt(inv.invoice_date).time],
                    ["Type",       isMonthly ? "Monthly Bill" : "Regular Invoice"],
                  ].map(([l, v]) => (
                    <div key={l} style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 2 }}>
                      {l}: <span style={{ color: "var(--text-head)", fontWeight: 600 }}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Items */}
              {isMonthly ? (
                /* Monthly: show day-grouped */
                <div style={{ marginBottom: 16 }}>
                  {dayGroups.map(group => {
                    const gTotal = group.items.reduce((s, it) => s + Number(it.amount), 0);
                    return (
                      <div key={group.date} style={{ marginBottom: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between",
                          padding: "7px 12px", background: "rgba(99,102,241,0.1)",
                          borderRadius: "6px 6px 0 0", borderBottom: "1px solid var(--border2)" }}>
                          <span style={{ fontWeight: 700, fontSize: 13, color: "var(--text-head)" }}>
                            📅 {group.date}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: 13, color: "var(--amber)" }}>
                            ₹{gTotal.toFixed(2)}
                          </span>
                        </div>
                        <div className="table-wrap" style={{ margin: 0 }}>
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th style={{ width: 36 }}>S.No</th>
                                <th>Product</th>
                                <th style={{ textAlign: "center" }}>Qty</th>
                                <th style={{ textAlign: "right" }}>Unit Price</th>
                                <th style={{ textAlign: "right" }}>Amount</th>
                              </tr>
                            </thead>
                            <tbody>
                              {group.items.map((item, i) => (
                                <tr key={i}>
                                  <td style={{ color: "var(--text-muted)" }}>{i + 1}</td>
                                  <td>
                                    <div style={{ fontWeight: 500 }}>{item.product_name}</div>
                                    {item.brand && <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{item.brand}</div>}
                                  </td>
                                  <td style={{ textAlign: "center" }}>{item.quantity}</td>
                                  <td className="num" style={{ textAlign: "right" }}>₹{Number(item.rate || item.price || 0).toFixed(2)}</td>
                                  <td className="num" style={{ textAlign: "right", color: "var(--amber)", fontWeight: 700 }}>
                                    ₹{Number(item.amount).toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Regular: flat table */
                <div className="table-wrap" style={{ marginBottom: 16 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th style={{ width: 36 }}>S.No</th>
                        <th>Product</th>
                        <th style={{ textAlign: "center" }}>Qty</th>
                        <th style={{ textAlign: "right" }}>Unit Price</th>
                        <th style={{ textAlign: "right" }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoiceItems.map((item, i) => (
                        <tr key={item.id}>
                          <td style={{ color: "var(--text-muted)" }}>{i + 1}</td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{item.product_name}</div>
                            {item.brand && <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{item.brand}</div>}
                          </td>
                          <td style={{ textAlign: "center" }}>{item.quantity}</td>
                          <td className="num" style={{ textAlign: "right" }}>₹{Number(item.rate || 0).toFixed(2)}</td>
                          <td className="num" style={{ textAlign: "right", color: "var(--amber)", fontWeight: 700 }}>
                            ₹{Number(item.amount).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Totals Breakdown */}
              <div style={{ background: "var(--surface2)", borderRadius: 12, padding: "16px 18px", marginBottom: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
                  letterSpacing: "0.08em", color: "var(--text-muted)", marginBottom: 12 }}>Payment Breakdown</div>

                <div style={{ display: "flex", justifyContent: "space-between",
                  padding: "5px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                  <span style={{ color: "var(--text-muted)" }}>Product Total</span>
                  <span style={{ color: "var(--text)", fontWeight: 600 }}>₹{productTotal.toFixed(2)}</span>
                </div>
                {taxAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between",
                    padding: "5px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                    <span style={{ color: "var(--text-muted)" }}>GST Amount</span>
                    <span style={{ color: "var(--blue)", fontWeight: 600 }}>₹{taxAmount.toFixed(2)}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between",
                  padding: "5px 0", borderBottom: "1px solid var(--border)", fontSize: 13, fontWeight: 700 }}>
                  <span style={{ color: "var(--text-muted)" }}>New Total</span>
                  <span style={{ color: "var(--teal)" }}>₹{newTotal.toFixed(2)}</span>
                </div>
                {dueAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between",
                    padding: "5px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                    <span style={{ color: "var(--text-muted)" }}>Old Balance</span>
                    <span style={{ color: "var(--red)", fontWeight: 600 }}>₹{dueAmount.toFixed(2)}</span>
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between",
                  padding: "12px 14px", margin: "10px 0 6px",
                  background: "var(--surface3)", borderRadius: 8,
                  fontWeight: 800, fontSize: 17, color: "var(--amber)" }}>
                  <span>⚡ Grand Total</span>
                  <span>₹{grandTotal.toFixed(2)}</span>
                </div>

                {!isMonthly && (
                  <div style={{ display: "flex", justifyContent: "space-between",
                    padding: "10px 14px", marginBottom: 6,
                    background: "rgba(74,222,128,0.12)", border: "1px solid rgba(74,222,128,0.25)",
                    borderRadius: 8, fontWeight: 700, fontSize: 14, color: "var(--green)" }}>
                    <span>✓ Amount Paid</span>
                    <span>₹{amountPaid.toFixed(2)}</span>
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between",
                  padding: "10px 14px",
                  background: balanceDue > 0 ? "rgba(248,113,113,0.1)" : "rgba(74,222,128,0.08)",
                  border: `1px solid ${balanceDue > 0 ? "rgba(248,113,113,0.25)" : "rgba(74,222,128,0.2)"}`,
                  borderRadius: 8, fontWeight: 700, fontSize: 14,
                  color: balanceDue > 0 ? "var(--red)" : "var(--green)" }}>
                  <span>{balanceDue > 0 ? "⚠ Balance" : "✓ Fully Paid"}</span>
                  <span>₹{balanceDue.toFixed(2)}</span>
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", gap: 10 }}>
                <button className="btn btn-primary"
                  onClick={() => printInvoice(selectedInvoice, invoiceItems)}>
                  🖨️ Print Invoice
                </button>
                <button className="btn btn-ghost" onClick={() => setSelectedInvoice(null)}>✕ Close</button>
              </div>

            </div>
          </div>
        );
      })()}
    </div>
  );
}
