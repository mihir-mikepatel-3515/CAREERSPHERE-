// Use a narrow projection of the public snapshot. Never serialize contact data or draft settings.
export function publicIdentity(snapshot) {
  const clean = (x,n) => typeof x === "string" ? x.replace(/\s+/g," ").trim().slice(0,n) : "";
  const name = clean(snapshot?.profile?.personalInfo?.fullName,100);
  if (!name) return null;
  const role = clean(snapshot?.profile?.professionalHeadline,120);
  const description = clean(snapshot.profile.professionalSummary,160) || role || name + " · Portfolio";
  return {
    title:[name,role].filter(Boolean).join(" · "),description,
    schema:{"@context":"https://schema.org","@type":"ProfilePage",mainEntity:{"@type":"Person",name,description}},
  };
}
