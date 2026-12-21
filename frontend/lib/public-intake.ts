const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEGRAM_PATTERN = /^[A-Za-z0-9_]{5,32}$/;
const IRAN_MOBILE_PATTERN = /^(?:\+98|0)?9\d{9}$/;

export type ConfiguredPrivacyContacts = {
  email: string | null;
  phone: string | null;
  telegram: string | null;
};

export function getConfiguredPrivacyContacts(): ConfiguredPrivacyContacts {
  const rawEmail = process.env.PRIVACY_CONTACT_EMAIL?.trim() ?? "";
  const rawPhone = (process.env.PRIVACY_CONTACT_PHONE ?? "").replace(/[\\s()-]/g, "");
  const rawTelegram = (process.env.PRIVACY_CONTACT_TELEGRAM ?? "").trim().replace(/^@/, "");
  return {
    email: EMAIL_PATTERN.test(rawEmail) ? rawEmail : null,
    phone: IRAN_MOBILE_PATTERN.test(rawPhone) ? rawPhone : null,
    telegram: TELEGRAM_PATTERN.test(rawTelegram) ? rawTelegram : null,
  };
}

function hasPublicPrivacyContact(): boolean {
  const contacts = getConfiguredPrivacyContacts();
  return Boolean(contacts.email || contacts.phone || contacts.telegram);
}

function isAllowedPublicOrigin(value: string): boolean {
  try {
    const origin = new URL(value);
    const validShape =
      Boolean(origin.hostname) &&
      (origin.pathname === "/" || origin.pathname === "") &&
      !origin.search &&
      !origin.hash &&
      !origin.username &&
      !origin.password;

    if (!validShape) return false;
    if (origin.protocol === "https:") return true;

    const localDevelopment =
      process.env.APP_ENV !== "production" &&
      origin.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(origin.hostname);

    return localDevelopment;
  } catch {
    return false;
  }
}

export function isPublicApplicationIntakeEnabled(): boolean {
  const enabled = process.env.PUBLIC_APPLICATIONS_ENABLED === "true";
  const termsApproved = process.env.TERMS_APPROVED === "true";
  const privacyNoticeApproved = process.env.PRIVACY_NOTICE_APPROVED === "true";
  const siteOrigin = process.env.PUBLIC_SITE_ORIGIN?.trim() ?? "";

  return enabled && termsApproved && privacyNoticeApproved
    && hasPublicPrivacyContact() && isAllowedPublicOrigin(siteOrigin);
}
