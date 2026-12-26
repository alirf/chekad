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

export const TRAINING_CRAWLER_USER_AGENTS = ["GPTBot", "ClaudeBot", "Google-Extended"] as const;

const ROBOTS_ALLOWED_PATHS = [
  "/",
  ...PORTAL_PATHS.filter((path) => path !== "/dashboard").map((path) => path + "/login"),
];

const ROBOTS_DISALLOWED_PATHS = [
  ...PORTAL_PATHS.flatMap((path) => [path + "$", path + "?", path + "/"]),
  "/api/auth/",
  "/api/application/",
  "/api/people/admin/",
  "/api/content/admin/",
  "/api/content/student/",
];

/**
 * Build a complete rule group for the wildcard and each owner-approved training
 * token. A specific User-Agent group does not inherit the wildcard group's
 * restrictions, so every group must carry the same portal/API disallows.
 */
export function createRobotsRules() {
  return ["*", ...TRAINING_CRAWLER_USER_AGENTS].map((userAgent) => ({
    userAgent,
    allow: [...ROBOTS_ALLOWED_PATHS],
    disallow: [...ROBOTS_DISALLOWED_PATHS],
  }));
}
export function isPrivatePath(pathname: string): boolean {
  return ["/login", "/register", "/verify", ...PORTAL_PATHS].some(
    (path) => pathname === path || pathname.startsWith(path + "/"),
  );
}


type PublicListQueryKey =
  | "q" | "category" | "track" | "field" | "status" | "resource_kind" | "content"
  | "subject_id" | "topic_id" | "topic" | "difficulty" | "question_type"
  | "year" | "stage" | "level" | "audience" | "round" | "language"
  | "author" | "publisher" | "exam_organization" | "mentor_track" | "page";

const TRACK_FIELDS: Record<string, ReadonlySet<string>> = {
  olympiad: new Set(["physics", "computer"]),
  konkur: new Set(["humanities", "mathematics", "experimental_sciences"]),
};
const RESOURCE_KINDS = new Set([
  "book", "pdf", "handout", "sample_question", "problem_set",
  "past_exam", "past_exam_answer", "solution",
]);
const LIST_QUERY_POLICIES: Record<string, readonly PublicListQueryKey[]> = {
  "/blog": ["q", "category", "track", "field", "page"],
  "/exams": ["q", "track", "field", "status", "page"],
  "/questions": ["q", "track", "field", "subject_id", "topic_id", "topic", "difficulty", "question_type", "page"],
  "/question-sets": ["q", "track", "field", "subject_id", "topic_id", "difficulty", "page"],
  "/resources": ["content", "q", "track", "field", "resource_kind", "subject_id", "topic_id", "topic", "difficulty", "question_type", "page"],
  "/mentorship": ["q", "mentor_track", "page"],
  "/tutoring": ["q", "field", "page"],
};
const RESOURCE_FILTER_LIST_PATH = /^\/resources\/(?:olympiad\/(?:physics|computer)|konkur\/(?:humanities|mathematics|experimental_sciences))(?:\/past-exams|\/categories\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)$/;
const RESOURCE_UNFILTERED_LIST_PATH = /^\/resources\/(?:olympiad|konkur)(?:\/(?:physics|computer|humanities|mathematics|experimental_sciences))?$/;

export function normalizePublicSearchText(value: string): string {
  return value.normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[ؤ]/g, "و")
    .replace(/[إأ]/g, "ا")
    .replace(/[\u0640]/g, "")
    .replace(/[\u200c\u200d]/g, " ")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("fa");
}

