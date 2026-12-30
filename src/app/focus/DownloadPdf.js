"use client";

import {resumePhoto, documentPhoto} from "@/lib/documentPhoto";
import {resolveEmbeddedPhoto} from "@/lib/portfolioExport";
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { confirmDocumentSave } from "@/lib/supabase/userDataSync";
import { getCurrentMember } from "@/lib/memberAuth";
import { getProfileData } from "@/lib/profileManager";
import { detectDataMismatches } from "@/lib/dataMismatch.mjs";
import DataMismatchModal from "@/app/components/common/DataMismatchModal";
import s from "./Focus.module.css";

function safeFilenamePart(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 60);
}

export function buildPdfFilename(doc, candidateName = "") {
  const isCoverLetter = doc?.type === "cover-letter" || (!doc?.selectedTemplate && doc?.body !== undefined);
  const isCv = doc?.kind === "cv" || doc?.resumeFormat === "academic-cv";
  const prefix = safeFilenamePart(candidateName || doc?.snapshot?.personalInfo?.fullName || doc?.title || "CareerSphere");
  if (doc?.type === "portfolio") return `${prefix || "CareerSphere"}_Portfolio.pdf`;
  if (isCoverLetter) return `${prefix || "CareerSphere"}_Cover_Letter.pdf`;
  return `${prefix || "CareerSphere"}_${isCv ? "CV" : "Resume"}.pdf`;
}

export default function DownloadPdf({ doc, type = "resume", candidateName = "", label = "Download PDF", className = "" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [photoRecovery, setPhotoRecovery] = useState(false);
  const [mismatchConflicts, setMismatchConflicts] = useState([]);

  async function download(skipMismatchCheck = false, skipPhoto = false) {
    if (busy || !doc?.id) return;
    if (!skipMismatchCheck) {
      const snapshot = doc?.snapshot || doc?.profile;
      const masterProfile = getProfileData();
      const { conflicts } = detectDataMismatches(snapshot, masterProfile);
      if (conflicts.length > 0) {
        setMismatchConflicts(conflicts);
        return;
      }
    }
    setBusy(true);
    setError("");
    setPhotoRecovery(false);
    try {
      if (!await confirmDocumentSave(getCurrentMember()?.id,type==="portfolio"?"portfolios":type==="cover-letter"?"cover-letters":"resumes")) throw new Error("Wait for your changes to sync and retry.");
      let photoData="";
      const profile = getProfileData();
      const photo = !skipPhoto && (type === "portfolio" && doc.customizations?.showPhoto
        ? documentPhoto(doc.customizations.portfolioPhoto || profile.personalInfo?.profilePhoto)
        : type === "resume" && resumePhoto(doc, profile));
      // Resolve storage and linked Google photos on the server without resending image bytes.
      if (photo && (photo.startsWith("idb:") || photo.startsWith("data:") ||
          (photo.startsWith("https:") && new URL(photo).origin!==new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin &&
          photo!==getCurrentMember()?.accountPhoto))) {
        photoData=await resolveEmbeddedPhoto(photo);
      }
      const response = await fetch("/api/documents/pdf", {
        method: "POST",signal:AbortSignal.timeout(120000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: doc.id, type, photoData, skipPhoto }),
      });
      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || !contentType.startsWith("application/pdf")) {
        const result = await response.json().catch(() => ({}));
        if (photo && response.status===422 && /photo/i.test(result.message || result.error || "")) setPhotoRecovery(true);
        throw new Error(result.message || result.error || "Unable to export PDF. Please try Print.");
      }
      const blob = await response.blob();
      const header = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
      const sig = String.fromCharCode(...header);
      if (!sig.startsWith("%PDF-")) {
        throw new Error("The exported file was not a valid PDF. Please retry.");
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = buildPdfFilename({ ...doc, type }, candidateName);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const buttonClass = className || `${s.actionBtn} ${s.actionBtnRoyal}`;
  return (
    <>
      <button
        type="button"
        className={buttonClass}
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={() => download(false)}
      >
        {busy ? (
          <>
            <Loader2 size={14} className={s.spin} aria-hidden="true" />
            <span>Preparing…</span>
          </>
        ) : (
          <>
            <Download size={14} aria-hidden="true" />
            <span>{label}</span>
          </>
        )}
      </button>
      {photoRecovery && (
        <small role="status">

          <button type="button" className={s.line} onClick={() => download(true, true)}>
            Download Without Photo
          </button>
        </small>
      )}
      {error && <small role="alert">{error}</small>}
      <DataMismatchModal
        open={mismatchConflicts.length > 0}
        conflicts={mismatchConflicts}
        onCancel={() => setMismatchConflicts([])}
        onConfirm={() => {
          setMismatchConflicts([]);
          download(true);
        }}
      />
    </>
  );
}
