export function DateRangePicker({ min, max, from, to, onChange, onApply, loading }) {
  return (
    <div className="date-picker-bar">
      <div className="date-picker-inner">
        <div className="date-fields">
          <div className="date-field">
            <label className="date-label">From Date</label>
            <input
              type="date"
              min={min}
              max={max}
              value={from}
              onChange={(e) => onChange("from", e.target.value)}
              className="date-input"
            />
          </div>
          <span className="date-arrow">→</span>
          <div className="date-field">
            <label className="date-label">To Date</label>
            <input
              type="date"
              min={min}
              max={max}
              value={to}
              onChange={(e) => onChange("to", e.target.value)}
              className="date-input"
            />
          </div>
        </div>
        <button
          onClick={onApply}
          disabled={loading}
          className="btn-apply"
        >
          {loading ? (
            <>
              <span className="btn-spinner"></span>
              Filtering…
            </>
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M2 4h12M4 8h8M6 12h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
              Apply Filter
            </>
          )}
        </button>
      </div>
      <p className="date-range-hint">
        📅 Available data range: <strong>{min}</strong> → <strong>{max}</strong>
      </p>
    </div>
  );
}
