import ProfilesClientPage from "./ProfilesClientPage";

export const metadata = {
  title: "My Profiles",
  description: "Create, manage and switch between your CareerSphere career profiles.",
};

export const instant = false;

export default function CandidateProfilesPage() {
  return <ProfilesClientPage />;
}
