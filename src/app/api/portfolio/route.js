import { createClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { profileProgress } from "@/lib/profileProgress.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { resolvePortfolioTemplateId } from "@/data/portfolioTemplates";
import { publication } from "@/lib/publication.mjs";

const respond=(message,status=200)=>Response.json(typeof message==="string"?{message}:message,{status,headers:{"Cache-Control":"no-store"}});
const table="portfolio_publications";

export async function GET(request){
 const slug=new URL(request.url).searchParams.get("slug");
 if(!/^site-[a-f0-9-]{36}$/.test(slug))return respond("Not found.",404);
 const {data,error}=await createSupabaseAdminClient().from(table).select("snapshot").eq("slug",slug).maybeSingle();
 if(error)return respond("Unable to retrieve publication.",503);
 return data?respond(data.snapshot):respond("Not found.",404);
}

async function change(request){
 if(!request.headers.get("content-type")?.startsWith("application/json"))return respond("JSON required.",415);
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)return respond("Please sign in.",401);
 const limited=await enforceRateLimit(request,"portfolio-publish",{userId:user.id,limit:30,windowSeconds:60});
 if(limited)return limited;
 const input=await request.json().catch(()=>null);
 const id=input?.id;
 if(typeof id!=="string"||!id||id.length>128)return respond("Select a portfolio.",400);
 const admin=createSupabaseAdminClient();
 if(request.method==="DELETE"){
   const {error}=await admin.from(table).delete().eq("owner_id",user.id).eq("portfolio_id",id);
   return error?respond("Could not unpublish.",503):respond({success:true});
 }
 const keys=["careersphere-profile-"+user.id,"careersphere-portfolios-"+user.id];
 const {data,error}=await db.from("user_data").select("data_key,data").eq("user_id",user.id).in("data_key",keys);
 if(error)return respond("Unable to retrieve saved data.",503);
 const [profile,collection]=keys.map(k=>data.find(row=>row.data_key===k)?.data);
 if(!profileProgress(profile).portfolioUnlocked)return respond("Complete 50% of your Master Profile first.",403);
 const item=collection?.portfolios?.find(x=>x.id===id);
 if(!item)return respond("Save this portfolio before publishing.",409);
 const snapshot=publication(profile,item.customizations||{},input.photo);
 snapshot.template=resolvePortfolioTemplateId(item.selectedTemplate);
 const published_at=new Date().toISOString();
 const result=await admin.from(table).upsert({owner_id:user.id,portfolio_id:id,snapshot,published_at},{onConflict:"owner_id,portfolio_id",defaultToNull:false}).select("slug").single();
 return result.error?respond("Unable to publish. Your draft is safe.",503):respond({slug:result.data.slug,publishedAt:published_at});
}
export const POST=change;
export const DELETE=change;
