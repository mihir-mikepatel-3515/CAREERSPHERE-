"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

export default function Input({
  label,
  name,
  error,
  hint,
  className = "",
  wrapperClassName = "",
  as = "input",
  options = [],
  ...props
}) {
  const id = props.id || name;
  const controlClass = `cs-themed-input mt-1.5 w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 ${error ? "border-red-400" : "border-slate-300"} ${className}`;
  const common = { id, name, className: controlClass, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined, ...props };

  return (
    <div className={wrapperClassName}>
      {label ? <label htmlFor={id} className="block text-sm font-semibold text-slate-700">{label}{props.required ? <span className="ml-1 text-red-500">*</span> : null}</label> : null}
      {as === "textarea" ? (
        <VoiceInput multiline disabled={props.disabled} ariaLabel={label ? `Voice Input for ${label}` : "Voice Input"}>
          <textarea {...common} rows={4} />
        </VoiceInput>
      ) : as === "select" ? (
        <select {...common}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
      ) : (
        <VoiceInput disabled={props.disabled} ariaLabel={label ? `Voice Input for ${label}` : "Voice Input"}>
          <input {...common} />
        </VoiceInput>
      )}
      {error ? <p id={`${id}-error`} className="mt-1.5 text-xs text-red-600">{error}</p> : hint ? <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}
