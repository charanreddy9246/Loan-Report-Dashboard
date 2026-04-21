import pandas as pd

HEADER_ROW = 6  # Row index where actual column headers are in the Excel (0-indexed = row 7)


def parse_excel(filepath: str) -> pd.DataFrame:
    df = pd.read_excel(filepath, header=HEADER_ROW)
    df = df[df["Deal Name"].notna()]
    df = df[df["Deal Name"].str.strip() != ""]
    df["Date"] = pd.to_datetime(df["Date"], errors="coerce")
    df = df[df["Date"].notna()]
    df["Month"] = df["Date"].dt.strftime("%B").str.upper()
    df["MonthNum"] = df["Date"].dt.month
    df["Year"] = df["Date"].dt.year
    df["Deal Name"] = df["Deal Name"].astype(str).str.strip()
    df["Employee Name"] = df["Employee Name"].astype(str).str.strip()

    # Support any "State" column name dynamically
    state_col = None
    for col in ["Service State", "Location", "State", "Region"]:
        if col in df.columns:
            state_col = col
            break
    
    if state_col:
        df["Location"] = df[state_col].astype(str).str.strip().str.upper()
    else:
        df["Location"] = "UNKNOWN"

    # Read Service Location if present (different from Service State)
    if "Service Location" in df.columns:
        df["ServiceLocation"] = df["Service Location"].astype(str).str.strip()
    else:
        df["ServiceLocation"] = "N/A"

    df = df.rename(columns={
        "Disbursed Loan Amount (Record Currency)": "DisbursedAmount"
    })
    df["DisbursedAmount"] = pd.to_numeric(df["DisbursedAmount"], errors="coerce").fillna(0)

    # Handle Sanctioned Amount
    if "Sanctioned Loan Amount (Record Currency)" in df.columns:
        df = df.rename(columns={"Sanctioned Loan Amount (Record Currency)": "SanctionedAmount"})
    elif "Sanctioned Loan Amount" in df.columns:
        df = df.rename(columns={"Sanctioned Loan Amount": "SanctionedAmount"})
    elif "Sanction Amount" in df.columns:
        df = df.rename(columns={"Sanction Amount": "SanctionedAmount"})
    
    if "SanctionedAmount" not in df.columns:
        df["SanctionedAmount"] = 0
    df["SanctionedAmount"] = pd.to_numeric(df["SanctionedAmount"], errors="coerce").fillna(0)

    return df


def filter_by_date(df: pd.DataFrame, from_date: str, to_date: str) -> pd.DataFrame:
    start = pd.to_datetime(from_date)
    # Ensure end date covers the entire day inclusive
    end = pd.to_datetime(to_date + " 23:59:59")
    return df[(df["Date"] >= start) & (df["Date"] <= end)]


def build_comparison(df: pd.DataFrame) -> dict:
    unique_states = sorted([str(x) for x in df["Location"].unique() if pd.notna(x)])

    if df.empty:
        return {
            "states": unique_states,
            "months": [], 
            "grandTotals": {st: {"disbursed": 0.0, "sanctioned": 0.0} for st in unique_states}
        }

    grouped = df.groupby(["Year", "Month", "MonthNum", "Location"])[["DisbursedAmount", "SanctionedAmount"]].sum().reset_index()

    months_data = {}
    for _, row in grouped.iterrows():
        y = int(row["Year"])
        m_num = int(row["MonthNum"])
        m_key = f"{y}-{m_num:02d}"
        m_name = row["Month"]
        loc = row["Location"]

        if m_key not in months_data:
            months_data[m_key] = {
                "month": m_name,
                "monthNum": m_num,
                "year": y,
                "sort_key": m_key,
                "stateData": {st: {"disbursed": 0.0, "sanctioned": 0.0} for st in unique_states}
            }

        if loc in unique_states:
            months_data[m_key]["stateData"][loc]["disbursed"] = float(row["DisbursedAmount"])
            months_data[m_key]["stateData"][loc]["sanctioned"] = float(row["SanctionedAmount"])

    # Sort months chronologically
    months = [months_data[k] for k in sorted(months_data.keys())]

    loc_totals = df.groupby("Location")[["DisbursedAmount", "SanctionedAmount"]].sum()
    grandTotals = {st: {"disbursed": 0.0, "sanctioned": 0.0} for st in unique_states}
    
    for st in unique_states:
        if st in loc_totals.index:
            grandTotals[st]["disbursed"] = float(loc_totals.loc[st, "DisbursedAmount"])
            grandTotals[st]["sanctioned"] = float(loc_totals.loc[st, "SanctionedAmount"])

    return {
        "states": unique_states,
        "months": months,
        "grandTotals": grandTotals,
    }


def build_detail(df: pd.DataFrame, month: str, state: str) -> dict:
    if month == "ALL":
        filtered = df[df["Location"] == state].copy()
    else:
        filtered = df[(df["Month"] == month) & (df["Location"] == state)].copy()

    rows = []
    for _, row in filtered.iterrows():
        amt = row["DisbursedAmount"]
        sanc = row.get("SanctionedAmount", 0)
        rows.append({
            "date": row["Date"].strftime("%d-%m-%Y"),
            "deal": row["Deal Name"],
            "amount": float(amt) if pd.notna(amt) else 0,
            "sanctioned_amount": float(sanc) if pd.notna(sanc) else 0,
            "employee": row["Employee Name"],
            "serviceLocation": row.get("ServiceLocation", "N/A") or "N/A",
            "status": row["Status"] if pd.notna(row.get("Status")) else "N/A",
        })

    total = float(filtered["DisbursedAmount"].sum())
    total_sanctioned = float(filtered.get("SanctionedAmount", pd.Series([0])).sum())
    status_col = filtered["Status"] if "Status" in filtered.columns else pd.Series([], dtype=str)
    return {
        "rows": rows,
        "total": total,
        "total_sanctioned": total_sanctioned,
        "count": len(rows),
        "closed": int((status_col == "Closed").sum()),
        "onProgress": int((status_col == "On Progress").sum()),
    }
