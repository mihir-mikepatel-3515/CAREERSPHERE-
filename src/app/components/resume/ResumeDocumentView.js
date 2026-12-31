"use client";

import { useEffect, useRef, useState } from "react";
import { documentPhoto } from "@/lib/documentPhoto";
import { getProfilePhoto } from "@/lib/profilePhotoStorage";
import { getResumeTemplateMeta } from "@/data/resumeTemplates";
import {
  DEFAULT_SECTION_ORDER,
  FONT_PRESETS,
  normalizeResumeData,
} from "./enhancv/resumeDataNormalizer";
import {
  EnhancvBotanicalEditorial,
  EnhancvDarkSidebarLeft,
  EnhancvDoubleContour,
  EnhancvExecutiveNavySidebar,
  EnhancvFrameBox,
  EnhancvHighPerformerPhoto,
  EnhancvModernCyanBanner,
  EnhancvNavyTopBanner,
  EnhancvPhotoSplitGeometric,
  EnhancvPulseSidebar,
  EnhancvSkySidebarLeft,
  EnhancvSlateSidebarRight,
  EnhancvSplitBicolorName,
  EnhancvSplitMasthead,
  EnhancvSwissRules,
} from "./enhancv/EnhancvTwoColumnLayouts";
import {
  EnhancvClassicSlate,
  EnhancvDoubleRuleSerif,
  EnhancvEditorialQuad,
  EnhancvFramedSerifSplit,
  EnhancvGoogleCollegeStripe,
  EnhancvGoogleTechBar,
  EnhancvMonogramHeader,
  EnhancvPhotoCardSwiss,
  EnhancvTimelineAccent,
} from "./enhancv/EnhancvSingleColumnLayouts";
import "./enhancv/enhancvTemplates.css";

export { DEFAULT_SECTION_ORDER, FONT_PRESETS };

const TEMPLATE_COMPONENT_MAP = {
  "enhancv-double-contour": EnhancvDoubleContour,
  "enhancv-high-performer-photo": EnhancvHighPerformerPhoto,
  "enhancv-classic-slate": EnhancvClassicSlate,
  "enhancv-executive-navy-sidebar": EnhancvExecutiveNavySidebar,
  "enhancv-modern-cyan-banner": EnhancvModernCyanBanner,
  "enhancv-slate-sidebar-right": EnhancvSlateSidebarRight,
  "enhancv-dark-sidebar-left": EnhancvDarkSidebarLeft,
  "enhancv-navy-top-banner": EnhancvNavyTopBanner,
  "enhancv-sky-sidebar-left": EnhancvSkySidebarLeft,
  "enhancv-botanical-editorial": EnhancvBotanicalEditorial,
  "enhancv-photo-split-geometric": EnhancvPhotoSplitGeometric,
  "enhancv-photo-card-swiss": EnhancvPhotoCardSwiss,
  "enhancv-timeline-accent": EnhancvTimelineAccent,
  "enhancv-split-masthead": EnhancvSplitMasthead,
  "enhancv-monogram-header": EnhancvMonogramHeader,
  "enhancv-pulse-sidebar": EnhancvPulseSidebar,
  "enhancv-swiss-rules": EnhancvSwissRules,
  "enhancv-double-rule-serif": EnhancvDoubleRuleSerif,
  "enhancv-framed-serif-split": EnhancvFramedSerifSplit,
  "enhancv-google-tech-bar": EnhancvGoogleTechBar,
  "enhancv-google-college-stripe": EnhancvGoogleCollegeStripe,
  "enhancv-frame-box": EnhancvFrameBox,
  "enhancv-split-bicolor-name": EnhancvSplitBicolorName,
  "enhancv-editorial-quad": EnhancvEditorialQuad,
};

export default function ResumeDocumentView({
  template = "enhancv-double-contour",
  profile = {},
  customization = {},
  useDraftSummary = false,
}) {
  const [storedPhotoUrl, setStoredPhotoUrl] = useState("");
  const [isMultiPage, setIsMultiPage] = useState(false);
  const sheetRef = useRef(null);
  const profilePhotoKey = profile?.personalInfo?.profilePhoto || "";

  useEffect(() => {
    const node = sheetRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;

    const measure = () => {
      // 297mm at 96dpi is ~1122.52px; allow tiny subpixel tolerance before multi-page
      const onePageMaxPx = customization.paperSize === "letter" ? 1058 : 1126;
      const exceeded = node.scrollHeight > onePageMaxPx;
      setIsMultiPage((prev) => (prev !== exceeded ? exceeded : prev));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [customization.paperSize, template, profile, customization]);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    if (!profilePhotoKey) {
      queueMicrotask(() => {
        if (!cancelled) setStoredPhotoUrl("");
      });
      return undefined;
    }

    getProfilePhoto(profilePhotoKey)
      .then((url) => {
        if (cancelled) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          objectUrl = url;
          setStoredPhotoUrl(objectUrl);
        } else {
          setStoredPhotoUrl("");
        }
      })
      .catch(() => {
        if (!cancelled) setStoredPhotoUrl("");
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [profilePhotoKey]);

  const doc = normalizeResumeData({
    template,
    profile,
    customization,
    useDraftSummary,
    resolvedPhoto: customization.photoData || (profilePhotoKey.startsWith("idb:") ? storedPhotoUrl : documentPhoto(profilePhotoKey)),
  });

  const resolvedMeta = getResumeTemplateMeta(doc.templateId);
  const rendererKey = TEMPLATE_COMPONENT_MAP[doc.templateId]
    ? doc.templateId
    : resolvedMeta?.rendererKey || "enhancv-classic-slate";
  const TemplateComponent =
    TEMPLATE_COMPONENT_MAP[rendererKey] || EnhancvDoubleContour;

  return (
    <div
      ref={sheetRef}
      className={`resume-paper resume-sheet ecv-paper resume-tpl-${doc.templateId} ${doc.densityClass} ${doc.paperSizeClass} ${
        customization.accentColor ? "resume-has-custom-accent" : ""
      } ${isMultiPage ? "is-multipage" : "is-single-page"}`}
      style={{
        "--resume-accent": doc.accentColor,
        "--resume-font": doc.fontStack,
      }}
    >
      <TemplateComponent d={doc} />

      {doc.showFooter && (
        <footer className="resume-paper-footer">
          <span>{doc.fullName.toUpperCase()}</span>
          <span>CURRICULUM VITAE</span>
        </footer>
      )}
    </div>
  );
}
