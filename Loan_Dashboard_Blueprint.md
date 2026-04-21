# 📋 Loan Report Dashboard — Full Project Blueprint

> **Project:** Interactive Loan Deal Report Dashboard  
> **Stack:** React (Frontend) + Python FastAPI (Backend)  
> **Purpose:** Upload Excel deal data → filter by date range → view month-wise AP vs TN disbursed loan comparison with drilldown modals

---

## 🧠 Project Idea Overview

Build a **web application** where a user can:

1. **Upload** an Excel file (`.xlsx`) containing loan deal records
2. **Select a date range** (From Date → To Date) to filter the data
3. **View a comparison table** showing Disbursed Loan Amount split by month × state (AP / TN)
4. **Click any amount** in the table → opens a **modal popup** showing the full detail table for that month + state
5. **Grand Total column** clickable → shows all records for that state across all months

---

## 🗂️ Project Folder Structure

```
loan-dashboard/
├── backend/
│   ├── main.py              ← FastAPI app (upload + process Excel)
│   ├── processor.py         ← Pandas logic: parse, filter, aggregate
│   ├── requirements.txt
│   └── uploads/             ← Temp storage for uploaded files
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── UploadPanel.jsx       ← Drag & drop file upload
│   │   │   ├── DateRangePicker.jsx   ← From / To date filter
│   │   │   ├── ComparisonTable.jsx   ← Main month × state table
│   │   │   ├── DetailModal.jsx       ← Popup with deal rows
│   │   │   └── SummaryCards.jsx      ← Total records, TN, AP counts
│   │   ├── hooks/
│   │   │   └── useReportData.js      ← API call + state management
│   │   └── styles/
│   │       └── globals.css
│   ├── package.json
│   └── vite.config.js
│
└── README.md
```

---

## ⚙️ Backend — Python (FastAPI + Pandas)

### `requirements.txt`
```
fastapi
uvicorn
pandas
openpyxl
python-multipart
```

### `processor.py` — Core Logic
```python
import pandas as pd

HEADER_ROW = 6  # Row index where actual column headers are in the Excel

def parse_excel(filepath: str) -> pd.DataFrame:
    df = pd.read_excel(filepath, header=HEADER_ROW)
    df = df[df["Deal Name"].notna()]
    df = df[df["Deal Name"].str.strip() != ""]
    df["Date"] = pd.to_datetime(df["Date"], errors="coerce")
    df = df[df["Date"].notna()]
    df["Month"] = df["Date"].dt.strftime("%B").str.upper()
    df["MonthNum"] = df["Date"].dt.month
    df["Year"] = df["Date"].dt.year
    df["Deal Name"] = df["Deal Name"].str.strip()
    df["Location"] = df["Location"].str.strip()
    df["Employee Name"] = df["Employee Name"].str.strip()
    df = df.rename(columns={
        "Disbursed Loan Amount (Record Currency)": "DisbursedAmount"
    })
    return df


def filter_by_date(df: pd.DataFrame, from_date: str, to_date: str) -> pd.DataFrame:
    start = pd.to_datetime(from_date)
    end = pd.to_datetime(to_date)
    return df[(df["Date"] >= start) & (df["Date"] <= end)]


def build_comparison(df: pd.DataFrame) -> dict:
    # Pivot: months as rows, AP/TN as columns
    pivot = (
        df.groupby(["Month", "MonthNum", "Location"])["DisbursedAmount"]
        .sum()
        .reset_index()
        .pivot_table(index=["Month", "MonthNum"], columns="Location", values="DisbursedAmount", fill_value=0)
        .reset_index()
        .sort_values("MonthNum")
    )

    months = []
    for _, row in pivot.iterrows():
        months.append({
            "month": row["Month"],
            "monthNum": int(row["MonthNum"]),
            "AP": int(row.get("AP", 0)),
            "TN": int(row.get("TN", 0)),
        })

    return {
        "months": months,
        "grandAP": int(pivot.get("AP", pd.Series([0])).sum()),
        "grandTN": int(pivot.get("TN", pd.Series([0])).sum()),
    }


def build_detail(df: pd.DataFrame, month: str, state: str) -> dict:
    filtered = df[(df["Month"] == month) & (df["Location"] == state)].copy()
    rows = []
    for _, row in filtered.iterrows():
        amt = row["DisbursedAmount"]
        rows.append({
            "date": row["Date"].strftime("%d-%m-%Y"),
            "deal": row["Deal Name"],
            "amount": int(amt) if pd.notna(amt) else 0,
            "employee": row["Employee Name"],
            "status": row["Status"] if pd.notna(row["Status"]) else "N/A",
        })
    total = int(filtered["DisbursedAmount"].sum())
    return {
        "rows": rows,
        "total": total,
        "count": len(rows),
        "closed": len(filtered[filtered["Status"] == "Closed"]),
        "onProgress": len(filtered[filtered["Status"] == "On Progress"]),
    }
```

