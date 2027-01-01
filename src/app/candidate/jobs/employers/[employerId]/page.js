import { Suspense } from "react";
import EmployerProfile from "@/app/components/jobs/EmployerProfile";

export const instant = false;
export const metadata = {title:"Employer insights",robots:{index:false,follow:false}};

async function EmployerContent({params,searchParams}) {
  const [{employerId},{job}] = await Promise.all([params,searchParams]);
  return <EmployerProfile id={employerId} job={typeof job==="string" ? job : ""} />;
}

export default function EmployerPage(props) {
  return <Suspense fallback={<div className="cs-page" role="status">Loading employer details…</div>}>
    <EmployerContent {...props} />
  </Suspense>;
}
