// The extraction API, rules engine and profile writer use the same allowlist.
const fields = {
  fullName: ["name", "candidate name"], email: ["email address", "email id"],
  mobile: ["phone", "phone number", "mobile number", "contact number", "telephone"],
  countryCode: ["dial code"], location: ["current location"],
  address: ["street address", "full address", "address line 1"],
  city: ["town", "city town"], state: ["province", "state province", "state or province", "region"],
  country: ["country name"], postalCode: ["pin code", "pin", "zip", "zip code", "zip postal code", "postal zip code"],
  gender: [], nationality: [], dateOfBirth: ["dob"],
  linkedin: ["linkedin url", "linkedin profile", "linkedin profile url"],
  github: ["github url", "github profile", "github profile url"],
  website: ["website url", "personal website", "personal website url"],
  portfolio: ["portfolio url", "portfolio website"],
  professionalHeadline: ["headline", "professional title"],
  professionalSummary: ["summary", "profile summary", "career summary"],
};
const token = value => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const aliases = new Map(Object.entries(fields).flatMap(([key, names]) =>
  [key, ...names].map(name => [token(name), key])));
export const personalKey = value => aliases.get(token(value));
export function personalPath(key) {
  if (key === "professionalHeadline" || key === "professionalSummary") return key;
  if (["linkedin", "github", "website"].includes(key)) return "socialLinks." + key;
  return "personalInfo." + key;
}
export const personalPaths = Object.keys(fields).map(personalPath);

export function normalizeProposal(item) {
  const raw = item?.path || item?.section || "";
  if (typeof raw !== "string") return item;
  const [root, sub, extra] = raw.split(".");
  const personal = ["personalinfo", "personalinformation", "contactinfo", "contactinformation", "sociallinks"].includes(token(root));
  if (extra !== undefined || (raw && !personal && (sub || !personalKey(root)))) return item;
  const fieldKey = [item.fieldKey, sub || root, item.field, item.fieldLabel]
    .map(personalKey).find(Boolean);
  if (!fieldKey) return item;
  const path = personalPath(fieldKey);
  return { ...item, fieldKey, path, section: path.split(".")[0] };
}
