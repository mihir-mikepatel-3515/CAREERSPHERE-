import CandidatePortfolioClient from "./PortfolioClientPage";

// Portfolio data is browser-local and must stay behind the member check.
export const instant = false;

export default function CandidatePortfolioPage() {
  return <CandidatePortfolioClient />;
}
