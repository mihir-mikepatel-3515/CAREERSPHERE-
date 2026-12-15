export default function CandidateLoading() {
  return (
    <main
      role="status"
      aria-live="polite"
      style={{
        minHeight: "60vh",
        display: "grid",
        placeItems: "center",
        padding: "32px 16px",
        color: "#627d98",
        background: "#f5f8fc",
        fontSize: 14,
      }}
    >
      Loading CareerSphere member area…
    </main>
  );
}
