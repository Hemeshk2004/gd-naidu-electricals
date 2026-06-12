import { useEffect, useState, useRef } from "react";
import { buildMonthlyInvoiceHTML, printHTML } from "../utils/monthlyInvoicePrinter";
import { captureSaveTime } from "../utils/invoicePrinter";

/* ─── Searchable Combobox ─── */
function SearchCombo({ placeholder, value, onChange, options, renderLabel, renderSub }) {
  const [query, setQuery] = useState("");
  const [open, setOpen]   = useState(false);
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
          borderRadius: 10, zIndex: 300, maxHeight: 200, overflowY: "auto",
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

/* ── helpers ── */
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function fmtDate(iso) {
  if (!iso) return "";
  const [y, m, day] = iso.split("-");
  return `${day}/${m}/${y}`;
}

/* ══════════════════════════════════════════════════
   MONTHLY BILL PAGE
══════════════════════════════════════════════════ */
export default function MonthlyBill() {
  const [customers, setCustomers] = useState([]);
  const [products,  setProducts]  = useState([]);

  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // days: [{ date: "YYYY-MM-DD", items: [{...product, quantity, price(unit), amount(total)}] }]
  const [days, setDays] = useState([]);

  // add-row state
  const [currentDate, setCurrentDate] = useState(todayStr());
  const [selProduct,  setSelProduct]  = useState(null);
  const [addQty,      setAddQty]      = useState("");
  const [addAmount,   setAddAmount]   = useState("");   // unit price entered by user

  // bill-level totals
  const [gstStr,    setGstStr]    = useState("");
  const [oldBalStr, setOldBalStr] = useState("");
  const [paidStr,   setPaidStr]   = useState("");

  const [toast,  setToast]  = useState(null);
  const [saving, setSaving] = useState(false);

  const taxAmount  = parseFloat(gstStr)    > 0 ? parseFloat(gstStr)    : 0;
  const oldBalance = parseFloat(oldBalStr) > 0 ? parseFloat(oldBalStr) : 0;
  const amountPaid = parseFloat(paidStr)   > 0 ? parseFloat(paidStr)   : 0;

  // productTotal = sum of item.amount (which is unitPrice × qty) across all days
  const productTotal = days.reduce((s, d) =>
    s + d.items.reduce((ss, it) => ss + Number(it.amount), 0), 0);
  const newTotal   = productTotal + taxAmount;
  const grandTotal = newTotal + oldBalance;
  const balanceDue = grandTotal - amountPaid;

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

  /* ── Add item: addAmount = per-unit price, total = unitPrice × qty ── */
  function addItemToDay() {
    if (!selProduct) { showToast("Please select a product", "error"); return; }
    const qty       = parseFloat(addQty);
    const unitPrice = parseFloat(addAmount);   // price per unit
    if (!qty       || qty       <= 0) { showToast("Enter a valid quantity", "error"); return; }
    if (isNaN(unitPrice) || unitPrice < 0) { showToast("Enter a valid unit price", "error"); return; }
    const totalAmt = unitPrice * qty;

    const newItem = {
      ...selProduct,
      quantity: qty,
      price:    unitPrice,   // rate per unit
      amount:   totalAmt,    // qty × unit
      bill_date: fmtDate(currentDate),
    };

    setDays(prev => {
      const existing = prev.findIndex(d => d.date === currentDate);
      if (existing >= 0) {
        const updated = [...prev];
        const itemIdx = updated[existing].items.findIndex(it => it.id === selProduct.id);
        if (itemIdx >= 0) {
          // same product same day: add qty, keep same unit price, recompute amount
          updated[existing] = {
            ...updated[existing],
            items: updated[existing].items.map((it, ii) => {
              if (ii !== itemIdx) return it;
              const newQty = it.quantity + qty;
              return { ...it, quantity: newQty, amount: it.price * newQty };
            }),
          };
        } else {
          updated[existing] = { ...updated[existing], items: [...updated[existing].items, newItem] };
        }
        return updated;
      } else {
        return [...prev, { date: currentDate, items: [newItem] }]
          .sort((a, b) => a.date.localeCompare(b.date));
      }
    });
    setSelProduct(null); setAddQty(""); setAddAmount("");
  }

  /* ── Edit item inline: price or qty → recalc amount ── */
  function updateDayItem(dayIdx, itemIdx, field, val) {
    const num = parseFloat(val);
    if (isNaN(num) || num < 0) return;
    setDays(prev => prev.map((d, di) => {
      if (di !== dayIdx) return d;
      return {
        ...d,
        items: d.items.map((it, ii) => {
          if (ii !== itemIdx) return it;
          const next = { ...it, [field]: num };
          next.amount = next.price * next.quantity;   // always qty × unit price
          return next;
        }),
      };
    }));
  }

  function removeDayItem(dayIdx, itemIdx) {
    setDays(prev =>
      prev.map((d, di) => di !== dayIdx ? d : { ...d, items: d.items.filter((_, ii) => ii !== itemIdx) })
          .filter(d => d.items.length > 0)
    );
  }

  function removeDay(dayIdx) {
    setDays(prev => prev.filter((_, i) => i !== dayIdx));
  }

  function resetAll() {
    setSelectedCustomer(null); setDays([]);
    setGstStr(""); setOldBalStr(""); setPaidStr("");
    setSelProduct(null); setAddQty(""); setAddAmount("");
    setCurrentDate(todayStr());
  }

  /* ── Build params for the monthly invoice printer ── */
  function buildPrintParams(invoiceNumber, savedAt) {
    return {
      invoiceNumber,
      savedAt,          // parseSavedAt() is called inside buildMonthlyInvoiceHTML
      customer: selectedCustomer,
      days: days.map(d => ({
        date:  fmtDate(d.date),
        items: d.items.map(it => ({
          product_name: it.product_name,
          brand:        it.brand        || "",
          model_number: it.model_number || "",
          quantity:     it.quantity,
          price:        it.price,
          amount:       it.amount,
        })),
      })),
      productTotal, taxAmount, newTotal, oldBalance, grandTotal, amountPaid, balanceDue,
    };
  }

  /* ── Save: flatten items with bill_date per item ── */
  async function doSave(savedAt) {
    const allItems = days.flatMap(d =>
      d.items.map(it => ({ ...it, bill_date: fmtDate(d.date) }))
    );
    return await window.api.saveInvoice({
      customer_id:  selectedCustomer.id,
      invoice_type: "monthly",
      saved_at:     savedAt,
      subtotal:     productTotal,
      tax_percent:  0,
      tax_amount:   taxAmount,
      due_amount:   oldBalance,
      grand_total:  grandTotal,
      amount_paid:  amountPaid,
      balance_due:  balanceDue,
      items:        allItems,
    });
  }

  async function handleSave() {
    if (!selectedCustomer) { showToast("Please select a customer", "error"); return; }
    if (days.length === 0)  { showToast("Please add at least one day's items", "error"); return; }
    setSaving(true);
    try {
      const savedAt = captureSaveTime();
      const r = await doSave(savedAt);
      showToast(`✅ Monthly bill saved: ${r.invoiceNumber}`);
      resetAll(); loadData();
    } catch (e) { showToast("Save failed: " + e.message, "error"); }
    setSaving(false);
  }

  async function handleSaveAndPrint() {
    if (!selectedCustomer) { showToast("Please select a customer", "error"); return; }
    if (days.length === 0)  { showToast("Please add at least one day's items", "error"); return; }
    setSaving(true);
    try {
      const savedAt = captureSaveTime();   // one timestamp for both DB and invoice
      const r    = await doSave(savedAt);
      const html = buildMonthlyInvoiceHTML(buildPrintParams(r.invoiceNumber, savedAt));
      showToast(`✅ Saved: ${r.invoiceNumber} — opening print…`);
      resetAll(); loadData();
      setTimeout(() => printHTML(html), 200);
    } catch (e) { showToast("Error: " + e.message, "error"); }
    setSaving(false);
  }

  /* ── Shared styles ── */
  const TH = {
    padding: "9px 12px", fontSize: 11, fontWeight: 700,
    letterSpacing: "0.06em", textTransform: "uppercase",
    color: "var(--text-muted)", borderBottom: "2px solid var(--border2)",
    background: "var(--surface2)", whiteSpace: "nowrap",
  };
  const TD = {
    padding: "8px 12px", fontSize: 13,
    borderBottom: "1px solid var(--border)",
    color: "var(--text)", verticalAlign: "middle",
  };
  const inlineInput = {
    background: "var(--surface3)", border: "1px solid var(--border2)",
    borderRadius: 6, color: "var(--text-head)", fontWeight: 600,
    fontSize: 13, padding: "4px 7px", outline: "none",
  };

  const dayTotal = (d) => d.items.reduce((s, it) => s + Number(it.amount), 0);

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
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 20, flexShrink: 0 }}>📅</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 16, color: "var(--text-head)" }}>Monthly Bill</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Add items by date — print one consolidated bill</div>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontWeight: 900, fontSize: 20, color: "var(--amber)", letterSpacing: 2, textTransform: "uppercase" }}>MONTHLY BILL</div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>{new Date().toLocaleDateString("en-IN")}</div>
          </div>
        </div>

        {/* ── Customer ── */}
        <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border2)",
          display: "grid", gridTemplateColumns: "320px 1fr", gap: 20, alignItems: "start" }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
              letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: 10 }}>Bill To</div>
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
          <div style={{ fontSize: 12, color: "var(--text-muted)", paddingTop: 28, lineHeight: 1.9 }}>
            <strong style={{ color: "var(--text-head)" }}>How to use:</strong><br/>
            1. Select customer &nbsp;·&nbsp; 2. Pick a date, enter product + qty + unit price &nbsp;·&nbsp;
            3. Add more dates as needed &nbsp;·&nbsp; 4. Enter optional GST / Old Balance &nbsp;·&nbsp; 5. Save &amp; Print
          </div>
        </div>

        {/* ── Add Item Row ── */}
        <div style={{ padding: "14px 24px", background: "var(--surface2)", borderBottom: "1px solid var(--border2)" }}>
          <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
            letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: 10 }}>+ Add Item for a Date</div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Date</label>
              <input className="form-input" type="date" value={currentDate}
                onChange={e => setCurrentDate(e.target.value)} style={{ width: 160 }} />
            </div>
            <div className="form-group" style={{ flex: "1 1 200px", marginBottom: 0 }}>
              <label>Product</label>
              <SearchCombo placeholder="Search product..." value={selProduct?.id}
                onChange={p => { setSelProduct(p); setAddQty(""); setAddAmount(""); }}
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
            <button className="btn btn-primary" style={{ alignSelf: "flex-end" }} onClick={addItemToDay}>
              + Add
            </button>
          </div>
        </div>

        {/* ── Day-wise Items ── */}
        {days.length === 0 ? (
          <div style={{ padding: "36px", textAlign: "center" }}>
            <div className="empty-state" style={{ padding: 0 }}>
              <span className="empty-icon">📅</span>
              <p>No items yet — pick a date and add products above</p>
            </div>
          </div>
        ) : days.map((day, di) => (
          <div key={day.date} style={{ borderBottom: "2px solid var(--border2)" }}>
            {/* Day header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "10px 24px", background: "rgba(99,102,241,0.08)", borderBottom: "1px solid var(--border2)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 16 }}>📅</span>
                <span style={{ fontWeight: 700, fontSize: 14, color: "var(--text-head)" }}>{fmtDate(day.date)}</span>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  · {day.items.length} item{day.items.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ fontWeight: 700, fontSize: 15, color: "var(--amber)" }}>
                  Day Total: ₹{dayTotal(day).toFixed(2)}
                </span>
                <button className="btn btn-danger btn-sm" onClick={() => removeDay(di)}
                  style={{ fontSize: 11 }}>✕ Remove Day</button>
              </div>
            </div>

            {/* Items table */}
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  {[["#","40px","center"],["Product",null,"left"],["Brand","100px","left"],
                    ["Unit Price","105px","right"],["Qty","105px","center"],["Total","125px","right"],["","44px","center"]
                  ].map(([label, w, align]) => (
                    <th key={label} style={{ ...TH, width: w || undefined, textAlign: align }}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {day.items.map((item, ii) => (
                  <tr key={`${di}-${ii}`} style={{ background: ii % 2 === 1 ? "var(--surface2)" : "transparent" }}>
                    <td style={{ ...TD, textAlign: "center", color: "var(--text-muted)", fontWeight: 600 }}>{ii + 1}</td>
                    <td style={TD}>
                      <div style={{ fontWeight: 600, color: "var(--text-head)" }}>{item.product_name}</div>
                      {item.model_number && <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Model: {item.model_number}</div>}
                    </td>
                    <td style={{ ...TD, fontSize: 12, color: "var(--text-muted)" }}>{item.brand || "—"}</td>
                    {/* Editable Unit Price */}
                    <td style={{ ...TD, textAlign: "right" }}>
                      <input type="number" min="0" value={item.price}
                        onFocus={e => e.target.select()}
                        onChange={e => updateDayItem(di, ii, "price", e.target.value)}
                        style={{ ...inlineInput, width: 95, textAlign: "right" }} />
                    </td>
                    {/* Editable Qty */}
                    <td style={{ ...TD, textAlign: "center" }}>
                      <input type="number" min="1" value={item.quantity}
                        onFocus={e => e.target.select()}
                        onChange={e => updateDayItem(di, ii, "quantity", e.target.value)}
                        style={{ ...inlineInput, width: 70, textAlign: "center" }} />
                    </td>
                    {/* Auto-computed Total */}
                    <td style={{ ...TD, textAlign: "right", color: "var(--amber)", fontWeight: 700 }}>
                      ₹{Number(item.amount).toFixed(2)}
                    </td>
                    <td style={{ ...TD, textAlign: "center" }}>
                      <button className="btn btn-danger btn-sm btn-icon"
                        onClick={() => removeDayItem(di, ii)}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        {/* ── Bill Totals + Save ── */}
        <div style={{ display: "flex", justifyContent: "flex-end",
          borderTop: "2px solid var(--border2)", background: "var(--surface2)" }}>
          <div style={{ width: 420, padding: "22px 24px" }}>

            {/* GST + Old Balance + Amount Paid inputs */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
                  letterSpacing: "0.06em", color: "var(--text-muted)", marginBottom: 6 }}>
                  GST Amount (₹) <span style={{ fontWeight: 400, textTransform: "none" }}>(optional)</span>
                </div>
                <input className="form-input" type="number" min="0" placeholder="Leave blank if none"
                  value={gstStr} onFocus={e => e.target.select()} onChange={e => setGstStr(e.target.value)} />
              </div>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
                  letterSpacing: "0.06em", color: "var(--text-muted)", marginBottom: 6 }}>
                  Old Balance (₹) <span style={{ fontWeight: 400, textTransform: "none" }}>(optional)</span>
                </div>
                <input className="form-input" type="number" min="0" placeholder="Leave blank if none"
                  value={oldBalStr} onFocus={e => e.target.select()} onChange={e => setOldBalStr(e.target.value)} />
              </div>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
                  letterSpacing: "0.06em", color: "var(--text-muted)", marginBottom: 6 }}>
                  Amount Paid (₹)
                </div>
                <input className="form-input" type="number" min="0" placeholder="0"
                  value={paidStr} onFocus={e => e.target.select()} onChange={e => setPaidStr(e.target.value)} />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between",
              padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
              <span style={{ color: "var(--text-muted)" }}>Product Total</span>
              <span style={{ color: "var(--text-head)", fontWeight: 600 }}>₹{productTotal.toFixed(2)}</span>
            </div>
            {taxAmount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between",
                padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                <span style={{ color: "var(--text-muted)" }}>GST Amount</span>
                <span style={{ color: "var(--blue)", fontWeight: 600 }}>₹{taxAmount.toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between",
              padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 14, fontWeight: 700 }}>
              <span style={{ color: "var(--text-muted)" }}>New Total</span>
              <span style={{ color: "var(--teal)" }}>₹{newTotal.toFixed(2)}</span>
            </div>
            {oldBalance > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between",
                padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                <span style={{ color: "var(--text-muted)" }}>Old Balance Amount</span>
                <span style={{ color: "var(--red)", fontWeight: 600 }}>₹{oldBalance.toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between",
              padding: "12px 14px", margin: "12px 0",
              background: "var(--surface3)", borderRadius: 10,
              border: "1px solid var(--border2)", fontWeight: 800, fontSize: 17, color: "var(--amber)" }}>
              <span>📅 Grand Total</span><span>₹{grandTotal.toFixed(2)}</span>
            </div>

            {amountPaid > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between",
                padding: "9px 14px", marginBottom: 6,
                background: "rgba(74,222,128,0.1)", border: "1px solid rgba(74,222,128,0.3)",
                borderRadius: 8, fontWeight: 700, fontSize: 14, color: "var(--green)" }}>
                <span>✓ Amount Paid</span>
                <span>₹{amountPaid.toFixed(2)}</span>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between",
              padding: "9px 14px", marginBottom: 16,
              background: balanceDue > 0 ? "rgba(248,113,113,0.1)" : "rgba(74,222,128,0.1)",
              border: `1px solid ${balanceDue > 0 ? "rgba(248,113,113,0.3)" : "rgba(74,222,128,0.3)"}`,
              borderRadius: 8, fontWeight: 700, fontSize: 14,
              color: balanceDue > 0 ? "var(--red)" : "var(--green)" }}>
              <span>{balanceDue > 0 ? "⚠ Balance Due" : "✓ Fully Paid"}</span>
              <span>₹{balanceDue.toFixed(2)}</span>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-primary"
                style={{ flex: 1, padding: "11px", fontSize: 14, justifyContent: "center" }}
                onClick={handleSaveAndPrint} disabled={saving}>🖨️ Save &amp; Print</button>
              <button className="btn btn-ghost"
                style={{ flex: 1, padding: "11px", fontSize: 14, justifyContent: "center" }}
                onClick={handleSave} disabled={saving}>💾 Save Only</button>
            </div>
            <button className="btn btn-ghost"
              style={{ width: "100%", marginTop: 8, fontSize: 12, color: "var(--text-muted)", justifyContent: "center" }}
              onClick={resetAll}>✕ Clear All</button>
          </div>
        </div>

      </div>
    </div>
  );
}
