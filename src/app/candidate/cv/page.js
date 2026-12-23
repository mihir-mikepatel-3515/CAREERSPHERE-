import { redirect } from "next/navigation";
import { connection } from "next/server";

export const instant = false;
export const metadata = { title: "Resume / CV Builder" };

export default async function CvRedirectPage({ searchParams }) {
  await connection();
  const resolved = await searchParams;
  const params = new URLSearchParams();
  if (resolved && typeof resolved === "object") {
    for (const [key, value] of Object.entries(resolved)) {
      if (typeof value === "string" && value) params.set(key, value);
    }
  }
  if (!params.has("kind")) params.set("kind", "cv");
  redirect(`/candidate/resume?${params.toString()}`);
}