### `main.py` — FastAPI Endpoints
```python
from fastapi import FastAPI, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware
from processor import parse_excel, filter_by_date, build_comparison, build_detail
import shutil, os, uuid

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Change to your frontend URL in production
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory store per session (use Redis/DB for production)
SESSION_DATA = {}

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    session_id = str(uuid.uuid4())
    path = f"uploads/{session_id}.xlsx"
    os.makedirs("uploads", exist_ok=True)
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    df = parse_excel(path)
    SESSION_DATA[session_id] = df
    min_date = df["Date"].min().strftime("%Y-%m-%d")
    max_date = df["Date"].max().strftime("%Y-%m-%d")
    return {"sessionId": session_id, "minDate": min_date, "maxDate": max_date}


@app.get("/report/{session_id}")
def get_report(
    session_id: str,
    from_date: str = Query(...),
    to_date: str = Query(...)
):
    df = SESSION_DATA.get(session_id)
    if df is None:
        return {"error": "Session not found. Please re-upload."}
    filtered = filter_by_date(df, from_date, to_date)
    comparison = build_comparison(filtered)
    return comparison


@app.get("/detail/{session_id}")
def get_detail(
    session_id: str,
    month: str = Query(...),
    state: str = Query(...),
    from_date: str = Query(...),
    to_date: str = Query(...)
):
    df = SESSION_DATA.get(session_id)
    if df is None:
        return {"error": "Session not found."}
    filtered = filter_by_date(df, from_date, to_date)
    return build_detail(filtered, month.upper(), state.upper())
```

### Run Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

---

## 🎨 Frontend — React (Vite + Tailwind CSS)

### Install
```bash
npm create vite@latest frontend -- --template react
cd frontend
npm install
npm install tailwindcss axios date-fns
npx tailwindcss init
```

### `useReportData.js` — API Hook
```javascript
import { useState } from "react";
import axios from "axios";

const BASE = "http://localhost:8000";

export function useReportData() {
  const [sessionId, setSessionId] = useState(null);
  const [dateRange, setDateRange] = useState({ min: "", max: "", from: "", to: "" });
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(false);

  const uploadFile = async (file) => {
    setLoading(true);
    const form = new FormData();
    form.append("file", file);
    const res = await axios.post(`${BASE}/upload`, form);
    const { sessionId, minDate, maxDate } = res.data;
    setSessionId(sessionId);
    setDateRange({ min: minDate, max: maxDate, from: minDate, to: maxDate });
    setLoading(false);
    return { sessionId, minDate, maxDate };
  };

  const fetchReport = async (sid, from, to) => {
    setLoading(true);
    const res = await axios.get(`${BASE}/report/${sid}`, {
      params: { from_date: from, to_date: to },
    });
    setComparison(res.data);
    setLoading(false);
  };

  const fetchDetail = async (month, state) => {
    const res = await axios.get(`${BASE}/detail/${sessionId}`, {
      params: { month, state, from_date: dateRange.from, to_date: dateRange.to },
    });
    return res.data;
  };

  return { sessionId, dateRange, setDateRange, comparison, loading, uploadFile, fetchReport, fetchDetail };
}
```

### `UploadPanel.jsx`
```jsx
export function UploadPanel({ onUpload }) {
  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) onUpload(file);
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      className="border-2 border-dashed border-blue-400 rounded-xl p-12 text-center cursor-pointer hover:bg-blue-50 transition"
    >
      <p className="text-2xl mb-2">📂</p>
      <p className="text-gray-600 font-medium">Drag & drop your Excel file here</p>
      <p className="text-sm text-gray-400 mt-1">or</p>
      <label className="mt-3 inline-block bg-blue-600 text-white px-5 py-2 rounded-lg cursor-pointer hover:bg-blue-700 transition">
        Browse File
        <input type="file" accept=".xlsx" className="hidden"
          onChange={(e) => onUpload(e.target.files[0])} />
      </label>
      <p className="text-xs text-gray-400 mt-3">Supported: .xlsx files only</p>
    </div>
  );
}
```

