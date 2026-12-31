const equivalent = new Map(Object.entries({
  "react.js":"react", reactjs:"react", "react js":"react",
  "node.js":"nodejs", "node js":"nodejs", ts:"typescript",
  postgres:"postgresql", "gcp":"google cloud platform",
  "k8s":"kubernetes", "c sharp":"c#", "c plus plus":"c++",
}));
const adjacent = [
  ["react","vue","angular","svelte"],
  ["postgresql","mysql","mariadb","sqlite"],
  ["javascript","typescript"],
  ["aws","google cloud platform","azure"],
  ["docker","podman"],
];

export function skillName(value) {
  const text = String(value ?? "").normalize("NFKC").toLowerCase().trim().replace(/\s+/g," ");
  return equivalent.get(text) || text;
}

export function transferableSkill(actual, required) {
  const from = skillName(actual);
  const to = skillName(required);
  return from!==to && adjacent.some(group => group.includes(from) && group.includes(to));
}
