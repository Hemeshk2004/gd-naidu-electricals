const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs   = require("fs");

// Services
const productService  = require("../database/productService");
const customerService = require("../database/customerService");
const invoiceService  = require("../database/invoiceService");

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0d0f14',
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.maximize();
  win.show();

  if (!app.isPackaged) {
    win.loadURL("http://localhost:5173");
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// =====================================
// PRODUCT IPC HANDLERS
// =====================================

ipcMain.handle("get-products",    async ()           => productService.getProducts());
ipcMain.handle("add-product",     async (_, product) => productService.addProduct(product));
ipcMain.handle("update-product",  async (_, product) => productService.updateProduct(product));
ipcMain.handle("delete-product",  async (_, id)      => productService.deleteProduct(id));

// =====================================
// CUSTOMER IPC HANDLERS
// =====================================

ipcMain.handle("get-customers",   async ()           => customerService.getCustomers());
ipcMain.handle("add-customer",    async (_, customer) => customerService.addCustomer(customer));
ipcMain.handle("update-customer", async (_, customer) => customerService.updateCustomer(customer));
ipcMain.handle("delete-customer", async (_, id)       => customerService.deleteCustomer(id));

// Update outstanding balance directly (editable from Customers page)
ipcMain.handle("update-customer-balance", async (_, data) =>
  customerService.updateOutstandingBalance(data.id, data.balance)
);

// =====================================
// BILLING IPC HANDLERS
// =====================================

ipcMain.handle("invoice-customers", async () => invoiceService.getCustomers());
ipcMain.handle("invoice-products",  async () => invoiceService.getProducts());
ipcMain.handle("save-invoice",      async (_, invoiceData) => invoiceService.saveInvoice(invoiceData));

// =====================================
// INVOICE IPC HANDLERS
// =====================================

ipcMain.handle("get-invoices",      async ()      => invoiceService.getInvoices());
ipcMain.handle("get-invoice-by-id", async (_, id) => invoiceService.getInvoiceById(id));
ipcMain.handle("get-invoice-items", async (_, id) => invoiceService.getInvoiceItems(id));
ipcMain.handle("search-invoices",   async (_, s)  => invoiceService.searchInvoices(s));
ipcMain.handle("delete-invoices",   async (_, ids) => invoiceService.deleteInvoices(ids));

// =====================================
// DASHBOARD / REPORTS
// =====================================

ipcMain.handle("dashboard-stats",     async () => invoiceService.getDashboardStats());
ipcMain.handle("customer-due-report", async () => invoiceService.getCustomerDueReport());
ipcMain.handle("low-stock-report",    async () => invoiceService.getLowStockProducts());

// =====================================
// PRINT INVOICE — opens a preview window
// =====================================

ipcMain.handle("print-invoice", async (_, html) => {
  const previewWin = new BrowserWindow({
    width: 920,
    height: 1020,
    title: "Invoice Preview — GD Naidu Electricals",
    autoHideMenuBar: true,
    backgroundColor: "#f2f2f2",
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
    },
  });

  const withPrintBar = html.replace(
    "<body>",
    `<body>
<div id="__print_bar__" style="
  position:fixed;top:0;left:0;right:0;z-index:9999;
  background:#1a1a2e;display:flex;align-items:center;
  justify-content:space-between;padding:10px 24px;
  box-shadow:0 2px 12px rgba(0,0,0,0.4);
  font-family:'Segoe UI',Arial,sans-serif;
">
  <span style="color:#E1DCC9;font-size:14px;font-weight:600;">⚡ GD Naidu Electricals — Invoice Preview</span>
  <div style="display:flex;gap:10px;">
    <button
      onclick="document.getElementById('__print_bar__').style.display='none';window.print();document.getElementById('__print_bar__').style.display='flex';"
      style="background:#f5a623;color:#1a1a2e;border:none;border-radius:6px;padding:8px 22px;font-size:13px;font-weight:700;cursor:pointer;">
      🖨️ Print
    </button>
    <button
      onclick="window.close()"
      style="background:rgba(255,255,255,0.1);color:#E1DCC9;border:1px solid rgba(255,255,255,0.2);border-radius:6px;padding:8px 18px;font-size:13px;cursor:pointer;">
      ✕ Close
    </button>
  </div>
</div>
<div style="height:56px;"></div>`
  );

  // Write HTML to a temp file and load it — avoids data: URL length limits
  const tmpPath = path.join(app.getPath("temp"), "gdn_invoice_preview.html");
  fs.writeFileSync(tmpPath, withPrintBar, "utf-8");
  previewWin.loadFile(tmpPath);

  return { success: true };
});

ipcMain.handle("backup-database", async () => {
  const DB_PATH = path.join(app.getPath("userData"), "billing.db");
  const result = await dialog.showSaveDialog({
    title: "Save Backup",
    defaultPath: `GDNaidu-backup-${new Date().toISOString().slice(0,10)}.db`,
    filters: [{ name: "Database", extensions: ["db"] }]
  });
  if (result.canceled) return { success: false, message: "Backup cancelled" };
  fs.copyFileSync(DB_PATH, result.filePath);
  return { success: true, message: `Backup saved to: ${result.filePath}` };
});

ipcMain.handle("restore-database", async () => {
  const DB_PATH = path.join(app.getPath("userData"), "billing.db");
  const result = await dialog.showOpenDialog({
    title: "Select Backup File",
    filters: [{ name: "Database", extensions: ["db"] }],
    properties: ["openFile"]
  });
  if (result.canceled) return { success: false, message: "Restore cancelled" };
  fs.copyFileSync(result.filePaths[0], DB_PATH);
  return { success: true, message: "Database restored successfully. Please restart the app." };
});
