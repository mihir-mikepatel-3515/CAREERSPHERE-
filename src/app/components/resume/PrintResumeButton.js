"use client";

import { Printer } from "lucide-react";

export default function PrintResumeButton({ className = "secondary-btn" }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.print()}
    >
      <Printer size={16} /> Print / Save PDF
    </button>
  );
}
