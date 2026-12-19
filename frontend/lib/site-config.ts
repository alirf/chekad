export const SITE_BRAND_NAME = "چکاد";
export const SITE_LOGO_PATH = "/chekad-logo.svg";
export const SITE_DEFAULT_TITLE = "چکاد | همراه تخصصی مسیر المپیاد";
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
