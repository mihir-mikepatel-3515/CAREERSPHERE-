import CandidateResumeClient from "./ResumeClientPage";

// Resume data is browser-local and must stay behind the member check.
export const instant = false;

export default function CandidateResumePage() {
  return <CandidateResumeClient />;
}
