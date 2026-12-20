import type { MediaAssetMetadataMap } from "./media";
import "server-only";

import { cache } from "react";
import type { Metadata } from "next";
import { buildContentMetadata, buildPageMetadata, type SEORecord } from "./content-seo";
import { PUBLIC_CACHE_TAGS, publicCacheOptions } from "./public-cache";

export type CmsSection = {
  type: "heading" | "text" | "image" | "features" | "cta";
  title?: string;
  body?: string;
  image_url?: string;
  image_alt?: string;
  is_decorative?: boolean;
  items?: string[];
  button_label?: string;
  url?: string;
};

export type CmsPageData = {
  slug: string;
  title: string;
  description?: string;
  content?: string;
  sections?: CmsSection[];
  layout?: "standard" | "wide" | "narrow" | "split" | string;
  image_url?: string | null;
  image_alt?: string | null;
  media_assets?: MediaAssetMetadataMap;
} & SEORecord;

/** Read published CMS pages and deduplicate metadata/page fetches per render. */
export const getCmsPage = cache(async (slug: string): Promise<CmsPageData | null> => {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/pages/" + encodeURIComponent(slug), origin), {
    ...publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.cmsPages]),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Content service returned HTTP ${response.status} for CMS page ${slug}`);
  }
  return await response.json() as CmsPageData;
});

/** Resolve page-level CMS SEO with a route-owned fallback for published static pages. */
export async function getCmsPageMetadata({
  slug,
  pathname,
  fallback,
}: {
  slug: string;
  pathname: string;
  fallback: Metadata;
}): Promise<Metadata> {
  const page = await getCmsPage(slug).catch(() => null);
  if (!page) {
    const fallbackOpenGraph = fallback.openGraph;
    const fallbackOpenGraphType = fallbackOpenGraph && "type" in fallbackOpenGraph
      ? fallbackOpenGraph.type : undefined;
    return buildPageMetadata({
      title: typeof fallback.title === "string" ? fallback.title : "چکاد",
      description: fallback.description,
      pathname,
      openGraphType: fallbackOpenGraphType === "article" || fallbackOpenGraphType === "profile"
        ? fallbackOpenGraphType : "website",
      ogTitle: typeof fallbackOpenGraph?.title === "string" ? fallbackOpenGraph.title : undefined,
      ogDescription: typeof fallbackOpenGraph?.description === "string" ? fallbackOpenGraph.description : undefined,
      robots: fallback.robots,
    });
  }

  return buildContentMetadata({
    record: page,
    title: page.title,
    description: page.description,
    pathname,
    featureImageUrl: page.image_url,
    featureImageAlt: page.image_alt,
    locale: "fa_IR",
  });
}
