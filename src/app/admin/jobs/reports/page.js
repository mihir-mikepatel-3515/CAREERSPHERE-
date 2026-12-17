"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, RotateCcw } from "lucide-react";
import { adminApi } from "@/lib/admin/apiClient";
import { useToast } from "@/context/ToastContext";

export default function AdminJobReportsPage() {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async (showResolved = false) => {
    setLoading(true);
    setError("");
    try {
      const payload = await adminApi(`/api/admin/job-reports${showResolved ? "?resolved=true" : ""}`);
      setReports(payload.reports || []);
    } catch (loadError) {
      setError(loadError.message || "Unable to load job reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { queueMicrotask(() => { void loadReports(false); }); }, [loadReports]);

  async function setReportResolved(report, nextValue) {
    try {
      await adminApi("/api/admin/job-reports", { method: "PATCH", body: JSON.stringify({ id: report.id, resolved: nextValue }) });
      await loadReports(resolved);
      toast.success(nextValue ? "Report marked resolved." : "Report reopened.");
    } catch (updateError) {
      toast.error(updateError.message || "Unable to update report.");
    }
  }

  function toggleResolved(event) {
    const next = event.target.checked;
    setResolved(next);
    loadReports(next);
  }

  return (
    <div>
      <div className="cs-admin-page-head"><div><h1>Reported Jobs</h1><p>Review user reports and resolve listings that need attention.</p></div><Link href="/admin/jobs" className="cs-admin-btn-secondary"><ArrowLeft size={16} /> Back to Jobs</Link></div>
      <div className="cs-admin-card">
        <label style={{ display: "inline-flex", gap: 8, alignItems: "center", marginBottom: 16 }}><input type="checkbox" checked={resolved} onChange={toggleResolved} /> Show resolved reports</label>
        {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
        <div className="cs-admin-table-wrap"><table className="cs-admin-table">
          <thead><tr><th>Job</th><th>Reason</th><th>Reported</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{reports.map((report) => <tr key={report.id}>
            <td><strong>{report.job?.title || "Deleted listing"}</strong><div>{report.job?.company || report.job?.source_name || ""}</div><small>{report.user_id}</small></td>
            <td style={{ whiteSpace: "pre-wrap", maxWidth: 400 }}>{report.reason}</td>
            <td>{new Date(report.created_at).toLocaleString()}</td>
            <td><span className="cs-admin-badge">{report.resolved ? "Resolved" : "Open"}</span></td>
            <td><button type="button" className="cs-admin-btn-secondary" onClick={() => setReportResolved(report, !report.resolved)}>{report.resolved ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}{report.resolved ? "Reopen" : "Resolve"}</button></td>
          </tr>)}
          {!loading && reports.length === 0 && <tr><td colSpan={5} style={{ textAlign: "center", padding: 24 }}>No {resolved ? "resolved " : "open "}reports.</td></tr>}
          {loading && <tr><td colSpan={5} style={{ textAlign: "center", padding: 24 }}>Loading reports…</td></tr>}
          </tbody>
        </table></div>
      </div>
    </div>
  );
}
