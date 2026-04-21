import { useState } from "react";
import { UploadPanel }   from "./components/UploadPanel";
import { HistoryPanel }  from "./components/HistoryPanel";
import { DateRangePicker } from "./components/DateRangePicker";
import { ComparisonTable } from "./components/ComparisonTable";
import { DetailModal }   from "./components/DetailModal";
import { useReportData } from "./hooks/useReportData";

// views: "upload" | "history" | "dashboard"

export default function App() {
  const {
    sessionId,
    dateRange,
    setDateRange,
    comparison,
    loading,
    error,
    uploadFile,
    fetchReport,
    fetchDetail,
    loadSession,
    fetchHistory,
    deleteHistory,
    clearAllHistory,
    reset,
  } = useReportData();

  const [view, setView]           = useState("upload"); // current sidebar view
  const [modal, setModal]         = useState({ open: false, data: null, month: "", state: "" });
  const [modalLoading, setModalLoading] = useState(false);

  // ── Handlers ──────────────────────────────────────────────────
  const handleUpload = async (file) => {
    try {
      const { sessionId: sid, minDate, maxDate } = await uploadFile(file);
      await fetchReport(sid, minDate, maxDate);
      setView("dashboard");
    } catch (_) {}
  };

  const handleApplyFilter = () => {
    if (sessionId) fetchReport(sessionId, dateRange.from, dateRange.to);
  };

  const handleCellClick = async (month, state) => {
    setModalLoading(true);
    setModal({ open: true, data: null, month, state });
    try {
      const data = await fetchDetail(month, state);
      setModal({ open: true, data, month, state });
    } catch (err) {
      alert(err.message);
      setModal({ open: false, data: null, month: "", state: "" });
    }
    setModalLoading(false);
  };

  const handleModalClose = () => setModal({ open: false, data: null, month: "", state: "" });

  /** Load a session from history and jump to dashboard */
  const handleLoadSession = async (sid) => {
    await loadSession(sid);
    setView("dashboard");
  };

  /** Full reset — go back to upload screen */
  const handleReset = () => {
    reset();
    setView("upload");
  };

  // ── Derived page labels ────────────────────────────────────────
  const pageTitle = view === "history"
    ? "Recent History"
    : sessionId
      ? "Loan Report Dashboard"
      : "Get Started";

  const pageSub = view === "history"
    ? "Reload any previous session without re-uploading"
    : sessionId
      ? "Filter by date range and explore Sanctioned vs Disbursed amounts"
      : "Upload an Excel report to begin analysis";

  return (
    <div className="app-root">
      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="8" fill="#6366f1"/>
            <path d="M8 22l6-8 5 6 3-4 2 2" stroke="white" strokeWidth="2.2"
                  strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span className="sidebar-logo-text">LoanDash</span>
        </div>

        <nav className="sidebar-nav">
          {/* Dashboard */}
          <a
            href="#"
            className={`sidebar-link ${view === "dashboard" ? "active" : ""}`}
            onClick={(e) => { e.preventDefault(); if (sessionId) setView("dashboard"); }}
            title={sessionId ? "Go to dashboard" : "Upload a file first"}
            style={{ opacity: sessionId ? 1 : 0.45, cursor: sessionId ? "pointer" : "default" }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <rect x="1" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity=".7"/>
              <rect x="11" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity=".7"/>
              <rect x="1" y="11" width="6" height="6" rx="1.5" fill="currentColor" opacity=".7"/>
              <rect x="11" y="11" width="6" height="6" rx="1.5" fill="currentColor" opacity=".7"/>
            </svg>
            Dashboard
          </a>

          {/* Upload */}
          <a
            href="#"
            className={`sidebar-link ${view === "upload" ? "active" : ""}`}
            onClick={(e) => { e.preventDefault(); handleReset(); }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M9 2v9M6 5l3-3 3 3" stroke="currentColor" strokeWidth="1.7"
                    strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 15h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/>
            </svg>
            Upload
          </a>

          {/* History */}
          <a
            href="#"
            className={`sidebar-link ${view === "history" ? "active" : ""}`}
            onClick={(e) => { e.preventDefault(); setView("history"); }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5"/>
              <path d="M9 5v4l2.5 2.5" stroke="currentColor" strokeWidth="1.5"
                    strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Recent History
          </a>
        </nav>

        <div className="sidebar-footer">
          <p className="sidebar-footer-brand">Capitabel Solutions</p>
          <p className="sidebar-footer-version">v1.0.0</p>
        </div>
      </aside>

      {/* ── Main Content ─────────────────────────────────────── */}
      <main className="main-content">
        {/* Top Bar */}
        <header className="topbar">
          <div className="topbar-left">
            <h1 className="topbar-title">{pageTitle}</h1>
            <p className="topbar-sub">{pageSub}</p>
          </div>
          {view === "dashboard" && sessionId && (
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn-reset" onClick={() => setView("history")} title="View history">
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                  <circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" strokeWidth="1.6"/>
                  <path d="M7.5 4.5V8l2 1.5" stroke="currentColor" strokeWidth="1.6"
                        strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                History
              </button>
              <button className="btn-reset" onClick={handleReset} title="Upload a new file">
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                  <path d="M2 7.5A5.5 5.5 0 1 1 7.5 13" stroke="currentColor"
                        strokeWidth="1.8" strokeLinecap="round"/>
                  <path d="M2 4v3.5h3.5" stroke="currentColor"
                        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                New Upload
              </button>
            </div>
          )}
        </header>

        {/* Error Banner */}
        {error && (
          <div className="error-banner">
            <span>⚠️</span>
            <span>{error}</span>
            <button className="error-dismiss" onClick={() => {}}>✕</button>
          </div>
        )}

        {/* Page Body */}
        <div className="page-body">
          {/* ── History View ── */}
          {view === "history" && (
            <HistoryPanel
              fetchHistory={fetchHistory}
              onLoadSession={handleLoadSession}
              onDeleteHistory={deleteHistory}
              onClearAll={clearAllHistory}
              onNewUpload={handleReset}
            />
          )}

          {/* ── Upload View ── */}
          {view === "upload" && (
            <UploadPanel
              onUpload={handleUpload}
              loading={loading}
              fetchHistory={fetchHistory}
              onDeleteHistory={deleteHistory}
              onSelectHistory={handleLoadSession}
            />
          )}

          {/* ── Dashboard View ── */}
          {view === "dashboard" && (
            <div className="dashboard-layout">
              <DateRangePicker
                {...dateRange}
                onChange={(key, val) => setDateRange((d) => ({ ...d, [key]: val }))}
                onApply={handleApplyFilter}
                loading={loading}
              />

              {loading && (
                <div className="loading-bar-wrap">
                  <div className="loading-bar"></div>
                  <p className="loading-text">Loading report data…</p>
                </div>
              )}

              {!loading && comparison && (
                <ComparisonTable data={comparison} onCellClick={handleCellClick} />
              )}

              {!loading && comparison && comparison.months.length === 0 && (
                <div className="no-data-card">
                  <span style={{ fontSize: 48 }}>📭</span>
                  <h3>No data in selected range</h3>
                  <p>Try adjusting the date range and applying the filter again.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Detail Modal */}
      {modal.open && (
        <DetailModal
          data={modalLoading ? null : modal.data}
          month={modal.month}
          state={modal.state}
          onClose={handleModalClose}
        />
      )}

      {/* Modal loading overlay */}
      {modalLoading && (
        <div className="modal-overlay">
          <div className="modal-loading-box">
            <div className="spinner large"></div>
            <p>Loading deal records…</p>
          </div>
        </div>
      )}
    </div>
  );
}
