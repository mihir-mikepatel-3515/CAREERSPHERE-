import { Suspense } from "react";
import ApplicationDetailsPage from "@/app/components/applications/ApplicationDetailsPage";

export const instant = false;

export const metadata = {
  title: "Application Details | CareerSphere"
};

async function ApplicationDetailsContent({ params }) {
  const { applicationId } = await params;
  return <ApplicationDetailsPage applicationId={applicationId} />;
}

export default function Page({ params }) {
  return (
    <Suspense fallback={<div style={{ padding: "2rem" }}>Loading application...</div>}>
      <ApplicationDetailsContent params={params} />
    </Suspense>
  );
}
