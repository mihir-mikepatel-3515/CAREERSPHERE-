import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAdminSessionUser } from "@/lib/server/authStore";
import AdminShell from "../components/admin/AdminShell";

export const metadata = {
  title: {
    default: "Admin Portal",
    template: "%s | Admin · CareerSphere",
  },
  description: "CareerSphere administration portal for jobs, users, categories, and platform settings.",
  robots: { index: false, follow: false },
};

export const instant = false;

export default function AdminLayout({ children }) {
  return <Suspense fallback={<p role="status">Checking administrator access…</p>}><AuthorizedAdmin>{children}</AuthorizedAdmin></Suspense>;
}

async function AuthorizedAdmin({ children }) {
  await connection();
  const user = await getAdminSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/candidate/dashboard");
  return <AdminShell initialSession={{id:user.id,email:user.email}}>{children}</AdminShell>;
}
