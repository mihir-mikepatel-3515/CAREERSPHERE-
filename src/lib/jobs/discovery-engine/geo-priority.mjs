import { normalized } from "../intelligence.mjs";

const NEIGHBOURING_STATES = {
  gujarat: ["Maharashtra", "Rajasthan", "Madhya Pradesh", "Dadra and Nagar Haveli and Daman and Diu"],
  maharashtra: ["Gujarat", "Madhya Pradesh", "Karnataka", "Telangana", "Goa"],
  karnataka: ["Maharashtra", "Telangana", "Andhra Pradesh", "Tamil Nadu", "Kerala", "Goa"],
  rajasthan: ["Gujarat", "Madhya Pradesh", "Uttar Pradesh", "Haryana", "Punjab"],
};

const NEARBY_COUNTRIES = {
  india: ["United Arab Emirates", "Singapore", "Malaysia", "Qatar", "Saudi Arabia", "United Kingdom"],
  "united states": ["Canada", "Mexico", "United Kingdom"],
  sweden: ["Norway", "Denmark", "Finland", "Germany"],
};

export function buildGeoPriorityTiers(profile = {}, prefs = {}) {
  const city = String(profile.personalInfo?.city || prefs.locations?.[0] || "").trim();
  const state = String(profile.personalInfo?.state || "").trim();
  const country = String(prefs.country || profile.personalInfo?.country || "").trim();
  const tiers = [];

  if (city) tiers.push({ priority: 1, scope: "city", targets: [city] });
  if (state) tiers.push({ priority: 2, scope: "state", targets: [state] });

  const neighbours = NEIGHBOURING_STATES[normalized(state)];
  if (neighbours?.length) tiers.push({ priority: 3, scope: "neighbouring-states", targets: neighbours });

  if (country) tiers.push({ priority: 4, scope: "country", targets: [country] });
  tiers.push({ priority: 5, scope: "remote", targets: [country ? `remote:${country}` : "remote:worldwide"] });

  const nearby = NEARBY_COUNTRIES[normalized(country)];
  if (nearby?.length) tiers.push({ priority: 6, scope: "nearby-countries", targets: nearby });

  tiers.push({ priority: 7, scope: "worldwide", targets: ["worldwide"] });
  return tiers;
}