### `DateRangePicker.jsx`
```jsx
export function DateRangePicker({ min, max, from, to, onChange, onApply }) {
  return (
    <div className="flex items-center gap-4 bg-white rounded-xl shadow px-6 py-4">
      <div className="flex flex-col">
        <label className="text-xs text-gray-500 mb-1">From Date</label>
        <input type="date" min={min} max={max} value={from}
          onChange={(e) => onChange("from", e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm" />
      </div>
      <div className="text-gray-400 mt-4">→</div>
      <div className="flex flex-col">
        <label className="text-xs text-gray-500 mb-1">To Date</label>
        <input type="date" min={min} max={max} value={to}
          onChange={(e) => onChange("to", e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm" />
      </div>
      <button onClick={onApply}
        className="mt-4 bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-blue-800 transition">
        Apply Filter
      </button>
    </div>
  );
}
```

### `SummaryCards.jsx`
```jsx
export function SummaryCards({ months, grandAP, grandTN }) {
  const totalRecords = months.reduce((s, m) => s + (m.AP_count || 0) + (m.TN_count || 0), 0);
  const fmt = (n) => `₹${n.toLocaleString("en-IN")}`;
  return (
    <div className="grid grid-cols-3 gap-4">
      {[
        { label: "Grand Total Disbursed (AP)", value: fmt(grandAP), color: "orange" },
        { label: "Grand Total Disbursed (TN)", value: fmt(grandTN), color: "blue" },
        { label: "Combined Total", value: fmt(grandAP + grandTN), color: "indigo" },
      ].map(({ label, value, color }) => (
        <div key={label} className={`bg-${color}-50 border border-${color}-200 rounded-xl p-5`}>
          <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">{label}</p>
          <p className={`text-xl font-bold text-${color}-700`}>{value}</p>
        </div>
      ))}
    </div>
  );
}
```

### `ComparisonTable.jsx`
```jsx
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export function ComparisonTable({ data, onCellClick }) {
  const { months, grandAP, grandTN } = data;
  return (
    <div className="overflow-x-auto rounded-xl shadow">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="bg-gray-100 px-4 py-3 text-left" rowSpan={2}>State</th>
            {months.map((m) => (
              <th key={m.month} colSpan={2}
                className="bg-indigo-800 text-white px-4 py-3 text-center font-bold">
                {m.month.slice(0,3).toUpperCase()}
              </th>
            ))}
            <th colSpan={2} className="bg-indigo-900 text-white px-4 py-3 text-center">
              Grand Total
            </th>
          </tr>
          <tr>
            {months.map((m) => (
              <>
                <th key={m.month+"AP"} className="bg-indigo-100 text-indigo-700 px-3 py-2 text-xs">AP (₹)</th>
                <th key={m.month+"TN"} className="bg-indigo-100 text-indigo-700 px-3 py-2 text-xs">TN (₹)</th>
              </>
            ))}
            <th className="bg-indigo-200 text-indigo-800 px-3 py-2 text-xs">AP (₹)</th>
            <th className="bg-indigo-200 text-indigo-800 px-3 py-2 text-xs">TN (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr className="bg-white hover:bg-indigo-50 transition">
            <td className="px-4 py-3 font-semibold text-gray-700 bg-gray-50">
              Disbursed Loan Amount
            </td>
            {months.map((m) => (
              <>
                <td key={m.month+"AP"} className="px-3 py-3 text-center">
                  <button onClick={() => onCellClick(m.month, "AP")}
                    className="text-orange-600 font-semibold underline hover:text-orange-800 transition">
                    {fmt(m.AP)}
                  </button>
                </td>
                <td key={m.month+"TN"} className="px-3 py-3 text-center">
                  <button onClick={() => onCellClick(m.month, "TN")}
                    className="text-blue-600 font-semibold underline hover:text-blue-800 transition">
                    {fmt(m.TN)}
                  </button>
                </td>
              </>
            ))}
            <td className="px-3 py-3 text-center font-bold text-orange-700 bg-orange-50">
              <button onClick={() => onCellClick("ALL", "AP")}>{fmt(grandAP)}</button>
            </td>
            <td className="px-3 py-3 text-center font-bold text-blue-700 bg-blue-50">
              <button onClick={() => onCellClick("ALL", "TN")}>{fmt(grandTN)}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
```

