import { z } from "zod";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";

const requestSchema = z.object({
  email: z.string().trim().email().max(254),
  bundle: z.object({ version: z.literal(1), exportedAt: z.string().datetime(), sections: z.record(z.string(), z.unknown()).refine((value) => Object.keys(value).length <= 7) }),
});

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  const rateLimited = await enforceRateLimit(request, "auth-export-email", { userId: user?.id, limit: 3, windowSeconds: 86400 });
  if (rateLimited) return rateLimited;
  if (!user) return jsonError("Please sign in first.", 401);
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid export request.", 400);
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) return jsonError("Email export is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.", 503);
  const attachment = JSON.stringify(parsed.data.bundle, null, 2);
  if (Buffer.byteLength(attachment) > 5 * 1024 * 1024) return jsonError("Export is too large to send by email. Download the file instead.", 413);
  try {
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ from, to: [parsed.data.email], subject: "Your CareerSphere data export", text: "Your requested CareerSphere data export is attached.", attachments: [{ filename: "careersphere-export.json", content: Buffer.from(attachment).toString("base64") }] }) });
    if (!response.ok) {
      console.error("Resend export failed:", response.status, (await response.text()).slice(0, 500));
      return jsonError("Email delivery failed. You can download the export instead.", 502);
    }
    return Response.json({ success: true });
  } catch (error) {
    console.error("Email export error:", error);
    return jsonError("Unable to send the export email.", 502);
  }
}
