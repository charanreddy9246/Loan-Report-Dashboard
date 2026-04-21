const fmt = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export function ComparisonTable({ data, onCellClick }) {
  const { states, months, grandTotals } = data;

  return (
    <div className="table-container">
      <div className="table-header-bar">
        <h3 className="table-title">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ marginRight: 8, verticalAlign: "middle" }}>
            <rect x="1" y="1" width="16" height="16" rx="3" stroke="#6366f1" strokeWidth="1.5"/>
            <path d="M1 6h16M6 1v16" stroke="#6366f1" strokeWidth="1.5"/>
          </svg>
          Month × State Loan Comparison
        </h3>
        <span className="table-badge">{months.length} Month{months.length !== 1 ? "s" : ""}</span>
      </div>

      <div className="table-scroll">
        <table className="comparison-table">
          <thead>
            <tr>
              <th className="th-state" rowSpan={2}>State / Metric</th>
              {months.map((m) => (
                <th key={m.sort_key || m.month} colSpan={states.length} className="th-month">
                  {m.month.slice(0, 3)}
                </th>
              ))}
              <th colSpan={states.length} className="th-grand">Grand Total</th>
            </tr>
            <tr>
              {months.map((m) => (
                <>
                  {states.map((st, index) => (
                    <th key={m.month + st} className={`th-sub ${index % 2 === 0 ? "th-ap" : "th-tn"}${index === states.length - 1 ? " month-end" : ""}`}>{st} (₹)</th>
                  ))}
                </>
              ))}
              {states.map((st, index) => (
                <th key={`grand-head-${st}`} className={`th-sub ${index % 2 === 0 ? "th-grand-ap" : "th-grand-tn"}`}>{st} (₹)</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Disbursed Amount Row */}
            <tr className="data-row">
              <td className="td-label">Disbursed Loan Amount</td>
              {months.map((m) => (
                <>
                  {states.map((st, index) => (
                    <td key={m.month + st + "_disbursed"} className={`td-amount${index === states.length - 1 ? " month-end" : ""}`}>
                      <button
                        className={`amount-btn ${index % 2 === 0 ? "ap-btn" : "tn-btn"}`}
                        onClick={() => onCellClick(m.month, st)}
                        title={`View ${st} details for ${m.month}`}
                      >
                        {fmt(m.stateData[st].disbursed)}
                      </button>
                    </td>
                  ))}
                </>
              ))}
              {states.map((st, index) => (
                <td key={`grand-${st}-disbursed`} className="td-amount td-grand">
                  <button
                    className={`amount-btn ${index % 2 === 0 ? "grand-ap-btn" : "grand-tn-btn"}`}
                    onClick={() => onCellClick("ALL", st)}
                    title={`View all ${st} records`}
                  >
                    {fmt(grandTotals[st].disbursed)}
                  </button>
                </td>
              ))}
            </tr>
            
            {/* Sanctioned Amount Row */}
            <tr className="data-row" style={{ borderTop: "1px solid var(--gray-200)" }}>
              <td className="td-label">Sanctioned Loan Amount</td>
              {months.map((m) => (
                <>
                  {states.map((st, index) => (
                    <td key={m.month + st + "_sanctioned"} className={`td-amount${index === states.length - 1 ? " month-end" : ""}`}>
                      <button
                        className={`amount-btn ${index % 2 === 0 ? "ap-btn" : "tn-btn"}`}
                        onClick={() => onCellClick(m.month, st)}
                        title={`View ${st} details for ${m.month}`}
                      >
                        {fmt(m.stateData[st].sanctioned)}
                      </button>
                    </td>
                  ))}
                </>
              ))}
              {states.map((st, index) => (
                <td key={`grand-${st}-sanctioned`} className="td-amount td-grand">
                  <button
                    className={`amount-btn ${index % 2 === 0 ? "grand-ap-btn" : "grand-tn-btn"}`}
                    onClick={() => onCellClick("ALL", st)}
                    title={`View all ${st} records`}
                  >
                    {fmt(grandTotals[st].sanctioned)}
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <p className="table-hint">💡 Click any amount to view full deal details</p>
    </div>
  );
}
