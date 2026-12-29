import { getResumeTemplateMeta } from "../../data/resumeTemplates.js";
import { capitalizeEntity, cleanExtractionArtifacts, formatResumeDate, normalizeBulletLines } from "../../lib/resumeNormalizer.mjs";
export const names = {
 professionalSummary:"Summary",workExperience:"Experience",education:"Education",technicalSkills:"Technical skills",
 projects:"Projects",certifications:"Certifications",languages:"Languages",achievements:"Achievements",
 publicationsResearch:"Publications & research",additionalInformation:"Additional information",customResumeSections:"Custom sections"
};
export const extras=["Career objective","Professional skills","Awards","Research","Teaching experience","Volunteer experience","Professional memberships","Conferences","Courses","Interests","References","Fellowships","Research interests","Custom section"];
export function styleFor(id,c={}){
 const t=getResumeTemplateMeta(id);
 const resolvedId=t.id;
 const academic=resolvedId==="ivy-league"||resolvedId==="elegant";
 const technical=resolvedId==="compact";
 const serif=t.fontFamily==="Georgia"||resolvedId==="ivy-league"||resolvedId==="elegant";
 const header=t.headerVariant||"Rule";
 return {layout:t.twoColumn?"Double":"Single",side:t.sidebarSide==="left"?"Left":"Right",width:t.width,
 layoutFamily:t.layoutFamily||"classic",
 font:t.fontFamily||(serif?"Georgia":technical?"Verdana":"Inter, Arial"),size:technical?12.8:14,weight:400,line:technical?1.28:1.4,space:technical?4:6,gap:technical?11:15,margin:resolvedId==="polished"||resolvedId==="ivy-league"?48:technical?28:38,
 headingSize:15.5,headings:serif?"Title":"Uppercase",divider:academic?"double":resolvedId==="polished"?"none":"solid",
 header,
 headerAlign:resolvedId==="ivy-league"?"center":"left",align:"left",
 contact:"Inline",skills:t.twoColumn||technical?"List":"Inline",date:"Short",density:technical?"compact":"standard",bullet:"•",photo:t.sidebarSide==="left"?"Left":"Right",paperSize:"a4",
 accentColor:t.defaultAccent,headingColor:"#162940",ink:"#243549",initials:false,numbers:resolvedId==="research",
 ...(t.monochrome?{headingColor:"#171717",ink:"#171717"}:{}),
 ...(resolvedId==="research"?{headingSize:18,size:15,margin:50,line:1.35}:{}),
 ...(resolvedId==="technical"?{skills:"Compact",gap:12,line:1.32}:{}),
 ...(resolvedId==="clinical"?{contact:"Stacked",size:13}:{}),
 ...(resolvedId==="elegant"?{gap:22,margin:50}:{}),
 ...(resolvedId==="polished"?{margin:44,headings:"Title"}:{}),
 ...c,showPhoto:t.supportsPhoto && c.showPhoto!==false};
}
export function sections(id,p,c){
 const t=getResumeTemplateMeta(id);
 const resolvedId=t.id;
 const extra=(p.customResumeSections||[]).map((item,i)=>["custom:"+i,item.sectionTitle||"Custom section"]);
 const labels={...names,...Object.fromEntries(extra)};
 const first=t.priority||[];
 const keys=[...new Set([...(c.order||[]),"professionalSummary",...first,...Object.keys(labels)])].filter(k=>Object.hasOwn(labels,k)&&k!=="customResumeSections");
 return keys.map(key=>({key,title:c.titles?.[key]||labels[key],hidden:c.hidden?.includes(key),secondary:c.columns?.[key]??(t.rail||["technicalSkills","certifications","languages","additionalInformation","achievements"]).includes(key)}));
}
function date(value,format){
 return formatResumeDate(value, format);
}
export function content(p,key,c){
 const join=(...a)=>a.filter(Boolean).join(" · ");
 const out=[];
 function add(text,kind="body",index=0){
   for(const line of String(text||"").split("\n").map(t=>t.trim()).filter(Boolean))out.push({text:line,kind,index,key});
 }
 if(key==="professionalSummary")add(cleanExtractionArtifacts(p[key]));
 else if(key.startsWith("custom:"))add(p.customResumeSections[Number(key.split(":")[1])]?.content);
 else if(key==="technicalSkills"){
   const skills=(p[key]||[]).map(x=>typeof x==="string"?x:x.skillName).filter(Boolean);
   add(skills.join(c.skills==="List"?"\n":c.skills==="Compact"?"  /  ":" · "));
 }else (p[key]||[]).forEach((x,i)=>{
   const company=capitalizeEntity(x.company);
   const institution=capitalizeEntity(x.institution);
   const project=capitalizeEntity(x.projectName);
   const title=join(capitalizeEntity(x.jobTitle),company,x.degree,institution,project,x.certificateName,x.language,x.title);
   const span=[date(x.startDate,c.date),x.isCurrent?"Present":date(x.endDate,c.date)].filter(Boolean).join(" – ");
   const rawGrade=cleanExtractionArtifacts(x.cgpa||x.gpa||x.grade||"");
   const gradeLabel=rawGrade?(/^(?:cgpa|gpa|grade)/i.test(rawGrade)?rawGrade:(/^\d+(\.\d+)?$/.test(rawGrade)&&Number(rawGrade)<=10?`CGPA: ${rawGrade}`:`Grade: ${rawGrade}`)):"";
   add((c.initials&&company?company[0].toUpperCase()+"  |  ":"")+title,"record",i);
   add(join(span,x.location,gradeLabel,capitalizeEntity(x.issuingOrganization),date(x.issueDate,c.date),date(x.dateReceived,c.date),capitalizeEntity(x.publisher),date(x.publicationDate,c.date),x.overallProficiency),"meta",i);
   for(const value of [x.description,x.details,x.technologies,x.projectUrl,x.url,x.credentialUrl])add(cleanExtractionArtifacts(value),"body",i);
   for(const value of [x.responsibilities,x.achievements])for(const text of normalizeBulletLines(value))add(c.bullet+" "+text,"body",i);
 });
 return out;
}
export function inspect(p,id,c,target){
 const checks=[];
 const check=(ok,key,message,ats=false)=>checks.push({ok:!!ok,key,message,ats});
 const visible=sections(id,p,c).filter(s=>!s.hidden);
 const text=k=>visible.some(s=>s.key===k)?content(p,k,c).map(r=>r.text).join(" "):"";
 const all=visible.map(s=>text(s.key)).join(" ");
 const personal=p.personalInfo;
 check(personal.fullName&&/@.+\./.test(personal.email)&&personal.mobile,"personalInfo","Include your name, email and phone.",true);
 check(text("technicalSkills"),"technicalSkills","Include relevant skills.",true);
 check(text("workExperience")||text("projects"),"workExperience","Show your work or projects.",true);
 check(text("education"),"education","Include your education.",true);
 check(c.layout==="Single","design","Single columns give parsers a clearer reading order.",true);
 check(!(c.showPhoto&&personal.profilePhoto)&&!c.initials,"design","Remove photos and initials for strict parsers.",true);
 check(c.line>=1.2&&c.size>=13,"design","Increase type size or leading for readability.");
 check(!/[�\u0000]/.test(all),"personalInfo","Check unsupported text characters.",true);
 check(text("professionalSummary").split(/\s+/).length>=8,"professionalSummary","Explain your role and strengths in a short summary.");
 for(const s of visible){
   const t=text(s.key);
   if(!t){if(p[s.key]?.length||s.key.startsWith("custom:"))check(false,s.key,"Complete or hide "+s.title);continue}
   if(names[s.key])check(s.title===names[s.key],s.key,"Consider the standard heading "+names[s.key],true);
   check(!/\b(responsible for|worked on|helped with|duties included)\b/i.test(t),s.key,"Start with an action verb in "+s.title);
   check(!/\b(teh|recieve|managment|experiance|responsable|sucessful)\b|\b(\w+)\s+\2\b/i.test(t),s.key,"Review spelling or repeated words in "+s.title);
   check(!/(\b\w+ \w+ \w+\b).{1,100}\1/i.test(t),s.key,"Vary repeated phrases in "+s.title);
   check(t.length<(s.key==="professionalSummary"?600:5000),s.key,"Shorten "+s.title+" for easier scanning.");
   if(Array.isArray(p[s.key]))check(!p[s.key].some(x=>x.startDate&&x.endDate&&!x.isCurrent&&Date.parse(x.startDate)>Date.parse(x.endDate)),s.key,"Check reversed dates in "+s.title);
 }
 const words=new Set((all+" "+p.professionalHeadline).toLowerCase().match(/[\p{L}][\p{L}\d+#.-]*/gu));
 const terms=[...new Set(target.toLowerCase().match(/[\p{L}][\p{L}\d+#-]{2,}/gu))].filter(w=>!/^and$|^(the|for|you|with|our|from|that|are|will|this|have|your|can|years|required|work)$/.test(w));
 const missing=terms.filter(w=>!words.has(w));
 if(terms.length)check(missing.length<=terms.length/2,"technicalSkills","Review job terminology. Include only verified skills.",true);
 return {checks,missing};
}
