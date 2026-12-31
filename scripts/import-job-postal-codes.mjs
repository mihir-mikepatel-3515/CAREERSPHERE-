import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!["http://127.0.0.1:54321","http://localhost:54321"].includes(url) || !key) {
  throw Error("This importer requires isolated local Supabase.");
}
const admin = createClient(url,key,{auth:{persistSession:false}});
const file = await readFile(new URL("../src/data/job-geography/india-post.csv",import.meta.url),"utf8");
const rows = file.trim().split("\n").slice(1).map(line => {
  const [postal_code,state,district,lat,lon] = line.split(",");
  if (!/^[1-9]\d{5}$/.test(postal_code) || lon == null) throw Error("Invalid postal snapshot record.");
  return {postal_code,state:state || null,district:district || null,lat:lat ? Number(lat) : null,lon:lon ? Number(lon) : null};
});
for (let i=0;i<rows.length;i+=750) {
  const {error} = await admin.from("job_india_postal_codes").upsert(rows.slice(i,i+750));
  if (error) throw Error(error.message);
}
console.log(`Imported ${rows.length} India Post codes into local Supabase.`);
