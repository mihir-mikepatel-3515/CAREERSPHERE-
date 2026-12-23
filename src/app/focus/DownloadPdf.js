"use client";

import { useState } from "react";
import { confirmDocumentSave } from "@/lib/supabase/userDataSync";
import { getCurrentMember } from "@/lib/memberAuth";

export default function DownloadPdf({ doc }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!await confirmDocumentSave(getCurrentMember()?.id)) throw new Error("Wait for your changes to sync and retry.");
      const response = await fetch("/api/documents/pdf", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: doc.id }),
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("application/pdf")) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Unable to export PDF. Please try Print.");
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = (doc.title || doc.kind || "CareerSphere").replace(/[\\/:*?"<>|]/g, "-").slice(0, 110) + ".pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <>
    <button type="button" disabled={busy} onClick={download}>{busy ? "Preparing PDF…" : "Download PDF"}</button>
    {error && <small role="alert">{error}</small>}
  </>;
}
