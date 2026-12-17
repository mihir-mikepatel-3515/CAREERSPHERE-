import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const BUCKET = "candidate-resumes";
const MIME_TYPES = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function hasValidMagicBytes(extension, bytes) {
  if (extension === ".pdf") return bytes.subarray(0, 5).toString() === "%PDF-";
  if (extension === ".docx") return bytes.subarray(0, 4).toString("hex") === "504b0304";
  if (extension === ".doc") return bytes.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1";
  return false;
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to upload a resume." }, { status: 401 });
  const rateLimited = await enforceRateLimit(request, "resume-upload", { limit: 10, windowSeconds: 3600, userId: user.id });
  if (rateLimited) return rateLimited;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file.arrayBuffer !== "function") {
      return Response.json({ success: false, message: "Choose a resume file." }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ success: false, message: "Resume must be 5 MB or smaller." }, { status: 413 });
    }
    const originalName = String(file.name || "resume").split(/[\\/]/).pop();
    const extension = originalName.toLowerCase().match(/\.(pdf|doc|docx)$/)?.[0] || "";
    if (!extension) return Response.json({ success: false, message: "Upload a PDF, DOC, or DOCX file." }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!hasValidMagicBytes(extension, bytes)) {
      return Response.json({ success: false, message: "The file contents do not match the selected resume type." }, { status: 400 });
    }

    const safeName = originalName.normalize("NFKC").replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(-100) || `resume${extension}`;
    const path = `${user.id}/${randomUUID()}-${safeName}`;
    const supabase = await createClient();
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
      contentType: MIME_TYPES[extension],
      cacheControl: "3600",
      upsert: false,
    });
    if (error) throw error;
    return Response.json({ success: true, resumeFile: path, fileName: safeName });
  } catch (error) {
    console.error("Supabase resume upload failed:", error);
    return Response.json({ success: false, message: "Unable to store the resume. Verify the candidate-resumes bucket migration." }, { status: 503 });
  }
}
