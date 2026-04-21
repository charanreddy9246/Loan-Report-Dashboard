import { useEffect } from "react";

const fmt = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export function DetailModal({ data, month, state, onClose }) {
  if (!data) return null;

  const isAll = month === "ALL";
  const stateFlag = "📍";
  
  // Use AP/TN specific colors if they happen to be AP/TN, otherwise fallback to a generic gradient
  const headerClass = state === "AP" ? "modal-header-ap" : state === "TN" ? "modal-header-tn" : "modal-header-generic";

  // Close on Escape key
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className={`modal-header ${headerClass}`}>
          <div className="modal-header-left">
            <span className="modal-state-flag">{stateFlag}</span>
            <div>
              <h3 className="modal-title">State: {state}</h3>
              <p className="modal-subtitle">
                {isAll ? "All Months — Grand Total View" : `${month} — Monthly Breakdown`}
              </p>
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose} title="Close (Esc)">✕</button>
        </div>

        {/* Stats Bar */}
        <div className="modal-stats-bar">
          <div className="modal-stat">
            <div className="stat-top">
              <span className="stat-icon">📦</span>
              <span className="stat-label">Records</span>
            </div>
            <span className="stat-value">{data.count}</span>
          </div>
          <div className="modal-stat">
            <div className="stat-top">
              <span className="stat-icon">✅</span>
              <span className="stat-label">Closed</span>
            </div>
            <span className="stat-value green">{data.closed}</span>
          </div>
          <div className="modal-stat">
            <div className="stat-top">
              <span className="stat-icon">🔄</span>
              <span className="stat-label">On Progress</span>
            </div>
            <span className="stat-value amber">{data.onProgress}</span>
          </div>
          <div className="modal-stat large-stat">
            <div className="stat-top">
              <span className="stat-icon">💰</span>
              <span className="stat-label">Total Disbursed</span>
            </div>
            <span className="stat-value indigo">{fmt(data.total)}</span>
          </div>
          <div className="modal-stat large-stat" style={{ borderRight: 'none' }}>
            <div className="stat-top">
              <span className="stat-icon">🏦</span>
              <span className="stat-label">Total Sanctioned</span>
            </div>
            <span className="stat-value indigo">{fmt(data.total_sanctioned)}</span>
          </div>
        </div>

        {/* Table */}
        <div className="modal-table-wrap">
          {data.rows.length === 0 ? (
            <div className="modal-empty">
              <span style={{ fontSize: 40 }}>🔍</span>
              <p>No records found for this selection.</p>
            </div>
          ) : (
            <table className="detail-table">
              <thead>
                <tr>
                  {["#", "Date", "Deal Name", "Disbursed Amount (₹)", "Sanctioned Amount (₹)", "Employee", "Service Location", "Status"].map((h) => (
                    <th key={h} className="detail-th">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, i) => (
                  <tr key={i} className="detail-row">
                    <td className="detail-td td-num">{i + 1}</td>
                    <td className="detail-td td-date">{row.date}</td>
                    <td className="detail-td td-deal">{row.deal}</td>
                    <td className="detail-td td-amount">{fmt(row.amount)}</td>
                    <td className="detail-td td-amount">{fmt(row.sanctioned_amount)}</td>
                    <td className="detail-td td-emp">{row.employee}</td>
                    <td className="detail-td td-loc">{row.serviceLocation || "—"}</td>
                    <td className="detail-td">
                      <span className={`status-badge ${row.status === "Closed" ? "badge-closed" : "badge-progress"}`}>
                        {row.status === "Closed" ? "✅ Closed" : "🔄 On Progress"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <span className="modal-footer-info">Showing {data.rows.length} record{data.rows.length !== 1 ? "s" : ""}</span>
          <button className="btn-modal-close" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
