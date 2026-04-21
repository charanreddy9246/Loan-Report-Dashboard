-- ============================================================
-- Loan Report Dashboard — Supabase Setup SQL
-- Run this once in Supabase SQL Editor to create the required
-- table and enable Row Level Security.
-- ============================================================


-- ── 1. reports_history table ─────────────────────────────────
-- Stores metadata for every uploaded Excel file.
-- The actual .xlsx files live in the "loan-reports" storage bucket.

CREATE TABLE IF NOT EXISTS reports_history (
    id          BIGSERIAL PRIMARY KEY,
    session_id  TEXT        NOT NULL UNIQUE,
    filename    TEXT        NOT NULL,
    file_size   BIGINT,                         -- optional: bytes
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast ordering by upload time
CREATE INDEX IF NOT EXISTS idx_reports_history_created_at
    ON reports_history (created_at DESC);


-- ── 2. Row Level Security (RLS) ───────────────────────────────
-- Allow the service-role key (used by the backend) full access.

ALTER TABLE reports_history ENABLE ROW LEVEL SECURITY;

-- Allow backend (service role / authenticated) to read all rows
CREATE POLICY "Allow read all" ON reports_history
    FOR SELECT USING (true);

-- Allow backend to insert new rows
CREATE POLICY "Allow insert" ON reports_history
    FOR INSERT WITH CHECK (true);

-- Allow backend to delete rows (optional — for cleanup)
CREATE POLICY "Allow delete" ON reports_history
    FOR DELETE USING (true);


-- ── 3. Storage bucket ─────────────────────────────────────────
-- Create this manually in Supabase Dashboard:
--   Storage → New Bucket → Name: "loan-reports" → Public: OFF
--
-- Or run the following (requires Supabase Storage API access):
-- NOTE: This SQL is for reference only.
--   INSERT INTO storage.buckets (id, name, public)
--   VALUES ('loan-reports', 'loan-reports', false)
--   ON CONFLICT DO NOTHING;


-- ── 4. Verify setup ───────────────────────────────────────────
-- Run this to confirm the table exists and is ready:

-- SELECT session_id, filename, created_at
-- FROM reports_history
-- ORDER BY created_at DESC
-- LIMIT 10;
