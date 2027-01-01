"use client";

import JobCompatibilityDialog from "./JobCompatibilityDialog";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { portals } from "@/lib/jobs/gujarat.mjs";
import { PORTAL_DIRECTORY } from "@/lib/jobs/source-directory.mjs";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Heart,
  BriefcaseBusiness,
  Building2,
  Clock3,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { cacheJobForSession } from "@/lib/sanitizeText";
import JobAutocompleteInput from "./JobAutocompleteInput";
import JobSearchShortcuts from "./JobSearchShortcuts";
import { buildKeywordSuggestionGroups } from "@/lib/jobs/suggestion-taxonomy.mjs";
import { rememberSearch,resumeLocation } from "./JobReturn";
import SmartApplyModal from "./SmartApplyModal";
import JobTailoringPanel from "./JobTailoringPanel";
import JobPreferences from "./JobPreferences";

import { getCurrentMember } from "@/lib/memberAuth";
import { getSavedJobs } from "@/lib/storage";
import { migrateLegacyCandidateData } from "@/lib/jobs/migrateLegacyCandidateData";
import { getProfileData } from "@/lib/profileManager";
import {
  computeJobMatch,
  hasMeaningfulProfile,
  RECOMMENDED_THRESHOLD,
  sortJobs,
} from "@/lib/jobs/match-score.mjs";
import { buildExternalPortalLinks, getSafeHttpUrl, publicListingUrl } from "@/lib/jobs/external-links.mjs";
import { GUJARAT_DISTRICTS } from "@/lib/jobs/gujarat-locations.mjs";
import { assessJobStaleness } from "@/lib/jobs/staleness.mjs";
import { useToast } from "@/context/ToastContext";
import styles from "./AggregatedJobBoard.module.css";

const REGIONS = [
  { id: "gujarat", label: "Gujarat" },
  { id: "near-me", label: "Near Me" },
  { id: "india", label: "All India" },
  { id: "worldwide", label: "Worldwide" },
];

const CATEGORIES = [
  { id: "all", label: "All Jobs" },
  { id: "recommended", label: "Recommended Jobs" },
  { id: "latest", label: "Latest Jobs" },
  { id: "private", label: "Private Jobs" },
  { id: "government", label: "Government Jobs" },
  { id: "remote", label: "Remote" },
  { id: "internship", label: "Internships" },
  { id: "freelance", label: "Freelance" },
];

const RADIUS_OPTIONS = [
  { value: "5", label: "Within 5 km" },
  { value: "10", label: "Within 10 km" },
  { value: "25", label: "Within 25 km" },
  { value: "50", label: "Within 50 km" },
  { value: "100", label: "Within 100 km" },
  { value: "200", label: "Within 200 km" },
  { value: "", label: "Any distance" },
];

function formatDate(iso) {
  if (!iso) return "Recently posted";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Recently posted";
  }
}

