import CandidateSettingsClientPage from "./SettingsClientPage";

export const metadata = {
  title: "Account Settings",
  description: "Edit account details, export selected data, or delete your account.",
};

export const instant = false;

export default function CandidateSettingsPage() {
  return <CandidateSettingsClientPage />;
}
