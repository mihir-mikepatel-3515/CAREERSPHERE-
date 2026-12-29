"use client";

import { useEffect, useState } from "react";
import CoverLetterSheet from "../focus/CoverLetterSheet";
import StudioPaper from "../focus/StudioPaper";
import Paper from "../components/resume/ResumeDocumentView";
import PortfolioPreview from "../components/portfolio/PortfolioPreview";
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
  if(doc.portfolio)return <div className="resume-print-sheet"><div className="resume-sheet" style={{ width: "100%", background: "#ffffff" }}><PortfolioPreview portfolio={doc.portfolio} profile={doc.legacyProfile || {}} templateId={doc.portfolio.templateId || "editorial-spotlight"} /></div></div>;
  if(doc.letter)return <div className="resume-print-sheet"><CoverLetterSheet letter={doc.letter} profile={doc.legacyProfile} todayStr={new Date().toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}/></div>;
  return <div className="resume-print-sheet">
    {doc.snapshot&&doc.customization?.studio?<StudioPaper template={doc.selectedTemplate} profile={doc.snapshot} customization={doc.customization}/>:<Paper template={doc.selectedTemplate} customization={doc.customization}
      profile={doc.snapshot ? forPrint(doc.snapshot, doc.selectedTemplate) : doc.legacyProfile} />}
  </div>;
}
