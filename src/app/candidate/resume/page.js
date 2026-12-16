import CandidateResumeClient from "./ResumeClientPage";

export const metadata = {
  title: "Resume Studio",
  description: "Build multi-version ATS resumes and export clean PDF and Word files.",
};

// Resume data is browser-local and must stay behind the member check.
export const instant = false;

export default function CandidateResumePage() {
  return <CandidateResumeClient />;
}
