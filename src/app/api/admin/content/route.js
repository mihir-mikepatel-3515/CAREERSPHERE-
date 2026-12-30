import { revalidateTag } from "next/cache";
import { z } from "zod";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { documentSchema } from "@/lib/server/website";
import { landingCopy } from "@/lib/server/legacyWebsite";
import { defaults } from "@/lib/siteDefaults";
import { normalizeSpeechToText } from "@/lib/speech/registry.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const privateResponse = {headers:{"Cache-Control":"private, no-store"}};
const input = z.object({expected:z.number().int().nonnegative(),publish:z.boolean(),content:documentSchema}).strict();

export async function GET(request) {
  const user = await getAdminSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator required.",user ? 403 : 401);
  const db = createSupabaseAdminClient();
  const revision = new URL(request.url).searchParams.get("revision");
  if (revision !== null && !/^[1-9][0-9]{0,8}$/.test(revision)) return jsonError("Invalid version.",400);
  const table = () => db.from("site_revisions");
  const [selected,history,live] = await Promise.all([
    (revision ? table().select("id,content").eq("id",revision) : table().select("id,content"))
      .order("id",{ascending:false}).limit(1).maybeSingle(),
    table().select("id,created_at,published").order("id",{ascending:false}).limit(40),
    table().select("id,content").eq("published",true).order("id",{ascending:false}).limit(1).maybeSingle(),
  ]);
  if (selected.error || history.error || live.error) return jsonError("Cannot load website versions.",503);
  if (revision && !selected.data) return jsonError("Version unavailable.",404);
  const rawContent = selected.data?.content || defaults;
  const normalizedContent = {
    ...landingCopy(rawContent),
    speechToText: normalizeSpeechToText(rawContent.speechToText),
  };
  const liveSpeechToText = normalizeSpeechToText(live.data?.content?.speechToText);
  return Response.json({content:normalizedContent, history:history.data,
    latest:history.data[0]?.id || 0, live:live.data?.id || 0, liveSpeechToText},privateResponse);
}

export async function POST(request) {
  const user = await getAdminSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator required.",user ? 403 : 401);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return jsonError("JSON required.",415);
  const limited = await enforceRateLimit(request,"site-content",{userId:user.id,limit:30});
  if (limited) return limited;
  const parsed = input.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) {
    const field = parsed.error.issues[0].path.slice(1).join(" · ");
    return jsonError("Check "+(field || "the content size")+". Use plain text and local paths or HTTPS links.",400);
  }
  const {expected,publish,content} = parsed.data;
  const {data,error} = await createSupabaseAdminClient().rpc("save_site_revision",{
    expected,editor:user.id,release_now:publish,document:{ ...content, landingVersion: 1 },
  });
  if (error) return jsonError("Unable to save website content.",503);
  if (!data) return jsonError("Another editor saved a version. Copy your edits before reloading.",409);
  if (publish) revalidateTag("site-copy",{expire:0});
  return Response.json({id:data},privateResponse);
}
