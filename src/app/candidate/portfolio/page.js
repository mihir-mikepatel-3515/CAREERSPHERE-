import {redirect} from "next/navigation";
import CandidatePortfolioClient from "./PortfolioClientPage";

export const metadata = {
  title: "Portfolio Studio",
  description: "Design, customize, and publish live portfolio websites from your Master Profile.",
};

// Portfolio data is browser-local and must stay behind the member check.
export const instant = false;

export default async function CandidatePortfolioPage({searchParams}) {
  if ((await searchParams).archive !== "1") redirect("/candidate/documents");
  return <CandidatePortfolioClient />;
}