### `DetailModal.jsx`
```jsx
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export function DetailModal({ data, month, state, onClose }) {
  if (!data) return null;
  const isAP = state === "AP";
  const headerColor = isAP ? "bg-orange-500" : "bg-blue-700";
  const fullName = isAP ? "🟠 Andhra Pradesh (AP)" : "🔵 Tamil Nadu (TN)";

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className={`${headerColor} text-white px-6 py-4 flex justify-between items-center rounded-t-2xl`}>
          <div>
            <h3 className="text-lg font-bold">{fullName}</h3>
            <p className="text-sm opacity-80">{month === "ALL" ? "All Months" : `${month} 2025`}</p>
          </div>
          <button onClick={onClose}
            className="bg-white/20 hover:bg-white/40 rounded-full w-8 h-8 flex items-center justify-center font-bold transition">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto flex-1">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                {["#","Date","Deal Person","Disbursed Loan Amount (₹)","Employee Name","Status"]
                  .map(h => <th key={h} className="px-4 py-3 text-left text-xs uppercase text-gray-500 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, i) => (
                <tr key={i} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-400">{i + 1}</td>
                  <td className="px-4 py-3">{row.date}</td>
                  <td className="px-4 py-3 font-medium">{row.deal}</td>
                  <td className="px-4 py-3 font-semibold text-indigo-700">{fmt(row.amount)}</td>
                  <td className="px-4 py-3">{row.employee}</td>
                  <td className="px-4 py-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      row.status === "Closed" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                    }`}>{row.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex gap-6 px-6 py-4 bg-gray-50 rounded-b-2xl text-sm border-t flex-wrap">
          <span>📦 Records: <b>{data.count}</b></span>
          <span>✅ Closed: <b>{data.closed}</b></span>
          <span>🔄 On Progress: <b>{data.onProgress}</b></span>
          <span>💰 Total: <b className="text-indigo-700">{fmt(data.total)}</b></span>
        </div>
      </div>
    </div>
  );
}
```

### `App.jsx` — Main App
```jsx
import { useState } from "react";
import { UploadPanel } from "./components/UploadPanel";
import { DateRangePicker } from "./components/DateRangePicker";
import { SummaryCards } from "./components/SummaryCards";
import { ComparisonTable } from "./components/ComparisonTable";
import { DetailModal } from "./components/DetailModal";
import { useReportData } from "./hooks/useReportData";

export default function App() {
  const { sessionId, dateRange, setDateRange, comparison, loading, uploadFile, fetchReport, fetchDetail } = useReportData();
  const [modal, setModal] = useState({ open: false, data: null, month: "", state: "" });

  const handleUpload = async (file) => {
    const { sessionId, minDate, maxDate } = await uploadFile(file);
    await fetchReport(sessionId, minDate, maxDate);
  };

  const handleApplyFilter = () => {
    fetchReport(sessionId, dateRange.from, dateRange.to);
  };

  const handleCellClick = async (month, state) => {
    const data = await fetchDetail(month, state);
    setModal({ open: true, data, month, state });
  };

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-indigo-900 text-white rounded-2xl p-8">
          <h1 className="text-3xl font-bold">📊 Loan Deal Report Dashboard</h1>
          <p className="text-indigo-300 mt-1">Upload Excel → Filter by date → Explore AP vs TN disbursements</p>
        </div>

        {!sessionId ? (
          <UploadPanel onUpload={handleUpload} />
        ) : (
          <>
            <DateRangePicker
              {...dateRange}
              onChange={(key, val) => setDateRange(d => ({ ...d, [key]: val }))}
              onApply={handleApplyFilter}
            />
            {loading && <p className="text-center text-gray-500 animate-pulse">Loading...</p>}
            {comparison && (
              <>
                <SummaryCards {...comparison} />
                <ComparisonTable data={comparison} onCellClick={handleCellClick} />
              </>
            )}
          </>
        )}

        {modal.open && (
          <DetailModal
            data={modal.data}
            month={modal.month}
            state={modal.state}
            onClose={() => setModal({ open: false })}
          />
        )}
      </div>
    </div>
  );
}
```

---

## 🔁 Full User Flow

```
User opens app
     ↓
[Upload Panel] — drag/drop or browse .xlsx
     ↓
Backend parses Excel → returns sessionId + date range
     ↓
