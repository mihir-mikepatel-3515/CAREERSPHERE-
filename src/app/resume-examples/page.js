"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ResumeExamplesRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/templates?tab=examples");
  }, [router]);
  return null;
}
