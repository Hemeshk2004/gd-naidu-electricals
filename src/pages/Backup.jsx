import { useState } from "react";

export default function Backup() {
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(null);

  function showToast(msg, type = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }

  async function handleBackup() {
    setLoading("backup");
    try {
      const result = await window.api.backupDatabase();
      showToast(result.message || "✅ Backup completed successfully!");
    } catch (err) {
      showToast("Backup failed: " + err.message, "error");
    }
    setLoading(null);
  }

  async function handleRestore() {
    if (!window.confirm("⚠️ Restoring will overwrite current data. Are you sure?")) return;
    setLoading("restore");
    try {
      const result = await window.api.restoreDatabase();
      showToast(result.message || "✅ Restore completed successfully!");
    } catch (err) {
      showToast("Restore failed: " + err.message, "error");
    }
    setLoading(null);
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Backup &amp; Restore</h1>
          <p>Protect your billing data</p>
        </div>
      </div>

      {toast && (
        <div className={`alert ${toast.type === "error" ? "alert-error" : "alert-success"}`}>
          {toast.msg}
        </div>
      )}

      {/* Info Banner */}
      <div style={{ background: "var(--amber-dim)", border: "1px solid rgba(245,166,35,0.25)",
        borderRadius: 12, padding: "14px 18px", marginBottom: 28, display: "flex",
        alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 22 }}>ℹ️</span>
        <div>
          <div style={{ fontWeight: 600, color: "var(--amber)", marginBottom: 2 }}>
            Regular backups are recommended
          </div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Back up your database after every important transaction to prevent data loss.
          </div>
        </div>
      </div>

      <div className="backup-grid">
        {/* Backup Card */}
        <div className="backup-card">
          <span className="backup-icon">💾</span>
          <h3>Backup Database</h3>
          <p>Save a copy of your current billing data, invoices, products and customers.</p>
          <button
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={handleBackup}
            disabled={loading === "backup"}
          >
            {loading === "backup" ? "⏳ Backing up..." : "💾 Create Backup"}
          </button>
        </div>

        {/* Restore Card */}
        <div className="backup-card">
          <span className="backup-icon">🔄</span>
          <h3>Restore Database</h3>
          <p>Restore data from a previously saved backup file. Current data will be replaced.</p>
          <button
            className="btn btn-ghost"
            style={{ width: "100%", borderColor: "var(--border2)" }}
            onClick={handleRestore}
            disabled={loading === "restore"}
          >
            {loading === "restore" ? "⏳ Restoring..." : "🔄 Restore Backup"}
          </button>
        </div>
      </div>

      {/* Tips */}
      <div className="card" style={{ marginTop: 28, maxWidth: 600 }}>
        <div className="card-header"><span className="card-title">📌 Tips</span></div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[
            ["🕐", "Back up daily",      "Create a backup at the end of each working day."],
            ["📁", "Store safely",       "Keep backup files on a USB drive or cloud storage."],
            ["🧪", "Test restores",      "Periodically verify your backups can be restored."],
            ["🔒", "Protect your data",  "Keep backup files in a password-protected location."],
          ].map(([icon, title, desc]) => (
            <div key={title} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span style={{ fontSize: 20, flexShrink: 0 }}>{icon}</span>
              <div>
                <div style={{ fontWeight: 600, color: "var(--text-head)", marginBottom: 2 }}>{title}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
