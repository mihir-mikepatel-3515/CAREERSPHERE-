import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({message:"Please sign in."},{status:401});
  const db = await createClient();
  const [saved,tracked] = await Promise.all([
    db.from("saved_jobs").select("job_id").eq("user_id",user.id),
    db.from("applications").select("job_id,status,external_id:job_snapshot->>external_job_id")
      .eq("user_id",user.id),
  ]);
  if (saved.error || tracked.error) return Response.json({message:"Activity unavailable."},{status:503});
  return Response.json({
    jobs:saved.data.map(row=>({id:row.job_id})),
    applications:tracked.data.map(row=>({jobId:row.job_id || row.external_id,status:row.status})),
  },{headers:{"Cache-Control":"private, no-store"}});
}
