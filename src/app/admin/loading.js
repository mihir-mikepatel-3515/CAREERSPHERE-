import { SkeletonBox } from "@/app/components/common/MotionPrimitives";

export default function AdminLoading() {
  return (
    <div aria-busy="true" role="status" style={{ display: "grid", gap: 16 }}>
      <SkeletonBox height={28} width={220} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
        <SkeletonBox height={104} />
        <SkeletonBox height={104} />
        <SkeletonBox height={104} />
      </div>
      <SkeletonBox height={260} />
    </div>
  );
}
