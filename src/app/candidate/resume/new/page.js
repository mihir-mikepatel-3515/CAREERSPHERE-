import { Suspense } from "react";
import JobCvStart from "../../../focus/JobCv";

export const instant = false;

export default function Page() {
  return <Suspense fallback={<p>Opening Job Finder…</p>}><JobCvStart /></Suspense>;
}
