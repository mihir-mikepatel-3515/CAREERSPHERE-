"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { MASTER_PROFILE_STEPS } from "@/lib/profileSteps";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import { navigation } from "../dashboard/navigation";

const pages = navigation.flatMap(group => group.items.map(item => ({
  ...item, category: group.title === "Career & Jobs" || group.title === "Career Tools"
    ? "Jobs & Career Tools" : /Examples|Templates/.test(item.label)
    ? "Templates & Examples" : "Workspace & Studios",
})));
const sections = MASTER_PROFILE_STEPS.filter(step => step.implemented).map(step => ({
  label: step.title, category: "Profile Sections", href: "/candidate/profile?mode=manual&section=" + step.id,
}));
const directory = [...pages, ...sections,
  { label: "Resume Examples", href: "/resume-examples", category: "Templates & Examples" },
  { label: "Career Resources", href: "/resources", category: "Jobs & Career Tools" },
  ...RESUME_TEMPLATES.map(template => ({
    label: template.name + " template", href: "/templates/" + template.id, category: "Templates & Examples",
  })),
  { label: "About CareerSphere", href: "/about", category: "Website" },
  { label: "Privacy Policy", href: "/privacy", category: "Website" },
  { label: "Terms of Service", href: "/terms", category: "Website" },
  { label: "CareerSphere Home", href: "/", category: "Website" },
  { label: "Job Board", href: "/jobs", category: "Website" },
];
const categories = [...new Set(directory.map(item => item.category))];

const ordered = categories.flatMap(category => directory.filter(item => item.category === category));

export default function GlobalSearch({ compact = false }) {
  const router = useRouter();
  const id = useId();
  const root = useRef(null);
  const input = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const term = query.trim().toLowerCase();
  const results = ordered.filter(item => (item.label + " " + item.category).toLowerCase().includes(term));
  if (term) results.push({
    category: "Job search", label: "Search jobs for “" + query.trim() + "”",
    href: (compact ? "/jobs?q=" : "/candidate/jobs?q=") + encodeURIComponent(query.trim()),
  });

  function close() {
    setOpen(false);
    setQuery("");
    setIndex(0);
  }
  function show() {
    setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  }
  useEffect(() => {
    function shortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        show();
      }
    }
    function outside(event) {
      if (!root.current?.contains(event.target)) close();
    }
    document.addEventListener("keydown", shortcut);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", shortcut);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  useEffect(() => {
    if (open) document.getElementById(id + index)?.scrollIntoView({ block: "nearest" });
  }, [open, id, index, query]);

  function navigate(event) {
    if (event.key === "Escape") {
      close();
      input.current.blur();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setIndex((index + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    } else if (event.key === "Enter" && open && results[index] && !event.nativeEvent.isComposing) {
      event.preventDefault();
      router.push(results[index].href);
      close();
      input.current.blur();
    }
  }

  return (
    <div ref={root} className={"cs-global" + (compact ? " compact" : "") + (open ? " showing" : "")}>
      <button className="cs-search-trigger" type="button" title="Search CareerSphere (⌘K / Ctrl+K)"
        aria-label="Search CareerSphere" aria-expanded={open} onClick={open ? close : show}>
        <Search size={18} />
      </button>
      <div className="cs-search-field">
        <Search size={16} />
        <input ref={input} role="combobox" aria-label="Search CareerSphere" aria-autocomplete="list"
          aria-expanded={open} aria-controls={open ? id : undefined}
          aria-activedescendant={open ? id + index : undefined}
          placeholder="Search pages, tools, jobs, templates..." value={query} autoComplete="off"
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={navigate}
          onChange={event => { setQuery(event.target.value); setOpen(true); setIndex(0); }} />
        {!query && <kbd>⌘K / Ctrl+K</kbd>}
      </div>
      {open && (
        <div id={id} className="cs-results" role="listbox" aria-label="Search results">
          {results.map(({ label, href, category }, i) => (
            <div key={href} role="presentation">
              {results[i - 1]?.category !== category && <small role="presentation">{category}</small>}
              <Link href={href} id={id + i} role="option" aria-selected={index === i}
                tabIndex={-1} prefetch={false} onClick={close}>{label}</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
