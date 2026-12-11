import ApplicationDetailsPage from "@/app/components/applications/ApplicationDetailsPage";

export const metadata = {
  title: "Application Details | CareerSphere"
};

export default async function Page({ params }) {
  const { applicationId } = await params;
  return <ApplicationDetailsPage applicationId={applicationId} />;
}
