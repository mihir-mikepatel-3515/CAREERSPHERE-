
const MEMBERS_KEY = "careersphere-members";
const SESSION_KEY = "careersphere-member-session";

export function getMembers() {
  if (typeof window === "undefined") return [];

  try {
    const value = JSON.parse(localStorage.getItem(MEMBERS_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function normalizeMobileDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

export function registerMember(member) {
  if (typeof window === "undefined") {
    return { success: false, message: "Registration is available in the browser only." };
  }

  const members = getMembers();

  const email = String(member.email || "").trim().toLowerCase();
  const mobile = String(member.mobile || "").trim();
  const mobileDigits = normalizeMobileDigits(mobile);

  const duplicate = members.find(
    (item) =>
      String(item.email || "").toLowerCase() === email ||
      (mobileDigits && normalizeMobileDigits(item.mobile) === mobileDigits)
  );

  if (duplicate) {
    return {
      success: false,
      message: "This email or mobile number is already registered.",
    };
  }

  const newMember = {
    id: `MEM-${Date.now()}`,
    name: String(member.name || "").trim(),
    email,
    mobile,
    emailVerified: true,
    mobileVerified: true,
    profile: {},
    createdAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(
      MEMBERS_KEY,
      JSON.stringify([...members, newMember])
    );

    return { success: true, member: newMember };
  } catch {
    return {
      success: false,
      message: "Unable to save registration information.",
    };
  }
}

export function registerMemberAndCreateSession(member) {
  const result = registerMember(member);
  if (!result.success) return result;

  if (createMemberSession(result.member)) return result;

  // Roll back the account if the browser cannot persist its signed-in session.
  try {
    const remaining = getMembers().filter((item) => item.id !== result.member.id);
    localStorage.setItem(MEMBERS_KEY, JSON.stringify(remaining));
  } catch {
    // Preserve the actionable session error below even if cleanup is blocked.
  }

  return {
    success: false,
    message: "Your browser could not save the account session. Enable site storage and try again.",
  };
}

export function findMember(email, mobile) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedDigits = normalizeMobileDigits(mobile);

  return getMembers().find(
    (member) =>
      String(member.email || "").toLowerCase() === normalizedEmail &&
      normalizeMobileDigits(member.mobile) === normalizedDigits
  );
}

export function createMemberSession(member) {
  if (typeof window === "undefined" || !member?.id) return false;

  try {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        memberId: member.id,
        loggedInAt: new Date().toISOString(),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function getCurrentMember() {
  if (typeof window === "undefined") return null;

  try {
    const session = JSON.parse(
      localStorage.getItem(SESSION_KEY) || "null"
    );

    if (!session?.memberId) return null;

    return (
      getMembers().find(
        (member) => member.id === session.memberId
      ) || null
    );
  } catch {
    return null;
  }
}

export function updateMember(memberId, changes = {}) {
  if (typeof window === "undefined") {
    return {
      success: false,
      message: "Browser storage unavailable.",
    };
  }

  const members = getMembers();
  const memberIndex = members.findIndex(
    (member) => member.id === memberId
  );

  if (memberIndex === -1) {
    return {
      success: false,
      message: "Member account could not be found.",
    };
  }

  const currentMember = members[memberIndex];

  const updatedName =
    changes.name !== undefined
      ? String(changes.name).trim()
      : currentMember.name;

  const updatedEmail =
    changes.email !== undefined
      ? String(changes.email).trim().toLowerCase()
      : currentMember.email;

  const updatedMobile =
    changes.mobile !== undefined
      ? String(changes.mobile).trim()
      : currentMember.mobile;

  if (!updatedName || !updatedEmail || !updatedMobile) {
    return {
      success: false,
      message: "Name, email and mobile number are required.",
    };
  }

  const updatedDigits = normalizeMobileDigits(updatedMobile);
  const duplicate = members.find(
    (member) =>
      member.id !== memberId &&
      (
        String(member.email || "").toLowerCase() === updatedEmail ||
        (updatedDigits && normalizeMobileDigits(member.mobile) === updatedDigits)
      )
  );

  if (duplicate) {
    return {
      success: false,
      message: "Another account already uses this email or mobile number.",
    };
  }

  const updatedMember = {
    ...currentMember,
    name: updatedName,
    email: updatedEmail,
    mobile: updatedMobile,
    emailVerified:
      changes.emailVerified !== undefined
        ? Boolean(changes.emailVerified)
        : currentMember.emailVerified,
    mobileVerified:
      changes.mobileVerified !== undefined
        ? Boolean(changes.mobileVerified)
        : currentMember.mobileVerified,
    updatedAt: new Date().toISOString(),
  };

  const updatedMembers = [...members];
  updatedMembers[memberIndex] = updatedMember;

  try {
    localStorage.setItem(MEMBERS_KEY, JSON.stringify(updatedMembers));

    return {
      success: true,
      member: updatedMember,
    };
  } catch {
    return {
      success: false,
      message: "Unable to update account information.",
    };
  }
}

export function logoutMember() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(SESSION_KEY);
  }
}
