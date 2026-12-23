"use client";

import { useEffect, useState } from "react";
import Paper from "../components/resume/ResumeDocumentView";
import { forPrint } from "../focus/document.mjs";

// The print browser has no session. Only the selected snapshot enters this page.
export default function DocumentPrint() {
  const [doc, setDoc] = useState(null);
  useEffect(() => {
    function render(event) { setDoc(event.detail); }
    window.addEventListener("render-document", render);
    document.documentElement.dataset.printReady = "true";
    return () => {
      delete document.documentElement.dataset.printReady;
      window.removeEventListener("render-document", render);
    };
  }, []);
  if (!doc) return <p>Preparing document…</p>;
  return <div className="resume-print-sheet">
    <Paper template={doc.selectedTemplate} customization={doc.customization}
      profile={doc.snapshot ? forPrint(doc.snapshot, doc.selectedTemplate) : doc.legacyProfile} />
  </div>;
}
