// Publish only visible fields. Keep hidden sections and the private draft out of the response.
const fields={
 workExperience:["experience","jobTitle company location startDate endDate isCurrent responsibilities achievements"],
 education:["education","degree institution fieldOfStudy startDate endDate grade"],
 projects:["projects","projectName name title role description technologies projectUrl sourceUrl highlights caseStudy stars"],
 languages:["skills","language name"],publicationsResearch:["certifications","title publisher publicationDate"],
 technicalSkills:["skills","skillName name"],softSkills:["skills","skillName name"],
 certifications:["certifications","certificateName issuingOrganization issueDate credentialUrl"],
 achievements:["testimonials","title description"],measurableAchievements:["testimonials","achievementTitle impact"],
 portfolioLinks:["contact","platform customPlatform url"]
};
function pick(data,keys){
 return Object.fromEntries(keys.split(" ").filter(key=>["string","number","boolean"].includes(typeof data?.[key])).map(key=>[key,data[key]]));
}
export function publication(p,c,photo){
 const visible=new Set(c.visibleSections||[]);
 const customizations=pick(c,"title tagline visualMode themeMode accentColor animations fontStyle cardRadius showPhoto showEmail showPhone showLocation showSocial background navigation projectStyle availabilityStatus extraTitle extraBody");
 customizations.visibleSections=[...visible];
 customizations.sectionOrder=c.sectionOrder?.filter(key=>visible.has(key));
 const personalInfo=pick(p.personalInfo,"fullName headline");
 const profile={personalInfo,professionalHeadline:p.professionalHeadline};
 if(visible.has("contact")){
   if(c.showEmail===true)Object.assign(personalInfo,pick(p.personalInfo,"email"));
   if(c.showPhone===true)Object.assign(personalInfo,pick(p.personalInfo,"mobile phone"));
   if(c.showLocation===true)Object.assign(personalInfo,pick(p.personalInfo,"city country location"));
   if(c.showSocial===true)profile.socialLinks=pick({...p.socialLinks,...Object.fromEntries(Object.entries(c.social||{}).filter(([,url])=>url))},"linkedin github website");
 }
 if(visible.has("about"))profile.professionalSummary=c.about||p.professionalSummary;
 if(c.showPhoto===true&&typeof photo==="string"&&photo.length<2850000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(photo))personalInfo.profilePhoto=photo;
 for(const [key,[section,allowed]] of Object.entries(fields)){
   if(!visible.has(section))continue;
   if(key==="portfolioLinks"&&c.showSocial!==true)continue;
   const rows=key==="projects"?[...(p.projects||[]),...(c.selectedProjects||[])]:(p[key]||[]);
   profile[key]=rows.filter(x=>x&&!x.isDeleted&&x.includeInPortfolio!==false).map(x=>{
     if(typeof x==="string")return x;
     const row=pick(x,allowed);
     if(key==="projects"){
       const k=x.id||x.projectName||x.name||x.title;
       if(c.projectCopy?.[k])row.description=c.projectCopy[k];
       const image=c.projectImages?.[k]||x.imageUrl||x.coverImage;
       if(typeof image==="string"&&/^(data:image\/(png|jpeg|webp);base64,|https:\/\/)/.test(image))row.image=image;
     }
     return row;
   });
 }
 if(profile.projects&&c.featuredProjects){
   const names=c.featuredProjects.toLowerCase().split(",").map(x=>x.trim());
   const subset=profile.projects.filter(x=>names.includes((x.projectName||x.name||x.title||"").toLowerCase()));
   if(subset.length)profile.projects=subset;
 }
 return {profile,customizations};
}
