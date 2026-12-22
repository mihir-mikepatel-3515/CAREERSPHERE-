import { redirect } from "next/navigation";

export const instant = false;

export default function DocumentsRedirectPage() {
  redirect("/candidate/dashboard#my-documents");
}
