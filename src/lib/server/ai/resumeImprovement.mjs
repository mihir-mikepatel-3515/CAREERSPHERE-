const skills = new Map(
  ["JavaScript", "TypeScript", "Node.js", "React", "React Native", "Next.js", "Vue.js",
   "Python", "Java", "Go", "Rust", "C++", "C#", "HTML", "CSS", "SQL", "PostgreSQL",
   "MySQL", "MongoDB", "Git", "GitHub", "GitLab", "Docker", "Kubernetes", "AWS",
   "Azure", "Google Cloud", "REST", "GraphQL", "CI/CD", "Figma", "Jira", "Scrum",
   "Excel", "Power BI", "Tableau", "TensorFlow", "PyTorch", "Supabase"]
    .map(name => [name.toLowerCase(), name]),
);

const openings = [
  [/^(?:I\s+)?helped (?:with|to support) (?=\S)/i, "Supported ", "Assisted with "],
  [/^(?:I\s+)?assisted with (?=\S)/i, "Supported ", "Helped with "],
  [/^(?:I\s+)?worked on (?=\S)/i, "Contributed to ", "Worked on "],
  [/^(?:I\s+)?was responsible for (?=\S)/i, "Held responsibility for ", "Was responsible for "],
  [/^(?:I\s+)?help (?:with|to support) (?=\S)/i, "Provide support for ", "Assist with "],
  [/^(?:I\s+)?work on (?=\S)/i, "Contribute to ", "Work on "],
  [/^(?:I\s+)?utilized (?=\S)/i, "Used ", "Utilized "],
];
const assistedActions = {
  build: "building", create: "creating", test: "testing", review: "reviewing", prepare: "preparing",
  maintain: "maintaining", develop: "developing", deliver: "delivering", implement: "implementing", document: "documenting",
};

function polishProse(text, variation) {
  return text.split("\n").map(rawLine => {
    const line = rawLine.trim();
    if (!line) return "";
    const [, bullet = "", sentence] = /^(?:(\s*(?:[-*•]|\d+[.)])\s+))?(.*)$/.exec(line);
    const opening = openings.find(([pattern]) => pattern.test(sentence));
    const assisted = /^(?:I\s+)?helped (?:to )?(\w+) /i;
    const action = sentence.match(assisted)?.[1].toLowerCase();
    const verb = Object.hasOwn(assistedActions, action) && assistedActions[action];
    const edited = opening ? sentence.replace(opening[0], opening[variation])
      : verb ? sentence.replace(assisted, (variation === 1 ? "Assisted in " : "Helped with ") + verb + " ")
      : sentence;
    const tightened = edited.split(/("[^"]*"|“[^”]*”)/)
      .map((part, index) => index % 2 ? part : part.replace(/\bin order to\b(?=\s)/g, "to"))
      .join("");
    return bullet + tightened.replace(/^([a-z])(?=[a-z]+\s)/, char => char.toUpperCase());
  }).join("\n").trim();
}

export function improvementChoices(text, kind) {
  let choices;
  if (kind === "skill") {
    choices = [text.split(",").map(part => skills.get(part.trim().toLowerCase()) || part.trim()).join(", ")];
  } else if (kind === "label") {
    choices = [text.trim().replace(/^([a-z])(?=[a-z]+\s)/, char => char.toUpperCase())];
  } else {
    choices = [polishProse(text, 1), polishProse(text, 2)];
  }

  return [...new Set(choices)].filter(choice => choice && choice !== text);
}

export function selectResumeImprovements(candidates, selections = []) {
  const choices = new Map(selections.map(item => [item.index, item.option]));
  return candidates.map(({ key, before, options }, index) => ({
    key, before, after: options[choices.get(index)] ?? options[0],
  }));
}
