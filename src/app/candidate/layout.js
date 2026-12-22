import { Workspace as CandidateShell } from "../focus/Workspace";
import MemberGuard from "../components/auth/MemberGuard";

export const instant = false;

export default function CandidateLayout({ children }) {
  return (
    <MemberGuard>
      <CandidateShell>{children}</CandidateShell>
    </MemberGuard>
  );
}
