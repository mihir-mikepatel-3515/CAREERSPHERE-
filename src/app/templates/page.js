import { Suspense } from "react";
import { Landing } from "../focus/Gallery";

async function TemplateLibrary({ searchParams }) {
  const { type } = await searchParams;
  const filter = type === "portfolio" ? "portfolio" : "resume";
  return <Landing key={filter} all initialFilter={filter} />;
}

export default function Templates({ searchParams }) {
  return (
    <Suspense fallback={<p>Loading templates…</p>}>
      <TemplateLibrary searchParams={searchParams} />
    </Suspense>
  );
}
