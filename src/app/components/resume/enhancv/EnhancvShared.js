"use client";

import {
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  Globe,
  Link2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";

export function ContourWaveBackdrop() {
  return (
    <div className="ecv-contour-backdrop" aria-hidden="true">
      <svg viewBox="0 0 800 320" className="ecv-contour-top" fill="none">
        <path d="M460 -20 C540 90, 650 60, 820 140" stroke="currentColor" strokeWidth="1.2" />
        <path d="M510 -30 C590 100, 680 95, 830 185" stroke="currentColor" strokeWidth="1.2" />
        <path d="M565 -30 C635 110, 710 120, 835 225" stroke="currentColor" strokeWidth="1.1" />
        <path d="M620 -25 C675 115, 745 145, 835 265" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg viewBox="0 0 800 300" className="ecv-contour-bottom" fill="none">
        <path d="M-20 140 C120 190, 170 250, 290 320" stroke="currentColor" strokeWidth="1.2" />
        <path d="M-20 180 C105 215, 145 270, 235 320" stroke="currentColor" strokeWidth="1.1" />
        <path d="M-20 220 C85 245, 120 285, 180 320" stroke="currentColor" strokeWidth="1" />
      </svg>
    </div>
  );
}

export function BotanicalCornerArt() {
  return (
    <div className="ecv-botanical-backdrop" aria-hidden="true">
      <svg viewBox="0 0 240 240" className="ecv-botanical-top" fill="none">
        <path d="M220 10 C180 40, 165 95, 195 140 C215 110, 225 65, 220 10Z" stroke="currentColor" strokeWidth="1.3" />
        <path d="M170 40 C130 60, 120 110, 145 150 C170 125, 180 80, 170 40Z" stroke="currentColor" strokeWidth="1.2" />
        <path d="M125 18 C145 70, 185 130, 235 170" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg viewBox="0 0 260 220" className="ecv-botanical-bottom" fill="none">
        <path d="M20 210 C70 165, 140 160, 200 185 C170 135, 110 125, 20 210Z" stroke="currentColor" strokeWidth="1.3" />
        <path d="M90 210 C135 160, 195 140, 250 155 C220 110, 155 115, 90 210Z" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </div>
  );
}

export function PulseDividerRule({ accentColor }) {
  return (
    <div className="ecv-pulse-rule" style={{ color: accentColor }} aria-hidden="true">
      <svg viewBox="0 0 500 18" preserveAspectRatio="none">
        <path
          d="M0 10 L415 10 L424 10 L430 4 L436 16 L442 2 L448 15 L454 9 L500 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function ContactIcon({ kind, size = 11 }) {
  if (kind === "phone") return <Phone size={size} />;
  if (kind === "email") return <Mail size={size} />;
  if (kind === "link") return <Link2 size={size} />;
  if (kind === "location") return <MapPin size={size} />;
  return <Globe size={size} />;
}

export function AchievementGlyph({ index, size = 13 }) {
  const icons = [TrendingUp, Award, Sparkles, Star, CheckCircle2, Briefcase];
  const Icon = icons[index % icons.length];
  return <Icon size={size} />;
}

export function ContactInlineBar({ items, inverse = false, badgeIcons = false, separator = "" }) {
  if (!items || items.length === 0) return null;
  return (
    <div className={`ecv-contact-inline ${inverse ? "is-inverse" : ""}`}>
      {items.map((item, idx) => (
        <span key={`${item.kind}-${idx}`} className="ecv-contact-chip">
          <span className={`ecv-contact-ic ${badgeIcons ? "is-boxed" : ""}`}>
            <ContactIcon kind={item.kind} size={10} />
          </span>
          <span>{item.label}</span>
          {separator && idx < items.length - 1 && (
            <span className="ecv-contact-sep" aria-hidden="true">{separator}</span>
          )}
        </span>
      ))}
    </div>
  );
}

export function ProfileAvatar({ photoUrl, initials, shape = "circle", size = 72 }) {
  if (!photoUrl && !initials) return null;
  return (
    <div
      className={`ecv-avatar is-${shape}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="Candidate portrait" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

export function LanguageMeter({ score = 4, variant = "bar", inverse = false }) {
  if (variant === "dots") {
    return (
      <span className="ecv-lang-dots" aria-label={`${score} out of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`ecv-dot ${n <= score ? "is-filled" : ""}`} />
        ))}
      </span>
    );
  }
  if (variant === "pills") {
    return (
      <span className="ecv-lang-vpills" aria-label={`${score} out of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`ecv-vpill ${n <= score ? "is-filled" : ""}`} />
        ))}
      </span>
    );
  }
  if (variant === "stripes") {
    return (
      <span className={`ecv-lang-stripes ${inverse ? "is-inverse" : ""}`} aria-label={`${score} out of 5`}>
        <span className="ecv-lang-stripes-fill" style={{ width: `${score * 20}%` }} />
      </span>
    );
  }
  return (
    <span className={`ecv-lang-bar ${inverse ? "is-inverse" : ""}`} aria-label={`${score} out of 5`}>
      <span className="ecv-lang-bar-fill" style={{ width: `${score * 20}%` }} />
    </span>
  );
}

export function SegmentedSkillMeter({ level = 4 }) {
  return (
    <span className="ecv-skill-segments" aria-label={`${level} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`ecv-seg-block ${n <= level ? "is-filled" : ""}`} />
      ))}
    </span>
  );
}

export function ProgressSkillBar({ level = 4 }) {
  return (
    <span className="ecv-skill-progress" aria-label={`${level} out of 5`}>
      <span className="ecv-skill-progress-fill" style={{ width: `${level * 20}%` }} />
    </span>
  );
}

export function BulletList({ bullets, style = "dot" }) {
  if (!bullets || bullets.length === 0) return null;
  return (
    <ul className={`ecv-bullets is-${style}`}>
      {bullets.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}

export function DateLocationRow({ dates, location, useIcons = false }) {
  if (!dates && !location) return null;
  return (
    <div className="ecv-meta-row">
      {dates && (
        <span>
          {useIcons && <Calendar size={10} />}
          <span>{dates}</span>
        </span>
      )}
      {location && (
        <span>
          {useIcons && <MapPin size={10} />}
          <span>{location}</span>
        </span>
      )}
    </div>
  );
}
