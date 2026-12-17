import * as Sentry from "@sentry/nextjs";

function diagnosticsAccepted() {
  return typeof document !== "undefined" && document.cookie.split(";").some((part) => part.trim() === "cs_cookie_consent=all");
}

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  sendDefaultPii: false,
  dataCollection: { userInfo: false },
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1 : 0.1,
  beforeSend(event) { return diagnosticsAccepted() ? event : null; },
  beforeSendTransaction(event) { return diagnosticsAccepted() ? event : null; },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
