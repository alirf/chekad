import "server-only";

import { contentCanonicalPath, type SEORecord } from "./content-seo";
import { mediaMetadataFor, type MediaAssetMetadataMap } from "./media";
import { canonicalUrl, isPublicCanonicalPath } from "./public-seo";
import type { PublicQuestionSet } from "./question-bank";
import type { PublicResource } from "./resource-center";
import { isValidContentSlug } from "./routes";
import { getPublicSiteOrigin, SITE_BRAND_NAME, SITE_LOGO_PATH, getSiteContactDetails, getVerifiedBrandProfileUrls } from "./site-config";

type PublicRecord = SEORecord & {
  status?: string;
  is_public?: boolean;
  access_level?: string;
  permission_status?: string;
  publication_permission_status?: string;
  media_assets?: MediaAssetMetadataMap;
  image_url?: string | null;
  cover_image_url?: string | null;
};
type DatedRecord = PublicRecord & { published_at?: string | null; content_updated_at?: string | null };
type ResourceDetails = Pick<PublicResource, "resource_kind" | "resource_type" | "author" | "publisher"
  | "isbn" | "edition" | "page_count" | "language" | "level" | "translator">;

export type Crumb = { label: string; href?: string };
export type PageInput = {
  pathname: string;
  name?: string;
  description?: string | null;
  breadcrumbs?: Crumb[];
} & (
  | { kind?: "page" | "collection"; record?: PublicRecord | null }
  | { kind: "article"; record: DatedRecord & { category?: string; author_name?: string | null } }
  | { kind: "exam"; record: DatedRecord & { status?: string; starts_at?: string | null } }
  | { kind: "service"; record?: PublicRecord | null; serviceType: string }
  | { kind: "profile"; record: PublicRecord; role: "مدرس" | "مشاور"; topics: string[] }
  | { kind: "question"; record: PublicRecord & { prompt: string }; level: string; topic?: string | null }
  | { kind: "set"; record: PublicRecord & PublicQuestionSet; offset: number }
  | { kind: "resource"; record: PublicRecord & ResourceDetails; kindLabel: string }
);

function text(value?: string | null) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

// Public endpoints own publication and permission checks. Reject contradictory flags
// even if a future API change accidentally passes an administrative representation.
function isPublic(record?: PublicRecord | null, kind?: PageInput["kind"]) {
  if (!record) return true;
  const statuses = kind === "exam" ? ["published", "upcoming", "closed", "completed"]
    : kind === "profile" ? ["active"] : ["active", "published"];
  return (record.status === undefined || statuses.includes(record.status))
    && record.is_public !== false
    && (record.access_level === undefined || record.access_level === "public")
    && (record.permission_status === undefined || record.permission_status === "approved")
    && (record.publication_permission_status === undefined || record.publication_permission_status === "approved");
}

function contentPath(path: string) {
  return isPublicCanonicalPath(path) && !/^\/(?:register|verify|login|admin|mentor|teacher)(?:\/|$)/.test(path);
}

// Next emits the root canonical without a trailing slash.
function pageUrl(path: string) {
  return path === "/" ? getPublicSiteOrigin().origin : canonicalUrl(path);
}

/** Require a timezone and a real calendar date. Date.parse alone normalizes February 30. */
export function isoTimestamp(value?: string | null) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(value)) return;
  const day = value.slice(0, 10);
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || new Date(day).toISOString().slice(0, 10) !== day) return;
  return date.toISOString();
}

function dates(record: DatedRecord) {
  const published = isoTimestamp(record.published_at);
  const modified = isoTimestamp(record.content_updated_at);
  return {
    datePublished: published,
    dateModified: modified && (!published || modified > published) ? modified : undefined,
  };
}

/** Only an image displayed on this page and confirmed public for this owner qualifies.
 * Check the public file endpoint without forwarding credentials or following redirects. */
