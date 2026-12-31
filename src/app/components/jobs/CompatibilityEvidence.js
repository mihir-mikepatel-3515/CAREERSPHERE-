import Link from "next/link";

const sections = {
  technicalSkills:["Technical skills","/candidate/profile?section=technicalSkills"],
  workExperience:["Work experience","/candidate/profile?section=workExperience"],
  professionalSummary:["Professional summary","/candidate/profile?section=professionalSummary"],
  education:["Education","/candidate/profile?section=education"],
  certifications:["Certifications","/candidate/profile?section=certifications"],
  languages:["Languages","/candidate/profile?section=languages"],
  personalInfo:["Personal information","/candidate/profile?section=personalInfo"],
  jobPreferences:["Job preferences","/candidate/jobs?preferences=1"],
};

export default function CompatibilityEvidence({report,candidate = false}) {
  const {match,evidence} = report;
  const missing = evidence.mandatory.filter(item=>!item.evidence);
  const confirmations = evidence.mandatory.filter(item=>item.evidence && item.section==="languages" &&
    !evidence.proficiencies.some(row=>row.language.toLowerCase()===item.evidence.toLowerCase()));
  return <>
    <p>{Math.floor(match.score*100)/100}% compatibility · {match.visible ? match.tier : "Excluded"} · {match.coverage}% evidence coverage</p>
    <h4>Category scores</h4>
    <ul>{evidence.categories.map(({id,label,percentage,weight,points})=>
      <li key={id}>{label} · {percentage==null ? "Insufficient evidence" : Math.floor(percentage*100)/100+"%"} · {points.toFixed(2)} of {weight} points</li>)}</ul>
    <h4>Mandatory requirements</h4>
    {evidence.mandatory.length ? <ul>{evidence.mandatory.map(({item,evidence:proof,section})=>
      <li key={section+item}>{item} · {proof ? "Documented as "+proof : "Missing from approved profile"}</li>)}</ul> :
      <p>No individual mandatory skills or credentials were recorded in the structured requirements.</p>}
    <p>Relevant professional experience · {match.months} months. Employer range · {match.minimumMonths ?? "Undisclosed"}{match.maximumMonths!=null ? "–"+match.maximumMonths : ""}{match.minimumMonths!=null ? " months" : ""}.</p>
    {evidence.proficiencies.map(({language,proficiency})=><p key={language}>{language} · recorded proficiency {proficiency}</p>)}
    {confirmations.length>0 && <p>Confirm proficiency in your profile for {confirmations.map(item=>item.item).join(", ")}.</p>}
    <details open={evidence.checks.some(check=>!check.passed) || undefined}><summary>Eligibility checks</summary>
      <ul>{evidence.checks.map(({id,label,passed})=><li key={id}>{label} · {passed ? "Passed" : "Failed"}</li>)}</ul>
      <p>Work location · {match.workLocation || "Undisclosed"}. Preferred location · {match.preferences.location || "Unspecified"}.</p>
    </details>
    {evidence.preferred.length>0 && <><h4>Preferred and listed skills</h4>
      <ul>{evidence.preferred.map(({item,evidence:proof})=><li key={item}>{item} · {proof ? "Documented as "+proof : "Missing from approved profile"}</li>)}</ul>
    </>}
    {evidence.transfers.length>0 && <><h4>Potential transferable skills</h4>
      <ul>{evidence.transfers.map(({documented,required})=><li key={documented+required}>{documented} may help with {required} · Confirm relevant experience</li>)}</ul>
    </>}
    {evidence.relatedWork.length>0 && <><h4>Related professional responsibilities</h4>
      <ul>{evidence.relatedWork.map(({role,evidence:proof},index)=><li key={index}>{role} · {proof}</li>)}</ul>
    </>}
    {(evidence.context.length>0 || evidence.responsibilities.length>0) && <><h4>Employer and profile evidence</h4>
      {evidence.responsibilities.length>0 && <ul>{evidence.responsibilities.map(item=><li key={item}>{item}</li>)}</ul>}
      {evidence.context.map(({label,evidence:values})=><p key={label}>{label} · {values.join(" · ")}</p>)}
    </>}
    {candidate && (evidence.gaps.length>0 || confirmations.length>0) && <><h4>Review your profile</h4>
      <ul>{[...new Set([...evidence.gaps,...(confirmations.length ? ["languages"] : [])])].map(key=>
        <li key={key}><Link href={sections[key][1]}>{sections[key][0]}</Link></li>)}</ul>
    </>}
  </>;
}
