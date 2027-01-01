import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { normalizeCandidateSearch } from "@/lib/jobs/search-core.mjs";

const headers = {"Cache-Control":"private, no-store"};
const reply = (payload,status=200) => Response.json(payload,{headers,status});

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return reply({message:"Sign in to view recent searches."},401);
  const limited = await enforceRateLimit(request,"job-search-history-read",{limit:40,userId:user.id});
  if (limited) return limited;
  const db = await createClient();
  const {data,error} = await db.from("job_search_history").select("search_key,filters,searched_at")
    .eq("user_id",user.id).order("searched_at",{ascending:false}).limit(12);
  return error ? reply({message:"Recent searches are unavailable."},503) : reply({recent:data});
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return reply({message:"Sign in to remember a search."},401);
  const limited = await enforceRateLimit(request,"job-search-history-write",{limit:30,userId:user.id});
  if (limited) return limited;
  const body = await request.json().catch(()=>null);
  const filters = normalizeCandidateSearch(body?.filters);
  if (!filters || !Object.keys(filters).length) return reply({message:"Invalid search filters."},400);
  const db = await createClient();
  const {error} = await db.rpc("record_job_search",{p_filters:filters});
  return error ? reply({message:"Unable to remember this search."},503) : reply({success:true},201);
}

export async function DELETE(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return reply({message:"Sign in to clear recent searches."},401);
  const limited = await enforceRateLimit(request,"job-search-history-delete",{limit:10,userId:user.id});
  if (limited) return limited;
  const db = await createClient();
  const {error} = await db.from("job_search_history").delete().eq("user_id",user.id);
  return error ? reply({message:"Unable to clear recent searches."},503) : reply({success:true});
}
