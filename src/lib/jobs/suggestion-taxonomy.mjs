const JOB_TITLES = [
  "Frontend Developer", "Backend Developer", "Full Stack Developer", "Software Engineer",
  "React Developer", "Java Developer", "Python Developer", "iOS Developer", "Android Developer",
  "DevOps Engineer", "Data Analyst", "Data Scientist", "AI Engineer", "UI/UX Designer",
  "Product Manager", "Project Manager", "Accountant", "Financial Analyst", "Business Analyst",
  "Digital Marketing Executive", "HR Executive", "Sales Executive", "Customer Support Executive",
  "Graphic Designer", "Video Editor", "Content Writer", "Civil Engineer", "Mechanical Engineer",
  "Electrical Engineer", "Nurse", "Pharmacist", "Teacher", "Operations Executive",
  "Logistics Coordinator", "Cybersecurity Analyst", "Machine Learning Engineer",
  "Quality Assurance Engineer", "Research Associate", "Internship", "Entry-Level Jobs",
];

const SKILLS = [
  "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Python", "Java", "Swift",
  "Kotlin", "PHP", "SQL", "PostgreSQL", "Supabase", "AWS", "Docker", "Kubernetes", "Git",
  "Figma", "Adobe Photoshop", "Microsoft Excel", "Tally", "Accounting", "Financial Modeling",
  "SEO", "Digital Marketing", "Communication", "Project Management", "Data Analysis",
  "Machine Learning", "Cybersecurity", "Healthcare", "Manufacturing", "Construction",
  "Education", "Retail", "Hospitality", "Logistics", "Sales", "Human Resources", "Legal",
  "Design", "Media", "Freelancing", "Remote Work", "Internships", "Part-Time",
];

const LOCATIONS = [
  { label: "Gujarat", group: "Gujarat" },
  ...[
    "Ahmedabad", "Sanand", "Khavda", "Gandhidham", "Jhagadia", "Surat", "Vadodara", "Rajkot", "Gandhinagar", "Navsari", "Bilimora",
    "Valsad", "Vapi", "Bharuch", "Ankleshwar", "Jamnagar", "Bhavnagar", "Anand",
    "Nadiad", "Junagadh", "Mehsana", "Morbi", "Porbandar", "Godhra", "Dahod",
    "Palanpur", "Patan", "Himmatnagar", "Bardoli", "Chikhli",
  ].map((label) => ({ label: `${label}, Gujarat`, group: "Gujarat" })),
  { label: "Silvassa", description: "Nearby employment hub · Dadra and Nagar Haveli and Daman and Diu", group: "Nearby hubs" },
  { label: "Daman", description: "Nearby employment hub · Dadra and Nagar Haveli and Daman and Diu", group: "Nearby hubs" },
  ...[
    "Mumbai", "Navi Mumbai", "Thane", "Pune", "Bengaluru", "Hyderabad", "Delhi",
    "New Delhi", "Noida", "Gurugram", "Delhi NCR", "Chennai", "Kolkata", "Jaipur",
    "Indore", "Bhopal", "Lucknow", "Chandigarh", "Nagpur", "Kochi", "Coimbatore",
    "Visakhapatnam", "Bhubaneswar", "Patna",
  ].map((label) => ({ label: `${label}, India`, group: "India" })),
  ...[
    "Canada", "United States", "United Kingdom", "United Arab Emirates", "Germany",
    "Australia", "New Zealand", "Singapore", "Netherlands", "Ireland", "France",
    "Switzerland", "Saudi Arabia", "Qatar", "Europe", "Toronto, Canada", "Vancouver, Canada",
    "New York, United States", "San Francisco, United States", "London, United Kingdom",
    "Dubai, United Arab Emirates", "Berlin, Germany", "Amsterdam, Netherlands",
    "Dublin, Ireland", "Paris, France", "Zurich, Switzerland", "Singapore",
  ].map((label) => ({ label, group: "International" })),
  { label: "All India", group: "India" },
];

const LOCATION_ALIASES = new Map([
  ["bangalore", "Bengaluru, India"],
  ["bombay", "Mumbai, India"],
  ["baroda", "Vadodara, Gujarat"],
  ["gurgaon", "Gurugram, India"],
  ["usa", "United States"],
  ["uk", "United Kingdom"],
  ["wfh", "Work from Home"],
]);

function normalize(value) {
  return String(value || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

function editDistanceAtMostOne(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false;
  let i = 0;
  let j = 0;
  let differences = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      i += 1;
      j += 1;
      continue;
    }
    differences += 1;
    if (differences > 1) return false;
    if (left.length > right.length) i += 1;
    else if (right.length > left.length) j += 1;
    else { i += 1; j += 1; }
  }
  if (i < left.length || j < right.length) differences += 1;
  return differences <= 1;
}

