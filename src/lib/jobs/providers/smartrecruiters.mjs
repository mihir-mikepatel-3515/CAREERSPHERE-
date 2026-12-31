import { normalizeJob, normalizeJobType, stripMarkup } from "../normalize.js";

export const boards = ["BoschGroup", "AccorHotel", "NielsenIQ", "SGS", "TurnerTownsend",
  "SikaAG", "VeoliaEnvironnementSA", "TUVSUD", "RentokilInitial", "BureauVeritas",
  "PublicisGroupe", "Eurofins", "Experian", "Ramboll", "ColliersInternationalEMEA",
  "HitachiSolutions", "AECOM2", "Vestas", "SyngentaGroup", "Believe"];
export const buildUnits = () => boards.map(board => ({board}));

async function get(url) {
  await new Promise(resolve => setTimeout(resolve, 550));
  const response = await fetch(url, {cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw Error("SmartRecruiters HTTP " + response.status);
  return response.json();
}

export async function fetchJobs({params, cursor={}}) {
  const {board}=params;
  if (!boards.includes(board)) throw Error("Unknown company");
  const offset=Number(cursor.offset||0);
  if (!Number.isSafeInteger(offset)||offset<0) throw Error("Invalid page");
  const url="https://api.smartrecruiters.com/v1/companies/"+board+"/postings";
  const page=await get(url+"?country=in&region=GJ&limit=10&offset="+offset);
  if (!Array.isArray(page.content)||!Number.isSafeInteger(page.totalFound)||page.totalFound<0||(!page.content.length && page.totalFound>offset)) throw Error("Invalid posting response");
  const jobs=[];
  for(const item of page.content){
    if(!/^\d+$/.test(item.id)||item.location?.country!=="in"||item.location.region!=="GJ") continue;
    const detail=await get(url+"/"+item.id);
    if(!/^https:\/\/jobs\.smartrecruiters\.com\//.test(detail.postingUrl)||!item.releasedDate) continue;
    const sections=detail.jobAd?.sections || {};
    const job=normalizeJob({
      title:item.name,company:item.company.name,location:[item.location.city,"Gujarat","India"].filter(Boolean).join(", "),
      country:"India",remote:!!item.location.remote,jobType:normalizeJobType(item.typeOfEmployment?.label),
      description:[item.location.hybrid?"Hybrid":"",sections.jobDescription?.text,sections.qualifications?.text,sections.additionalInformation?.text].filter(Boolean).join("\n"),
      category:item.industry?.label||item.department?.label||"Other",postedAt:item.releasedDate,
      source:"smartrecruiters",sourceName:"SmartRecruiters",externalId:board+":"+item.id,sourceUrl:detail.postingUrl
    });
    if(job) {
      const details=[["Responsibilities",sections.jobDescription],["Qualifications",sections.qualifications],["Additional information",sections.additionalInformation]]
        .filter(([,section])=>section?.text).map(([heading,section])=>heading+"\n"+stripMarkup(section.text)).join("\n\n");
      jobs.push({...job,listingDetails:details.slice(0,12000),originalPostedAt:item.releasedDate,
        originalLanguage:detail.language?.code,applyUrl:detail.applyUrl || detail.postingUrl});
    }
  }
  if(jobs.length!==page.content.length)throw Error("Incomplete posting response");
  const next=offset+page.content.length;
  return {jobs,hasMore:next>offset && next<page.totalFound,cursor:{offset:next}};
}
