/** Compatibility helper: CareerSphere features are available without plan gates. */

export function getUserPlan(user) {
  return "free";
}

export function getPlanConfig(planOrUser) {
  return {
    id: "free",
    label: "All features included",
    priceLabel: "Free",
    limits: {},
    highlights: [],
  };
}

/**
 * Evaluate whether a user can access a gated feature or quota.
 * @param {object|null} user
 * @param {"resumes"|"portfolios"|"coverLetters"|"aiTailorPerDay"|"customDomain"|"fullAtsChecks"|"dataExport"} feature
 * @param {number} [currentUsage=0]
 */
export function canUseFeature(user, feature, currentUsage = 0) {
  return {
    allowed: true,
    plan: "free",
    limit: Infinity,
    remaining: Infinity,
    upgradeRequired: false,
    reason: "",
  };
}