function LiveMarkets({ query, location, basePath }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function search(country, cursor = "") {
    if (busy) return;
    setBusy(true);
    try {
      const params = new URLSearchParams({
        country,
        q: query,
        location: country === "in" ? location : "",
        cursor,
      });
      const response = await fetch("/api/jobs?" + params, { signal: AbortSignal.timeout(20000) });
      const payload = await response.json();
      if (!response.ok || !Array.isArray(payload.jobs)) throw new Error();
      setResult({ ...payload, country });
    } catch {
      setResult({ error: "Live feeds are temporarily unavailable. Please retry in a moment." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cs-job-portals" aria-label="Live market search" style={{ marginTop: 12 }}>
      <h2 style={{ fontSize: 16, margin: "0 0 6px" }}>Search live external feeds</h2>
      <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 10px" }}>
        Fetch fresh listings from authorized India or Worldwide remote APIs using your keywords.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className={styles.secondaryBtn} disabled={busy} onClick={() => search("in")}>
          India Live Feed
        </button>
        <button type="button" className={styles.secondaryBtn} disabled={busy} onClick={() => search("worldwide")}>
          Worldwide Remote Feed
        </button>
      </div>
      {busy && <p className={styles.geoStatus}>Searching live feeds…</p>}
      {result?.error && <p className={styles.geoStatus}>{result.error}</p>}
      {result?.jobs?.length > 0 && (
        <div className="cs-job-portals-grid" style={{ marginTop: 10 }}>
          {result.jobs.map((job) => (
            <Link key={job.id} className="cs-job-portal-card" href={basePath + "/" + encodeURIComponent(job.id)}>
              <strong>{job.title}</strong>
              <span>{job.company} · {job.location} · {job.provider}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

const strictFilterFields = {
  employer:["Employer","text"],city:["Exact city","text"],state:["State","text"],country:["Country","text"],
  postalCode:["Postal code","text"],postalRadius:["Radius around an Indian PIN code (km)",["10","25","50","100"]],skills:["Required listing skills, comma separated","text"],
  preferredRadius:["Distance from preferred location (km)",["10","25","50","100"]],
  visaSponsorship:["Verified visa sponsorship",["offered","not-offered"]],workAuthorization:["Required work authorization","text"],
  category:["Job category","text"],
  experienceMin:["Minimum experience in months","number",0,720],
  experienceMax:["Maximum experience in months","number",0,720],
  salaryMax:["Maximum annual salary","number",0],currency:["Salary currency","text"],
  minimumScore:["Minimum compatibility","number",20,100],
  verificationStatus:["Verification status",["employer","government","cross-verified","admin-reviewed"]],
};

function EmployerLink({job,enabled,children,label}) {
  if (!enabled || !job?.id) return children;
  return <Link href={`/candidate/jobs/employers/${job.employerId || job.id}?job=${encodeURIComponent(job.id)}`}
    aria-label={label} onClick={event=>event.stopPropagation()}>{children}</Link>;
}

export default function AggregatedJobBoard({ basePath = "/jobs" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const strict = basePath === "/candidate/jobs";
  const targetJob = searchParams.get("selected");
  const openApplication = searchParams.get("apply") === "1";
  const [initialSearch] = useState(() => ({ sort: searchParams.has("sort"), nearby: searchParams.get("region") === "near-me" && openApplication }));

  const [profile, setProfile] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [matchResult, setMatchResult] = useState(null);
  const [savedFilters, setSavedFilters] = useState(null);
  const [searchOptions, setSearchOptions] = useState(null);
  const searchTimer = useRef(null);
  const [refreshSeconds, setRefreshSeconds] = useState(60);
  const [preferencesOpen, setPreferencesOpen] = useState(() => searchParams.get("preferences")==="1");
  const [compatibility, setCompatibility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [checkedAt, setCheckedAt] = useState(null);

  const [region, setRegion] = useState(() => searchParams.get("region")==="near-me" ? "gujarat" : searchParams.get("region") || (strict ? "worldwide" : "gujarat"));
  const [categoryTab, setCategoryTab] = useState(() => searchParams.get("view") || "all");
  const [keyword, setKeyword] = useState(() => searchParams.get("q") || "");
  const [locationInput, setLocationInput] = useState(() => searchParams.get("location") || "");
  const [radiusKm, setRadiusKm] = useState(() => searchParams.get("radiusKm")==="any"?"":searchParams.get("radiusKm") || "25");
  const [experienceLevel, setExperienceLevel] = useState(() => searchParams.get("experienceLevel") || "");
  const [workMode, setWorkMode] = useState(() => searchParams.get("workMode") || "");
  const [strictFilters,setStrictFilters] = useState(() => Object.fromEntries(Object.keys(strictFilterFields)
    .map(key => [key,searchParams.get(key) || ""])));
  const [salaryMin, setSalaryMin] = useState(() => searchParams.get("salaryMin") || "");
  const [days, setDays] = useState(() => searchParams.get("days") || "");
  const [sortBy, setSortBy] = useState(() => searchParams.get("sort") || (strict ? "" : "best-match"));
  const [openMatchId, setOpenMatchId] = useState(null);
  const [district, setDistrict] = useState(() => searchParams.get("district") || "");
  const [education, setEducation] = useState(() => searchParams.get("education") || "");
  const [sourceFilter, setSourceFilter] = useState(() => searchParams.get("source") || searchParams.get("sourceFilter") || "");
  const [deadlineDays, setDeadlineDays] = useState(() => searchParams.get("deadlineDays") || "");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const returned=useRef(false);
  const requestRef = useRef(null);
  const detailsOpener = useRef(null);
  const geoRef = useRef(0);
  const saveLock = useRef(new Set());
  const [industry,setIndustry]=useState(() => searchParams.get("industry") || "");
  const [employment,setEmployment]=useState(() => searchParams.get("jobType") || searchParams.get("employment") || "");
  const [inventoryStatus, setInventoryStatus] = useState(null);

  const [detectedLoc, setDetectedLoc] = useState(null);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [geoMessage, setGeoMessage] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [selectedJobId, setSelectedJobId] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [applyJob, setApplyJob] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importTitle, setImportTitle] = useState("");
  const [importCompany, setImportCompany] = useState("");
  const [importUrl, setImportUrl] = useState("");
  const [importDesc, setImportDesc] = useState("");
  const [importError,setImportError]=useState("");
  const [importedJob, setImportedJob] = useState(null);

  // Hydrate profile, saved jobs, and stored location + live Master Profile sync
  useEffect(() => {
    let active = true;
    const syncProfile = () => {
      if (!active) return;
      const latest = getProfileData();
      setProfile(latest);
      if (!initialSearch.sort && !hasMeaningfulProfile(latest)) {
        setSortBy((cur) => (cur === "best-match" ? "newest" : cur));
      }
    };
    queueMicrotask(() => {
      if (!active) return;
      syncProfile();
      if(initialSearch.nearby && resumeLocation()){
        setDetectedLoc(resumeLocation());setLocationInput(resumeLocation().displayLabel);
        setRegion("near-me");setSortBy("nearest");
      }
      const member = getCurrentMember();
      if (member?.id || strict) {
        (member?.id ? migrateLegacyCandidateData(member.id) : Promise.resolve())
          .finally(() =>
            fetch("/api/jobs/saved", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => {
                if (active && Array.isArray(data?.jobs)) {
                  setSavedIds(data.jobs.map((j) => String(j.id)));
                }
              })
              .catch(() => {})
          );
      } else {
        setSavedIds(getSavedJobs().map((j) => String(j.id || j._id || "")));
      }
    });
    window.addEventListener("careersphere:profile-updated", syncProfile);
    window.addEventListener("storage", syncProfile);
    window.addEventListener("focus", syncProfile);
    return () => {
      active = false;
      window.removeEventListener("careersphere:profile-updated", syncProfile);
      window.removeEventListener("storage", syncProfile);
      window.removeEventListener("focus", syncProfile);
    };
  }, [initialSearch,strict]);

  const fetchJobs = useCallback(
    async ({ background = false, append = false, record = false, cursor = null, overrideRegion, overrideSort, overrideLoc, overrideCoords } = {}) => {
      if (append) setLoadingMore(true);
      else if(!background)setLoading(true);
      setError("");

      const activeRegion = overrideRegion ?? region;
      const activeSort = overrideSort ?? sortBy;
      const activeLocText = overrideLoc ?? locationInput;
      const activeCoords = overrideCoords ?? detectedLoc;

      const params = new URLSearchParams();
      if (keyword.trim()) params.set("q", keyword.trim());
      if (activeRegion) params.set("region", activeRegion);
      if (activeLocText.trim()) params.set("location",activeLocText.trim().split(",")[0]);
      if (activeRegion === "near-me" && radiusKm) params.set("radiusKm", radiusKm);

      if (activeRegion === "near-me" && activeCoords) {
        params.delete("location");
        params.set("userLat",String(activeCoords.lat));
        params.set("userLon",String(activeCoords.lon));
      }
      if (employment) params.set("jobType",employment);
      if (industry.trim()) params.set(strict ? "industry" : "category",industry.trim());
      if (!strict && (categoryTab==="recommended" || activeSort==="recommended")) {
        const terms=[...(profile?.technicalSkills||[]).map(x=>x.skillName||x),
          ...(profile?.workExperience||[]).map(x=>x.jobTitle),
          ...(profile?.education||[]).map(x=>x.degreeName||x.degree),
          profile?.professionalHeadline,profile?.personalInfo?.location,profile?.preferredLocation,
          profile?.careerInterests,profile?.employmentPreference];
        const skills=terms.flat().filter(t=>typeof t==="string" && t.trim()).join(",").slice(0,200);
        if(skills) params.set("skills",skills);
      }
      if (strict) {
        params.set("mode","verified");
        for (const [key,value] of Object.entries(strictFilters)) if (value.trim()) params.set(key,value.trim());
        if ((salaryMin || strictFilters.salaryMax) && !params.has("currency")) params.set("currency","INR");
      }
      if (categoryTab === "recommended") params.set("recommended", "1");
      if (categoryTab === "government") params.set("sector", "government");
      else if (categoryTab === "private") params.set("sector", "private");
      else if (categoryTab === "remote") params.set("workMode", "remote");
      else if (categoryTab === "internship") params.set("jobType", "internship");
      else if (categoryTab === "freelance") params.set("jobType", "freelance");

      if (workMode && categoryTab!=="remote") params.set("workMode", workMode);
      if (experienceLevel) params.set("experienceLevel", experienceLevel);
      if (salaryMin) params.set("salaryMin", salaryMin);
      if (days) params.set("days", days);
      if (district) params.set("district", district);
      if (education) params.set("education", education);
      if (sourceFilter) params.set("source", sourceFilter);
      if (deadlineDays) params.set("deadlineDays", deadlineDays);
      if (activeSort) params.set("sort", activeSort);
      if (cursor) params.set("cursor", cursor);

      requestRef.current?.abort();
      const controller=new AbortController();
      requestRef.current=controller;
      try {
        const privateSearch=strict||activeRegion==="near-me"||params.has("skills");
        const request=()=>fetch(privateSearch?"/api/job-board":"/api/job-board?"+params,{
          signal:controller.signal,
          cache: "no-cache",
          ...(privateSearch?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(params))}:{})
        });
        let res=await request();
        if([502,503,504].includes(res.status)){
          await new Promise(resolve=>setTimeout(resolve,1000));
          if(controller.signal.aborted)return;
          res=await request();
        }
        const payload=await res.json();
        if(controller.signal.aborted)return;
        if (!res.ok || !payload.success) {
          throw new Error(payload?.message || "Unable to load job listings.");
        }
        const incoming = Array.isArray(payload.jobs) ? payload.jobs : [];
        if (strict && !append) {
          setSearchOptions(payload.searchOptions || null);
          if (activeRegion==="near-me") {
            setSavedFilters(null);
          } else {
            const {mode: _mode,recommended: _recommended,...rest} = Object.fromEntries(params);
            const filters = {...rest,view:categoryTab};
            setSavedFilters(filters);
            if (record) void fetch("/api/jobs/search-history",{
              method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({filters}),
            }).catch(()=>{});
          }
        }
        const target=targetJob;
        if(!strict && !append && target && !returned.current && openApplication && !incoming.some(j=>j.id===target)){
          const response=await fetch("/api/jobs/"+encodeURIComponent(target),{signal:controller.signal});
          if(response.ok){
            const {job}=await response.json();
            if(job?.id===target && job.sourceUrl)incoming.unshift(job);
          }
        }
        if(!append && !background)setDetailsOpen(false);
        setInventoryStatus(payload.inventoryStatus || null);
        if (strict) {
          setMatchResult({ total:payload.total, reason:payload.reason, disabled:payload.disabled });
          setRefreshSeconds(payload.refreshSeconds || 60);
        }
        setCheckedAt(new Date());
        setJobs(prev=>append ? [...new Map([...prev,...incoming].map(j=>[j.id,j])).values()] : incoming);
        setNextCursor(payload.nextCursor || null);
        if (!append && incoming.length > 0) {
          if(background){setSelectedJobId(id=>incoming.some(j=>j.id===id)?id:null);return;}
          const selected=incoming.find(j=>j.id===targetJob)||incoming[0];
          setSelectedJobId(selected.id);
          if(openApplication&&selected.id===targetJob&&!returned.current){
            returned.current=true;setApplyJob(selected);
          }
        } else if (!append && incoming.length === 0) {
          setSelectedJobId(null);
        }
      } catch (err) {
        if (!background && !controller.signal.aborted) setError(err?.message || "Unable to load jobs right now.");
      } finally {
        if (!controller.signal.aborted) { setLoading(false); setLoadingMore(false); }
      }
    },
    [targetJob, openApplication, setApplyJob, strict, profile, industry, employment, region, sortBy, locationInput, detectedLoc, keyword, radiusKm, categoryTab, workMode, experienceLevel, salaryMin, strictFilters, days, district, education, sourceFilter, deadlineDays]
  );

  useEffect(() => {
    searchTimer.current=setTimeout(()=>void fetchJobs(),300);
    return ()=>{clearTimeout(searchTimer.current);requestRef.current?.abort();};
  },[fetchJobs]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const nearby = region === "near-me";
    const values = {
      region: nearby ? "" : region,
      view: categoryTab === "all" ? "" : categoryTab,
      q: keyword.trim(),
      location: nearby ? "" : locationInput.trim(),
      sort: nearby && sortBy === "nearest" ? "" : sortBy,
      experienceLevel, workMode, salaryMin, days, district, education, sourceFilter, deadlineDays,
      industry: industry.trim(), employment, ...strictFilters,
    };
    for (const [key, value] of Object.entries(values)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (strict) {
      url.searchParams.delete("jobType");
      url.searchParams.delete("source");
    }
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [region, categoryTab, keyword, locationInput, sortBy, experienceLevel, workMode, salaryMin, days,
    district, education, sourceFilter, deadlineDays, industry, employment, strictFilters, strict]);

  function openJobDetails(job, opener) {
    detailsOpener.current = opener;
    setSelectedJobId(job.id);
    setDetailsOpen(true);
    cacheJobForSession(job);
  }

  function closeJobDetails() {
    setDetailsOpen(false);
    requestAnimationFrame(() => detailsOpener.current?.focus());
  }

  function requestBrowserLocation() {
    const token=++geoRef.current;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMessage("Geolocation is not supported in this browser. Enter your city or district manually.");
      return;
    }
    setDetectingLoc(true);
    setGeoMessage("Detecting your current location...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        let label="Current location";
        try {
          const res=await fetch("/api/jobs/location",{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({lat:+lat.toFixed(3),lon:+lon.toFixed(3)}),signal:AbortSignal.timeout(6500)});
          const data=await res.json();
          if(data.location?.displayLabel) label=data.location.displayLabel;
        } catch { /* The geographic query works without a place name. */ }
        if(token!==geoRef.current)return;
        setDetectedLoc({lat,lon,displayLabel:label});
        setLocationInput(label);
        setGeoMessage("");
        setRegion("near-me");
        setRadiusKm("25");
        setSortBy("nearest");
        setDetectingLoc(false);
      },
      (err) => {
        if(token!==geoRef.current)return;
        setDetectingLoc(false);
        if (err.code === 1) {
          setGeoMessage("Location permission denied. Enter your city, district, or village manually.");
        } else if (err.code === 3) {
          setGeoMessage("Location request timed out. Try again or search manually.");
        } else {
          setGeoMessage("Location unavailable. Enter your location manually.");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function handleRegionSelect(nextRegion) {
    if(nextRegion==="near-me")return requestBrowserLocation();
    handleClearLocation();
    setDistrict("");
    setRegion(nextRegion);
    setDetailsOpen(false);
    setSortBy(strict ? "" : "relevance");
  }

  function handleClearLocation() {
    geoRef.current++;
    setDetectingLoc(false);
    rememberSearch(new URLSearchParams(),null);
    setDetectedLoc(null);
    setLocationInput("");
    setGeoMessage("");
    if (region === "near-me") {
      setRegion("gujarat");
      setSortBy(strict ? "" : "relevance");
    }
  }

  function handleClearAllFilters() {
    setKeyword("");
    if (strict) {
      handleClearLocation();
      setRegion("worldwide");
    } else if (region !== "near-me") setLocationInput("");
    setGeoMessage("");
    setIndustry("");setEmployment("");setRadiusKm("25");
    setExperienceLevel("");
    setWorkMode("");
    setSalaryMin("");
    setStrictFilters(Object.fromEntries(Object.keys(strictFilterFields).map(key => [key,""])));
    setDays("");
    setDistrict("");
    setEducation("");
    setSourceFilter("");
    setDeadlineDays("");
    setCategoryTab("all");
    setSortBy(strict ? "" : region==="near-me" ? "nearest" : "relevance");
  }

  async function handleToggleSaveJob(job) {
    const member = getCurrentMember();
    if (!member?.id && !strict) {
      router.push(`/login?next=${encodeURIComponent(basePath)}`);
      return;
    }
    const id = String(job.id);
    const isSaved = savedIds.includes(id);
    if(saveLock.current.has(id))return;
    saveLock.current.add(id);
    setSavedIds(prev=>isSaved?prev.filter(x=>x!==id):[...prev,id]);
    try {
      const res = await fetch(
        isSaved ? `/api/jobs/saved?jobId=${encodeURIComponent(id)}` : "/api/jobs/saved",
        {
          method: isSaved ? "DELETE" : "POST",
          headers: isSaved ? undefined : { "content-type": "application/json" },
          body: isSaved ? undefined : JSON.stringify({ jobId: id }),
        }
      );
      if (res.status === 401) router.push(`/login?next=${encodeURIComponent(basePath)}`);
      if (!res.ok) throw new Error();
      toast?.success?.(isSaved ? "Removed from Saved Jobs." : "Saved to Saved Jobs.");
    } catch {
      setSavedIds(prev=>isSaved?[...prev,id]:prev.filter(x=>x!==id));
      toast?.error?.("Could not update saved job.");
    } finally { saveLock.current.delete(id); }
  }

  function heart(job){
    const active=savedIds.includes(String(job.id));
    return <button type="button" className={styles.heart} aria-pressed={active}
      aria-label={active?"Remove saved job":"Save job"}
      onClick={e=>{e.stopPropagation();handleToggleSaveJob(job);}}>
      <Heart size={18} fill={active?"currentColor":"none"}/>
    </button>;
  }

  // Enrich jobs with deterministic Master Profile match scores & sorting
  const profileReady = useMemo(() => hasMeaningfulProfile(profile), [profile]);
  const enrichedJobs = useMemo(() => {
    if (strict) return jobs;
    const list = jobs.map((job) => {
      const matchObj = profileReady
        ? computeJobMatch(job, profile, { userLocation: detectedLoc?.displayLabel || locationInput })
        : null;
      return {
        ...job,
        matchDetails: matchObj,
        matchScore: matchObj?.matchScore ?? null,
        match: matchObj?.matchScore ?? null,
      };
    });
    if (categoryTab !== "recommended" && ["salary-desc", "salary-asc", "nearest"].includes(sortBy)) return list;
    const effectiveSort = categoryTab === "recommended" ? "recommended" : sortBy;
    const sorted = sortJobs(list, effectiveSort, { query: keyword, profile });
    if (categoryTab === "recommended") return sorted.filter(j => (j.match ?? 0) >= RECOMMENDED_THRESHOLD);
    return sorted;
  }, [jobs, strict, profile, profileReady, categoryTab, sortBy, keyword, detectedLoc, locationInput]);

  useEffect(()=>{
    const refresh=()=>{
      if(document.hidden || detailsOpen || applyJob || preferencesOpen || compatibility || loading || loadingMore)return;
      if(jobs.length<=20)void fetchJobs({background:true});
    };
    const timer=setInterval(refresh,refreshSeconds*1000);
    return ()=>clearInterval(timer);
  },[fetchJobs,detailsOpen,applyJob,preferencesOpen,compatibility,loading,loadingMore,jobs.length,refreshSeconds]);

  useEffect(()=>{
    const deadlines=jobs.map(job=>Date.parse(job.expiresAt)).filter(Number.isFinite);
    if(!deadlines.length)return;
    const timer=setTimeout(()=>{
      const active=job=>!(Date.parse(job.expiresAt)<=Date.now());
      setJobs(prev=>prev.filter(active));
      if(jobs.some(job=>job.id===selectedJobId&&!active(job)))setDetailsOpen(false);
      setApplyJob(prev=>prev&&!active(prev)?null:prev);
    },Math.min(2147483647,Math.max(0,Math.min(...deadlines)-Date.now())));
    return ()=>clearTimeout(timer);
  },[jobs,selectedJobId]);

  const selectedJob = useMemo(
    () => enrichedJobs.find((j) => j.id === selectedJobId) || null,
    [enrichedJobs, selectedJobId]
  );

  const selectedMissingSkills = selectedJob?.matchDetails?.missingSkills || selectedJob?.matchDetails?.skillsNotInProfile || [];

  const portalLinks = useMemo(
    () => buildExternalPortalLinks({ query: keyword, location: locationInput || "Gujarat" }),
    [keyword, locationInput]
  );

  function openApply(job) {
    setDetailsOpen(false);
    cacheJobForSession(job);
    if(basePath==="/candidate/jobs"){
      const back=new URLSearchParams({region,view:categoryTab,q:keyword,location:detectedLoc?"":locationInput,radiusKm:radiusKm||"any",experienceLevel,workMode,salaryMin,days,sort:sortBy,district,education,industry,employment,deadlineDays,sourceFilter,...strictFilters,selected:job.id,apply:"1"});
      for(const key of [...back.keys()])if(!back.get(key))back.delete(key);
      rememberSearch(back,detectedLoc);
    }
    setApplyJob(job);
  }

  const finder = basePath === "/candidate/jobs";
  const importButton = (
    <button type="button" className={styles.secondaryBtn} onClick={() => setImportOpen(true)}>
      <BriefcaseBusiness size={15} /> Import Job
    </button>
  );
  const keywordSuggestions = useMemo(()=>strict ? (keyword.trim().length>=2
    ? buildKeywordSuggestionGroups(keyword,jobs.map(job=>job.company),8,jobs.map(job=>job.title)) : []) : null,
    [strict,keyword,jobs]);
  const filters = [
    [keyword && `Keywords · ${keyword}`,setKeyword],
    [strict && categoryTab!=="all" && `View · ${categoryTab}`,()=>setCategoryTab("all")],
    [experienceLevel, setExperienceLevel],
    [workMode, setWorkMode],
    [salaryMin && `${strictFilters.currency || "INR"} ${Number(salaryMin).toLocaleString("en-IN")}+`, setSalaryMin],
    ...Object.entries(strictFilters).filter(([,value]) => value && strict).map(([key,value]) =>
      [`${strictFilterFields[key][0]} · ${value}`, next => setStrictFilters(previous => ({...previous,[key]:next}))]),
    [days && `Last ${days} days`, setDays],
    [district, setDistrict], [education, setEducation], [industry, setIndustry],
    [employment, setEmployment], [sourceFilter, setSourceFilter],
    [deadlineDays && `Deadline within ${deadlineDays} days`, setDeadlineDays],
  ];

  return (
    <div className={finder ? `${styles.page} ${styles.finder}` : styles.page}>
      {finder ? (
        <p className={styles.subtitle}>Discover opportunities that match your skills, experience, and career goals.</p>
      ) : (
        <header className={styles.header}>
          <h1>Job Finder</h1>
          <div className={styles.headerActions}>{importButton}</div>
        </header>
      )}

      {/* Smart Search Bar */}
      <form
        className={styles.searchBar}
        onSubmit={(e) => {
          e.preventDefault();
          clearTimeout(searchTimer.current);
          void fetchJobs({record:true});
        }}
      >
        <div className={styles.searchFieldWrap}>
          <JobAutocompleteInput
            icon={<Search size={17}/>}
            id="job-search-keyword"
            name="q"
            localGroups={keywordSuggestions}
            type="keyword"
            value={keyword}
            onChange={setKeyword}
            placeholder="Job title, skills, or company"
            label="Job title, skills, or company"
          />
        </div>

        <div className={styles.locationInputWrap}>
          <JobAutocompleteInput
            icon={<MapPin size={17}/>}
            id="job-search-location"
            name="location"
            type="location"
            value={locationInput}
            onChange={value=>{
              if(detectedLoc||detectingLoc)handleClearLocation();
              if(/, Gujarat$/i.test(value))setRegion("gujarat");
              else if(/, India$/i.test(value))setRegion("india");
              else if(/^(Remote|Work from Home)$/i.test(value)){setRegion("worldwide");setCategoryTab("remote");value="";}
              else if(value.includes(",")||/^(Canada|United States|United Kingdom|United Arab Emirates|Germany|Australia|Singapore|France|Japan|Sweden)$/i.test(value))setRegion("worldwide");
              setLocationInput(value);
            }}
            placeholder="Village, city, district, state, or Remote"
            label="Job location"
          />
          <button
            type="button"
            className={styles.geoBtn}
            onClick={() => requestBrowserLocation(true)}
            disabled={detectingLoc}
            title="Use my current location"
            aria-label="Use My Location"
          >
            <LocateFixed size={16} />
            <span>{detectingLoc ? "Detecting..." : "Use My Location"}</span>
          </button>
        </div>

        {region === "near-me" && (
          <select
            className={styles.radiusSelect}
            aria-label="Search radius"
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
          >
            {RADIUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        <button type="submit" className={styles.findBtn}>
          <Search size={16} />
          <span>Find Jobs</span>
        </button>
        {finder && importButton}
        {strict && <button type="button" className={styles.secondaryBtn} onClick={() => setPreferencesOpen(true)}>Job Preferences</button>}
        {finder && <button type="button" className={styles.secondaryBtn}
          onClick={() => { setCategoryTab("recommended"); setSortBy("best-match"); }}>
          <Sparkles size={14} aria-hidden="true" /> Find My Job
        </button>}
        <button type="button" className={styles.secondaryBtn} disabled={loading || loadingMore} onClick={() => fetchJobs()}>
          <RefreshCw size={14} aria-hidden="true" /> Refresh Jobs
        </button>
      </form>

      {strict && <JobSearchShortcuts filters={savedFilters} ready={Boolean(savedFilters && !loading && !error && region!=="near-me")} />}

      {checkedAt && <p className={styles.geoStatus}>Catalog checked at {checkedAt.toLocaleTimeString()}.</p>}

      {geoMessage && (
        <p className={styles.geoStatus} role="status">
          {geoMessage}
        </p>
      )}

      {/* Regional Navigation */}
      <div className={styles.navControls}>
        <div className={styles.segmented} role="group" aria-label="Regional job discovery">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              className={styles.segBtn}
              aria-pressed={region === r.id}
              onClick={() => handleRegionSelect(r.id)}
            >
              {r.id === "near-me" && <Navigation size={13} />}
              <span>{r.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`${styles.secondaryBtn} ${styles.mobileFilterToggle}`}
          onClick={() => setMobileFiltersOpen((v) => !v)}
        >
          <SlidersHorizontal size={14} /> Filters
        </button>
      </div>

      {/* Category Tabs */}
      <div className={styles.categoryTabs} role="group" aria-label="Job categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={styles.catTab}
            aria-pressed={categoryTab === cat.id}
            onClick={() => {setCategoryTab(cat.id);setEmployment("");if(cat.id==="remote")setWorkMode("");if(cat.id==="latest")setSortBy("newest");}}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Filter & Sort Toolbar */}
      <div className={`${styles.filterToolbar} ${!mobileFiltersOpen ? styles.filtersCollapsed : ""}`}>
        <select
          className={styles.filterSelect}
          aria-label="Experience level"
          value={experienceLevel}
          onChange={(e) => setExperienceLevel(e.target.value)}
        >
          <option value="">All Experience</option>
          <option value="fresher">Fresher / Entry</option>
          <option value="diploma-iti">Diploma / ITI</option>
          <option value="junior">Junior</option>
          <option value="mid">Mid-Level</option>
          <option value="senior">Senior / Lead</option>
        </select>

        <select
          className={styles.filterSelect}
          aria-label="Workplace type"
          value={workMode}
          onChange={e=>{setWorkMode(e.target.value);if(categoryTab==="remote")setCategoryTab("all");}}
        >
          <option value="">All Workplaces</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="on-site">On-site</option>
        </select>

        {strict ? <input className={styles.filterSelect} type="number" min="0" aria-label="Minimum annual salary"
          placeholder="Minimum annual salary" value={salaryMin} onChange={event => setSalaryMin(event.target.value)} /> : <select
          className={styles.filterSelect}
          aria-label="Minimum salary"
          value={salaryMin}
          onChange={(e) => setSalaryMin(e.target.value)}
        >
          <option value="">Any Salary</option>
          <option value="300000">₹3+ LPA</option>
          <option value="600000">₹6+ LPA</option>
          <option value="1200000">₹12+ LPA</option>
        </select>}

        <select
          className={styles.filterSelect}
          aria-label="Date posted"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        >
          <option value="">Any time</option>
          <option value="1">Last 24 hours</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>

        <select
          className={styles.filterSelect}
          aria-label="Sort jobs"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          {strict && <option value="">Admin default</option>}
          <option value="best-match">Best Match</option>
          {strict && <option value="verified">Recently Verified</option>}
          <option value="relevance">Most Relevant</option>
          <option value="newest">Newest First</option>
          <option value="salary-desc">Salary: High to Low by Currency</option>
          <option value="salary-asc">Salary: Low to High by Currency</option>
          {(strict || region === "near-me") && <option value="nearest">Nearest Location</option>}
          <option value="deadline">Application deadline</option>
        </select>

        {strict && matchResult?.reason==="profile-or-settings" && !matchResult.disabled && (
          <Link
            href="/candidate/profile?section=technicalSkills"
            className={styles.secondaryBtn}
            style={{ fontSize: 12.5, whiteSpace: "nowrap" }}
          >
            Open Master Profile
          </Link>
        )}

        <button
          type="button"
          className={styles.clearBtn}
          onClick={() => setAdvancedOpen((v) => !v)}
          aria-expanded={advancedOpen}
        >
          <SlidersHorizontal size={13} /> {advancedOpen ? "Hide Advanced" : "Advanced Filters"}
        </button>

        <button type="button" className={styles.clearBtn} onClick={handleClearAllFilters}>
          Clear Filters
        </button>
      </div>

      {advancedOpen && (
        <div className={styles.advancedDrawer} aria-label="Advanced filters">
          {strict && Object.entries(strictFilterFields).filter(([key])=>searchOptions?.sponsorshipFilters!==false || !["visaSponsorship","workAuthorization"].includes(key)).map(([key,[label,fieldType,min,max]]) => {
            const type = key==="category" && searchOptions?.categories?.length ? searchOptions.categories : fieldType;
            const value = strictFilters[key] || "";
            const update = event => setStrictFilters(previous => ({...previous,
              [key]:key === "currency" ? event.target.value.toUpperCase() : event.target.value}));
            return <label key={key} className={styles.advancedField}>{label}
              {Array.isArray(type) ? <select className={styles.filterSelect} value={value} onChange={update}>
                <option value="">Any</option>{type.map(item => <option key={item}>{item}</option>)}
              </select> : <input className={styles.filterSelect} type={type} value={value} onChange={update}
                min={min} max={max} maxLength={key === "currency" ? 3 : undefined} step={key === "minimumScore" ? "0.01" : undefined} />}
            </label>;
          })}
          <label className={styles.advancedField}>Industry<input className={styles.filterSelect} value={industry} placeholder={strict ? "Verified industry" : "Industry or category"} onChange={e=>setIndustry(e.target.value)} /></label>
          <label className={styles.advancedField}>Employment type<select className={styles.filterSelect} value={employment} onChange={e=>{setEmployment(e.target.value);if(["freelance","internship"].includes(categoryTab))setCategoryTab("all");}}>
            <option value="">All types</option>{["full-time","part-time","contract","internship","freelance"].map(t=><option key={t}>{t}</option>)}
          </select></label>
          <div className={styles.advancedField}>
            <label htmlFor="adv-district">Gujarat District</label>
            <select
              id="adv-district"
              className={styles.filterSelect}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            >
              <option value="">All Districts</option>
              {GUJARAT_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className={styles.advancedField}>
            <label htmlFor="adv-education">Education</label>
            <select
              id="adv-education"
              className={styles.filterSelect}
              value={education}
              onChange={(e) => setEducation(e.target.value)}
            >
              <option value="">Any Education</option>
              <option value="bachelor">Graduate / Bachelor</option>
              <option value="master">Post Graduate / Master</option>
              <option value="diploma">Diploma / ITI</option>
            </select>
          </div>
          <div className={styles.advancedField}>
            <label htmlFor="adv-source">Job Source</label>
            <select
              id="adv-source"
              className={styles.filterSelect}
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="">All Sources</option>
              <option value="smartrecruiters">SmartRecruiters</option>
              <option value="greenhouse">Greenhouse</option>
              <option value="lever">Lever</option>
              <option value="ashby">Ashby</option>
              <option value="himalayas">Himalayas</option>
              <option value="jobicy">Jobicy</option>
              <option value="remotive">Remotive</option>
              <option value="remoteok">RemoteOK</option>
              <option value="arbeitnow">Arbeitnow</option>
              <option value="jobtech">JobTech</option>
              <option value="weworkremotely">We Work Remotely</option>
              <option value="remotejobs">RemoteJobs</option>
              <option value="government">Government Portal</option>
              <option value="anubandham">Anubandham Gujarat</option>
            </select>
          </div>
          <div className={styles.advancedField}>
            <label htmlFor="adv-deadline">Application Deadline</label>
            <select
              id="adv-deadline"
              className={styles.filterSelect}
              value={deadlineDays}
              onChange={(e) => setDeadlineDays(e.target.value)}
            >
              <option value="">Any Deadline</option>
              <option value="7">Within 7 days</option>
              <option value="14">Within 14 days</option>
              <option value="30">Within 30 days</option>
            </select>
          </div>
        </div>
      )}

      {!strict && categoryTab==="recommended" && !profile?.technicalSkills?.length && !profile?.professionalHeadline && (
        <p className={styles.geoStatus}>Add skills or a headline to your Master Profile for more relevant suggestions. You can browse all openings here.</p>
      )}
      {error && (
        <div className={styles.matchBox} role="alert">
          <strong>Unable to load jobs:</strong> {error}
          <div>
            <button type="button" className={styles.secondaryBtn} onClick={() => fetchJobs()}>
              Retry Search
            </button>
          </div>
        </div>
      )}

      {categoryTab==="government" && <nav className={styles.cardActions} aria-label="Official recruitment">
        {Object.entries(portals).map(([name,url])=><a key={name} className={styles.secondaryBtn} href={url} target="_blank" rel="noopener noreferrer">{name} · Open advertisements ↗</a>)}
      </nav>}
      {finder && !error && (
        <div className={styles.results}>
          {!loading && <strong role="status">{matchResult?.total ?? enrichedJobs.length} matching {(matchResult?.total ?? enrichedJobs.length) === 1 ? "job" : "jobs"}</strong>}
          {locationInput && <button type="button" onClick={handleClearLocation} aria-label={`Remove Location · ${locationInput} filter`}>
            Location · {locationInput} <X size={14} />
          </button>}
          {strict && region!=="worldwide" && <button type="button" onClick={()=>{handleClearLocation();setRegion("worldwide");}}
            aria-label={`Remove Region · ${region} filter`}>Region · {region} <X size={14} /></button>}
          {filters.map(([label, clear], index) => label ? (
            <button type="button" key={index} onClick={() => clear("")} aria-label={`Remove ${label} filter`}>
              {label} <X size={14} />
            </button>
          ) : null)}
        </div>
      )}
      <div className={styles.splitView}>
        <div className={styles.listPane}>
          {error ? null : loading ? (
            <div className={finder ? styles.loadingGrid : styles.skeleton} role="status">
              {finder ? [0, 1, 2].map(i => <div className={styles.skeleton} key={i}>{i === 0 && "Loading jobs…"}</div>) : "Loading jobs…"}
            </div>
          ) : enrichedJobs.length === 0 ? (
            <div className={styles.matchBox}>
              {strict ? <>
                <strong>{matchResult?.disabled ? "Recommendations are paused." : "No verified vacancies meet your profile and filters."}</strong>
                <p>Check your active career profile and job preferences, or clear your filters.</p>
                <button type="button" className={styles.secondaryBtn} onClick={handleClearAllFilters}>Clear All Filters</button>
              </> : region === "near-me" ? (
                <>
                  <strong>{radiusKm ? `No matching workplaces within ${radiusKm} km.` : "No matching jobs with known locations."}</strong>
                  <p style={{ margin: 0 }}>
                    Expand your search radius or explore statewide Gujarat and Remote opportunities.
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {radiusKm && +radiusKm < 50 && (
                      <button type="button" className={styles.secondaryBtn} onClick={() => setRadiusKm("50")}>
                        Expand to 50 km
                      </button>
                    )}
                    {radiusKm && +radiusKm < 100 && (
                      <button type="button" className={styles.secondaryBtn} onClick={() => setRadiusKm("100")}>
                        Expand to 100 km
                      </button>
                    )}
                    <button type="button" className={styles.secondaryBtn} onClick={() => {handleClearAllFilters();handleRegionSelect("gujarat");}}>
                      Explore all Gujarat jobs
                    </button>
                    <button type="button" className={styles.secondaryBtn} onClick={() => {handleClearAllFilters();setCategoryTab("remote");handleRegionSelect("worldwide");}}>
                      Explore Remote jobs
                    </button>
                  </div>
                </>
              ) : inventoryStatus && (!inventoryStatus.available || (region==="gujarat" && !inventoryStatus.gujarat)) ? (
                <>
                  <strong>{inventoryStatus.available?"No active Gujarat listings have been imported yet.":"No active job listings are available yet."}</strong>
                  <p>Check the official portals below for current recruitment notices.</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" className={styles.secondaryBtn} onClick={() => handleRegionSelect("india")}>
                      Explore All India Jobs
                    </button>
                    <button type="button" className={styles.secondaryBtn} onClick={() => {handleClearAllFilters();setCategoryTab("remote");handleRegionSelect("worldwide");}}>
                      Explore Remote Jobs
                    </button>
                    <button type="button" className={styles.secondaryBtn} onClick={() => handleRegionSelect("worldwide")}>
                      Explore Worldwide Jobs
                    </button>
                    <a href="#official-portals" className={styles.secondaryBtn}>
                      Open Official Gujarat Portals
                    </a>
                  </div>
                </>
              ) : (
                <>
                  <strong>{categoryTab==="government"?"No matching government notices in our index. Check the official recruitment portals below.":"No openings match these filters."}</strong>
                  <p style={{ margin: 0 }}>
                    Try clearing filters or broadening your search terms.
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" className={styles.secondaryBtn} onClick={handleClearAllFilters}>
                      Clear Filters
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            enrichedJobs.map((job) => {
              const isSelected = detailsOpen && selectedJob?.id === job.id;
              const applyUrl = getSafeHttpUrl(job.recruitment?.apply || job.applyUrl || job.sourceUrl);

              return (
                <div
                  key={job.id}
                  aria-haspopup="dialog"
                  role="button"
                  tabIndex={0}
                  className={`${styles.jobCard} ${isSelected ? styles.jobCardActive : ""}`}
                  onClick={e => openJobDetails(job, e.currentTarget)}
                  onKeyDown={(e) => {
                    if (e.target===e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      openJobDetails(job, e.currentTarget);
                    }
                  }}
                >
                  <div className={styles.jobCardTop}>
                    <div className={styles.jobIdent}>
                      <EmployerLink job={job} enabled={strict} label={`${job.company} employer information`}>
                      {job.companyLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={job.companyLogo} alt="" className={styles.logoImg} />
                      ) : (
                        <span className={styles.logoFallback}>
                          {(job.company || "C").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      </EmployerLink>
                      <div style={{ minWidth: 0 }}>
                        <h2 className={styles.jobTitle}>{job.title}</h2>
                        <p className={styles.jobCompany}><EmployerLink job={job} enabled={strict}>{job.company}</EmployerLink></p>
                      </div>
                    </div>

                    {finder && heart(job)}
                    <div className={styles.signals}>
                      {(() => {
                        const staleness = assessJobStaleness(job);
                        const riskColor =
                          staleness.level === "High"
                            ? "#b91c1c"
                            : staleness.level === "Moderate"
                              ? "#b45309"
                              : staleness.level === "Low"
                                ? "#15803d"
                                : "var(--text-muted, #64748b)";
                        const riskBg =
                          staleness.level === "High"
                            ? "rgba(185, 28, 28, 0.1)"
                            : staleness.level === "Moderate"
                              ? "rgba(180, 83, 9, 0.1)"
                              : staleness.level === "Low"
                                ? "rgba(21, 128, 61, 0.1)"
                                : "var(--bg-subtle, #f1f5f9)";
                        return (
                          <span
                            className={styles.badge}
                            title={staleness.reasons.join(" ")}
                            style={{ background: riskBg, color: finder ? `color-mix(in srgb, ${riskColor} 65%, var(--text-primary))` : riskColor, fontWeight: 600 }}
                          >
                            Risk: {staleness.level}
                          </span>
                        );
                      })()}
                      {strict && job.matchDetails && <button type="button" className={styles.badge}
                        onClick={event => {event.stopPropagation();setCompatibility(job);}}
                        aria-label={`Compatibility for ${job.title}`}>
                        {Math.floor(job.matchDetails.score * 100) / 100}% · {job.matchDetails.tier}
                      </button>}
                      {!strict && job.matchDetails?.matchScore !== null && job.matchDetails?.matchScore !== undefined && (
                        <div style={{ position: finder ? "static" : "relative" }} onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className={styles.badge}
                            aria-expanded={openMatchId === job.id}
                            aria-label={`${job.matchDetails.matchScore}% Match — Why this job matches your profile`}
                            onClick={() => setOpenMatchId((cur) => (cur === job.id ? null : job.id))}
                            style={{
                              cursor: "pointer",
                              fontWeight: 700,
                              background:
                                job.matchDetails.tier === "strong"
                                  ? "rgba(21, 128, 61, 0.14)"
                                  : job.matchDetails.tier === "good"
                                    ? finder ? "rgba(180, 83, 9, 0.12)" : "rgba(29, 78, 216, 0.12)"
                                    : job.matchDetails.tier === "potential"
                                      ? "rgba(180, 83, 9, 0.12)"
                                      : "var(--bg-subtle, #f1f5f9)",
                              color:
                                job.matchDetails.tier === "strong"
                                  ? "var(--success, #15803d)"
                                  : job.matchDetails.tier === "good"
                                    ? finder ? "var(--warning, #b45309)" : "var(--accent-primary, #1d4ed8)"
                                    : job.matchDetails.tier === "potential"
                                      ? "var(--warning, #b45309)"
                                      : "var(--text-muted, #64748b)",
                            }}
                          >
                            <Sparkles size={11} /> {job.matchDetails.matchScore}% Match
                          </button>
                          {openMatchId === job.id && (
                            <div
                              role="region"
                              aria-label="Why this job matches your profile"
                              style={{
                                position: "absolute",
                                right: 0,
                                top: "calc(100% + 6px)",
                                width: finder ? "min(100%, 280px)" : 260,
                                padding: 12,
                                borderRadius: 12,
                                background: "var(--bg-surface, #ffffff)",
                                border: "1px solid var(--border-default, #e2e8f0)",
                                boxShadow: "0 12px 32px rgba(15, 23, 42, 0.14)",
                                zIndex: 60,
                                fontSize: 12,
                                display: "grid",
                                gap: 6,
                              }}
                            >
                              <strong>Why this job matches your profile</strong>
                              {job.matchDetails.matchedReasons.length > 0 ? (
                                <ul style={{ margin: 0, paddingLeft: 16, display: "grid", gap: 3 }}>
                                  {job.matchDetails.matchedReasons.map((reason, idx) => (
                                    <li key={idx}>{reason}</li>
                                  ))}
                                </ul>
                              ) : (
                                <span style={{ color: "var(--text-muted)" }}>
                                  Limited profile overlap — consider adding matching skills.
                                </span>
                              )}
                              {job.matchDetails.skillsNotInProfile.length > 0 && (
                                <p style={{ margin: 0 }}><strong>Listed skills absent from your profile:</strong>{" "}
                                  {job.matchDetails.skillsNotInProfile.slice(0, 8).join(", ")}</p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {!finder && heart(job)}
                    </div>
                  </div>

                  <div className={styles.jobMetaRow}>
                    <span className={styles.badge}>
                      <MapPin size={12} /> {job.location}
                    </span>
                    {job.workMode === "remote" ? (
                      <span className={styles.badge}>Remote</span>
                    ) : job.distanceKm !== null && job.distanceKm !== undefined ? (
                      <span className={`${styles.badge} ${styles.badgeDistance}`}>
                        ≈ {job.distanceKm} km · straight line
                      </span>
                    ) : (
                      <span className={styles.badge}>{job.workMode}</span>
                    )}
                    {job.isGovernment && (
                      <span className={`${styles.badge} ${styles.badgeGov}`}>Government</span>
                    )}
                    {job.recruitment?.advertisement && <span className={styles.badge}>Advt. {job.recruitment.advertisement}</span>}
                    {job.jobType && !job.recruitment?.indexedOnly && <span className={styles.badge}>{job.jobType}</span>}
                    {strict && job.visaSponsorship && <span className={styles.badge}>{job.visaSponsorship==="offered" ? "Visa sponsorship available" : "Visa sponsorship unavailable"}</span>}
                    {job.experienceLevel && <span className={styles.badge}>{job.experienceLevel}</span>}
                    {job.expiresAt ? <span className={styles.badge}>Closes {formatDate(job.expiresAt)}</span>
                      : strict && <span className={styles.badge}>Deadline not disclosed</span>}
                    {job.translation && <span className={styles.badge}>Translated to English</span>}
                    {strict && <span className={styles.badge}>{job.verificationStatus} · verified {formatDate(job.lastVerifiedAt)}</span>}
                    {strict && job.matchDetails?.minimumMonths != null && <span className={styles.badge}>Minimum experience: {job.matchDetails.minimumMonths / 12} years</span>}
                    {strict && job.matchDetails?.matchingSkills.length > 0 && <span className={styles.badge}>{job.matchDetails.matchingSkills.slice(0,5).join(", ")}</span>}
                    {job.salary && <span className={styles.badge}>{job.salary}</span>}
                    {job.sourceName && (getSafeHttpUrl(job.sourceUrl)
                      ? <a className={styles.badge} href={getSafeHttpUrl(job.sourceUrl)} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>{job.sourceName}</a>
                      : <span className={styles.badge}>{job.sourceName}</span>)}
                  </div>

                  {finder && job.skills?.length > 0 && (
                    <div className={styles.tags}>
                      {job.skills.slice(0, 3).map((skill, i) => <span key={i}>{skill}</span>)}
                      {job.skills.length > 3 && <span title={job.skills.slice(3).join(", ")}>+{job.skills.length - 3}</span>}
                    </div>
                  )}
                  {finder && job.description && <p className={styles.excerpt}>{job.description}</p>}
                  <div className={styles.cardActions}>
                    <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                      <Clock3 size={12} style={{ display: "inline", marginRight: 4 }} />
                      {job.recruitment?.indexedOnly?"Indexed ":""}{formatDate(job.postedAt)}
                    </span>
                    <div style={finder ? undefined : { display: "flex", gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        style={finder ? undefined : { height: 32, padding: "0 10px" }}
                        onClick={e => openJobDetails(job, e.currentTarget)}
                      >
                        View details
                      </button>
                      {applyUrl && <a className={styles.findBtn} href={applyUrl} target="_blank" rel="noreferrer">
                        Apply Now
                      </a>}
                      <button type="button" className={styles.secondaryBtn} onClick={() => openApply(job)}>
                        Track Application
                      </button>
                      {finder && <>
                        <Link href={`/candidate/resume/new?kind=cv&jobId=${encodeURIComponent(job.id)}`}
                          prefetch={false} onClick={() => cacheJobForSession(job)}>
                          Make CV for This Job
                        </Link>
                        <Link href={`/candidate/cover-letters?jobId=${encodeURIComponent(job.id)}`}
                          prefetch={false} onClick={() => cacheJobForSession(job)}>
                          Generate Cover Letter
                        </Link>
                      </>}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {!error && !loading && nextCursor && (
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={loadingMore}
              onClick={() => fetchJobs({ append: true, cursor: nextCursor })}
            >
              {loadingMore ? "Loading more..." : "Load more jobs"}
            </button>
          )}
        </div>

        {/* Right 60%: Selected Job Details */}
        {!error && !loading && selectedJob && detailsOpen && (
          <dialog ref={node=>{if(node && !node.open)node.showModal();}}
            className={styles.detailsPane} aria-label="Selected job details"
            onCancel={closeJobDetails}
            onClick={e=>{if(e.target===e.currentTarget && !e.currentTarget.matches(":hover"))closeJobDetails();}}>
            <button
              type="button"
              className={`${styles.secondaryBtn} ${styles.mobileBackBtn}`}
              onClick={closeJobDetails}
            >
              <ArrowLeft size={15} /> Close details
            </button>

            <div className={styles.detailsHeader}>
              <div>
                <h2 className={styles.detailsTitle}>{selectedJob.title}</h2>
                <p className={styles.jobCompany}>
                  <Building2 size={14} style={{ display: "inline", marginRight: 5 }} />
                  <EmployerLink job={selectedJob} enabled={strict}>{selectedJob.company}</EmployerLink> · {selectedJob.location}
                  {selectedJob.distanceKm !== null && selectedJob.distanceKm !== undefined
                    ? ` (Approximately ${selectedJob.distanceKm} km away)`
                    : ""}
                </p>
              </div>

              <div className={styles.detailsActions}>
                <button
                  type="button"
                  className={styles.findBtn}
                  onClick={() => {
                    cacheJobForSession(selectedJob);
                    openApply(selectedJob);
                  }}
                >
                  Apply for this job
                </button>
                {heart(selectedJob)}
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    const url = `${window.location.origin}${basePath}/${encodeURIComponent(selectedJob.id)}`;
                    navigator.clipboard?.writeText(url);
                    toast?.success?.("Job link copied.");
                  }}
                >
                  <Share2 size={14} /> Share
                </button>
              </div>
            </div>

            {selectedJob.translation && <details>
              <summary>View Original</summary>
              <strong>{selectedJob.translation.originalTitle}</strong>
              <p>{selectedJob.translation.originalDescription}</p>
            </details>}
            {selectedJob.isGovernment && (
              <div className={styles.govBox}>
                <strong>Official Government Recruitment Notice</strong>
                <div style={{ fontSize: 13 }}>
                  Authority: {selectedJob.company} · Source: {selectedJob.sourceName || "Official Portal"}
                  {selectedJob.expiresAt ? ` · Last Date: ${formatDate(selectedJob.expiresAt)}` : ""}
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>
                  Government applications and any official fees are submitted directly on the official recruitment portal.
                </p>
                {getSafeHttpUrl(selectedJob.applyUrl || selectedJob.sourceUrl) && (
                  <a
                    href={getSafeHttpUrl(selectedJob.recruitment?.apply)||getSafeHttpUrl(selectedJob.applyUrl || selectedJob.sourceUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.secondaryBtn}
                    style={{ width: "fit-content" }}
                  >
                    <ExternalLink size={14} /> Apply on Official Portal
                  </a>
                )}
              </div>
            )}

            {selectedJob.isGovernment && <details className={styles.govBox}><summary>Check Eligibility</summary>
              {Object.entries({advertisement:"Advertisement",vacancies:"Vacancies",education:"Education",age:"Age limit",fees:"Application fee",instructions:"Instructions"}).map(([key,label])=>{
                const value=selectedJob.recruitment?.[key];
                return ["string","number"].includes(typeof value)?<p key={key}>{label} · {value}</p>:null;
              })}
              <p>{selectedJob.description}</p>
              {getSafeHttpUrl(selectedJob.sourceUrl) && (
                <a href={getSafeHttpUrl(selectedJob.sourceUrl)} target="_blank" rel="noopener noreferrer">
                  Verify age, qualifications, fees and vacancies in the official notice
                </a>
              )}
            </details>}
            {Number.isFinite(selectedJob.match) && (
              <div className={styles.matchBox}>
                <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Sparkles size={14} /> Profile Match: {selectedJob.match}%
                </strong>
                {selectedMissingSkills.length > 0 && (
                  <p>Listed skills absent from your profile: {selectedMissingSkills.join(", ")}</p>
                )}
              </div>
            )}

            <div className={styles.jobMetaRow}>
              {selectedJob.employmentType && !selectedJob.recruitment?.indexedOnly && <span className={styles.badge}>{selectedJob.employmentType}</span>}
              <span className={styles.badge}>{selectedJob.workMode}</span>
              {selectedJob.experienceLevel && <span className={styles.badge}>Level: {selectedJob.experienceLevel}</span>}
              {selectedJob.salary && <span className={styles.badge}>{selectedJob.salary}</span>}
              {selectedJob.sourceName && <span className={styles.badge}>Source: {selectedJob.sourceName}</span>}
              <span className={styles.badge}>{selectedJob.recruitment?.indexedOnly?"Indexed":"Posted"} {formatDate(selectedJob.postedAt)}</span>
              {strict && selectedJob.lastVerifiedAt && <span className={styles.badge}>Verified {formatDate(selectedJob.lastVerifiedAt)}</span>}
              {selectedJob.expiresAt ? <span className={styles.badge}>Deadline {formatDate(selectedJob.expiresAt)}</span> :
                strict && <span className={styles.badge}>Deadline not disclosed</span>}
            </div>

            {selectedJob.location && selectedJob.workMode !== "remote" && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <a
                  href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(selectedJob.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.secondaryBtn}
                >
                  <MapPin size={14} /> View on Map
                </a>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selectedJob.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.secondaryBtn}
                >
                  <Navigation size={14} /> Get Directions
                </a>
              </div>
            )}

            <div style={{ display: "grid", gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Job Overview</h3>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", whiteSpace: "pre-line" }}>
                {selectedJob.description?.length>420 ? selectedJob.description.slice(0,420)+"…" : selectedJob.description || "Open the original listing for complete role responsibilities and qualifications."}
              </p>
              {selectedJob.description?.length>420 && <details><summary>Read full description</summary><p style={{whiteSpace:"pre-line"}}>{selectedJob.description}</p></details>}
            </div>

            {selectedJob.skills?.length > 0 && (
              <div style={{ display: "grid", gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 15 }}>Required Skills</h3>
                <div className={styles.skillChips}>
                  {selectedJob.skills.map((skill) => (
                    <span key={skill} className={styles.skillChip}>
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", paddingTop: 8, borderTop: "1px solid var(--border-subtle)" }}>
              {getSafeHttpUrl(selectedJob.sourceUrl) && (
                <a
                  href={getSafeHttpUrl(selectedJob.sourceUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.secondaryBtn}
                >
                  <ExternalLink size={14} /> View Original Listing
                </a>
              )}
              <Link href={`${basePath}/${encodeURIComponent(selectedJob.id)}`} className={styles.secondaryBtn}>
                Open Full Job Page
              </Link>
            </div>
          </dialog>
        )}
      </div>

      {/* Official Portals Directory & Live Feeds */}
      <section
        id="official-portals"
        style={{ paddingTop: 16, borderTop: "1px solid var(--border-subtle)", display: "grid", gap: 12 }}
        aria-label="Official job portals"
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h2 style={{ fontSize: 16, margin: 0 }}>Official Job Portal Directory</h2>
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            External official portals open in a new tab and are distinct from imported database listings.
          </span>
        </div>
        <div className={styles.portalGroups}>
          {PORTAL_DIRECTORY.map((grp) => (
            <div key={grp.group} className={styles.portalGroupCard}>
              <h3>{grp.group}</h3>
              <div className={styles.portalLinks}>
                {grp.links.map((portal) => (
                  <a
                    key={portal.name}
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.portalLink}
                  >
                    <ExternalLink size={11} /> {portal.name}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
        {portalLinks.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {portalLinks.map((portal) => (
              <a
                key={portal.name}
                href={portal.href}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.secondaryBtn}
              >
                <ExternalLink size={13} /> Search {portal.name}
              </a>
            ))}
          </div>
        )}
      </section>

      {!strict && <LiveMarkets query={keyword} location={locationInput} basePath={basePath} />}

      {preferencesOpen && <dialog ref={node => { if (node && !node.open) node.showModal(); }} className={styles.preferenceDialog}
        aria-labelledby="job-preferences-title" onCancel={() => setPreferencesOpen(false)}>
        <JobPreferences onClose={() => setPreferencesOpen(false)} onSaved={() => { setPreferencesOpen(false); void fetchJobs(); }} />
      </dialog>}
      {compatibility && <JobCompatibilityDialog key={compatibility.id} job={compatibility} onClose={() => setCompatibility(null)} />}

      {importOpen && (
        <div
          className={styles.importBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Import Job URL or Description"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setImportOpen(false);
          }}
        >
          <div className={styles.importDialog}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Import Job URL or Description</h2>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setImportOpen(false)}
                aria-label="Close import dialog"
              >
                <X size={15} />
              </button>
            </div>
            <form
              style={{ display: "grid", gap: 10 }}
              onSubmit={async e=>{
                e.preventDefault();
                setImportError("");
                setImportedJob(null);
                if(importUrl.trim()&&!publicListingUrl(importUrl.trim()))return setImportError("Enter a valid public HTTP or HTTPS listing URL.");
                if(importUrl.trim() && !importDesc.trim()){
                  try{
                    const res=await fetch("/api/job-board",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({listingUrl:importUrl.trim()})});
                    const data=await res.json();
                    if(data.jobs?.length){
                      const listing=data.jobs[0];
                      setImportedJob(listing);setImportDesc(listing.description);setImportCompany(listing.company);setImportTitle(listing.title);return;
                    }
                  }catch{setImportError("Job lookup failed. Paste the description to continue.");return;}
                }
                if(!importDesc.trim())return setImportError("This listing is outside our index. Paste its description to continue.");

                setImportedJob({
                  id: `EXT-${Date.now()}`,
                  title: importTitle.trim() || importDesc.trim().split("\n")[0].slice(0,120),
                  company: importCompany.trim() || "External Employer",
                  location: "External Listing",
                  sourceName: "Imported Job",
                  applyUrl: publicListingUrl(importUrl.trim()) || "",
                  description: importDesc.trim(),
                  skills: [],
                });
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <input
                  type="text"
                  className={styles.filterSelect}
                  placeholder="Job title (optional)"
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                />
                <input
                  type="text"
                  className={styles.filterSelect}
                  placeholder="Company (optional)"
                  value={importCompany}
                  onChange={(e) => setImportCompany(e.target.value)}
                />
              </div>
              <input
                type="url"
                className={styles.filterSelect}
                placeholder="Official Job URL (https://...)"
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
              />
              <textarea
                rows={4}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-app)",
                  color: "var(--text-primary)",
                  fontSize: 13.5,
                  resize: "vertical",
                }}
                placeholder="Paste job description here"
                value={importDesc}
                onChange={(e) => setImportDesc(e.target.value)}
              />
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setImportOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.findBtn} style={{ height: 38 }}>
                  Analyze &amp; Tailor Documents
                </button>
              </div>
            </form>
            {importError && <p role="alert">{importError}</p>}
            {importedJob && (
              <JobTailoringPanel job={importedJob} basePath={basePath} />
            )}
          </div>
        </div>
      )}

      {applyJob && (
        <SmartApplyModal
          job={applyJob}
          profile={profile}
          onClose={() => setApplyJob(null)}
        />
      )}
    </div>
  );
}
