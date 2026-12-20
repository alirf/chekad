import type { Metadata } from "next";
import { getPublicSiteOrigin, SITE_BRAND_NAME, SITE_DEFAULT_TITLE, SITE_LOGO_PATH } from "./site-config.ts";
import { canonicalUrl } from "./public-seo.ts";

export type SEORecord = {
  seo_title?: string | null;
  seo_description?: string | null;
  canonical_path?: string | null;
  robots_index?: boolean | null;
  robots_follow?: boolean | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image_url?: string | null;
  og_image_alt?: string | null;
};

type PublicMetadataOptions = {
  title: string;
  description?: string | null;
  pathname: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  openGraphType?: "website" | "article" | "profile";
  publishedTime?: string | null;
  modifiedTime?: string | null;
  locale?: string;
  robots?: Metadata["robots"];
};

type ContentMetadataOptions = {
  record: SEORecord;
  title: string;
  description?: string | null;
  pathname: string;
  featureImageUrl?: string | null;
  featureImageAlt?: string | null;
  openGraphType?: "website" | "article" | "profile";
  publishedTime?: string | null;
  modifiedTime?: string | null;
  locale?: string;
  defaultIndex?: boolean;
};

function nonEmpty(value?: string | null): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

function safeDescription(value?: string | null): string | undefined {
  const normalized = value?.replace(/\s+/gu, " ").trim();
  return normalized ? normalized.slice(0, 320) : undefined;
}

/** Remove duplicate standalone brand segments; the root title template adds the brand once. */
export function normalizeSeoTitle(value: string): string {
  const parts = value.trim().split(/\s*(?:\||·|—|–)\s*/u)
    .map((part) => part.trim()
      .replace(/^چکاد\s*/u, "")
      .replace(/\s*چکاد$/u, "")
      .trim())
    .filter(Boolean);
  return parts.join(" | ") || SITE_DEFAULT_TITLE;
}

function safeTitle(value: string): string {
  return normalizeSeoTitle(value).slice(0, 200).trim() || SITE_DEFAULT_TITLE;
}

function brandedTitle(value: string): string {
  const title = safeTitle(value);
  if (title === SITE_BRAND_NAME) return title;
  const suffix = " | " + SITE_BRAND_NAME;
  return title.slice(0, 240 - suffix.length).trimEnd() + suffix;
}

function safeCanonicalPath(value?: string | null): string | undefined {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return undefined;
  if (value.includes("\\") || value.includes("?") || value.includes("#")) return undefined;
  if (value.endsWith("/") && value !== "/") return undefined;
  if (value.split("/").some((part) => part === "." || part === "..")) return undefined;
  return value;
}

export function contentCanonicalPath(record: SEORecord | null | undefined, pathname: string): string {
  return safeCanonicalPath(record?.canonical_path) || pathname;
}

function safeImageUrl(value?: string | null): string {
  const origin = getPublicSiteOrigin();
  const fallback = canonicalUrl(SITE_LOGO_PATH, origin);
  const candidate = nonEmpty(value);
  if (!candidate) return fallback;
  try {
    const url = new URL(candidate, origin);
    if (url.protocol === "https:" || (url.origin === origin.origin && url.protocol === origin.protocol)) {
      return url.toString();
    }
  } catch {
    // Invalid editorial image metadata falls back to the official site logo.
  }
  return fallback;
}

function safeMetadataTime(value?: string | null): string | undefined {
  if (typeof value !== "string"
    || !/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return undefined;
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return undefined;
  const day = value.slice(0, 10);
  if (new Date(day + "T00:00:00.000Z").toISOString().slice(0, 10) !== day) return undefined;
  return parsed.toISOString();
}

/** One source of truth for page title, canonical, Open Graph and Twitter metadata. */
export function buildPageMetadata(options: PublicMetadataOptions): Metadata {
  const title = safeTitle(options.title);
  const description = safeDescription(options.description);
  const ogTitle = brandedTitle(normalizeSeoTitle(nonEmpty(options.ogTitle) || title));
  const ogDescription = safeDescription(options.ogDescription) || description;
  const origin = getPublicSiteOrigin();
  const canonical = canonicalUrl(options.pathname, origin);
  const image = safeImageUrl(options.imageUrl);
  const imageAlt = nonEmpty(options.imageAlt)
    || (image === canonicalUrl(SITE_LOGO_PATH, origin) ? "لوگوی چکاد" : undefined);
  const publishedTime = safeMetadataTime(options.publishedTime);
  const modifiedCandidate = safeMetadataTime(options.modifiedTime);
  const modifiedTime = modifiedCandidate && (!publishedTime || modifiedCandidate > publishedTime)
    ? modifiedCandidate : undefined;
  const locale = nonEmpty(options.locale) || "fa_IR";

  return {
    title,
    ...(description ? { description } : {}),
    ...(options.robots ? { robots: options.robots } : {}),
    alternates: { canonical },
    openGraph: {
      type: options.openGraphType || "website",
      url: canonical,
      siteName: SITE_BRAND_NAME,
      locale,
      title: ogTitle,
      ...(ogDescription ? { description: ogDescription } : {}),
      ...(publishedTime ? { publishedTime } : {}),
      ...(modifiedTime ? { modifiedTime } : {}),
      images: [{ url: image, ...(imageAlt ? { alt: imageAlt } : {}) }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      ...(ogDescription ? { description: ogDescription } : {}),
      images: [image],
    },
  };
}

/** Applies approved editorial metadata and deterministic fallbacks to one public page. */
export function buildContentMetadata(options: ContentMetadataOptions): Metadata {
  const record = options.record;
  const title = normalizeSeoTitle(nonEmpty(record.seo_title) || options.title);
  const description = safeDescription(record.seo_description) || safeDescription(options.description);
  const ogTitle = nonEmpty(record.og_title) || title;
  const ogDescription = safeDescription(record.og_description) || description;
  const imageUrl = nonEmpty(record.og_image_url) || nonEmpty(options.featureImageUrl) || SITE_LOGO_PATH;
  const imageAlt = nonEmpty(record.og_image_alt) || nonEmpty(options.featureImageAlt)
    || (imageUrl === SITE_LOGO_PATH ? "لوگوی چکاد" : undefined);
  const pathname = contentCanonicalPath(record, options.pathname);

  return buildPageMetadata({
    title,
    description,
    pathname,
    ogTitle,
    ogDescription,
    imageUrl,
    imageAlt,
    openGraphType: options.openGraphType || "website",
    publishedTime: options.publishedTime,
    modifiedTime: options.modifiedTime,
    locale: options.locale,
    robots: {
      index: record.robots_index ?? (options.defaultIndex ?? true),
      follow: record.robots_follow ?? true,
    },
  });
}
