
import { Suspense } from "react";
import CandidateProfilePage from "./ProfilePageClient";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading Master Profile...</div>}>
      <CandidateProfilePage />
    </Suspense>
  );
}
