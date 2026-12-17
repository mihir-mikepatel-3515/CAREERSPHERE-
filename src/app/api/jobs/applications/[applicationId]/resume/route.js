import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";

export async function GET(request, { params }) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  const id = z.string().uuid().safeParse((await params).applicationId);
  if (!id.success) return Response.json({ success: false, message: "Resume not found." }, { status: 404 });
  try {
    const supabase = await createClient();
    const { data: application, error } = await supabase.from("applications").select("resume_file_path")
      .eq("id", id.data).eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!application?.resume_file_path || !application.resume_file_path.startsWith(`${user.id}/`)) {
      return Response.json({ success: false, message: "No uploaded resume is attached." }, { status: 404 });
    }
    const { data, error: signError } = await supabase.storage.from("candidate-resumes")
      .createSignedUrl(application.resume_file_path, 300, { download: true });
    if (signError) throw signError;
    return Response.redirect(data.signedUrl, 302);
  } catch (error) {
    console.error("Resume download link failed:", error);
    return Response.json({ success: false, message: "Unable to create a private resume download link." }, { status: 503 });
  }
}
