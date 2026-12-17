import CandidateResumeClient from "../resume/ResumeClientPage";

export const metadata = {
  title: "CV Builder",
  description: "Create and export a CV using your saved Master Profile.",
};

export const instant = false;

export default function CandidateCvPage() {
  return <CandidateResumeClient />;
}
