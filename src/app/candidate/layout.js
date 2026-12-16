import CandidateShell from "../components/dashboard/CandidateShell";
import MemberGuard from "../components/auth/MemberGuard";

export const instant = false;

export default function CandidateLayout({ children }) {
  return (
    <MemberGuard>
      <CandidateShell>{children}</CandidateShell>
    </MemberGuard>
  );
}
