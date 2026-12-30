import { cache, Suspense } from "react";
import { connection } from "next/server";
import PublicPortfolioClient from "@/app/components/portfolio/PublicPortfolioClient";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publicIdentity } from "@/lib/portfolioIdentity.mjs";

const identity = cache(async slug => {
  if (!/^site-[a-f0-9-]{36}$/.test(slug)) return null;
  await connection();
  const {data,error} = await createSupabaseAdminClient().from("portfolio_publications")
    .select("snapshot").eq("slug",slug).maybeSingle();
  if (error) throw Error("Portfolio metadata unavailable");
  return publicIdentity(data?.snapshot);
});

export async function generateMetadata({params}) {
  const {slug} = await params;
  const info = await identity(slug);
  if (!info) return {title:"Live Portfolio",robots:{index:false}};
  const {title,description} = info;
  const url = process.env.NEXT_PUBLIC_APP_URL
    ? new URL("/p/"+slug, process.env.NEXT_PUBLIC_APP_URL).href : undefined;
  return {title,description,alternates:{canonical:url},openGraph:{title,description,url,type:"profile"}};
}

async function StructuredProfile({params}) {
  const info = await identity((await params).slug);
  return info && <script type="application/ld+json" dangerouslySetInnerHTML={{
    __html:JSON.stringify(info.schema).replace(/</g,"\\u003c"),
  }} />;
}

export default function PublicPortfolioShortSlugPage({params}) {
  return <>
    <Suspense fallback={null}><StructuredProfile params={params}/></Suspense>
    <PublicPortfolioClient />
  </>;
}
