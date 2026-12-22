"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getProfileData, updateProfileSection } from "@/lib/profileManager";
import s from "../../../focus/Focus.module.css";

export default function Preferences() {
  const router = useRouter();
  const [p, set] = useState(() => getProfileData().careerPreferences);
  const [error, report] = useState("");
  return (
    <div className={s.wrap}>
      <h1>Job preferences</h1>
      <form
        className={s.box}
        onSubmit={(e) => {
          e.preventDefault();
          const cleaned = {
            ...p,
            preferredLocations: p.preferredLocations
              .map((v) => v.trim())
              .filter(Boolean),
            employmentTypes: p.employmentTypes
              .map((v) => v.trim().toLowerCase().replaceAll(" ", "-"))
              .filter(Boolean),
          };
          const result = updateProfileSection("careerPreferences", cleaned);
          if (!result.success) {
            report(result.message);
            return;
          }
          const query = new URLSearchParams({
            q: p.targetJobTitles || "",
            location: cleaned.preferredLocations[0] || "",
            remote: p.workMode === "Remote" ? "true" : "",
            jobType: cleaned.employmentTypes[0] || "",
          });
          router.push("/candidate/jobs?" + query);
        }}
      >
        <label>
          Desired role
          <input
            value={p.targetJobTitles || ""}
            onChange={(e) => set({ ...p, targetJobTitles: e.target.value })}
          />
        </label>
        <label>
          Preferred locations, separated by commas
          <input
            value={p.preferredLocations.join(",")}
            onChange={(e) =>
              set({ ...p, preferredLocations: e.target.value.split(",") })
            }
          />
        </label>
        <label>
          Employment types, separated by commas
          <input
            value={p.employmentTypes.join(",")}
            onChange={(e) =>
              set({ ...p, employmentTypes: e.target.value.split(",") })
            }
          />
        </label>
        <label className={s.check}>
          <input
            type="checkbox"
            checked={p.workMode === "Remote"}
            onChange={(e) =>
              set({ ...p, workMode: e.target.checked ? "Remote" : "" })
            }
          />
          Remote only
        </label>
        <p>Search uses the first location and employment type.</p>
        <button className={s.primary}>Save and search</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </div>
  );
}
