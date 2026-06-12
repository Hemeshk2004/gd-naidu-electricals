/** Returns "DD/MM/YYYY, HH:MM AM/PM" in local IST */
function localNow() {
  const now = new Date();
  return now.toLocaleString("en-IN", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}

/**
 * Safely parse invoice_date which may be:
 *  A) New format: "15/06/2025, 03:45 PM"  (local IST, stored from renderer)
 *  B) Old format: "2025-06-10 14:30:00"   (SQLite CURRENT_TIMESTAMP UTC)
 * Returns { date: "DD/MM/YYYY", time: "HH:MM AM/PM" }
 */
export function parseSavedAt(raw) {
  if (!raw) return { date: "—", time: "—" };

  // New format — contains a comma: "15/06/2025, 03:45 pm"
  const comma = String(raw).indexOf(",");
  if (comma !== -1) {
    return {
      date: raw.slice(0, comma).trim(),
      time: raw.slice(comma + 1).trim().toUpperCase(),
    };
  }

  // Old SQLite UTC format: "2025-06-10 14:30:00" or "2025-06-10T14:30:00.000Z"
  // Parse as Date and format in local IST
  const d = new Date(raw.replace(" ", "T") + (raw.includes("Z") ? "" : "Z"));
  if (isNaN(d.getTime())) return { date: String(raw), time: "" };
  return {
    date: d.toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }),
    time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }).toUpperCase(),
  };
}

// Keep splitSavedAt as an alias for backward compat
export const splitSavedAt = parseSavedAt;

/**
 * Capture the save timestamp — call this ONCE at the moment
 * the user clicks Save or Save & Print.
 * Returns the string that must be passed as saved_at to saveInvoice().
 */
export function captureSaveTime() {
  return localNow();
}

/**
 * Builds the full invoice HTML string.
 */
