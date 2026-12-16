import AtsClientPage from "./AtsClientPage";

export const metadata = {
  title: "ATS Analyzer",
  description: "Analyze resume readability, structure, and keyword alignment against job descriptions.",
};

export const instant = false;

export default function AtsAnalyzerPage() {
  return <AtsClientPage />;
}
