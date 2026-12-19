import type { Metadata } from "next";
import { SITE_LOGO_PATH } from "./site-config";
import { canonicalUrl } from "./public-seo";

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

/** Applies the shared SEO contract and deterministic fallbacks to one public page. */
export function buildContentMetadata(options: ContentMetadataOptions): Metadata {
  const { record } = options;
  const title = nonEmpty(record.seo_title) || options.title;
  const description = nonEmpty(record.seo_description) || nonEmpty(options.description);
  const ogTitle = nonEmpty(record.og_title) || title;
  const ogDescription = nonEmpty(record.og_description) || description;
  const imageUrl = nonEmpty(record.og_image_url) || nonEmpty(options.featureImageUrl) || SITE_LOGO_PATH;
  const hasDedicatedOgImage = Boolean(nonEmpty(record.og_image_url));
  const imageAlt = nonEmpty(record.og_image_alt) ||
    (!hasDedicatedOgImage ? nonEmpty(options.featureImageAlt) : undefined) ||
    (imageUrl === SITE_LOGO_PATH ? "لوگوی چکاد" : undefined);
  const canonicalPath = contentCanonicalPath(record, options.pathname);

  return {
    title,
    description,
    robots: {
      index: record.robots_index ?? (options.defaultIndex ?? true),
      follow: record.robots_follow ?? true,
    },
    alternates: { canonical: canonicalUrl(canonicalPath) },
    openGraph: {
      type: options.openGraphType || "website",
      title: ogTitle,
      description: ogDescription,
      ...(options.publishedTime ? { publishedTime: options.publishedTime } : {}),
      ...(options.modifiedTime ? { modifiedTime: options.modifiedTime } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
      images: [{ url: imageUrl, ...(imageAlt ? { alt: imageAlt } : {}) }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [imageUrl],
    },
  };
}