export function buildInvoiceHTML({
  invoiceNumber,
  date,        // DD/MM/YYYY
  time,        // HH:MM AM/PM  — the saved_at time, not print time
  customer,
  items,
  productTotal,
  taxAmount,
  newTotal,
  dueAmount,
  grandTotal,
  amountPaid,
  balanceDue,
}) {
  const isPaid = balanceDue <= 0;
  const hasGST = Number(taxAmount) > 0;
  const hasDue = Number(dueAmount) > 0;

  const rows = items.map((item, i) => `
    <tr>
      <td class="tc sno">${i + 1}</td>
      <td class="tl">
        <span class="prod-name">${item.product_name}</span>
        ${item.brand        ? `<span class="prod-sub">${item.brand}</span>` : ""}
        ${item.model_number ? `<span class="prod-sub">Model: ${item.model_number}</span>` : ""}
      </td>
      <td class="tc">${item.quantity}</td>
      <td class="tr">&#8377;${Number(item.price).toFixed(2)}</td>
      <td class="tr bold-amt">&#8377;${Number(item.amount).toFixed(2)}</td>
    </tr>`).join("");

  const gstRow = hasGST ? `
    <div class="trow">
      <span class="t-lbl">GST Amount</span>
      <span class="t-val" style="color:#1565c0;">&#8377;${Number(taxAmount).toFixed(2)}</span>
    </div>` : "";

  const oldBalRow = hasDue ? `
    <div class="trow">
      <span class="t-lbl" style="color:#c0392b;">Old Balance</span>
      <span class="t-val" style="color:#c0392b;">&#8377;${Number(dueAmount).toFixed(2)}</span>
    </div>` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Invoice ${invoiceNumber} — GD Naidu Electricals</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #f2f2f2; display: flex; justify-content: center; padding: 28px 0; min-height: 100vh; }
  .page { background: #fff; width: 750px; border: 1px solid #c8c8c8; box-shadow: 0 2px 18px rgba(0,0,0,0.12); display: flex; flex-direction: column; }
  .top-header { display: flex; justify-content: space-between; align-items: flex-start; padding: 26px 32px 20px; border-bottom: 2.5px solid #1a1a2e; }
  .co-name { font-size: 21px; font-weight: 800; color: #1a1a2e; letter-spacing: 0.3px; margin-bottom: 5px; }
  .inv-title { font-size: 40px; font-weight: 900; color: #1a1a2e; letter-spacing: 5px; text-transform: uppercase; align-self: center; }
  .meta-bar { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; border-bottom: 1px solid #ddd; }
  .meta-cell { padding: 9px 20px; border-right: 1px solid #ddd; }
  .meta-cell:last-child { border-right: none; }
  .meta-lbl { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; color: #999; margin-bottom: 3px; }
  .meta-val { font-weight: 700; color: #1a1a2e; font-size: 12px; }
  .status-paid { color: #27ae60; } .status-due { color: #c0392b; }
  .bill-row { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid #ddd; }
  .bill-cell { padding: 14px 20px; border-right: 1px solid #ddd; }
  .bill-cell:last-child { border-right: none; }
  .bill-hdr { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #1a1a2e; border-bottom: 2px solid #1a1a2e; padding-bottom: 4px; margin-bottom: 8px; }
  .bill-name { font-size: 14px; font-weight: 800; color: #1a1a2e; margin-bottom: 3px; }
  .bill-info { font-size: 12px; color: #555; line-height: 1.7; }
  table.itbl { width: 100%; border-collapse: collapse; }
  table.itbl thead tr { background: #1a1a2e; }
  table.itbl thead th { padding: 11px 14px; font-size: 10px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: #fff; }
  table.itbl thead th.tc { text-align: center; } table.itbl thead th.tr { text-align: right; } table.itbl thead th.tl { text-align: left; }
  table.itbl tbody tr { border-bottom: 1px solid #eee; }
  table.itbl tbody tr:nth-child(even) { background: #f8f8f8; }
  table.itbl tbody tr:last-child { border-bottom: 2px solid #bbb; }
  table.itbl tbody td { padding: 11px 14px; font-size: 13px; color: #333; vertical-align: middle; }
  .tc { text-align: center; } .tr { text-align: right; } .tl { text-align: left; }
  .sno { color: #999; font-size: 12px; font-weight: 600; }
  .prod-name { font-weight: 700; color: #1a1a2e; font-size: 13px; display: block; }
  .prod-sub  { font-size: 11px; color: #999; display: block; margin-top: 1px; }
  .bold-amt  { font-weight: 700; color: #1a1a2e; }
  .bottom { display: flex; align-items: flex-start; border-top: 1px solid #ddd; min-height: 140px; }
  .bottom-left { flex: 1; padding: 20px 24px; border-right: 1px solid #ddd; font-size: 12px; color: #555; align-self: stretch; display: flex; flex-direction: column; justify-content: flex-end; }
  .bottom-left .co-footer { font-size: 12px; font-weight: 700; color: #1a1a2e; margin-bottom: 3px; }
  .bottom-left .gen-note  { font-size: 11px; color: #aaa; }
  .bottom-right { width: 290px; padding: 16px 20px; flex-shrink: 0; }
  .trow { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; border-bottom: 1px solid #eee; }
  .t-lbl { color: #555; } .t-val { font-weight: 600; color: #1a1a2e; }
  .trow.newtotal .t-lbl, .trow.newtotal .t-val { font-weight: 700; color: #1a1a2e; }
  .grand-box { display: flex; justify-content: space-between; align-items: center; background: #1a1a2e; color: #fff; padding: 10px 14px; margin: 8px 0 5px; font-size: 15px; font-weight: 800; border-radius: 4px; }
  .paid-box { display: flex; justify-content: space-between; align-items: center; background: #1565c0; color: #fff; padding: 9px 14px; margin-bottom: 5px; font-size: 13px; font-weight: 700; border-radius: 4px; }
  .balance-box { display: flex; justify-content: space-between; align-items: center; padding: 9px 14px; font-size: 13px; font-weight: 700; border-radius: 4px; border: 2px solid ${isPaid ? "#27ae60" : "#c0392b"}; color: ${isPaid ? "#27ae60" : "#c0392b"}; }
  .footer { background: #1a1a2e; display: flex; align-items: center; justify-content: space-between; padding: 12px 32px; margin-top: auto; }
  .footer-left { font-size: 11px; color: #aaa; } .footer-left strong { color: #fff; }
  .footer-right { background: #f5a623; color: #1a1a2e; font-size: 9px; font-weight: 900; padding: 3px 12px; border-radius: 4px; letter-spacing: 0.8px; text-transform: uppercase; }
  @media print { body { background: #fff; padding: 0; } .page { box-shadow: none; width: 100%; border: none; } }
</style>
</head>
<body>
<div class="page">
  <div class="top-header">
    <div><div class="co-name">GD Naidu Electricals</div></div>
    <div class="inv-title">INVOICE</div>
  </div>
  <div class="meta-bar">
    <div class="meta-cell"><span class="meta-lbl">Invoice #</span><span class="meta-val">${invoiceNumber}</span></div>
    <div class="meta-cell"><span class="meta-lbl">Date</span><span class="meta-val">${date}</span></div>
    <div class="meta-cell"><span class="meta-lbl">Time</span><span class="meta-val">${time}</span></div>
    <div class="meta-cell"><span class="meta-lbl">Payment Status</span><span class="meta-val ${isPaid ? "status-paid" : "status-due"}">${isPaid ? "PAID" : "DUE"}</span></div>
  </div>
  <div class="bill-row">
    <div class="bill-cell">
      <div class="bill-hdr">Bill To</div>
      <div class="bill-name">${customer?.name || "—"}</div>
      <div class="bill-info">
        ${customer?.phone   ? customer.phone + "<br>" : ""}
        ${customer?.address ? customer.address        : ""}
      </div>
    </div>
    <div class="bill-cell">
      <div class="bill-hdr">Invoice Summary</div>
      <div class="bill-info">
        <strong>Total Items:</strong> ${items.length}<br>
        ${hasGST ? `<strong>GST:</strong> &#8377;${Number(taxAmount).toFixed(2)}<br>` : ""}
        <strong>Grand Total:</strong> &#8377;${grandTotal.toFixed(2)}
      </div>
    </div>
  </div>
  <table class="itbl">
    <thead>
      <tr>
        <th class="tc" style="width:44px;">S.No</th>
        <th class="tl">Items</th>
        <th class="tc" style="width:70px;">Qty</th>
        <th class="tr" style="width:110px;">Rate</th>
        <th class="tr" style="width:120px;">Amount</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="bottom">
    <div class="bottom-left">
      <div class="co-footer">GD Naidu Electricals</div>
      <div class="gen-note">This is a computer-generated invoice.</div>
    </div>
    <div class="bottom-right">
      <div class="trow"><span class="t-lbl">Sub Total</span><span class="t-val">&#8377;${Number(productTotal).toFixed(2)}</span></div>
      ${gstRow}
      <div class="trow newtotal"><span class="t-lbl">New Total</span><span class="t-val">&#8377;${Number(newTotal).toFixed(2)}</span></div>
      ${oldBalRow}
      <div class="grand-box"><span>Grand Total</span><span>&#8377;${Number(grandTotal).toFixed(2)}</span></div>
      <div class="paid-box"><span>Amount Paid</span><span>&#8377;${Number(amountPaid).toFixed(2)}</span></div>
      <div class="balance-box"><span>Balance</span><span>&#8377;${Number(balanceDue).toFixed(2)}</span></div>
    </div>
  </div>
  <div class="footer">
    <div class="footer-left"><strong>GD Naidu Electricals</strong></div>
    <div class="footer-right">TAX INVOICE</div>
  </div>
</div>
</body>
</html>`;
}

/**
 * Opens invoice in a preview window via Electron IPC.
 * The preview window has a Print button — user sees full preview before printing.
 */
export function printHTML(html) {
  if (window.api && window.api.printInvoice) {
    // Electron: open in a new preview window with Print button
    window.api.printInvoice(html);
  } else {
    // Fallback for browser/dev: hidden iframe print
    const old = document.getElementById("__gdn_inv_frame__");
    if (old) old.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "__gdn_inv_frame__";
    iframe.style.cssText =
      "position:fixed;top:-9999px;left:-9999px;width:820px;height:1160px;border:none;visibility:hidden;";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open(); doc.write(html); doc.close();
    iframe.onload = () => {
      setTimeout(() => {
        iframe.style.visibility = "visible";
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => iframe.remove(), 3000);
      }, 400);
    };
  }
}

/**
 * Maps a saved invoice record + items into buildInvoiceHTML params.
 * Used by Invoices.jsx when reprinting from history.
 * invoice_date is already stored as a local IST string — split it directly.
 */
export function invoiceRecordToParams(inv, items) {
  const { date, time } = parseSavedAt(inv.invoice_date);

  const productTotal = Number(inv.subtotal    || 0);
  const taxAmount    = Number(inv.tax_amount  || 0);
  const newTotal     = productTotal + taxAmount;
  const dueAmount    = Number(inv.due_amount  || 0);
  const grandTotal   = Number(inv.grand_total || 0);
  const amountPaid   = Number(inv.amount_paid || 0);
  const balanceDue   = Number(inv.balance_due || 0);

  const mappedItems = items.map(it => ({
    product_name: it.product_name || it.pname  || "",
    brand:        it.brand        || it.pbrand || "",
    model_number: it.model_number || it.pmodel || "",
    quantity:     it.quantity,
    price:        Number(it.rate  || it.price  || 0),
    amount:       Number(it.amount),
  }));

  return {
    invoiceNumber: inv.invoice_number,
    date,
    time,
    customer: {
      name:    inv.customer_name || "",
      phone:   inv.phone         || "",
      address: inv.address       || "",
    },
    items: mappedItems,
    productTotal, taxAmount, newTotal,
    dueAmount, grandTotal, amountPaid, balanceDue,
  };
}
