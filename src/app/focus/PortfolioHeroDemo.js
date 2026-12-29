"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  Globe,
  Layers,
  Share2,
  Mail,
  Monitor,
  MousePointer2,
  Palette,
  Pause,
  Play,
  QrCode,
  Smartphone,
  Sparkles,
  Tablet,
  Upload,
  Wand2,
} from "lucide-react";
import s from "./PortfolioHeroDemo.module.css";

const SCENES = [
  { id: "import", label: "1. Source", title: "Import Career Information", duration: 4000 },
  { id: "transform", label: "2. AI Build", title: "AI Transformation", duration: 3000 },
  { id: "generate", label: "3. Website", title: "Website Generation", duration: 4000 },
  { id: "templates", label: "4. Templates", title: "Template Switching", duration: 4000 },
  { id: "customize", label: "5. Customize", title: "Live Customization", duration: 4000 },
  { id: "responsive", label: "6. Preview", title: "Responsive Preview", duration: 4000 },
  { id: "publish", label: "7. Publish", title: "Publish & Share", duration: 5000 },
];

const PORTFOLIO_DESIGNS = [
  { id: "swiss-grid", name: "Swiss Grid", accent: "#dc2626", bg: "#ffffff", ink: "#111111", cardBg: "#f7f7f5", layout: "classic" },
  { id: "editorial-author", name: "Editorial Author", accent: "#9a3412", bg: "#faf9f6", ink: "#1c1917", cardBg: "#f3f0e8", layout: "minimal" },
  { id: "studio-timeline", name: "Studio Timeline", accent: "#b45309", bg: "#f5f4f0", ink: "#292524", cardBg: "#ffffff", layout: "classic" },
  { id: "photo-led-index", name: "Photo-Led Index", accent: "#18181b", bg: "#111111", ink: "#f5f5f5", cardBg: "#1a1a1a", layout: "dark" },
  { id: "brand-studio", name: "Brand Studio", accent: "#4f46e5", bg: "#fffdf9", ink: "#111827", cardBg: "#ffffff", layout: "aurora" },
  { id: "visual-carousel", name: "Visual Carousel", accent: "#2563eb", bg: "#f8fafc", ink: "#0f172a", cardBg: "#ffffff", layout: "aurora" },
  { id: "bento-grid", name: "Bento Grid", accent: "#2563eb", bg: "#f1f5f9", ink: "#0f172a", cardBg: "#ffffff", layout: "bento" },
  { id: "dark-mono", name: "Dark Mono", accent: "#22d3ee", bg: "#0b0f19", ink: "#f8fafc", cardBg: "#111827", layout: "terminal" },
];

const DEVICES = [
  { id: "desktop", label: "Desktop", icon: Monitor, width: "100%" },
  { id: "tablet", label: "Tablet", icon: Tablet, width: "74%" },
  { id: "mobile", label: "Mobile", icon: Smartphone, width: "44%" },
];

