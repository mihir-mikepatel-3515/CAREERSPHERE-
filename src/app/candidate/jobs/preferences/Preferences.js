"use client";

import { useRouter } from "next/navigation";
import JobPreferences from "@/app/components/jobs/JobPreferences";
import styles from "../../../focus/Focus.module.css";

export default function Preferences() {
  const router = useRouter();
  return <div className={styles.wrap}><JobPreferences onSaved={() => router.push("/candidate/jobs")} /></div>;
}