function matches(label, query) {
  const normalizedLabel = normalize(label);
  if (!query || normalizedLabel.includes(query)) return true;
  const queryTokens = query.split(" ");
  const labelTokens = normalizedLabel.split(" ");
  return queryTokens.every((token) => labelTokens.some((word) =>
    word.startsWith(token) ||
    (token.length >= 4 && editDistanceAtMostOne(word, token))
  ));
}

function score(label, query) {
  const normalizedLabel = normalize(label);
  if (!query) return 0;
  if (normalizedLabel === query) return 3;
  if (normalizedLabel.startsWith(query)) return 2;
  return 1;
}

function sortAndLimit(items, query, limit) {
  return items
    .filter((item) => matches(item.label, query))
    .sort((a, b) => score(b.label, query) - score(a.label, query) || a.label.localeCompare(b.label))
    .slice(0, limit);
}

function capGroups(groups, limit) {
  const maxSuggestions = Math.max(1, Math.min(15, Math.floor(limit) || 12));
  const activeGroups = groups.filter((group) => group.suggestions.length > 0);
  if (!activeGroups.length) return [];

  const baseAllocation = Math.floor(maxSuggestions / activeGroups.length);
  let extraAllocations = maxSuggestions % activeGroups.length;
  const result = activeGroups.map((group) => {
    const allocation = baseAllocation + (extraAllocations > 0 ? 1 : 0);
    if (extraAllocations > 0) extraAllocations -= 1;
    return { ...group, suggestions: group.suggestions.slice(0, allocation) };
  });

  let selectedCount = result.reduce((count, group) => count + group.suggestions.length, 0);
  while (selectedCount < maxSuggestions) {
    let addedSuggestion = false;
    for (let index = 0; index < result.length && selectedCount < maxSuggestions; index += 1) {
      const current = result[index];
      const next = activeGroups[index].suggestions[current.suggestions.length];
      if (!next) continue;
      current.suggestions.push(next);
      selectedCount += 1;
      addedSuggestion = true;
    }
    if (!addedSuggestion) break;
  }

  return result.filter((group) => group.suggestions.length > 0);
}

export function buildKeywordSuggestionGroups(query, companies = [], limit = 12, titles = []) {
  const term = normalize(query);
  return capGroups([
    { id: "titles", label: "Job Titles", suggestions: sortAndLimit([...new Set([...titles,...JOB_TITLES])].map((label) => ({ label })), term, limit) },
    { id: "skills", label: "Skills", suggestions: sortAndLimit(SKILLS.map((label) => ({ label })), term, limit) },
    {
      id: "companies",
      label: "Companies",
      suggestions: sortAndLimit(
        [...new Set(companies.map((label) => String(label || "").trim()).filter(Boolean))]
          .map((label) => ({ label })),
        term,
        limit
      ),
    },
  ], limit);
}

export function normalizeLocationAlias(value) {
  const term = normalize(value);
  return LOCATION_ALIASES.get(term) || String(value || "").trim();
}

export function buildLocationSuggestionGroups(query, limit = 12) {
  const normalizedQuery = normalize(query);
  const normalizedAlias = normalize(normalizeLocationAlias(query));
  const term = LOCATION_ALIASES.has(normalizedQuery) ? normalizedAlias : normalizedQuery;
  const maxSuggestions = Math.max(2, Math.min(15, Math.floor(limit) || 12));
  const remote = [
    { label: "Remote", description: "Remote work · any location", group: "Remote & flexible" },
    { label: "Work from Home", description: "Remote work · any location", group: "Remote & flexible" },
  ];
  const byGroup = new Map();
  for (const item of LOCATIONS) {
    if (!matches(item.label, term) && !matches(item.description, term)) continue;
    if (!byGroup.has(item.group)) byGroup.set(item.group, []);
    byGroup.get(item.group).push({ label: item.label, description: item.description || "" });
  }

  const groups = [{
    id: "remote",
    label: "Remote & flexible",
    suggestions: remote.slice(0, maxSuggestions),
  }];
  let remaining = maxSuggestions - groups[0].suggestions.length;
  for (const group of ["Gujarat", "Nearby hubs", "India", "International"]) {
    if (remaining <= 0) break;
    const suggestions = (byGroup.get(group) || []).slice(0, remaining);
    if (suggestions.length) {
      groups.push({
        id: group.toLowerCase().replace(/\s+/g, "-"),
        label: group,
        suggestions,
      });
      remaining -= suggestions.length;
    }
  }
  return groups;
}
