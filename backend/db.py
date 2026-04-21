"""
db.py — Supabase database & storage client for the Loan Report Dashboard.

All Supabase interactions (client init, file upload/download, history CRUD)
are centralised here so that main.py stays focused on API routing.
"""

import os
import logging
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

logger = logging.getLogger(__name__)

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")

_client: Client | None = None

STORAGE_BUCKET = "loan-reports"
HISTORY_TABLE  = "reports_history"


# ---------------------------------------------------------------------------
# Client factory
# ---------------------------------------------------------------------------

def get_client() -> Client | None:
    """Return a cached Supabase client, or None if credentials are missing."""
    global _client
    if _client is not None:
        return _client

    if not SUPABASE_URL or not SUPABASE_KEY:
        logger.warning("Supabase credentials not set — running without cloud persistence.")
        return None

    try:
        _client = create_client(SUPABASE_URL, SUPABASE_KEY)
        logger.info("Supabase client initialised.")
    except Exception as exc:
        logger.error(f"Failed to initialise Supabase client: {exc}")
        _client = None

    return _client


# ---------------------------------------------------------------------------
# Storage helpers
# ---------------------------------------------------------------------------

def upload_file(session_id: str, file_bytes: bytes) -> bool:
    """Upload an Excel file to the Supabase Storage bucket.

    Returns True on success, False on failure.
    """
    client = get_client()
    if not client:
        return False
    try:
        client.storage.from_(STORAGE_BUCKET).upload(
            path=f"{session_id}.xlsx",
            file=file_bytes,
            file_options={"upsert": True},
        )
        logger.info(f"Uploaded {session_id}.xlsx to Supabase Storage.")
        return True
    except Exception as exc:
        logger.error(f"Storage upload failed for {session_id}: {exc}")
        return False


def download_file(session_id: str, local_path: str) -> bool:
    """Download an Excel file from Supabase Storage to *local_path*.

    Returns True on success, False on failure (e.g. file not found).
    """
    client = get_client()
    if not client:
        return False
    try:
        data = client.storage.from_(STORAGE_BUCKET).download(f"{session_id}.xlsx")
        os.makedirs(os.path.dirname(local_path), exist_ok=True)
        with open(local_path, "wb") as fh:
            fh.write(data)
        logger.info(f"Downloaded {session_id}.xlsx from Supabase Storage.")
        return True
    except Exception as exc:
        logger.error(f"Storage download failed for {session_id}: {exc}")
        return False


# ---------------------------------------------------------------------------
# History table helpers
# ---------------------------------------------------------------------------

def insert_history(session_id: str, filename: str) -> bool:
    """Insert a new row into the reports_history table.

    Returns True on success, False on failure.
    """
    client = get_client()
    if not client:
        return False
    try:
        client.table(HISTORY_TABLE).insert(
            {"session_id": session_id, "filename": filename}
        ).execute()
        logger.info(f"History record inserted for session {session_id}.")
        return True
    except Exception as exc:
        logger.error(f"History insert failed for {session_id}: {exc}")
        return False


def fetch_history(limit: int = 10) -> list[dict]:
    """Fetch the most recent *limit* history rows, newest first.

    Returns an empty list on failure or when Supabase is unavailable.
    """
    client = get_client()
    if not client:
        return []
    try:
        res = (
            client.table(HISTORY_TABLE)
            .select("*")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data or []
    except Exception as exc:
        logger.error(f"History fetch failed: {exc}")
        return []


def delete_history(session_id: str) -> bool:
    """Delete a history row and its associated file from storage.

    Returns True on success, False on failure.
    """
    client = get_client()
    if not client:
        return False
    try:
        # 1. Delete from storage
        try:
            client.storage.from_(STORAGE_BUCKET).remove([f"{session_id}.xlsx"])
            logger.info(f"Deleted {session_id}.xlsx from Supabase Storage.")
        except Exception as e:
             logger.warning(f"Failed to delete file from storage (already gone?): {e}")

        # 2. Delete from history table
        client.table(HISTORY_TABLE).delete().eq("session_id", session_id).execute()
        logger.info(f"History record deleted for session {session_id}.")
        return True
    except Exception as exc:
        logger.error(f"History delete failed for {session_id}: {exc}")
        return False


def clear_all_history() -> bool:
    """Delete ALL history rows and ALL files from storage.
    
    Returns True on success, False on failure.
    """
    client = get_client()
    if not client:
        return False
    try:
        # 1. Fetch all session IDs first to delete files
        res = client.table(HISTORY_TABLE).select("session_id").execute()
        sids = [row["session_id"] for row in res.data or []]
        
        if sids:
            # 2. Delete all from storage
            try:
                files_to_remove = [f"{sid}.xlsx" for sid in sids]
                client.storage.from_(STORAGE_BUCKET).remove(files_to_remove)
                logger.info(f"Deleted {len(sids)} files from Supabase Storage.")
            except Exception as e:
                logger.warning(f"Storage bulk delete partially failed: {e}")

        # 3. Delete all from table
        # Using a filter that is always true to satisfy delete() requirements if any, 
        # but eq with a non-existent column or just a broad delete works.
        # In Supabase, delete() without filters might be restricted, so we use a trick or just delete all.
        client.table(HISTORY_TABLE).delete().neq("session_id", "00000000-0000-0000-0000-000000000000").execute()
        
        logger.info("All history records cleared.")
        return True
    except Exception as exc:
        logger.error(f"Failed to clear all history: {exc}")
        return False
