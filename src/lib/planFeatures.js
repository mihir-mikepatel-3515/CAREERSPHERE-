/**
 * CareerSphere Plan & Feature-Gating Helper (Free vs Pro)
 */

export const PLANS = {
  free: {
    id: "free",
    label: "Free Plan",
    priceLabel: "$0 / month",
    limits: {
      resumes: 2,
      portfolios: 1,
      coverLetters: 2,
      aiTailorPerDay: 5,
      customDomain: false,
      fullAtsChecks: true,
      dataExport: true,
    },
    highlights: [
      "Up to 2 saved Resume versions",
      "1 live Portfolio website (/p/slug)",
      "Up to 2 Cover Letters",
      "5 AI Tailoring / Writing assists per day",
    ],
  },
  pro: {
    id: "pro",
    label: "Pro Plan",
    priceLabel: "$12 / month",
    limits: {
      resumes: Infinity,
      portfolios: Infinity,
      coverLetters: Infinity,
      aiTailorPerDay: Infinity,
      customDomain: true,
      fullAtsChecks: true,
      dataExport: true,
    },
    highlights: [
      "Unlimited Resume & CV versions",
      "Unlimited Portfolio websites + Custom Domain ready",
      "Unlimited Cover Letters",
      "Unlimited AI Tailoring, Translation & Mock Interviews",
    ],
  },
};

export function getUserPlan(user) {
  return user?.plan === "pro" ? "pro" : "free";
}

export function getPlanConfig(planOrUser) {
  const planId =
    typeof planOrUser === "string"
      ? planOrUser === "pro"
        ? "pro"
        : "free"
      : getUserPlan(planOrUser);
  return PLANS[planId];
}

/**
 * Evaluate whether a user can access a gated feature or quota.
 * @param {object|null} user
 * @param {"resumes"|"portfolios"|"coverLetters"|"aiTailorPerDay"|"customDomain"|"fullAtsChecks"|"dataExport"} feature
 * @param {number} [currentUsage=0]
 */
export function canUseFeature(user, feature, currentUsage = 0) {
  const planConfig = getPlanConfig(user);
  const limit = planConfig.limits[feature];

  if (typeof limit === "boolean") {
    return {
      allowed: limit,
      plan: planConfig.id,
      limit,
      remaining: limit ? 1 : 0,
      upgradeRequired: !limit,
      reason: limit
        ? ""
        : `${feature} requires the CareerSphere Pro plan.`,
    };
  }

  if (typeof limit === "number") {
    if (!Number.isFinite(limit)) {
      return {
        allowed: true,
        plan: planConfig.id,
        limit: Infinity,
        remaining: Infinity,
        upgradeRequired: false,
        reason: "",
      };
    }

    const remaining = Math.max(0, limit - Number(currentUsage || 0));
    const allowed = Number(currentUsage || 0) < limit;
    return {
      allowed,
      plan: planConfig.id,
      limit,
      remaining,
      upgradeRequired: !allowed,
      reason: allowed
        ? ""
        : `Free plan allows up to ${limit} ${feature}. Upgrade to Pro for unlimited access.`,
    };
  }

  return {
    allowed: true,
    plan: planConfig.id,
    limit: true,
    remaining: 1,
    upgradeRequired: false,
    reason: "",
  };
}
