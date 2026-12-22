import CoverLettersClientPage from "./CoverLettersClientPage";

export const metadata = {
  title: "Cover Letter Studio",
  description: "Create tailored job-specific cover letters and export PDF or Word copies.",
};

export const instant = false;

export default async function CoverLettersPage() {
  return <CoverLettersClientPage />;
}