export default function PortfolioHeroDemo() {
  const rootRef = useRef(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [sceneTick, setSceneTick] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const activeScene = SCENES[sceneIdx];
  const isRunning = playing && inView && !reducedMotion;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      setReducedMotion(motion.matches);
      if (motion.matches) {
        setPlaying(false);
        setSceneIdx(2);
      }
    };
    syncMotion();
    motion.addEventListener("change", syncMotion);

    let visible = true;
    const syncVis = () => setInView(visible && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        syncVis();
      },
      { threshold: 0.15 }
    );
    if (rootRef.current) observer.observe(rootRef.current);
    document.addEventListener("visibilitychange", syncVis);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVis);
    };
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      setSceneTick((prev) => {
        const nextMs = (prev + 1) * 250;
        if (nextMs >= activeScene.duration) {
          setSceneIdx((sIdx) => (sIdx + 1) % SCENES.length);
          return 0;
        }
        return prev + 1;
      });
    }, 250);
    return () => clearInterval(id);
  }, [isRunning, activeScene.duration]);

  const elapsedMs = sceneTick * 250;
  const sourceChosen = !isRunning || elapsedMs >= 1400;
  const transformPct = !isRunning ? 100 : Math.min(100, 25 + Math.floor((elapsedMs / 2500) * 75));
  const designIdx = sceneIdx === 3 && isRunning ? Math.floor(elapsedMs / 650) % PORTFOLIO_DESIGNS.length : 0;
  const customStep = sceneIdx === 4 && isRunning ? Math.floor(elapsedMs / 1000) % 4 : 3;
  const deviceIdx = sceneIdx === 5 && isRunning ? Math.floor(elapsedMs / 1300) % DEVICES.length : 0;
  const published = !isRunning || (sceneIdx === 6 && elapsedMs >= 1400);

  const activeDesign = PORTFOLIO_DESIGNS[designIdx];
  const activeDevice = DEVICES[deviceIdx];
  const customColors = ["#2563eb", "#0f766e", "#7c3aed", "#0284c7"];
  const activeCustomAccent = customColors[customStep];

  return (
    <section
      ref={rootRef}
      className={s.shell}
      aria-label="Online Portfolio Builder interactive demonstration"
    >
      <div className={s.chrome}>
        <div className={s.dots} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className={s.chromeTitle}>Portfolio Studio · {activeScene.title}</span>
        <button
          type="button"
          className={s.playBtn}
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause portfolio demonstration" : "Play portfolio demonstration"}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
          <span>{playing ? "Pause" : "Play"}</span>
        </button>
      </div>

      <div className={s.stage}>
        {/* Scene 1: Import Career Information */}
        {sceneIdx === 0 && (
          <div className={s.scene} key="import">
            <div className={s.cardHeader}>
              <Globe size={16} />
              <strong>Choose Career Information Source</strong>
            </div>
            <div className={s.sourceGrid}>
              <div className={`${s.sourceCard} ${sourceChosen ? s.sourceActive : ""}`}>
                <div className={s.sourceTop}>
                  <Sparkles size={15} />
                  <span className={s.recBadge}>Recommended</span>
                </div>
                <strong>Use Master Profile</strong>
                <small>Alex Morgan · Product Designer · 85% complete</small>
                <div className={s.sourceMeta}>Experience · Education · Skills · Projects</div>
              </div>
              <div className={s.sourceCard}>
                <div className={s.sourceTop}>
                  <Upload size={15} />
                  <span className={s.optBadge}>PDF / DOCX</span>
                </div>
                <strong>Upload Resume / CV</strong>
                <small>Or select an existing saved Resume / CV</small>
              </div>
            </div>
            {!sourceChosen && (
              <span className={s.cursor} aria-hidden="true">
                <MousePointer2 size={18} />
              </span>
            )}
          </div>
        )}

        {/* Scene 2: AI Transformation */}
        {sceneIdx === 1 && (
          <div className={s.scene} key="transform">
            <div className={s.cardHeader}>
              <Wand2 size={16} />
              <strong>Building Website Sections…</strong>
              <span className={s.progressText}>{transformPct}%</span>
            </div>
            <div className={s.progressTrack}>
              <div className={s.progressFill} style={{ width: `${transformPct}%` }} />
            </div>
            <div className={s.sectionGrid}>
              {[
                "Hero Introduction",
                "About Me",
                "Work Experience",
                "Skills",
                "Featured Projects",
                "Education",
                "Certifications",
                "Contact",
              ].map((sec, i) => (
                <div key={sec} className={s.sectionChip} style={{ animationDelay: `${i * 75}ms` }}>
                  <Check size={13} />
                  <span>{sec}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Scene 3 & 4: Website Generation & Template Switching */}
        {(sceneIdx === 2 || sceneIdx === 3) && (
          <div className={s.scene} key="website">
            <div className={s.cardHeader}>
              <Layers size={16} />
              <strong>
                {sceneIdx === 2 ? "Website Assembled" : `Template: ${activeDesign.name}`}
              </strong>
              {sceneIdx === 3 && (
                <div className={s.tplPills}>
                  {PORTFOLIO_DESIGNS.map((d, i) => (
                    <span
                      key={d.id}
                      className={`${s.tplDot} ${i === designIdx ? s.tplDotActive : ""}`}
                      style={{ backgroundColor: d.accent }}
                    />
                  ))}
                </div>
              )}
            </div>
            <div
              className={`${s.siteFrame} ${s["layout_" + activeDesign.layout]}`}
              style={{
                background: activeDesign.bg,
                color: activeDesign.ink,
                "--site-accent": activeDesign.accent,
                "--site-card": activeDesign.cardBg,
              }}
            >
              <div className={s.siteNav}>
                <b>Alex Morgan</b>
                <span>About · Projects · Experience · Contact</span>
              </div>
              <div className={s.siteHero}>
                <div className={s.siteAvatar}>AM</div>
                <div>
                  <strong>Alex Morgan</strong>
                  <small>Senior Product Designer · Design Systems &amp; UX</small>
                </div>
              </div>
              <div className={s.siteCards}>
                <div className={s.siteCard}>
                  <b>Transit Wayfinding</b>
                  <small>Accessible commuter map</small>
                </div>
                <div className={s.siteCard}>
                  <b>Design Tokens UI</b>
                  <small>Shared component library</small>
                </div>
                <div className={s.siteCard}>
                  <b>Skills &amp; Timeline</b>
                  <small>Figma · React · UX Research</small>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scene 5: Live Customization */}
        {sceneIdx === 4 && (
          <div className={s.scene} key="customize">
            <div className={s.cardHeader}>
              <Palette size={16} />
              <strong>Portfolio Studio · Live Customization</strong>
            </div>
            <div className={s.studioSplit}>
              <div className={s.studioControls}>
                <small>Appearance &amp; Sections</small>
                <div className={s.swatchRow}>
                  {customColors.map((c, i) => (
                    <span
                      key={c}
                      className={`${s.swatch} ${i === customStep ? s.swatchActive : ""}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className={s.controlRow}>
                  <span>Font</span>
                  <b>{customStep % 2 === 0 ? "Inter" : "Plus Jakarta"}</b>
                </div>
                <div className={s.controlRow}>
                  <span>Projects Section</span>
                  <span className={s.toggleOn}>Visible</span>
                </div>
                <div className={s.controlRow}>
                  <span>Photo &amp; Media</span>
                  <span className={s.toggleOn}>Synced</span>
                </div>
              </div>
              <div className={s.studioPreview} style={{ "--site-accent": activeCustomAccent }}>
                <div className={s.siteNav}>
                  <b>Alex Morgan</b>
                  <span>Live</span>
                </div>
                <div className={s.siteHero}>
                  <div className={s.siteAvatar}>AM</div>
                  <div>
                    <strong>Alex Morgan</strong>
                    <small>Building accessible digital products</small>
                  </div>
                </div>
                <div className={s.siteCard}>
                  <b>Featured Project Screenshot</b>
                  <small>Updated instantly in preview</small>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scene 6: Responsive Preview */}
        {sceneIdx === 5 && (
          <div className={s.scene} key="responsive">
            <div className={s.cardHeader}>
              <Eye size={16} />
              <strong>Responsive Preview · {activeDevice.label}</strong>
              <div className={s.deviceIcons}>
                {DEVICES.map((d, i) => {
                  const Icon = d.icon;
                  return (
                    <span key={d.id} className={i === deviceIdx ? s.deviceActive : s.deviceIdle}>
                      <Icon size={14} />
                    </span>
                  );
                })}
              </div>
            </div>
            <div className={s.deviceStage}>
              <div className={s.deviceFrame} style={{ width: activeDevice.width }}>
                <div className={s.siteNav}>
                  <b>AM</b>
                  <span>{activeDevice.id === "mobile" ? "☰" : "About · Projects · Contact"}</span>
                </div>
                <div className={s.deviceHero}>
                  <strong>Alex Morgan</strong>
                  <small>Product Designer · Ahmedabad</small>
                </div>
                <div
                  className={s.deviceCards}
                  style={{
                    gridTemplateColumns: activeDevice.id === "mobile" ? "1fr" : "repeat(2, 1fr)",
                  }}
                >
                  <div className={s.siteCard}>
                    <b>Case Study 01</b>
                    <small>Mobile-ready card</small>
                  </div>
                  <div className={s.siteCard}>
                    <b>Case Study 02</b>
                    <small>Adaptive grid</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scene 7: Publish and Share */}
        {sceneIdx === 6 && (
          <div className={s.scene} key="publish">
            <div className={s.cardHeader}>
              <strong>One Profile. Your Own Professional Website.</strong>
              <span className={`${s.publishBadge} ${published ? s.publishLive : ""}`}>
                {published ? "Your portfolio is live!" : "Publishing…"}
              </span>
            </div>
            <div className={s.urlBar}>
              <Globe size={14} />
              <span>careersphere.example/p/alex-morgan</span>
              <span className={s.copyPill}>
                <Copy size={12} /> Copy Link
              </span>
            </div>
            <div className={s.shareGrid}>
              {[
                [Globe, "View Live Website"],
                [Share2, "Share on LinkedIn"],
                [Mail, "Share via Email"],
                [QrCode, "Download QR Code"],
              ].map(([Icon, label]) => (
                <div key={label} className={s.shareTile}>
                  <Icon size={16} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={s.timeline} role="tablist" aria-label="Portfolio demonstration scenes">
        {SCENES.map((sc, i) => (
          <button
            key={sc.id}
            type="button"
            role="tab"
            aria-selected={i === sceneIdx}
            className={`${s.stepBtn} ${i === sceneIdx ? s.stepBtnActive : ""}`}
            onClick={() => {
              setPlaying(false);
              setSceneTick(0);
              setSceneIdx(i);
            }}
          >
            {sc.label}
          </button>
        ))}
      </div>
    </section>
  );
}
