export const SITE_BRAND_NAME = "چکاد";
export const SITE_FOOTER_LOGO_PATH = "/chekad-logo-white.svg";
export const SITE_LOGO_PATH = "/chekad-logo.svg";
export const SITE_DEFAULT_TITLE = "همراه تخصصی مسیر المپیاد";
export const SITE_DEFAULT_DESCRIPTION =
  "چکاد همراه دانش‌آموزان المپیاد فیزیک و کامپیوتر است؛ از منتورینگ و تدریس خصوصی تا آزمون‌های تخصصی و محتوای هدفمند.";
export const SITE_TITLE_TEMPLATE = `%s | ${SITE_BRAND_NAME}`;

const DEVELOPMENT_ORIGIN = "http://localhost:8080";
const LOCAL_PRODUCTION_ORIGIN = "http://localhost:8080";
const RESERVED_HOST_SUFFIXES = [".localhost", ".local", ".invalid", ".example", ".test"] as const;
const RESERVED_EXAMPLE_HOSTS = new Set(["example.com", "example.net", "example.org"]);
const IP_ADDRESS_PATTERN = /^(?:\d{1,3}\.){3}\d{1,3}$|^\[[0-9a-f:]+\]$/i;

export function getPublicSiteOrigin(env: Partial<NodeJS.ProcessEnv> = process.env): URL {
  const appEnv = (env.APP_ENV || (env.NODE_ENV === "production" ? "production" : "development")).trim().toLowerCase();
  const isProduction = appEnv === "production";
  const configuredOrigin = env.PUBLIC_SITE_ORIGIN?.trim();

  if (!configuredOrigin) {
    if (isProduction) throw new Error("PUBLIC_SITE_ORIGIN must be explicitly configured for production.");
    return new URL(DEVELOPMENT_ORIGIN);
  }

  let origin: URL;
  try {
    origin = new URL(configuredOrigin);
  } catch {
    throw new Error("PUBLIC_SITE_ORIGIN must be an absolute HTTP(S) origin.");
  }

  if (!["http:", "https:"].includes(origin.protocol) || !origin.hostname ||
      origin.username || origin.password || !["", "/"].includes(origin.pathname) ||
      origin.search || origin.hash) {
    throw new Error("PUBLIC_SITE_ORIGIN must contain only a scheme and host, without credentials, path, query, or fragment.");
  }

  if (isProduction) {
    const allowLocalProductionOrigin = env.ALLOW_LOCAL_PRODUCTION_ORIGIN === "true";
    if (allowLocalProductionOrigin && origin.origin === LOCAL_PRODUCTION_ORIGIN) {
      return new URL(origin.origin);
    }

    const hostname = origin.hostname.toLowerCase();
    const isReservedHost = RESERVED_EXAMPLE_HOSTS.has(hostname) ||
      RESERVED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix)) ||
      IP_ADDRESS_PATTERN.test(hostname);
    if (origin.protocol !== "https:" || isReservedHost || !hostname.includes(".")) {
      throw new Error("PUBLIC_SITE_ORIGIN must be a public HTTPS domain, not localhost or a placeholder domain, in production.");
    }
  }

  return new URL(origin.origin);
}

/** The loopback-only production profile is never a public crawl target. */
export function getSitemapOrigin(env: Partial<NodeJS.ProcessEnv> = process.env): URL {
  const origin = getPublicSiteOrigin({ APP_ENV: "production", PUBLIC_SITE_ORIGIN: env.PUBLIC_SITE_ORIGIN });
  if (origin.hostname.endsWith(".") || /(?:^|\.)example\.(com|net|org)$/.test(origin.hostname) ||
      !origin.hostname.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
    throw new Error("Invalid public sitemap domain");
  }
  return origin;
}


/** Public contact channels shared by the contact page and Organization metadata. */
export function getSiteContactDetails(env: Partial<NodeJS.ProcessEnv> = process.env) {
  const rawPhone = env.PRIVACY_CONTACT_PHONE?.trim() || "09918891553";
  const phone = /^[+\d\s()\-]{8,20}$/.test(rawPhone) ? rawPhone : "09918891553";
  const phoneHref = phone.replace(/[^+\d]/g, "");

  const rawTelegram = env.PRIVACY_CONTACT_TELEGRAM?.trim() || "alirf11";
  const telegramMatch = rawTelegram.match(/^@?([A-Za-z0-9_]{5,32})$/);
  const telegram = telegramMatch?.[1] || "alirf11";

  const rawEmail = env.PRIVACY_CONTACT_EMAIL?.trim() || "";
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : "";

  return {
    phone,
    phoneHref,
    telegram,
    telegramUrl: "https://t.me/" + telegram,
    email,
    contactPath: "/contact",
  };
}


/**
 * Public Organization.sameAs identities are opt-in. A support contact handle is
 * not proof that the linked account is an official brand profile.
 *
 * The deployment owner must verify account ownership before setting this value.
 * Invalid, non-HTTPS, tracking, root-only and duplicate URLs are ignored.
 */
export function getVerifiedBrandProfileUrls(env: Partial<NodeJS.ProcessEnv> = process.env): string[] {
  const raw = env.VERIFIED_BRAND_PROFILE_URLS?.trim();
  if (!raw) return [];

  const urls: string[] = [];
  for (const candidate of raw.split(/[\r\n,]/)) {
    const value = candidate.trim();
    if (!value) continue;

    try {
      const url = new URL(value);
      const hostname = url.hostname.toLowerCase();
      const isReservedHost = RESERVED_EXAMPLE_HOSTS.has(hostname) ||
        RESERVED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix)) ||
        IP_ADDRESS_PATTERN.test(hostname);

      if (url.protocol !== "https:" || !hostname.includes(".") || isReservedHost ||
          url.username || url.password || url.search || url.hash || url.pathname === "/") {
        continue;
      }

      url.hostname = hostname;
      url.pathname = url.pathname.replace(/\/+$/, "") || "/";
      const normalized = url.origin + url.pathname;
      if (!urls.includes(normalized)) urls.push(normalized);
    } catch {
      // Fail closed: malformed profile URLs must never enter public structured data.
    }
  }

  return urls;
}
