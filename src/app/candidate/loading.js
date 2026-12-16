import { SkeletonBox } from "@/app/components/common/MotionPrimitives";

export default function CandidateLoading() {
  return (
    <main className="cs-page" role="status" aria-live="polite" aria-busy="true">
      <SkeletonBox height={28} width={240} style={{ marginBottom: 10 }} />
      <SkeletonBox height={16} width="45%" style={{ marginBottom: 20 }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
        <SkeletonBox height={116} />
        <SkeletonBox height={116} />
        <SkeletonBox height={116} />
        <SkeletonBox height={116} />
      </div>
      <SkeletonBox height={240} style={{ marginTop: 18 }} />
    </main>
  );
}
