"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import SectionReveal from "./SectionReveal";
import support from "./Support.module.css";
import v from "@/app/focus/Welcome.module.css";

import { defaults } from "@/lib/siteDefaults";

export default function FaqAccordion({items = defaults.faqs, standalone = false}) {
  const Heading = standalone ? "h1" : "h2";
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <SectionReveal id="faq" className={support.section} aria-labelledby="landing-faq-title">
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
            <div key={btnId} className={support.card}>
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
