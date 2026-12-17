import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getRequestSessionUser } from "@/lib/server/authStore";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to upload a resume." }, { status: 401 });
  try {
    const form = await request.formData(); const file = form.get("file");
    if (!file || typeof file.arrayBuffer !== "function") return Response.json({ success: false, message: "Choose a resume file." }, { status: 400 });
    if (file.size > MAX_FILE_SIZE) return Response.json({ success: false, message: "Resume must be 5 MB or smaller." }, { status: 413 });
    const extension = path.extname(file.name || "").toLowerCase();
    if (![".pdf", ".doc", ".docx"].includes(extension)) return Response.json({ success: false, message: "Upload a PDF, DOC, or DOCX file." }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const valid = extension === ".pdf" ? bytes.subarray(0, 5).toString() === "%PDF-" : extension === ".docx" ? bytes.subarray(0, 2).toString() === "PK" : bytes.subarray(0, 8).toString("hex").startsWith("d0cf11e0a1b11ae1");
    if (!valid) return Response.json({ success: false, message: "The file contents do not match the selected resume type." }, { status: 400 });
    const owner = String(user.id).replace(/[^a-zA-Z0-9_-]/g, ""); const token = randomUUID();
    const directory = process.env.PRIVATE_UPLOAD_DIR || path.join(process.cwd(), "private-uploads");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(path.join(directory, `${owner}-${token}${extension}`), bytes, { mode: 0o600, flag: "wx" });
    return Response.json({ success: true, resumeFile: `${owner}-${token}${extension}`, fileName: path.basename(file.name) });
  } catch (error) { console.error("Resume upload failed:", error); return Response.json({ success: false, message: "Unable to store the resume securely." }, { status: 500 }); }
}
