import { createClient } from "@/lib/supabase/server";
import { migrateToMasterProfile } from "@/lib/masterProfileSchema";
import { createProfileProposals, prepareApprovedProfile } from "@/lib/profileManager";
import { identityChange, educationIssue, normalizeEducation } from "@/lib/approvalSession.mjs";
import { detectDataMismatches } from "@/lib/dataMismatch";
import { canonicalSkill, orderedSkills } from "@/lib/profileSemantic";

const fail = (message, status = 400) => Response.json({message}, {status});
const stale = () => fail("This review changed elsewhere. Refresh before continuing.",409);

function apply(profile, item) {
  if (item.path === "education" && item.action !== "DELETE") {
    const issue = educationIssue(item.proposedValue);
    if (issue) throw Error(issue);
  }
  if (item.path === "personalInfo.email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.proposedValue)) {
    throw Error("Enter a valid professional email address.");
  }
  if (["personalInfo.fullName","personalInfo.email"].includes(item.path) &&
      (typeof item.proposedValue !== "string" || !item.proposedValue.trim())) throw Error("Enter a valid identity value.");
  if (["technicalSkills","softSkills"].includes(item.path)) {
    const records = profile[item.path];
    if (item.action === "REORDER") {
      const ordered = orderedSkills(records,item.proposedValue);
      if (!ordered || records.some((r,i)=>canonicalSkill(r)!==canonicalSkill(item.oldValue[i]))) throw Error("Skills changed. Review the order.");
      return {...profile,[item.path]:ordered};
    }
    if (item.action === "DELETE" && !item.recordId) {
      const name = canonicalSkill(item.oldValue || item.proposedValue);
      return {...profile,[item.path]:records.filter(r=>canonicalSkill(r)!==name)};
    }
  }
  const preview = createProfileProposals([item],"AI_TEXT",true,profile);
  if (preview.unchanged && !preview.success) return profile;
  if (typeof item.proposedValue==="string" && preview.added?.length &&
      String(preview.added[0].oldValue ?? "")!==String(item.oldValue ?? "")) {
    item.oldValue=preview.added[0].oldValue;
    item.requiresReview=true;
    throw Error("This field changed since extraction. Check the current value and edit before approving.");
  }
  if (item.recordId && item.oldValue && typeof item.oldValue === "object") {
    const current = profile[item.path]?.find?.(row=>row.id===item.recordId);
    if (!current || Object.keys(item.oldValue).some(k=>JSON.stringify(current[k])!==JSON.stringify(item.oldValue[k]))) {
      throw Error("This record changed. Review your latest profile before retrying.");
    }
  }
  return prepareApprovedProfile(structuredClone(profile),[item]);
}

export async function GET() {
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if (!user) return fail("Sign in again.",401);
  const {data,error}=await db.from("user_data").select("data")
    .eq("user_id",user.id).eq("data_key","careersphere-review-"+user.id).maybeSingle();
  if (error) return fail("Could not load remaining approvals.",503);
  return Response.json({owner:user.id,review:data?.data ?? null},{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("JSON required.",415);
  const db = await createClient();
  const {data:{user}} = await db.auth.getUser();
  if (!user) return fail("Sign in again.",401);
  const raw = await request.text();
  if (raw.length > 1024*1024) return fail("Review is too large.",413);
  let body;
  try { body=JSON.parse(raw); } catch { return fail("Invalid review."); }
  if (body?.owner !== user.id) return fail("Your session changed. Sign in again.",403);
  const key = "careersphere-review-"+user.id;
  const keys = new Set(Array.isArray(body.approve) ? body.approve : []);
  const {data,error} = await db.from("user_data").select("data_key,data").eq("user_id",user.id)
    .in("data_key",keys.size ? [key,"careersphere-profile-"+user.id] : [key]);
  if (error) return fail("Could not verify your review.",503);
  const review = data.find(row=>row.data_key===key)?.data || {};
  if ((review.revision ?? null)!==body.revision) return stale();
  const stored = data.find(row=>row.data_key!==key)?.data ?? null;
  const rows = keys.size ? review.items : body.items;
  if (!Array.isArray(rows) || rows.some(row=>!row?._uiKey || typeof row.path!=="string") ||
      new Set(rows.map(row=>row._uiKey)).size!==rows.length) return fail("Invalid review items.");
  let profile = keys.size ? migrateToMasterProfile(structuredClone(stored || {})) : null;
  let changed = false;
  const items = rows.map(normalizeEducation);
  if (keys.size) {
    const pending = items.filter(i=>!i.saved && !i.rejected);
    for (const item of pending) {
      if (["personalInfo.fullName","personalInfo.email"].includes(item.path)) {
        item.oldValue = profile.personalInfo?.[item.path.split(".")[1]] || "";
      }
    }
    const blocking = pending.filter(identityChange);
    const accepting = blocking.find(i=>keys.has(i._uiKey) && keys.size===1 &&
      body.accept===i._uiKey && body.current===i.oldValue);
    for (const item of pending) {
      if (!keys.has(item._uiKey) || !item.selected || item.requiresReview) continue;
      if (blocking.length && item!==accepting) {
        item.saveError = identityChange(item) ? "" : "Resolve the name or contact email first.";
        continue;
      }
      const conflict = detectDataMismatches([item],profile).conflicts.find(c=>c.severity==="critical");
      if (conflict && !accepting) { item.requiresReview=true; item.saveError=conflict.reason; continue; }
      try {
        profile = apply(profile,item);
        changed = true;
        Object.assign(item,{saved:true,selected:false,saveError:""});
      } catch (err) {
        item.saveError = err instanceof TypeError ? "Check the proposed fields." : err.message;
      }
    }
  }
  const next = {revision:crypto.randomUUID(),items:items.filter(i=>!i.saved && !i.rejected)};
  const {data:ok,error:writeError} = await db.rpc("commit_profile_review",{
    expected_revision:body.revision,next_review:next,expected_profile:changed ? stored : null,
    next_profile:changed ? {...profile,updatedAt:new Date().toISOString()} : null
  });
  if (writeError) return fail("Could not save this review. Retry when connected.",503);
  if (!ok) return stale();
  return Response.json({revision:next.revision,items});
}
