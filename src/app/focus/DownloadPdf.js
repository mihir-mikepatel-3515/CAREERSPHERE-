"use client";

import {resumePhoto, documentPhoto} from "@/lib/documentPhoto";
import {resolveEmbeddedPhoto} from "@/lib/portfolioExport";
import { useState } from "react";
import { confirmDocumentSave } from "@/lib/supabase/userDataSync";
import { getCurrentMember } from "@/lib/memberAuth";
import { getProfileData } from "@/lib/profileManager";
import { detectDataMismatches } from "@/lib/dataMismatch.mjs";
import DataMismatchModal from "@/app/components/common/DataMismatchModal";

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
  const [mismatchConflicts, setMismatchConflicts] = useState([]);

  async function download(skipMismatchCheck = false) {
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
    try {
      if (!await confirmDocumentSave(getCurrentMember()?.id,type==="portfolio"?"portfolios":type==="cover-letter"?"cover-letters":"resumes")) throw new Error("Wait for your changes to sync and retry.");
      let photoData="";
      const profile = getProfileData();
      const photo = type === "portfolio" && doc.customizations?.showPhoto
        ? documentPhoto(doc.customizations.portfolioPhoto || profile.personalInfo?.profilePhoto)
        : type === "resume" && doc.customization?.studio && resumePhoto(doc, profile);
      if(photo){
        photoData=await resolveEmbeddedPhoto(photo);
        if(!photoData)throw Error("Photo unavailable on this device. Upload it again or select No Photo.");
      }
      const response = await fetch("/api/documents/pdf", {
        method: "POST",signal:AbortSignal.timeout(120000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: doc.id, type,photoData }),
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("application/pdf")) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Unable to export PDF. Please try Print.");
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = buildPdfFilename({ ...doc, type }, candidateName);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => download(false)}>
        {busy ? "Preparing PDF…" : label}
      </button>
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
