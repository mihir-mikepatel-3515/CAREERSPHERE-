
import { Suspense } from "react";
import CandidateProfilePage from "./ProfilePageClient";

export const metadata = {
  title: "Master Profile",
  description: "Build and approve your Master Career Profile with AI extraction and manual editors.",
};

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading Master Profile...</div>}>
      <CandidateProfilePage />
    </Suspense>
  );
}
