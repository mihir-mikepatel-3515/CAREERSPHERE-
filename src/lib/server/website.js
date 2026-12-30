import "server-only";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerConfig } from "@/lib/supabase/server-config.mjs";
import { landingCopy } from "@/lib/server/legacyWebsite";
import { defaults } from "@/lib/siteDefaults";
import { normalizeSpeechToText } from "@/lib/speech/registry.mjs";

const plain = (max, min=1) => z.string().trim().min(min).max(max).refine(value => !/[<>]/.test(value));
const destination = plain(350).refine(value => {
  if (/[\\\s]/.test(value) || /%0[ad]/i.test(value)) return false;
  try {
    const url = new URL(value,"https://local.invalid");
    if (value.startsWith("/")) return !value.startsWith("//") && url.origin==="https://local.invalid";
    return /^https:\/\//i.test(value) && url.protocol==="https:" && !url.username && !url.password;
  } catch { return false; }
});
const description = z.object({title:plain(110),text:plain(450)}).strict();
const speechToTextSchema = z.object({
  globalEnabled: z.boolean(),
  autoEnableLongText: z.boolean(),
  fields: z.record(z.string().min(1).max(80), z.object({ enabled: z.boolean() }).strict()),
}).strict().optional();

const templateIds = RESUME_TEMPLATES.map(template => template.id);
const hiddenTemplates = z.array(z.union([
  z.enum(templateIds),
  z.string().regex(/^enhancv-[a-z-]+$/),
])).max(templateIds.length + 10).refine(ids => templateIds.some(id => !ids.includes(id)));

export const documentSchema = z.object({
  landingVersion: z.literal(1).optional(),
  speechToText: speechToTextSchema,
  hiddenTemplates:hiddenTemplates.optional(),
  eyebrow:plain(80),title:plain(75),accent:plain(110),description:plain(450),
  notice:plain(220,0),support:plain(220,0),footer:plain(350),
  pillars:z.array(description).length(3),features:z.array(description).length(6),
  products:z.array(description.extend({
    kicker:plain(80),cta:plain(70),href:destination,tone:z.enum(["coral","violet"]),
    highlights:z.array(plain(120)).length(3),
  })).length(2),
  faqs:z.array(z.object({q:plain(180),a:plain(1200)}).strict()).min(1).max(20),
  links:z.array(z.object({group:plain(35),label:plain(60),href:destination}).strict()).min(1).max(32),
}).strict().refine(value => JSON.stringify(value).length <= 32000);

export async function publishedWebsite() {
  "use cache";
  cacheTag("site-copy");
  cacheLife({stale:30,revalidate:120,expire:3600});
  if (!getSupabaseServerConfig()) return defaults;
  try {
    const db = createSupabaseAdminClient();
    const {data,error} = await db.from("site_revisions").select("content").eq("published",true)
      .order("id",{ascending:false}).limit(1).maybeSingle();
    if (error) {
      console.warn("Website content unavailable. Using built-in copy.");
      return defaults;
    }
    const parsed = documentSchema.safeParse(data?.content);
    if (!parsed.success) return defaults;
    return {
      ...landingCopy(parsed.data),
      speechToText: normalizeSpeechToText(parsed.data.speechToText),
    };
  } catch {
    console.warn("Website content unavailable. Using built-in copy.");
    return defaults;
  }
}
