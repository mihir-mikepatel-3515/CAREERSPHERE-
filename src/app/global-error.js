"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({ error, reset }) {
  useEffect(() => { Sentry.captureException(error); }, [error]);
  return (
    <html lang="en">
      <body>
        <main style={{ minHeight: "100dvh", display: "grid", placeContent: "center", gap: 12, padding: 24, background: "var(--bg-app, #f8fafc)", color: "var(--text-primary, #172033)" }}>
          <h1>CareerSphere hit an error</h1>
          <p>Please try again. The error has been reported when diagnostics are enabled.</p>
          <button type="button" onClick={() => reset()}>Try again</button>
        </main>
      </body>
    </html>
  );
}
