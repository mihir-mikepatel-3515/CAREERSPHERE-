import { SkeletonBox } from "@/app/components/common/MotionPrimitives";

export default function AppLoading() {
  return (
    <main className="cs-public-page" style={{ maxWidth: 1120, margin: "0 auto", padding: "32px 20px" }} aria-busy="true">
      <SkeletonBox height={28} width={220} style={{ marginBottom: 12 }} />
      <SkeletonBox height={18} width="55%" style={{ marginBottom: 24 }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
        <SkeletonBox height={140} />
        <SkeletonBox height={140} />
        <SkeletonBox height={140} />
      </div>
    </main>
  );
}
