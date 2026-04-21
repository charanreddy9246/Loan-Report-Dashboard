import { useRef, useState, useEffect } from "react";

export function UploadPanel({ onUpload, loading, fetchHistory, onDeleteHistory, onSelectHistory }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistoryData = () => {
    if (fetchHistory) {
      fetchHistory().then(setHistory);
    }
  };

  useEffect(() => {
    loadHistoryData();
  }, [fetchHistory]);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.name.endsWith(".xlsx")) {
      alert("Only .xlsx files are supported.");
      return;
    }
    setFileName(file.name);
    onUpload(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    handleFile(file);
  };

  const handleDelete = async (e, sid) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this report?")) return;
    const ok = await onDeleteHistory(sid);
    if (ok) {
      loadHistoryData();
    } else {
      alert("Failed to delete history item.");
    }
  };

  return (
    <div className="upload-wrapper">
      <div className="upload-hero">
        <div className="upload-icon-wrap">
          <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
            <circle cx="26" cy="26" r="26" fill="rgba(99,102,241,0.12)" />
            <path d="M26 14v14M19 21l7-7 7 7" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M14 36h24" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round"/>
          </svg>
        </div>
        <h2 className="upload-title">Upload Your Loan Excel Report</h2>
        <p className="upload-subtitle">Drag & drop your <strong>.xlsx</strong> file or click to browse</p>
      </div>

      <div
        className={`drop-zone ${dragging ? "dragging" : ""} ${loading ? "loading" : ""}`}
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onClick={() => !loading && inputRef.current?.click()}
      >
        {loading ? (
          <div className="upload-loading">
            <div className="spinner"></div>
            <p>Processing <strong>{fileName}</strong>…</p>
          </div>
        ) : fileName ? (
          <div className="file-selected">
            <span className="file-icon">📄</span>
            <span className="file-name">{fileName}</span>
            <span className="file-ready">Uploading…</span>
          </div>
        ) : (
          <div className="drop-content">
            <div className="drop-emoji">📂</div>
            <p className="drop-main">Drag & drop your Excel file here</p>
            <p className="drop-or">— or —</p>
            <button className="btn-browse" type="button" onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}>
              Browse File
            </button>
            <p className="drop-hint">Supported format: .xlsx only</p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          className="hidden-input"
          onChange={(e) => handleFile(e.target.files[0])}
        />
      </div>

      <div className="upload-info-cards">
        {[
          { icon: "📊", title: "Excel Format", desc: "Row 7 must contain column headers" },
          { icon: "🗺️", title: "All States Analysis", desc: "Analysis of Sanction & Disbursement amounts across all regions" },
          { icon: "🔒", title: "Session Only", desc: "Data is not stored permanently" },
        ].map(({ icon, title, desc }) => (
          <div key={title} className="info-card">
            <span className="info-icon">{icon}</span>
            <div>
              <p className="info-title">{title}</p>
              <p className="info-desc">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      {history.length > 0 && (
        <div className="recent-reports">
          <h3 style={{marginTop: "30px", marginBottom: "15px", color: "var(--gray-600)", fontSize: "14px", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: "700"}}>Recent Reports</h3>
          <div className="history-grid" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px"}}>
            {history.map(item => (
              <div 
                key={item.id} 
                className="history-card" 
                onClick={() => onSelectHistory(item.session_id)}
                style={{background: "white", padding: "16px", borderRadius: "10px", border: "1px solid var(--gray-200)", cursor: "pointer", transition: "all 0.2s", position: "relative"}}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "var(--indigo-400)";
                  e.currentTarget.querySelector('.card-delete-btn').style.opacity = "1";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "var(--gray-200)";
                  e.currentTarget.querySelector('.card-delete-btn').style.opacity = "0";
                }}
              >
                <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
                  <span style={{background: "var(--indigo-50)", padding: "10px", borderRadius: "8px", color: "var(--indigo-600)"}}>📊</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{fontWeight: "600", color: "var(--gray-800)", fontSize: "13px", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{item.filename}</p>
                    <p style={{fontSize: "11px", color: "var(--gray-500)", margin: "4px 0 0 0"}}>{new Date(item.created_at).toLocaleString()}</p>
                  </div>
                </div>

                {/* Inline Delete Button for UploadPanel grid */}
                <button 
                  className="card-delete-btn"
                  onClick={(e) => handleDelete(e, item.session_id)}
                  style={{
                    position: "absolute",
                    top: "8px",
                    right: "8px",
                    background: "var(--red-50)",
                    color: "var(--red-600)",
                    border: "none",
                    borderRadius: "4px",
                    padding: "4px",
                    cursor: "pointer",
                    opacity: "0",
                    transition: "opacity 0.2s",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                  title="Delete history"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M2.5 4h11M5.5 4V2.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V4M12.5 4l-.5 10a1.5 1.5 0 0 1-1.5 1.5H5.5a1.5 1.5 0 0 1-1.5-1.5L3.5 4M6.5 7.5v5M9.5 7.5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
