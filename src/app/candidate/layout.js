import { Workspace as CandidateShell } from "../focus/Workspace";
import MemberGuard from "../components/auth/MemberGuard";

export const metadata = {
  robots: { index: false, follow: false },
};

export const instant = false;

export default function CandidateLayout({ children }) {
  return (
    <MemberGuard>
      <CandidateShell>{children}</CandidateShell>
    </MemberGuard>
  );
}
