export const groups = ["Approved", "Ready", "Needs information", "Failed", "Skipped", "Rejected"];

export function approvalStatus(item, issueFor) {
  if (item.saved) return "Approved";
  if (item.rejected) return "Rejected";
  if (!item.selected) return "Skipped";
  if (item.saveError) return "Failed";
  return issueFor(item) ? "Needs information" : "Ready";
}

export function groupSession(items, issueFor) {
  const result = Object.fromEntries(groups.map(group => [group, []]));
  for (const item of items) result[approvalStatus(item, issueFor)].push(item);
  return result;
}

export function canContinue(details) {
  return Number.isFinite(details?.percentage) && details.percentage >= 50;
}