async function publicImage({ kind, record }: PageInput) {
  if (kind === "set") return;
  const path = kind === "article" || kind === "exam" || kind === "resource"
    ? record?.cover_image_url : record?.image_url;
  if (typeof path !== "string" || !/^\/api\/content\/media\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(path)) return;
  const asset = mediaMetadataFor(record?.media_assets, path);
  if (!asset || asset.is_decorative || !(asset.width > 0 && asset.height > 0)) return;
  try {
    const url = new URL(path.slice("/api/content".length), process.env.CONTENT_INTERNAL_URL || "http://content-service:8000");
    const result = await fetch(url, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(1500),
      headers: { Range: "bytes=0-0" },
    });
    await result.body?.cancel();
    const type = result.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    const expected = path.endsWith(".jpg") ? "image/jpeg" : path.endsWith(".png") ? "image/png" : "image/webp";
    if ([200, 206].includes(result.status) && type === expected && result.headers.get("content-length") !== "0") {
      return canonicalUrl(path);
    }
  } catch {
    // An unavailable optional cover must never suppress the page or its other data.
  }
}

function node(type: string, url: string, fragment: string) {
  return { "@type": type, "@id": url + "#" + fragment, url };
}

function breadcrumbList(items: Crumb[] | undefined, url: string) {
  if (!items || items.length < 2) return;
  const elements = [];
  for (const [index, item] of items.entries()) {
    const last = index === items.length - 1;
    if (!text(item.label) || (!last && !item.href) || (item.href && !contentPath(item.href))) return;
    const target = item.href ? pageUrl(item.href) : url;
    if (last && target !== url) return;
    elements.push({
      ...node("ListItem", url, "crumb-" + (index + 1)), url: target,
      position: index + 1, name: item.label, item: target,
    });
  }
  return { ...node("BreadcrumbList", url, "breadcrumbs"), itemListElement: elements };
}

function questionList(set: PublicQuestionSet, url: string, offset: number) {
  const questions = set.questions || [];
  if (!questions.length || questions.some(q =>
    !isValidContentSlug(q.slug) || !text(q.title) || !isPublic(q)
    || (q.canonical_path && q.canonical_path !== "/questions/" + q.slug)
  )) return;
  return {
    ...node("ItemList", url, "questions"),
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: set.pagination?.total ?? questions.length,
    itemListElement: questions.map((question, index) => ({
      ...node("ListItem", url, "question-" + question.slug),
      position: offset + index + 1, name: question.title, url: pageUrl("/questions/" + question.slug),
    })),
  };
}

// Use the visible credit as a page-local identity. A matching name alone cannot identify a profile.
function attribution(url: string, role: "author" | "translator" | "publisher", name?: string | null) {
  if (!text(name)) return;
  const id = url + "#" + role;
  // A text-only credit has no public profile URL. Keep its identity page-scoped
  // rather than implying that a fragment is a standalone person/publisher page.
  return { "@type": role === "publisher" ? "Organization" : "Person", "@id": id, name: text(name) };
}

function isbnNumber(value?: string | null) {
  const digits = text(value)?.replace(/[-\s]/g, "").toUpperCase();
  if (!digits || !/^(?:\d{9}[\dX]|97[89]\d{10})$/.test(digits)) return;
  const isbn10 = digits.length === 10;
  const sum = Array.from(digits).reduce((total, digit, index) =>
    total + (digit === "X" ? 10 : Number(digit)) * (isbn10 ? 10 - index : index % 2 ? 3 : 1), 0);
  return sum % (isbn10 ? 11 : 10) === 0 ? digits : undefined;
}

function resourceEntity(record: ResourceDetails, kindLabel: string, url: string, description?: string) {
  const kind = record.resource_kind || record.resource_type;
  const language = text(record.language);
  const common = {
    inLanguage: language && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(language) ? language : undefined,
    author: attribution(url, "author", record.author),
    publisher: attribution(url, "publisher", record.publisher),
  };
  if (kind === "book") {
    const isbn = isbnNumber(record.isbn);
    // The legacy migration defaulted resource_kind to book even for PDF files.
    // Require book-specific evidence before treating an ambiguous PDF as a Book.
    if (record.resource_type === "pdf" && !isbn && !text(record.edition)) {
      return description ? { ...node("LearningResource", url, "resource"), ...common } : undefined;
    }
    if (!isbn && !common.author && !common.publisher) return;
    return {
      ...node("Book", url, "book"), ...common, isbn,
      translator: attribution(url, "translator", record.translator),
      bookEdition: text(record.edition),
      numberOfPages: Number.isSafeInteger(record.page_count) && Number(record.page_count) > 0 ? record.page_count : undefined,
    };
  }
  if (!description || !["pdf", "handout", "sample_question", "problem_set", "past_exam", "past_exam_answer", "solution"].includes(kind)) return;
  return {
    ...node("LearningResource", url, "resource"), ...common,
    learningResourceType: kindLabel, educationalLevel: text(record.level),
  };
}