function normalizeListQueryValue(key: PublicListQueryKey, raw: string, pathname: string): string | null {
  const value = raw.normalize("NFKC").trim();
  if (!value) return null;
  if (key === "page") {
    if (!/^[0-9]{1,5}$/.test(value)) return null;
    const page = Number(value);
    const maximum = ["/blog", "/exams", "/mentorship", "/tutoring"].includes(pathname) ? 8334 : 5001;
    return Number.isSafeInteger(page) && page >= 1 && page <= maximum && page > 1 ? String(page) : null;
  }
  if (key === "q") {
    const normalized = normalizePublicSearchText(value);
    const maximum = ["/blog", "/mentorship", "/tutoring"].includes(pathname) ? 100 : 120;
    return normalized ? normalized.slice(0, maximum) : null;
  }
  if (key === "mentor_track") {
    return new Set(["entrance_exam", "physics_olympiad", "computer_olympiad"]).has(value) ? value : null;
  }
  if (key === "track") return value === "olympiad" || value === "konkur" ? value : null;
  if (key === "field") {
    const fields = new Set(["physics", "computer", "humanities", "mathematics", "experimental_sciences"]);
    if (pathname === "/tutoring") return new Set(["physics", "computer"]).has(value) ? value : null;
    return fields.has(value) ? value : null;
  }
  if (key === "status") return new Set(["registering", "published", "upcoming", "closed", "completed"]).has(value) ? value : null;
  if (key === "resource_kind") return RESOURCE_KINDS.has(value) ? value : null;
  if (key === "content") return new Set(["resources", "questions"]).has(value) ? value : null;
  if (key === "difficulty") return new Set(["introductory", "intermediate", "advanced"]).has(value) ? value : null;
  if (key === "question_type") return new Set(["short_answer", "multiple_choice", "calculation", "proof", "other"]).has(value) ? value : null;
  if (key === "subject_id" || key === "topic_id") {
    if (!/^[0-9]{1,10}$/.test(value)) return null;
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 ? String(number) : null;
  }
  if (key === "year") {
    if (!/^[0-9]{4}$/.test(value)) return null;
    const year = Number(value);
    return year >= 1300 && year <= 2200 ? String(year) : null;
  }
  const limits: Partial<Record<PublicListQueryKey, number>> = {
    category: 80, topic: 160, stage: 80, level: 40, audience: 80,
    round: 80, language: 40, author: 200, publisher: 200, exam_organization: 160,
  };
  if (limits[key]) return value.replace(/\s+/g, " ").slice(0, limits[key]!).trim() || null;
  return null;
}

/**
 * Strip unsupported, duplicated, empty and invalid query parameters from public
 * listing URLs. The first occurrence wins, output ordering is deterministic, and
 * internal Next.js RSC state remains untouched. A changed URL is redirected by proxy.
 */
export function normalizePublicListQuery(url: URL): boolean {
  const resourceKeys = url.pathname.endsWith("/past-exams")
    ? ["q", "year", "stage", "topic_id", "level", "audience", "round", "language", "author", "publisher", "exam_organization", "page"] as const
    : ["q", "resource_kind", "year", "stage", "topic_id", "level", "audience", "round", "language", "author", "publisher", "exam_organization", "page"] as const;
  const keys = LIST_QUERY_POLICIES[url.pathname]
    ?? (RESOURCE_FILTER_LIST_PATH.test(url.pathname)
      ? resourceKeys
      : RESOURCE_UNFILTERED_LIST_PATH.test(url.pathname) ? [] as const : null);
  if (!keys) return false;

  const normalized = new URLSearchParams();
  for (const key of keys) {
    const values = url.searchParams.getAll(key);
    if (!values.length) continue;
    const value = normalizeListQueryValue(key, values[0], url.pathname);
    if (value !== null) normalized.set(key, value);
  }

  // A field from another track is not a valid filter combination. Retain the
  // explicit track selection and remove only the incompatible field.
  const track = normalized.get("track");
  const field = normalized.get("field");
  if (track && field && !TRACK_FIELDS[track]?.has(field)) normalized.delete("field");

  // _rsc is an internal App Router transport parameter, not a public filter.
  for (const value of url.searchParams.getAll("_rsc")) normalized.append("_rsc", value);

  const nextSearch = normalized.toString();
  if (url.searchParams.toString() === nextSearch) return false;
  url.search = nextSearch;
  return true;
}

export function indexingHeader(url: URL): string | undefined {
  if (isPrivatePath(url.pathname)) return "noindex, nofollow, noarchive";
  // A filtered, searched, sorted or paginated view is never a separate landing page.
  if ([...url.searchParams.keys()].some((key) => key !== "_rsc") && isPublicCanonicalPath(url.pathname)) {
    return "noindex, follow";
  }
}
