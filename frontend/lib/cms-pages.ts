import "server-only";

import { cache } from "react";
import type { SEORecord } from "./content-seo";

export type CmsSection = {
  type: "heading" | "text" | "image" | "features" | "cta";
  title?: string;
  body?: string;
  image_url?: string;
  image_alt?: string;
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
} & SEORecord;

/** Read published CMS pages and deduplicate metadata/page fetches per render. */
export const getCmsPage = cache(async (slug: string): Promise<CmsPageData | null> => {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/pages/" + encodeURIComponent(slug), origin), {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Content service returned HTTP ${response.status} for CMS page ${slug}`);
  }
  return await response.json() as CmsPageData;
});
