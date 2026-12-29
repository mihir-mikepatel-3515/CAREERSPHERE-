import styles from "./RoyalLoader.module.css";

export default function RoyalLoader({variant="panel",label="Loading CareerSphere…",progress,className=""}) {
  const measured=Number.isFinite(progress) && progress>=0 && progress<=100;
  return <span className={[styles.loader,styles[variant],className].join(" ")} role="status" aria-live="polite">
    <span className={styles.mark} aria-hidden="true">C</span>
    <span>{label}</span>
    {measured && <progress aria-label={label} value={progress} max="100"/>}
    {variant==="skeleton" && <span className={styles.lines} aria-hidden="true"/>}
  </span>;
}
