"use client";

import { useEffect, useState } from "react";
import CoverLetterSheet from "../focus/CoverLetterSheet";
import StudioPaper from "../focus/StudioPaper";
import Paper from "../components/resume/ResumeDocumentView";
import PortfolioPreview from "../components/portfolio/PortfolioPreview";
import { forPrint, resumeDraftCustomization } from "../focus/document.mjs";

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
  if(doc.portfolio)return <div className="resume-print-sheet"><div className="resume-sheet" style={{ width: "100%", background: "#ffffff" }}><PortfolioPreview profile={doc.legacyProfile || {}} template={doc.portfolio.selectedTemplate} customizations={doc.portfolio.customizations} /></div></div>;
  if(doc.letter)return <div className="resume-print-sheet"><CoverLetterSheet letter={doc.letter} profile={doc.legacyProfile} todayStr={new Date().toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}/></div>;
  const customization = doc.snapshot ? resumeDraftCustomization(doc.customization) : doc.customization;
  return <div className="resume-print-sheet">
    {doc.snapshot&&customization?.studio?<StudioPaper template={doc.selectedTemplate} profile={doc.snapshot} customization={customization}/>:<Paper template={doc.selectedTemplate} customization={customization}
      profile={doc.snapshot ? forPrint(doc.snapshot, doc.selectedTemplate) : doc.legacyProfile} useDraftSummary={Boolean(doc.snapshot)} />}
  </div>;
}
