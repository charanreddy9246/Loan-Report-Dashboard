from fastapi import FastAPI, UploadFile, File, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from processor import parse_excel, filter_by_date, build_comparison, build_detail
import shutil, os, uuid, logging
import db  # Supabase persistence layer (see db.py)

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(title="Loan Report Dashboard API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory session cache  {session_id -> DataFrame}
SESSION_DATA: dict = {}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def get_session_df(session_id: str):
    """Return the DataFrame for *session_id*, downloading from Supabase if needed."""
    # 1. Try in-memory cache first
    df = SESSION_DATA.get(session_id)
    if df is not None:
        return df

    # 2. Try to restore from Supabase Storage
    os.makedirs("uploads", exist_ok=True)
    local_path = f"uploads/{session_id}.xlsx"

    if not os.path.exists(local_path):
        ok = db.download_file(session_id, local_path)
        if not ok:
            return None

    # 3. Parse and cache
    try:
        df = parse_excel(local_path)
        SESSION_DATA[session_id] = df
        return df
    except Exception as exc:
        logger.error(f"Failed to parse downloaded file for {session_id}: {exc}")
        return None


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/")
def root():
    return {"message": "Loan Report Dashboard API is running", "docs": "/docs"}


@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    if not file.filename.endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Only .xlsx files are supported.")

    session_id = str(uuid.uuid4())
    os.makedirs("uploads", exist_ok=True)
    local_path = f"uploads/{session_id}.xlsx"

    # Save locally
    with open(local_path, "wb") as fh:
        shutil.copyfileobj(file.file, fh)

    # Parse
    try:
        df = parse_excel(local_path)
        if df.empty:
            raise ValueError("Excel file is empty or contains no valid rows after parsing.")
    except Exception as exc:
        logger.error(f"Excel parse error: {exc}")
        if os.path.exists(local_path):
            os.remove(local_path)
        raise HTTPException(status_code=422, detail=f"Failed to parse Excel: {exc}")

    SESSION_DATA[session_id] = df

    # Persist to Supabase (best-effort — never blocks the response)
    with open(local_path, "rb") as fh:
        db.upload_file(session_id, fh.read())
    db.insert_history(session_id, file.filename)

    # Build response
    try:
        return {
            "sessionId":    session_id,
            "filename":     file.filename,
            "minDate":      df["Date"].min().strftime("%Y-%m-%d") if not df.empty else "",
            "maxDate":      df["Date"].max().strftime("%Y-%m-%d") if not df.empty else "",
            "totalRecords": len(df),
            "states":       df["Location"].unique().tolist() if "Location" in df.columns else [],
        }
    except Exception as exc:
        logger.error(f"Error building upload response: {exc}")
        raise HTTPException(status_code=500, detail="Data processing error.")


@app.get("/history")
def get_history():
    """Return the 10 most recent uploaded reports from Supabase."""
    return {"reports": db.fetch_history(limit=10)}


@app.delete("/history/{session_id}")
def delete_history_entry(session_id: str):
    """Delete a historical report by session_id."""
    # Remove from in-memory cache if present
    if session_id in SESSION_DATA:
        del SESSION_DATA[session_id]

    # Delete from Supabase
    ok = db.delete_history(session_id)
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to delete history record.")
    return {"status": "ok", "sessionId": session_id}


@app.delete("/history")
def clear_history():
    """Clear ALL historical reports."""
    SESSION_DATA.clear()
    ok = db.clear_all_history()
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to clear history.")
    return {"status": "ok", "message": "All history cleared"}


@app.get("/report/{session_id}")
def get_report(
    session_id: str,
    from_date: str = Query(...),
    to_date: str = Query(...),
):
    df = get_session_df(session_id)
    if df is None:
        raise HTTPException(
            status_code=404,
            detail="Session not found. Please re-upload your file.",
        )

    filtered    = filter_by_date(df, from_date, to_date)
    comparison  = build_comparison(filtered)

    # Attach overall date bounds so the frontend can populate the date picker
    # when a session is loaded from history.
    comparison["meta"] = {
        "minDate": df["Date"].min().strftime("%Y-%m-%d"),
        "maxDate": df["Date"].max().strftime("%Y-%m-%d"),
    }

    return comparison


@app.get("/detail/{session_id}")
def get_detail(
    session_id: str,
    month:      str = Query(...),
    state:      str = Query(...),
    from_date:  str = Query(...),
    to_date:    str = Query(...),
):
    df = get_session_df(session_id)
    if df is None:
        raise HTTPException(status_code=404, detail="Session not found.")

    filtered = filter_by_date(df, from_date, to_date)
    return build_detail(filtered, month.upper(), state.upper())
