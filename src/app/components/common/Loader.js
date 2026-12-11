export default function Loader({ label = "Loading…", fullScreen = false, className = "" }) {
  return (
    <div className={`${fullScreen ? "flex min-h-[60vh]" : "flex py-10"} items-center justify-center gap-3 ${className}`} role="status" aria-live="polite">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-r-transparent" aria-hidden="true" />
      <span className="text-sm font-medium text-slate-600">{label}</span>
    </div>
  );
}
