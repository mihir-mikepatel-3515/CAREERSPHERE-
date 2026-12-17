import * as Sentry from "@sentry/nextjs";

function diagnosticsAccepted(event) {
  const headers = event.request?.headers || {};
  const cookie = headers.cookie || headers.Cookie || "";
  delete headers.cookie;
  delete headers.Cookie;
  delete headers.authorization;
  delete headers.Authorization;
  return cookie.split(";").some((part) => part.trim() === "cs_cookie_consent=all");
}

Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN),
  sendDefaultPii: false,
  dataCollection: { userInfo: false },
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1 : 0.1,
  beforeSend(event) { return diagnosticsAccepted(event) ? event : null; },
  beforeSendTransaction(event) { return diagnosticsAccepted(event) ? event : null; },
});
