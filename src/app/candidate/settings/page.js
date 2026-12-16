import CandidateSettingsClientPage from "./SettingsClientPage";

export const metadata = {
  title: "Account Settings",
  description: "Edit account credentials, manage Free/Pro plans, export JSON data, or delete account.",
};

export const instant = false;

export default function CandidateSettingsPage() {
  return <CandidateSettingsClientPage />;
}
