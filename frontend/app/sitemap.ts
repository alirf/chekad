import type { MetadataRoute } from "next";
import { canonicalUrl } from "../lib/public-seo";
import { fetchPublicPeopleSitemapEntries } from "../lib/server-people";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const profiles = await fetchPublicPeopleSitemapEntries();
  return profiles.map((profile) => ({
    url: canonicalUrl(profile.url),
    ...(profile.lastModified ? { lastModified: profile.lastModified } : {}),
  }));
}
