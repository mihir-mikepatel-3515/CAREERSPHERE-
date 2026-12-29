"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function PageShell({ children, className = "" }) {
  return <div className={`cs-page-shell ${className}`.trim()}>{children}</div>;
}

export function Breadcrumb({ items = [] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text-muted)" }}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={item.label} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {idx > 0 && <ChevronRight size={13} aria-hidden="true" />}
            {item.href && !isLast ? (
              <Link href={item.href} style={{ color: "var(--text-muted)", textDecoration: "none", fontWeight: 500 }}>
                {item.label}
              </Link>
            ) : (
              <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function PageHeader({ title, subtitle, action = null, breadcrumb = null }) {
  return (
    <header style={{ display: "grid", gap: 10 }}>
      {breadcrumb && <Breadcrumb items={breadcrumb} />}
      <div className="cs-page-header">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action && <div style={{ flexShrink: 0 }}>{action}</div>}
      </div>
    </header>
  );
}

export function ResponsiveGrid({ children, className = "" }) {
  return <div className={`cs-card-grid ${className}`.trim()}>{children}</div>;
}

export function SkeletonLoader({ width = "100%", height = 20, style = {} }) {
  return <div className="cs-skeleton" style={{ width, height, ...style }} aria-hidden="true" />;
}

export function StatusBadge({ children, tone = "neutral" }) {
  const palette = {
    success: { bg: "rgba(21, 128, 61, 0.12)", color: "var(--success)", border: "rgba(21, 128, 61, 0.25)" },
    warning: { bg: "rgba(180, 83, 9, 0.12)", color: "var(--warning)", border: "rgba(180, 83, 9, 0.25)" },
    danger: { bg: "rgba(185, 28, 28, 0.12)", color: "var(--danger)", border: "rgba(185, 28, 28, 0.25)" },
    info: { bg: "rgba(29, 78, 216, 0.1)", color: "var(--accent-primary)", border: "rgba(29, 78, 216, 0.24)" },
    neutral: { bg: "var(--bg-surface-muted)", color: "var(--text-secondary)", border: "var(--border-subtle)" },
  }[tone] || { bg: "var(--bg-surface-muted)", color: "var(--text-secondary)", border: "var(--border-subtle)" };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 10px",
        borderRadius: 9999,
        fontSize: 12,
        fontWeight: 600,
        background: palette.bg,
        color: palette.color,
        border: `1px solid ${palette.border}`,
      }}
    >
      {children}
    </span>
  );
}

export function EmptyState({ icon = null, title, description, action = null }) {
  return (
    <div
      style={{
        border: "1px dashed var(--border-strong)",
        borderRadius: "var(--radius-card)",
        background: "var(--bg-surface)",
        padding: "36px 24px",
        textAlign: "center",
        display: "grid",
        gap: 10,
        justifyItems: "center",
      }}
    >
      {icon && <div style={{ color: "var(--accent-primary)" }}>{icon}</div>}
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "var(--text-primary)" }}>{title}</h3>
      {description && <p style={{ margin: 0, maxWidth: 480, fontSize: 13.5, color: "var(--text-muted)" }}>{description}</p>}
      {action && <div style={{ marginTop: 4 }}>{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Unable to load", description, onRetry = null }) {
  return (
    <div
      role="alert"
      style={{
        border: "1px solid rgba(185, 28, 28, 0.3)",
        borderRadius: "var(--radius-card)",
        background: "var(--bg-surface)",
        padding: 20,
        display: "grid",
        gap: 8,
      }}
    >
      <strong style={{ fontSize: 15, color: "var(--danger)" }}>{title}</strong>
      {description && <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)" }}>{description}</p>}
      {onRetry && (
        <div>
          <button type="button" className="cs-btn-royal" style={{ height: 34, padding: "0 14px", fontSize: 13 }} onClick={onRetry}>
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}
