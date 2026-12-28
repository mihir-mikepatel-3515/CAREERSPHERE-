"use client";
import { useRouter } from "next/navigation";

// Coordinates stay in the current JS context and disappear on reload.
let locationForReturn;
export function rememberSearch(query, location) {
  locationForReturn=location;
  try {sessionStorage.setItem("cs-job-return",query.toString());} catch {}
}
export function resumeLocation(){return locationForReturn;}
export default function JobReturn({id,className}) {
  const router=useRouter();
  return <button type="button" className={className} onClick={()=>{
    let query;
    try {query=new URLSearchParams(sessionStorage.getItem("cs-job-return")||"");}catch{}
    if(query?.get("selected")===id)router.push("/candidate/jobs?"+query);
    else router.push("/candidate/jobs/"+encodeURIComponent(id)+"?apply=1");
  }}>Return to Job Application</button>;
}