function mainEntity(input: PageInput, url: string, publisherId: string, description?: string) {
  switch (input.kind) {
    case "article":
      return {
        ...node("BlogPosting", url, "article"), ...dates(input.record),
        headline: input.name, inLanguage: "fa-IR", articleSection: text(input.record.category),
        author: attribution(url, "author", input.record.author_name), publisher: { "@id": publisherId },
      };
    case "exam":
      return {
        ...node("Event", url, "exam"),
        startDate: isoTimestamp(input.record.starts_at),
        eventStatus: input.record.status === "completed" ? "https://schema.org/EventCompleted" : undefined,
        organizer: { "@id": publisherId },
        inLanguage: "fa-IR",
      };
    case "service":
      return {
        ...node("Service", url, "service"),
        serviceType: input.serviceType,
        provider: { "@id": publisherId },
        inLanguage: "fa-IR",
      };
    case "profile": {
      const topics = [...new Set(input.topics.map(text).filter(Boolean))];
      return { ...node("Person", url, "person"), jobTitle: input.role, knowsAbout: topics.length ? topics : undefined };
    }
    case "question":
      if (!text(input.record.prompt)) return;
      return {
        ...node("Question", url, "question"), text: text(input.record.prompt), inLanguage: "fa-IR",
        educationalLevel: text(input.level), keywords: text(input.topic),
      };
    case "set":
      return questionList(input.record, url, input.offset);
    case "resource":
      return resourceEntity(input.record, input.kindLabel, url, description);
  }
}

/** Build one connected graph from public, visible fields. Never spread a service DTO into JSON-LD. */
export async function buildStructuredData(input: PageInput) {
  const path = contentCanonicalPath(input.record, input.pathname);
  const name = text(input.name ?? input.breadcrumbs?.at(-1)?.label);
  if (!name || !contentPath(input.pathname) || !contentPath(path) || !isPublic(input.record, input.kind)) return;
  if (path !== input.pathname && !input.pathname.startsWith("/pages/")) return;

  const url = pageUrl(path);
  const root = pageUrl("/");
  const contact = getSiteContactDetails();
  const verifiedBrandProfiles = getVerifiedBrandProfileUrls();
  const organization = {
    ...node("Organization", root, "organization"),
    name: SITE_BRAND_NAME,
    url: root,
    logo: canonicalUrl(SITE_LOGO_PATH),
    ...(verifiedBrandProfiles.length ? { sameAs: verifiedBrandProfiles } : {}),
    contactPoint: { "@id": root + "#contact-point" },
  };
  const contactPoint = {
    ...node("ContactPoint", root, "contact-point"),
    url: canonicalUrl(contact.contactPath),
    contactType: "customer support",
    availableLanguage: ["fa"],
  };
  const website = {
    ...node("WebSite", root, "website"), name: SITE_BRAND_NAME, inLanguage: "fa-IR",
    publisher: { "@id": organization["@id"] },
  };
  const breadcrumbs = breadcrumbList(input.breadcrumbs, url);
  const description = text(input.description);
  const image = await publicImage(input);
  const entity = mainEntity(input, url, organization["@id"], description);
  const pageType = input.kind === "profile" ? "ProfilePage"
    : input.kind === "collection" || input.kind === "set" || input.kind === "service" ? "CollectionPage" : "WebPage";
  const page = {
    "@type": pageType, "@id": url, url, name, inLanguage: "fa-IR", description, image,
    isPartOf: { "@id": website["@id"] },
    breadcrumb: breadcrumbs && { "@id": breadcrumbs["@id"] },
    mainEntity: entity && { "@id": entity["@id"] },
    ...(input.kind === "exam" ? dates(input.record) : {}),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      organization, website, contactPoint, page,
      ...(breadcrumbs ? [breadcrumbs] : []),
      ...(entity ? [{ ...entity, name, description, image, mainEntityOfPage: { "@id": url } }] : []),
    ],
  };
}
