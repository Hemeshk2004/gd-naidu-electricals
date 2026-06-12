import { useEffect, useState, useRef } from "react";
import { buildInvoiceHTML, printHTML, captureSaveTime, splitSavedAt } from "../utils/invoicePrinter";

/* ─── Searchable Combobox ─── */
function SearchCombo({ placeholder, value, onChange, options, renderLabel, renderSub }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => { if (!value) setQuery(""); }, [value]);

  const filtered = options.filter(o =>
    renderLabel(o).toLowerCase().includes(query.toLowerCase())
  );
  const selectedOption = options.find(o => String(o.id) === String(value));

  function select(o) { onChange(o); setQuery(renderLabel(o)); setOpen(false); }
  function handleBlur(e) { if (!ref.current?.contains(e.relatedTarget)) setOpen(false); }

  return (
    <div ref={ref} style={{ position: "relative" }} onBlur={handleBlur}>
      <input
        className="form-input"
        placeholder={placeholder}
        value={open ? query : (selectedOption ? renderLabel(selectedOption) : query)}
        onFocus={() => { setOpen(true); setQuery(""); }}
        onChange={e => { setQuery(e.target.value); setOpen(true); if (!e.target.value) onChange(null); }}
        autoComplete="off"
        style={{ paddingRight: 32 }}
      />
      <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)",
        color: "var(--text-muted)", pointerEvents: "none", fontSize: 11 }}>▾</span>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0,
          background: "var(--surface3)", border: "1px solid var(--border2)",
          borderRadius: 10, zIndex: 300, maxHeight: 220, overflowY: "auto",
          boxShadow: "0 8px 24px rgba(0,0,0,0.4)"
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: "12px 14px", color: "var(--text-muted)", fontSize: 13 }}>No results</div>
          ) : filtered.map(o => (
            <div key={o.id} onMouseDown={() => select(o)}
              style={{ padding: "10px 14px", cursor: "pointer", borderBottom: "1px solid var(--border)" }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--surface2)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <div style={{ fontWeight: 500, color: "var(--text-head)", fontSize: 13 }}>{renderLabel(o)}</div>
              {renderSub && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{renderSub(o)}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Billing() {
  const [customers, setCustomers] = useState([]);
  const [products,  setProducts]  = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedProduct,  setSelectedProduct]  = useState(null);

  const [addQty,    setAddQty]    = useState("");
  const [addAmount, setAddAmount] = useState("");  // unit price per item

  const [items,     setItems]     = useState([]);
  const [gstStr,    setGstStr]    = useState("");
  const [oldBalStr, setOldBalStr] = useState("");
  const [paidStr,   setPaidStr]   = useState("0");
  const [toast,     setToast]     = useState(null);
  const [saving,    setSaving]    = useState(false);

  const taxAmount    = parseFloat(gstStr)    > 0 ? parseFloat(gstStr)    : 0;
  const oldBalance   = parseFloat(oldBalStr) > 0 ? parseFloat(oldBalStr) : 0;
  const amountPaid   = parseFloat(paidStr)   || 0;
  const productTotal = items.reduce((s, i) => s + i.amount, 0);
  const newTotal     = productTotal + taxAmount;
  const grandTotal   = newTotal + oldBalance;
  const balanceDue   = grandTotal - amountPaid;

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    const [c, p] = await Promise.all([
      window.api.getInvoiceCustomers(),
      window.api.getInvoiceProducts(),
    ]);
    setCustomers(c); setProducts(p);
  }

  function showToast(msg, type = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }

  function addItem() {
    if (!selectedProduct) { showToast("Please select a product", "error"); return; }
    const qty       = parseFloat(addQty);
    const unitPrice = parseFloat(addAmount);
    if (!qty       || qty       <= 0)      { showToast("Enter a valid quantity", "error"); return; }
    if (isNaN(unitPrice) || unitPrice < 0) { showToast("Enter a valid unit price", "error"); return; }

    const existing = items.findIndex(i => i.id === selectedProduct.id);
    if (existing >= 0) {
      const u = [...items];
      u[existing].quantity += qty;
      u[existing].amount    = u[existing].price * u[existing].quantity;
      setItems(u);
    } else {
      setItems([...items, {
        ...selectedProduct,
        quantity: qty,
        price:    unitPrice,
        amount:   unitPrice * qty,
      }]);
    }
    setSelectedProduct(null); setAddQty(""); setAddAmount("");
  }

  function updateItemField(index, field, val) {
    const u   = [...items];
    const num = parseFloat(val);
    if (isNaN(num) || num < 0) return;
    if (field === "quantity" && num === 0) { removeItem(index); return; }
    u[index][field] = num;
    u[index].amount = u[index].price * u[index].quantity;
    setItems(u);
  }

  function removeItem(index) { setItems(prev => prev.filter((_, i) => i !== index)); }

  function resetForm() {
    setItems([]); setPaidStr("0"); setSelectedCustomer(null);
    setSelectedProduct(null); setAddQty(""); setAddAmount("");
    setGstStr(""); setOldBalStr("");
  }

  // savedAt is captured ONCE at click time and shared between DB save and print
  async function doSave(savedAt) {
    return await window.api.saveInvoice({
      customer_id:  selectedCustomer.id,
      invoice_type: "regular",
      saved_at:     savedAt,
      subtotal:     productTotal,
      tax_percent:  0,
      tax_amount:   taxAmount,
      due_amount:   oldBalance,
      grand_total:  grandTotal,
      amount_paid:  amountPaid,
      balance_due:  balanceDue,
      items,
    });
  }

  async function saveInvoice() {
    if (!selectedCustomer) { showToast("Please select a customer", "error"); return; }
    if (!items.length)      { showToast("Please add at least one product", "error"); return; }
    setSaving(true);
    try {
      const savedAt = captureSaveTime();   // capture NOW — the save moment
      const r = await doSave(savedAt);
      showToast(`✅ Invoice saved: ${r.invoiceNumber}`);
      resetForm(); loadData();
    } catch (e) { showToast("Save failed: " + e.message, "error"); }
    setSaving(false);
  }

  async function saveAndPrint() {
    if (!selectedCustomer) { showToast("Please select a customer", "error"); return; }
    if (!items.length)      { showToast("Please add at least one product", "error"); return; }
    setSaving(true);
    try {
      const savedAt = captureSaveTime();   // capture NOW — same timestamp for DB and invoice
      const r = await doSave(savedAt);
      const { date, time } = splitSavedAt(savedAt);
      const html = buildInvoiceHTML({
        invoiceNumber: r.invoiceNumber,
        date,
        time,
        customer:  selectedCustomer,
        items:     [...items],
        productTotal, taxAmount, newTotal,
        dueAmount: oldBalance, grandTotal, amountPaid, balanceDue,
      });
      showToast(`✅ Saved: ${r.invoiceNumber} — opening print…`);
      resetForm(); loadData();
      setTimeout(() => printHTML(html), 200);
    } catch (e) { showToast("Error: " + e.message, "error"); }
    setSaving(false);
  }

  const TH = {
    padding: "10px 14px", fontSize: 11, fontWeight: 700,
    letterSpacing: "0.06em", textTransform: "uppercase",
    color: "var(--text-muted)", borderBottom: "2px solid var(--border2)",
    background: "var(--surface2)", whiteSpace: "nowrap",
  };
  const TD = {
    padding: "9px 12px", fontSize: 13,
    borderBottom: "1px solid var(--border)",
    color: "var(--text)", verticalAlign: "middle",
  };
  const inlineInput = {
    background: "var(--surface3)", border: "1px solid var(--border2)", borderRadius: 6,
    color: "var(--text-head)", fontWeight: 600, fontSize: 13,
    padding: "5px 8px", outline: "none",
  };

  return (
    <div>
      {toast && (
        <div className={`alert ${toast.type === "error" ? "alert-error" : "alert-success"}`}>
          {toast.msg}
        </div>
      )}

      <div style={{ background: "var(--surface)", border: "1px solid var(--border2)", borderRadius: 16, overflow: "hidden" }}>

        {/* ── Header ── */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
          background: "var(--surface2)", padding: "18px 24px", borderBottom: "2px solid var(--border2)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 42, height: 42, background: "var(--amber)", borderRadius: 10,
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>⚡</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 16, color: "var(--text-head)" }}>GD Naidu Electricals</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Billing &amp; Inventory System</div>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontWeight: 900, fontSize: 22, color: "var(--amber)", letterSpacing: 3, textTransform: "uppercase" }}>TAX INVOICE</div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>{new Date().toLocaleDateString("en-IN")}</div>
          </div>
        </div>

        {/* ── Customer + GST + Old Balance ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", borderBottom: "1px solid var(--border2)" }}>
          <div style={{ padding: "16px 20px", borderRight: "1px solid var(--border2)" }}>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: 10 }}>Bill To</div>
            <SearchCombo placeholder="Search customer..." value={selectedCustomer?.id}
              onChange={c => setSelectedCustomer(c)} options={customers}
              renderLabel={c => c.name} renderSub={c => `📞 ${c.phone || "—"}`} />
            {selectedCustomer && (
              <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-muted)", lineHeight: 1.7 }}>
                {selectedCustomer.phone   && <div>📞 {selectedCustomer.phone}</div>}
                {selectedCustomer.address && <div>📍 {selectedCustomer.address}</div>}
              </div>
            )}
          </div>

          <div style={{ padding: "16px 20px", borderRight: "1px solid var(--border2)" }}>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: 10 }}>
              GST / Tax <span style={{ fontWeight: 400, fontSize: 10, textTransform: "none" }}>(optional)</span>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>GST Amount (₹)</label>
              <input className="form-input" type="number" min="0" placeholder="Leave blank if none"
                value={gstStr} onFocus={e => e.target.select()} onChange={e => setGstStr(e.target.value)} />
            </div>
            {taxAmount > 0 && <div style={{ marginTop: 6, fontSize: 12, color: "var(--blue)" }}>GST: <strong>₹{taxAmount.toFixed(2)}</strong></div>}
          </div>

          <div style={{ padding: "16px 20px" }}>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: 10 }}>
              Old Balance <span style={{ fontWeight: 400, fontSize: 10, textTransform: "none" }}>(optional)</span>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Old Balance Amount (₹)</label>
              <input className="form-input" type="number" min="0" placeholder="Leave blank if none"
                value={oldBalStr} onFocus={e => e.target.select()} onChange={e => setOldBalStr(e.target.value)} />
            </div>
            {oldBalance > 0 && <div style={{ marginTop: 6, fontSize: 12, color: "var(--red)" }}>Old Balance: <strong>₹{oldBalance.toFixed(2)}</strong></div>}
          </div>
        </div>

        {/* ── Add Product Row ── */}
        <div style={{ padding: "14px 24px", background: "var(--surface2)", borderBottom: "1px solid var(--border2)",
          display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
          <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
            letterSpacing: "0.1em", color: "var(--text-muted)", alignSelf: "center" }}>+ Add Product</div>
          <div className="form-group" style={{ flex: "1 1 220px", marginBottom: 0 }}>
            <label>Product</label>
            <SearchCombo placeholder="Search product..." value={selectedProduct?.id}
              onChange={p => { setSelectedProduct(p); setAddQty(""); setAddAmount(""); }}
              options={products} renderLabel={p => p.product_name}
              renderSub={p => `Stock: ${p.stock_quantity}  ·  ${p.brand || ""}`} />
          </div>
          <div className="form-group" style={{ width: 90, marginBottom: 0 }}>
            <label>Qty</label>
            <input className="form-input" type="number" min="1" placeholder="Qty"
              value={addQty} onFocus={e => e.target.select()} onChange={e => setAddQty(e.target.value)} />
          </div>
          <div className="form-group" style={{ width: 140, marginBottom: 0 }}>
            <label>Unit Price (₹)</label>
            <input className="form-input" type="number" min="0" placeholder="Price per unit"
              value={addAmount} onFocus={e => e.target.select()} onChange={e => setAddAmount(e.target.value)} />
          </div>
          {addQty && addAmount && (
            <div style={{ paddingBottom: 4, fontSize: 12, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
              Total: <span style={{ color: "var(--amber)", fontWeight: 700 }}>
                ₹{(parseFloat(addAmount) * parseFloat(addQty) || 0).toFixed(2)}
              </span>
            </div>
          )}
          <button className="btn btn-primary" style={{ alignSelf: "flex-end" }} onClick={addItem}>+ Add</button>
        </div>

        {/* ── Items Table ── */}
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {[["#","44px","center"],["Product",null,"left"],["Brand","110px","left"],
                ["Unit Price","110px","right"],["Qty","110px","center"],["Total","130px","right"],["","44px","center"]
              ].map(([label, w, align]) => (
                <th key={label} style={{ ...TH, width: w || undefined, textAlign: align }}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ ...TD, textAlign: "center", padding: "32px" }}>
                  <div className="empty-state" style={{ padding: 0 }}>
                    <span className="empty-icon">🛒</span>
                    <p>No items added — search a product above</p>
                  </div>
                </td>
              </tr>
            ) : items.map((item, i) => (
              <tr key={`${item.id}-${i}`} style={{ background: i % 2 === 1 ? "var(--surface2)" : "transparent" }}>
                <td style={{ ...TD, textAlign: "center", color: "var(--text-muted)", fontWeight: 600 }}>{i + 1}</td>
                <td style={TD}>
                  <div style={{ fontWeight: 600, color: "var(--text-head)" }}>{item.product_name}</div>
                  {item.model_number && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Model: {item.model_number}</div>}
                </td>
                <td style={{ ...TD, fontSize: 12, color: "var(--text-muted)" }}>{item.brand || "—"}</td>
                <td style={{ ...TD, textAlign: "right" }}>
                  <input type="number" min="0" value={item.price}
                    onFocus={e => e.target.select()}
                    onChange={e => updateItemField(i, "price", e.target.value)}
                    style={{ ...inlineInput, width: 100, textAlign: "right" }} />
                </td>
                <td style={{ ...TD, textAlign: "center" }}>
                  <input type="number" min="1" value={item.quantity}
                    onFocus={e => e.target.select()}
                    onChange={e => updateItemField(i, "quantity", e.target.value)}
                    style={{ ...inlineInput, width: 70, textAlign: "center" }} />
                </td>
                <td style={{ ...TD, textAlign: "right", color: "var(--amber)", fontWeight: 700, fontSize: 14 }}>
                  ₹{item.amount.toFixed(2)}
                </td>
                <td style={{ ...TD, textAlign: "center" }}>
                  <button className="btn btn-danger btn-sm btn-icon" onClick={() => removeItem(i)}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* ── Totals + Buttons ── */}
        <div style={{ display: "flex", justifyContent: "flex-end",
          borderTop: "2px solid var(--border2)", background: "var(--surface2)" }}>
          <div style={{ width: 370, padding: "20px 24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
              <span style={{ color: "var(--text-muted)" }}>Product Total</span>
              <span style={{ color: "var(--text-head)", fontWeight: 600 }}>₹{productTotal.toFixed(2)}</span>
            </div>
            {taxAmount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                <span style={{ color: "var(--text-muted)" }}>GST Amount</span>
                <span style={{ color: "var(--blue)", fontWeight: 600 }}>₹{taxAmount.toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 14, fontWeight: 700 }}>
              <span style={{ color: "var(--text-muted)" }}>New Total</span>
              <span style={{ color: "var(--teal)" }}>₹{newTotal.toFixed(2)}</span>
            </div>
            {oldBalance > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                <span style={{ color: "var(--text-muted)" }}>Old Balance Amount</span>
                <span style={{ color: "var(--red)", fontWeight: 600 }}>₹{oldBalance.toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", margin: "10px 0",
              background: "var(--surface3)", borderRadius: 10, border: "1px solid var(--border2)",
              fontWeight: 800, fontSize: 17, color: "var(--amber)" }}>
              <span>⚡ Grand Total</span><span>₹{grandTotal.toFixed(2)}</span>
            </div>
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase",
                letterSpacing: "0.06em", color: "var(--text-muted)", marginBottom: 5 }}>Amount Paid (₹)</div>
              <input className="form-input" type="number" value={paidStr}
                onFocus={e => e.target.select()} onChange={e => setPaidStr(e.target.value)} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px",
              borderRadius: 8, marginBottom: 16, fontWeight: 700, fontSize: 14,
              background: balanceDue > 0 ? "rgba(248,113,113,0.1)" : "rgba(74,222,128,0.1)",
              border: `1px solid ${balanceDue > 0 ? "rgba(248,113,113,0.3)" : "rgba(74,222,128,0.3)"}`,
              color: balanceDue > 0 ? "var(--red)" : "var(--green)" }}>
              <span>{balanceDue > 0 ? "⚠ Balance" : "✓ Fully Paid"}</span>
              <span>₹{balanceDue.toFixed(2)}</span>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-primary" style={{ flex: 1, padding: "11px", fontSize: 14, justifyContent: "center" }}
                onClick={saveAndPrint} disabled={saving}>🖨️ Save &amp; Print</button>
              <button className="btn btn-ghost" style={{ flex: 1, padding: "11px", fontSize: 14, justifyContent: "center" }}
                onClick={saveInvoice} disabled={saving}>💾 Save Only</button>
            </div>
            <button className="btn btn-ghost"
              style={{ width: "100%", marginTop: 8, fontSize: 12, color: "var(--text-muted)", justifyContent: "center" }}
              onClick={resetForm}>✕ Clear Form</button>
          </div>
        </div>

      </div>
    </div>
  );
}
