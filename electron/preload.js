const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {

    // =========================
    // PRODUCTS
    // =========================

    getProducts: () =>
        ipcRenderer.invoke("get-products"),

    addProduct: (product) =>
        ipcRenderer.invoke("add-product", product),

    updateProduct: (product) =>
        ipcRenderer.invoke("update-product", product),

    deleteProduct: (id) =>
        ipcRenderer.invoke("delete-product", id),

    // =========================
    // CUSTOMERS
    // =========================

    getCustomers: () =>
        ipcRenderer.invoke("get-customers"),

    addCustomer: (customer) =>
        ipcRenderer.invoke("add-customer", customer),

    updateCustomer: (customer) =>
        ipcRenderer.invoke("update-customer", customer),

    updateCustomerBalance: (data) =>
        ipcRenderer.invoke("update-customer-balance", data),

    deleteCustomer: (id) =>
        ipcRenderer.invoke("delete-customer", id),

    // =========================
    // BILLING
    // =========================

    getInvoiceCustomers: () =>
        ipcRenderer.invoke("invoice-customers"),

    getInvoiceProducts: () =>
        ipcRenderer.invoke("invoice-products"),

    saveInvoice: (invoiceData) =>
        ipcRenderer.invoke("save-invoice", invoiceData),

    // =========================
    // INVOICES
    // =========================

    getInvoices: () =>
        ipcRenderer.invoke("get-invoices"),

    getInvoiceById: (id) =>
        ipcRenderer.invoke("get-invoice-by-id", id),

    getInvoiceItems: (id) =>
        ipcRenderer.invoke("get-invoice-items", id),

    searchInvoices: (search) =>
        ipcRenderer.invoke("search-invoices", search),

    deleteInvoices: (ids) =>
        ipcRenderer.invoke("delete-invoices", ids),

    // =========================
    // DASHBOARD / REPORTS
    // =========================

    getDashboardStats: () =>
        ipcRenderer.invoke("dashboard-stats"),

    getCustomerDueReport: () =>
        ipcRenderer.invoke("customer-due-report"),

    getLowStockReport: () =>
        ipcRenderer.invoke("low-stock-report"),

    // =========================
    // PRINT
    // =========================

    printInvoice: (html) =>
        ipcRenderer.invoke("print-invoice", html),

    // =========================
    // BACKUP / RESTORE
    // =========================

    backupDatabase: () =>
        ipcRenderer.invoke("backup-database"),

    restoreDatabase: () =>
        ipcRenderer.invoke("restore-database"),
});
