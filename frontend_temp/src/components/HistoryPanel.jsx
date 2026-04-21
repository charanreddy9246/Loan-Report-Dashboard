import { useEffect, useState } from "react";

/**
 * HistoryPanel
 * Shows all previously processed Excel sessions.
 * Props:
 *   fetchHistory   – async () => Report[]
 *   onLoadSession  – (sessionId) => void
 *   onNewUpload    – () => void   (go back to upload screen)
 */
export function HistoryPanel({ fetchHistory, onLoadSession, onDeleteHistory, onClearAll, onNewUpload }) {
  const [history, setHistory]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [loadingId, setLoadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const refreshHistory = async () => {
    try {
      const data = await fetchHistory();
      setHistory(data || []);
    } catch (_) {}
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchHistory()
      .then((data) => { if (active) setHistory(data || []); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchHistory]);

  const handleLoad = async (item) => {
    setLoadingId(item.session_id);
    await onLoadSession(item.session_id);
    setLoadingId(null);
  };

  const handleDelete = async (e, sid) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this report?")) return;
    
    setDeletingId(sid);
    const ok = await onDeleteHistory(sid);
    if (ok) {
      await refreshHistory();
    } else {
      alert("Failed to delete history record.");
    }
    setDeletingId(null);
  };

  const handleClearAll = async () => {
    if (history.length === 0) return;
    if (!window.confirm("⚠️ DANGER: This will permanently delete ALL historical records and files. Are you absolutely sure?")) return;
    
    setLoading(true);
    const ok = await onClearAll();
    if (ok) {
      setHistory([]);
    } else {
      alert("Failed to clear history.");
    }
    setLoading(false);
  };

  /** Format bytes readably */
  const fmt = (n) => {
    if (!n) return "–";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
  };

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins < 1)   return "just now";
    if (mins < 60)  return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="history-panel">
      {/* ── Header ─────────────────────────────────── */}
      <div className="history-panel-header">
        <div className="history-panel-header-left">
          <div className="history-panel-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="10" r="8" stroke="#6366f1" strokeWidth="1.8"/>
              <path d="M10 6v4.5l3 1.8" stroke="#6366f1" strokeWidth="1.8"
                    strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div>
            <h2 className="history-panel-title">Recent History</h2>
            <p className="history-panel-sub">
              Click any report to reload it instantly — no re-upload needed
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          {history.length > 0 && (
            <button className="btn-clear-history" onClick={handleClearAll} disabled={loading}>
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" style={{ marginRight: "4px" }}>
                <path d="M2.5 4h11M5.5 4V2.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V4M12.5 4l-.5 10a1.5 1.5 0 0 1-1.5 1.5H5.5a1.5 1.5 0 0 1-1.5-1.5L3.5 4M6.5 7.5v5M9.5 7.5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Clear All
            </button>
          )}
          <button className="btn-new-upload" onClick={onNewUpload}>
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
            <path d="M7.5 2v8M4 5.5l3.5-3.5L11 5.5" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 13h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
          New Upload
        </button>
      </div>
    </div>

      {/* ── Body ───────────────────────────────────── */}
      {loading ? (
        <div className="history-loading">
          <div className="spinner large"></div>
          <p>Loading history…</p>
        </div>
      ) : history.length === 0 ? (
        <div className="history-empty">
          <span className="history-empty-icon">📂</span>
          <h3>No history yet</h3>
          <p>Upload an Excel report to get started. It will appear here for easy access later.</p>
          <button className="btn-browse" onClick={onNewUpload} style={{ marginTop: 8 }}>
            Upload your first file
          </button>
        </div>
      ) : (
        <>
          <p className="history-count">{history.length} report{history.length !== 1 ? "s" : ""} in history</p>
          <div className="history-grid">
            {history.map((item, idx) => (
              <div
                key={item.session_id || item.id || idx}
                className={`history-card ${loadingId === item.session_id ? "history-card--loading" : ""} ${deletingId === item.session_id ? "history-card--deleting" : ""}`}
                onClick={() => !loadingId && !deletingId && handleLoad(item)}
              >
                {/* File icon area */}
                <div className="hcard-icon-wrap">
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                    <rect x="3" y="1" width="13" height="17" rx="2"
                          fill="#eef2ff" stroke="#818cf8" strokeWidth="1.4"/>
                    <path d="M13 1v5h5" stroke="#818cf8" strokeWidth="1.4"
                          strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M7 10h8M7 13h5" stroke="#818cf8" strokeWidth="1.4"
                          strokeLinecap="round"/>
                  </svg>
                </div>

                {/* Content */}
                <div className="hcard-body">
                  <div className="hcard-top">
                    <span className="hcard-filename" title={item.filename}>
                      {item.filename || "Unnamed report"}
                    </span>
                    {loadingId === item.session_id && (
                      <span className="hcard-loading-badge">Loading…</span>
                    )}
                    {deletingId === item.session_id && (
                      <span className="hcard-deleting-badge">Deleting…</span>
                    )}
                  </div>
                  <div className="hcard-meta">
                    <span className="hcard-metaitem">
                      🕐 {timeAgo(item.created_at)}
                    </span>
                    <span className="hcard-dot">·</span>
                    <span className="hcard-metaitem">
                      📅 {new Date(item.created_at).toLocaleDateString("en-IN", {
                        day: "numeric", month: "short", year: "numeric",
                      })}
                    </span>
                    {item.file_size && (
                      <>
                        <span className="hcard-dot">·</span>
                        <span className="hcard-metaitem">📦 {fmt(item.file_size)}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Actions area */}
                <div className="hcard-actions-wrap">
                  {/* Delete button (Trash icon) */}
                  <button 
                    className="hcard-btn-delete" 
                    onClick={(e) => handleDelete(e, item.session_id)}
                    title="Delete this history record"
                    disabled={deletingId || loadingId}
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M2.5 4h11M5.5 4V2.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V4M12.5 4l-.5 10a1.5 1.5 0 0 1-1.5 1.5H5.5a1.5 1.5 0 0 1-1.5-1.5L3.5 4M6.5 7.5v5M9.5 7.5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>

                  {/* Load/Play button (Arrow icon) */}
                  <div className="hcard-action">
                    {loadingId === item.session_id ? (
                      <div className="spinner" style={{ width: 18, height: 18 }}></div>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path d="M3 8h10M9 4l4 4-4 4" stroke="#6366f1"
                              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
