# 📊 Loan Report Dashboard

**Capitabel Solutions** — Interactive Loan Deal Report Dashboard

> Upload an Excel file → filter by date range → view month-wise AP vs TN disbursed loan comparison with drilldown modals.

---

## 🚀 Quick Start

### 1. Backend (FastAPI)

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

API will be live at: `http://localhost:8000`  
Swagger docs: `http://localhost:8000/docs`

### 2. Frontend (React + Vite)

```bash
cd frontend_temp
npm install
npm run dev
```

App will open at: `http://localhost:5173`

---

## 📁 Project Structure

```
Loan Report Dashboard/
├── backend/
│   ├── main.py          ← FastAPI endpoints
│   ├── processor.py     ← Pandas Excel parsing & aggregation
│   └── requirements.txt
│
├── frontend_temp/       ← React + Vite frontend
│   └── src/
│       ├── App.jsx
│       ├── index.css     ← Full design system
│       ├── components/
│       │   ├── UploadPanel.jsx
│       │   ├── DateRangePicker.jsx
│       │   ├── SummaryCards.jsx
│       │   ├── ComparisonTable.jsx
│       │   └── DetailModal.jsx
│       └── hooks/
│           └── useReportData.js
│
└── README.md
```

## 📋 Excel Format Required

Your `.xlsx` file must have **row 7 as the header row** with these columns:

| Column | Description |
|--------|-------------|
| `Deal Name` | Name of the deal / client |
| `Date` | Date of the deal |
| `Location` | State code: `AP` or `TN` |
| `Disbursed Loan Amount (Record Currency)` | Amount disbursed |
| `Employee Name` | Employee who handled the deal |
| `Status` | `Closed` or `On Progress` |

> ⚠️ If your Excel has a different header row, update `HEADER_ROW` in `backend/processor.py`

---

*Blueprint: Loan Dashboard Blueprint · Capitabel Solutions*
