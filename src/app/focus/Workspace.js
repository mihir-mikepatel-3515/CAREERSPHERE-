"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Files,
  FileText,
  GraduationCap,
  BriefcaseBusiness,
  Bookmark,
  Settings,
} from "lucide-react";
import Navbar from "../components/layout/Navbar";
import { getSavedJobs } from "@/lib/storage";
import { listResumes } from "@/services/resumeService";
import { getCurrentMember } from "@/lib/memberAuth";
import s from "./Focus.module.css";

const navigation = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["documents", "My Documents", Files],
  ["resume", "Resume Builder", FileText],
  ["cv", "CV Builder", GraduationCap],
  ["jobs", "Jobs", BriefcaseBusiness],
  ["saved-jobs", "Saved Jobs", Bookmark],
  ["settings", "Settings", Settings],
];

export function Workspace({ children }) {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    document
      .querySelector('[aria-label="Candidate workspace"] [aria-current]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [path]);
  return (
    <div className={s.shell}>
      <Navbar />
      <div className={s.body}>
        <label className={s.mobileNav}>
          Go to
          <select
            value={path.split("/")[2]}
            onChange={(event) =>
              router.push("/candidate/" + event.target.value)
            }
          >
            {!navigation.some(([id]) => id === path.split("/")[2]) && (
              <option value={path.split("/")[2]}>Current page</option>
            )}
            {navigation.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <nav aria-label="Candidate workspace" className={s.nav}>
          {navigation.map(([id, label, Icon]) => (
            <Link
              key={id}
              href={"/candidate/" + id}
              aria-current={path.split("/")[2] === id ? "page" : undefined}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <main className={s.scroll} key={path}>
          {children}
        </main>
      </div>
    </div>
  );
}

export default function Library({ all = false }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    const refresh = () => {
      if (getCurrentMember()?.id)
        setData({
          docs: listResumes()
            .slice()
            .sort((a, b) => String(b.updatedAt).localeCompare(a.updatedAt)),
          jobs: getSavedJobs(),
        });
    };
    queueMicrotask(refresh);
    const cancel = new AbortController();
    if (!all)
      fetch("/api/jobs/saved", { cache: "no-store", signal: cancel.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((payload) => {
          if (Array.isArray(payload?.jobs))
            setData(
              (current) =>
                current && {
                  ...current,
                  jobs: [
                    ...new Map(
                      [...payload.jobs, ...current.jobs].map((j) => [
                        String(j.id),
                        j,
                      ]),
                    ).values(),
                  ],
                },
            );
        })
        .catch(() => {});

    window.addEventListener("storage", refresh);
    return () => {
      cancel.abort();
      window.removeEventListener("storage", refresh);
    };
  }, [all]);
  return (
    <div className={s.wrap}>
      <h1>{all ? "My Documents" : "What would you like to do?"}</h1>
      <div className={s.actions}>
        {[
          ["resume", "Create Resume"],
          ["cv", "Create CV"],
          ["jobs", "Find Jobs"],
          ["documents", "My Documents"],
        ]
          .slice(0, all ? 2 : 4)
          .map(([key, title]) => {
            const Icon = navigation.find((item) => item[0] === key)[2];
            return (
              <Link key={key} href={"/candidate/" + key}>
                <Icon size={23} />
                {title} →
              </Link>
            );
          })}
      </div>
      <section className={s.box}>
        <h2>{all ? "Saved on this browser" : "Recent documents"}</h2>
        {!data ? (
          <p>Loading documents…</p>
        ) : !data.docs.length ? (
          <p>Start a resume or CV above. Your drafts will appear here.</p>
        ) : (
          data.docs.slice(0, all ? undefined : 3).map((d) => (
            <Link
              className={s.line}
              key={d.id}
              href={
                "/candidate/" +
                (d.kind === "cv" || d.resumeFormat === "academic-cv"
                  ? "cv"
                  : "resume") +
                "?id=" +
                encodeURIComponent(d.id)
              }
            >
              {d.title}{" "}
              <span>
                {d.kind === "cv" || d.resumeFormat === "academic-cv"
                  ? "CV"
                  : "Resume"}{" "}
                →
              </span>
            </Link>
          ))
        )}
      </section>
      {all ? (
        <details className={s.box}>
          <summary>Earlier documents and exports</summary>
          <p>Open your original tools to print or export previous work.</p>
          <div className={s.row}>
            {[
              ["resume", "Resume"],
              ["cv", "CV"],
              ["portfolio", "Portfolio"],
              ["cover-letters", "Letters"],
              ["profile", "Profile history"],
            ].map(([key, title]) => (
              <Link key={key} href={"/candidate/" + key + "?archive=1"}>
                {title}
              </Link>
            ))}
          </div>
        </details>
      ) : (
        <section className={s.box}>
          <h2>Saved jobs</h2>
          {data && !data.jobs.length ? (
            <Link href="/candidate/jobs">Find jobs to save →</Link>
          ) : (
            data?.jobs.slice(0, 3).map((j) => (
              <Link
                key={j.id}
                className={s.line}
                href={"/candidate/jobs/" + encodeURIComponent(j.id)}
              >
                {j.title} <span>{j.company} →</span>
              </Link>
            ))
          )}
        </section>
      )}
      <Link href="/candidate/profile">Edit reusable profile →</Link>
    </div>
  );
}
