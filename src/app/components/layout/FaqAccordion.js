"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import SectionReveal from "./SectionReveal";
import support from "./Support.module.css";
import v from "@/app/focus/Welcome.module.css";

const LANDING_FAQS = [
  {
    q: "Is CareerSphere free to use?",
    a: "Yes. You can build your Master Profile, create ATS-ready resumes and cover letters, publish an online portfolio, and search jobs on CareerSphere without paid plans.",
  },
  {
    q: "How does the Master Profile work?",
    a: "You enter or extract your career details once into your Master Profile and approve every change before saving. Your approved profile then populates your resumes, cover letters, and portfolio automatically.",
  },
  {
    q: "Are CareerSphere resumes ATS-friendly?",
    a: "CareerSphere formats resumes with clean semantic headings, selectable text, and structured sections designed for standard Applicant Tracking Systems.",
  },
  {
    q: "Can I download my resume as a PDF or Word file?",
    a: "Yes. In Resume Builder, choose Download PDF for a formatted copy or Download Word for an editable DOCX file.",
  },
  {
    q: "Can I publish my own online portfolio?",
    a: "Yes. After reaching 20% Master Profile completion, you can customize your Online Portfolio, publish a shareable link, or download a self-contained HTML copy.",
  },
  {
    q: "How much of my Master Profile must I complete before using the Career Kit?",
    a: "You need at least 20% Master Profile completion to unlock the Resume Builder, Cover Letter Builder, Online Portfolio, and Job tools.",
  },
];

export default function FaqAccordion({items = LANDING_FAQS, standalone = false}) {
  const Heading = standalone ? "h1" : "h2";
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <SectionReveal id="faq" clientAnchor={!standalone} className={support.section} aria-labelledby="landing-faq-title">
      <header className={support.heading}>
        <span>FAQ</span>
        <Heading id="landing-faq-title">Frequently Asked Questions</Heading>
        <p>Learn how to build your profile, prepare your resume and share your work.</p>
      </header>
      <div className={v.faqList}>
        {items.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `landing-faq-panel-${index}`;
          const btnId = `landing-faq-btn-${index}`;
          return (
            <div key={item.q} className={support.card}>
              <button
                id={btnId}
                type="button"
                className={v.faqTrigger}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={isOpen ? v.faqChevronOpen : v.faqChevron}
                />
              </button>
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                aria-hidden={!isOpen}
                className={v.faqPanel}
              >
                <div><p>{item.a}</p></div>
              </div>
            </div>
          );
        })}
      </div>
    </SectionReveal>
  );
}