[Date Range Picker] shown with min/max auto-filled
     ↓
[Summary Cards] + [Comparison Table] rendered
     ↓
User picks different date range → clicks Apply Filter
     ↓
Table re-fetches filtered data and updates
     ↓
User clicks a ₹ amount in table
     ↓
[Detail Modal] opens with full deal rows for that month + state
     ↓
User clicks Grand Total → sees all months combined
```

---

## 📐 UI Screen Breakdown

### Screen 1 — Upload
```
┌─────────────────────────────────────────────────────┐
│  📊 Loan Deal Report Dashboard                      │
│  Upload Excel → Filter by date → Explore data       │
├─────────────────────────────────────────────────────┤
│                                                     │
│         📂  Drag & drop your Excel file here        │
│              ──────────────────────                 │
│                  [ Browse File ]                    │
│              Supported: .xlsx only                  │
│                                                     │
└─────────────────────────────────────────────────────┘
```

### Screen 2 — Dashboard (after upload)
```
┌─────────────────────────────────────────────────────┐
│  📊 Loan Deal Report Dashboard                      │
├─────────────────────────────────────────────────────┤
│  From: [2025-01-01]  →  To: [2025-04-30]  [Apply]  │
├──────────────────┬──────────────────┬───────────────┤
│ AP Total         │ TN Total         │ Combined      │
│ ₹6,398,866,006  │ ₹15,380,476,649 │ ₹21,779,...   │
├─────────────────────────────────────────────────────┤
│ Comparison Table                                    │
│         Jan          Feb          Mar     Grand Total│
│       AP    TN    AP    TN    AP    TN    AP    TN  │
│ Amt  [₹X] [₹X]  [₹X] [₹X]  [₹X] [₹X]  [₹X] [₹X] │
│       ↑ clickable hyperlinks                        │
└─────────────────────────────────────────────────────┘
```

### Screen 3 — Detail Modal (on click)
```
┌─────────────────────────────────────────────────────┐
│ 🟠 Andhra Pradesh (AP)        January 2025      [✕] │
├────┬────────────┬──────────┬──────────────┬─────────┤
│ #  │ Date       │ Deal     │ Disbursed    │ Status  │
├────┼────────────┼──────────┼──────────────┼─────────┤
│ 1  │ 25-01-2025 │ Naras    │ ₹8,003,000   │ 🟡 Prog │
│ 2  │ 29-01-2025 │ Praveen  │ ₹300,960,000 │ 🟢 Closed│
│ 3  │ 31-01-2025 │ Yank     │ ₹5,542,358   │ 🟢 Closed│
├────┴────────────┴──────────┴──────────────┴─────────┤
│ 📦 Records: 3  ✅ Closed: 2  🔄 Progress: 1         │
│ 💰 Total Disbursed: ₹314,505,358                    │
└─────────────────────────────────────────────────────┘
```

---

## 🚀 Running the Full App

```bash
# Terminal 1 — Backend
cd backend
uvicorn main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm run dev
# Open: http://localhost:5173
```

---

## ✅ Key Features Checklist

| Feature | Implementation |
|---------|----------------|
| Excel Upload (drag & drop) | `UploadPanel.jsx` + `/upload` API |
| Auto date range detection | Backend reads min/max dates from Excel |
| Date range filter | `DateRangePicker.jsx` + `/report` API |
| Month × State comparison table | `ComparisonTable.jsx` with `colspan` headers |
| Clickable amount → modal | `onCellClick` → `/detail` API → `DetailModal.jsx` |
| Grand Total drilldown | Pass `"ALL"` as month, merge all months server-side |
| Status badges | Green = Closed, Yellow = On Progress |
| Summary cards | AP total, TN total, combined total |

---

## 🧩 Excel Format Expected

Your Excel file should have **row 7 as the header row** with these columns:

| Column Name | Description |
|-------------|-------------|
| `Deal Name` | Name of the deal / client |
| `Date` | Date of the deal (any parseable format) |
| `Location` | State code — `TN` or `AP` |
| `Disbursed Loan Amount (Record Currency)` | Amount disbursed |
| `Employee Name` | Employee who handled the deal |
| `Status` | `Closed` or `On Progress` |

> ⚠️ If your Excel has a different header row position, update `HEADER_ROW` in `processor.py`

---

*Blueprint generated for Capitabel Solutions Loan Report Dashboard*
