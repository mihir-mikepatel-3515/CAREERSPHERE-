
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

export function registerMember(member) {
  const members = getMembers();

  const email = String(member.email || "").trim().toLowerCase();
  const mobile = String(member.mobile || "").trim();

  const duplicate = members.find(
    (item) =>
      String(item.email || "").toLowerCase() === email ||
      String(item.mobile || "") === mobile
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

export function findMember(email, mobile) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedMobile = String(mobile || "").trim();

  return getMembers().find(
    (member) =>
      String(member.email || "").toLowerCase() === normalizedEmail &&
      String(member.mobile || "") === normalizedMobile
  );
}

export function createMemberSession(member) {
  if (typeof window === "undefined" || !member?.id) return;

  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      memberId: member.id,
      loggedInAt: new Date().toISOString(),
    })
  );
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

  const duplicate = members.find(
    (member) =>
      member.id !== memberId &&
      (
        String(member.email || "").toLowerCase() === updatedEmail ||
        String(member.mobile || "") === updatedMobile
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
