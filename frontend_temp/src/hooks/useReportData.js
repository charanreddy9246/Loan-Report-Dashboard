import { useState } from "react";
import axios from "axios";

// Use environment variable for API URL (defaults to "/" for local proxy)
const API_BASE_URL = import.meta.env.VITE_API_URL || "/";
const API = axios.create({ baseURL: API_BASE_URL });

export function useReportData() {
  const [sessionId, setSessionId]   = useState(null);
  const [dateRange, setDateRange]   = useState({ min: "", max: "", from: "", to: "" });
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);

  // -------------------------------------------------------------------------
  // Upload
  // -------------------------------------------------------------------------
  const uploadFile = async (file) => {
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await API.post("/upload", form);
      const { sessionId: sid, minDate, maxDate } = res.data;
      setSessionId(sid);
      setDateRange({ min: minDate, max: maxDate, from: minDate, to: maxDate });
      return { sessionId: sid, minDate, maxDate };
    } catch (err) {
      const msg = err?.response?.data?.detail || "Upload failed. Is the backend running?";
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  // -------------------------------------------------------------------------
  // Fetch report (comparison table)
  // -------------------------------------------------------------------------
  const fetchReport = async (sid, from, to) => {
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/report/${sid}`, {
        params: { from_date: from, to_date: to },
      });
      setComparison(res.data);
      return res.data;
    } catch (err) {
      const msg = err?.response?.data?.detail || "Failed to fetch report.";
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  // -------------------------------------------------------------------------
  // Load a historical session by session_id
  // -------------------------------------------------------------------------
  const loadSession = async (sid) => {
    setSessionId(sid);
    setLoading(true);
    setError(null);
    try {
      // Use wide date range so the backend returns data & meta date bounds
      const data = await fetchReport(sid, "1900-01-01", "2999-12-31");
      if (data?.meta) {
        setDateRange({
          min:  data.meta.minDate,
          max:  data.meta.maxDate,
          from: data.meta.minDate,
          to:   data.meta.maxDate,
        });
      }
    } catch (err) {
      setError(err.message || "Failed to load session from history.");
    }
  };

  // -------------------------------------------------------------------------
  // Fetch upload history
  // -------------------------------------------------------------------------
  const fetchHistory = async () => {
    try {
      const res = await API.get("/history");
      return res.data.reports || [];
    } catch {
      return [];
    }
  };

  // -------------------------------------------------------------------------
  // Fetch drill-down detail for a cell
  // -------------------------------------------------------------------------
  const fetchDetail = async (month, state) => {
    try {
      const res = await API.get(`/detail/${sessionId}`, {
        params: {
          month,
          state,
          from_date: dateRange.from,
          to_date:   dateRange.to,
        },
      });
      return res.data;
    } catch (err) {
      throw new Error(err?.response?.data?.detail || "Failed to fetch details.");
    }
  };

  // -------------------------------------------------------------------------
  // Delete a historical record
  // -------------------------------------------------------------------------
  const deleteHistory = async (sid) => {
    try {
      await API.delete(`/history/${sid}`);
      // If we are currently viewing the deleted session, reset
      if (sessionId === sid) {
        setSessionId(null);
        setComparison(null);
      }
      return true;
    } catch (err) {
      const msg = err?.response?.data?.detail || "Failed to delete history item.";
      setError(msg);
      return false;
    }
  };

  // -------------------------------------------------------------------------
  // Clear ALL historical records
  // -------------------------------------------------------------------------
  const clearAllHistory = async () => {
    try {
      await API.delete("/history");
      setSessionId(null);
      setComparison(null);
      return true;
    } catch (err) {
      const msg = err?.response?.data?.detail || "Failed to clear history.";
      setError(msg);
      return false;
    }
  };

  // -------------------------------------------------------------------------
  // Reset to upload screen
  // -------------------------------------------------------------------------
  const reset = () => {
    setSessionId(null);
    setDateRange({ min: "", max: "", from: "", to: "" });
    setComparison(null);
    setError(null);
  };

  return {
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
  };
}
