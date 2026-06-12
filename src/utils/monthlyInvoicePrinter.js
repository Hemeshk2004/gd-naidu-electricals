/**
 * utils/monthlyInvoicePrinter.js
 * Builds & prints Monthly Bill invoices.
 * Date/time shown on the invoice = the moment the user clicked Save,
 * passed in as saved_at and split into date + time before building HTML.
 */

import { parseSavedAt } from "./invoicePrinter";

/**
 * @param {object} params
 * @param {string} params.invoiceNumber
 * @param {string} params.savedAt       – full local datetime string e.g. "15/06/2025, 03:45 PM"
 * @param {object} params.customer
 * @param {Array}  params.days          – [{ date, items:[{product_name,brand,model_number,quantity,price,amount}] }]
 * @param {number} params.productTotal
 * @param {number} params.taxAmount     – 0 = hidden
 * @param {number} params.newTotal
 * @param {number} params.oldBalance
 * @param {number} params.grandTotal
 */
export function buildMonthlyInvoiceHTML({
  invoiceNumber,
  savedAt,
  customer,
  days,
  productTotal,
  taxAmount,
  newTotal,
  oldBalance,
  grandTotal,
  amountPaid = 0,
  balanceDue,
}) {
  const { date, time } = parseSavedAt(savedAt);
  const hasGST    = Number(taxAmount)  > 0;
  const hasOldBal = Number(oldBalance) > 0;
  const paid      = Number(amountPaid) || 0;
  const balance   = balanceDue !== undefined ? Number(balanceDue) : grandTotal - paid;

  /* ── Day sections ── */
  const daySections = days.map(day => {
    const dayTotal = day.items.reduce((s, i) => s + Number(i.amount), 0);
    const itemRows = day.items.map((item, idx) => `
      <tr>
        <td class="tc sno">${idx + 1}</td>
        <td class="tl">
          <span class="prod-name">${item.product_name}</span>
          ${item.brand        ? `<span class="prod-sub">${item.brand}</span>` : ""}
          ${item.model_number ? `<span class="prod-sub">Model: ${item.model_number}</span>` : ""}
        </td>
        <td class="tc">${item.quantity}</td>
        <td class="tr">&#8377;${Number(item.price).toFixed(2)}</td>
        <td class="tr bold-amt">&#8377;${Number(item.amount).toFixed(2)}</td>
      </tr>`).join("");

    return `
      <tr class="day-header-row">
        <td colspan="4" class="day-label">📅 ${day.date}</td>
        <td class="tr day-total">&#8377;${dayTotal.toFixed(2)}</td>
      </tr>
      ${itemRows}`;
  }).join("");

  const gstRow = hasGST ? `
    <div class="trow">
      <span class="t-lbl">GST Amount</span>
      <span class="t-val" style="color:#1565c0;">&#8377;${Number(taxAmount).toFixed(2)}</span>
    </div>` : "";

  const oldBalRow = hasOldBal ? `
    <div class="trow">
      <span class="t-lbl" style="color:#c0392b;">Old Balance</span>
      <span class="t-val" style="color:#c0392b;">&#8377;${Number(oldBalance).toFixed(2)}</span>
    </div>` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Monthly Bill ${invoiceNumber} — GD Naidu Electricals</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #f2f2f2; display: flex; justify-content: center; padding: 28px 0; min-height: 100vh; }
  .page { background: #fff; width: 750px; border: 1px solid #c8c8c8; box-shadow: 0 2px 18px rgba(0,0,0,0.12); display: flex; flex-direction: column; }
  .top-header { display: flex; justify-content: space-between; align-items: flex-start; padding: 26px 32px 20px; border-bottom: 2.5px solid #1a1a2e; }
  .co-name { font-size: 21px; font-weight: 800; color: #1a1a2e; margin-bottom: 5px; }
  .inv-title { font-size: 32px; font-weight: 900; color: #1a1a2e; letter-spacing: 4px; text-transform: uppercase; align-self: center; }
  .meta-bar { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; border-bottom: 1px solid #ddd; }
  .meta-cell { padding: 9px 20px; border-right: 1px solid #ddd; }
  .meta-cell:last-child { border-right: none; }
  .meta-lbl { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; color: #999; margin-bottom: 3px; }
  .meta-val { font-weight: 700; color: #1a1a2e; font-size: 12px; }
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
  table.itbl tbody tr:nth-child(even):not(.day-header-row) { background: #f8f8f8; }
  table.itbl tbody td { padding: 10px 14px; font-size: 13px; color: #333; vertical-align: middle; }
  .tc { text-align: center; } .tr { text-align: right; } .tl { text-align: left; }
  .sno { color: #999; font-size: 12px; font-weight: 600; }
  .prod-name { font-weight: 700; color: #1a1a2e; font-size: 13px; display: block; }
  .prod-sub  { font-size: 11px; color: #999; display: block; margin-top: 1px; }
  .bold-amt  { font-weight: 700; color: #1a1a2e; }
  .day-header-row { background: #e8f0fe !important; }
  .day-label { font-size: 12px; font-weight: 800; color: #1a1a2e; padding: 8px 14px; letter-spacing: 0.03em; }
  .day-total { font-size: 13px; font-weight: 800; color: #1565c0; padding: 8px 14px; }
  .bottom { display: flex; align-items: flex-start; border-top: 1px solid #ddd; min-height: 140px; }
  .bottom-left { flex: 1; padding: 20px 24px; border-right: 1px solid #ddd; font-size: 12px; color: #555; align-self: stretch; display: flex; flex-direction: column; justify-content: flex-end; }
  .bottom-left .co-footer { font-size: 12px; font-weight: 700; color: #1a1a2e; margin-bottom: 3px; }
  .bottom-left .gen-note  { font-size: 11px; color: #aaa; }
  .bottom-right { width: 290px; padding: 16px 20px; flex-shrink: 0; }
  .trow { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; border-bottom: 1px solid #eee; }
  .t-lbl { color: #555; } .t-val { font-weight: 600; color: #1a1a2e; }
  .trow.newtotal .t-lbl, .trow.newtotal .t-val { font-weight: 700; color: #1a1a2e; }
  .grand-box { display: flex; justify-content: space-between; align-items: center; background: #1a1a2e; color: #fff; padding: 10px 14px; margin: 8px 0 5px; font-size: 15px; font-weight: 800; border-radius: 4px; }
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
    <div class="inv-title">MONTHLY BILL</div>
  </div>
  <div class="meta-bar">
    <div class="meta-cell"><span class="meta-lbl">Invoice #</span><span class="meta-val">${invoiceNumber}</span></div>
    <div class="meta-cell"><span class="meta-lbl">Date</span><span class="meta-val">${date}</span></div>
    <div class="meta-cell"><span class="meta-lbl">Time</span><span class="meta-val">${time}</span></div>
    <div class="meta-cell"><span class="meta-lbl">Days Covered</span><span class="meta-val">${days.length} day${days.length !== 1 ? "s" : ""}</span></div>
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
      <div class="bill-hdr">Bill Summary</div>
      <div class="bill-info">
        <strong>Total Days:</strong> ${days.length}<br>
        ${hasGST    ? `<strong>GST:</strong> &#8377;${Number(taxAmount).toFixed(2)}<br>`  : ""}
        ${hasOldBal ? `<strong>Old Balance:</strong> &#8377;${Number(oldBalance).toFixed(2)}<br>` : ""}
        <strong>Grand Total:</strong> &#8377;${Number(grandTotal).toFixed(2)}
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
    <tbody>${daySections}</tbody>
  </table>
  <div class="bottom">
    <div class="bottom-left">
      <div class="co-footer">GD Naidu Electricals</div>
      <div class="gen-note">This is a computer-generated monthly bill.</div>
    </div>
    <div class="bottom-right">
      <div class="trow"><span class="t-lbl">Product Total</span><span class="t-val">&#8377;${Number(productTotal).toFixed(2)}</span></div>
      ${gstRow}
      <div class="trow newtotal"><span class="t-lbl">New Total</span><span class="t-val">&#8377;${Number(newTotal).toFixed(2)}</span></div>
      ${oldBalRow}
      <div class="grand-box"><span>Grand Total</span><span>&#8377;${Number(grandTotal).toFixed(2)}</span></div>
      ${paid > 0 ? `
      <div style="display:flex;justify-content:space-between;align-items:center;background:#27ae60;color:#fff;padding:9px 14px;margin-top:5px;font-size:13px;font-weight:700;border-radius:4px;">
        <span>&#10003; Amount Paid</span><span>&#8377;${paid.toFixed(2)}</span>
      </div>` : ""}
      <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 14px;margin-top:5px;font-size:13px;font-weight:700;border-radius:4px;border:2px solid ${balance > 0 ? "#c0392b" : "#27ae60"};color:${balance > 0 ? "#c0392b" : "#27ae60"};">
        <span>${balance > 0 ? "&#9888; Balance Due" : "&#10003; Fully Paid"}</span>
        <span>&#8377;${balance.toFixed(2)}</span>
      </div>
    </div>
  </div>
  <div class="footer">
    <div class="footer-left"><strong>GD Naidu Electricals</strong></div>
    <div class="footer-right">MONTHLY BILL</div>
  </div>
</div>
</body>
</html>`;
}

/**
 * Opens monthly invoice in a preview window via Electron IPC.
 */
export function printHTML(html) {
  if (window.api && window.api.printInvoice) {
    window.api.printInvoice(html);
  } else {
    const old = document.getElementById("__gdn_monthly_frame__");
    if (old) old.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "__gdn_monthly_frame__";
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
