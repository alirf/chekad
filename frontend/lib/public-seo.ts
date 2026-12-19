import { getPublicSiteOrigin } from "./site-config.ts";

const TRACKING_PARAMETER_PATTERN = /^utm_[a-z0-9_]+$/i;
const TRACKING_PARAMETERS = new Set([
  "gclid",
  "dclid",
  "fbclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "_ga",
  "_gl",
]);

export function isTrackingParameter(name: string): boolean {
  return TRACKING_PARAMETER_PATTERN.test(name) || TRACKING_PARAMETERS.has(name.toLowerCase());
}

export function removeTrackingParameters(url: URL): boolean {
  let changed = false;
  for (const key of [...url.searchParams.keys()]) {
    if (isTrackingParameter(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  return changed;
}

export function normalizeCanonicalPath(pathname: string): string {
  let normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  while (normalizedPath.length > 1 && normalizedPath.endsWith("/")) {
    normalizedPath = normalizedPath.slice(0, -1);
  }
  return normalizedPath;
}

export function canonicalUrl(pathname: string, origin = getPublicSiteOrigin()): string {
  return new URL(normalizeCanonicalPath(pathname), origin.origin).toString();
}

const PUBLIC_STATIC_PATHS = new Set([
  "/", "/about", "/contact", "/privacy", "/terms",
  "/olympiads/physics", "/olympiads/computer",
  "/mentorship", "/mentorship/apply", "/tutoring", "/questions", "/question-sets", "/resources",
  "/exams", "/blog", "/register", "/login", "/verify",
  "/mentor/login", "/teacher/login", "/admin/login",
]);

export function isPublicCanonicalPath(pathname: string): boolean {
  if (PUBLIC_STATIC_PATHS.has(pathname)) return true;
  if (/^\/(?:blog|exams|questions|question-sets)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pathname)) return true;
  if (/^\/pages\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pathname)) return true;
  if (new RegExp("^/resources/(?:olympiad|konkur)$").test(pathname)) return true;
  if (new RegExp("^/resources/(?:olympiad/(?:physics|computer)|konkur/(?:humanities|mathematics|experimental_sciences))$").test(pathname)) return true;
  if (new RegExp("^/resources/(?:olympiad/(?:physics|computer)|konkur/(?:humanities|mathematics|experimental_sciences))/categories/[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*$").test(pathname)) return true;
  if (new RegExp("^/resources/(?:olympiad/(?:physics|computer)|konkur/(?:humanities|mathematics|experimental_sciences))/past-exams$").test(pathname)) return true;
  if (/^\/resources\/(?:olympiad\/(?:physics|computer)|konkur\/(?:humanities|mathematics|experimental_sciences))\/items\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pathname)) return true;
  return /^\/(?:tutoring|mentorship)\/[1-9][0-9]*$/.test(pathname);
}


// Dynamic editorial pages own their Canonical in page-level generateMetadata.
// Keeping them out of the root fallback lets a missing-content 404 omit Canonical.
export function isRootCanonicalPath(pathname: string): boolean {
  const segments = pathname.split("/");
  const isPersonDetail = segments.length === 3 &&
    (segments[1] === "tutoring" || segments[1] === "mentorship") &&
    /^[1-9][0-9]*$/.test(segments[2]);
  return PUBLIC_STATIC_PATHS.has(pathname) || isPersonDetail;
}

// Match whole segments only. /mentor is private, /mentorship is public.
export const PORTAL_PATHS = ["/dashboard", "/admin", "/mentor", "/teacher"];
export function isPrivatePath(pathname: string): boolean {
  return ["/login", "/register", "/verify", ...PORTAL_PATHS].some(
    (path) => pathname === path || pathname.startsWith(path + "/"),
  );
}

export function indexingHeader(url: URL): string | undefined {
  if (isPrivatePath(url.pathname)) return "noindex, nofollow, noarchive";
  // A filtered, searched, sorted or paginated view is never a separate landing page.
  if (isPublicCanonicalPath(url.pathname) && [...url.searchParams.keys()].some((key) => key !== "_rsc")) {
    return "noindex, follow";
  }
}
