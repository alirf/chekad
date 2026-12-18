import type { MetadataRoute } from "next";
import { canonicalUrl } from "../lib/public-seo";
import { fetchPublicPeopleSitemapEntries } from "../lib/server-people";
import { getResourceSitemapEntries } from "../lib/resource-center";
import {
  getQuestionSetSitemapEntries,
  getQuestionSitemapEntries,
  type QuestionSitemapEntry,
} from "../lib/question-bank";

export const dynamic = "force-dynamic";

function sitemapEntry(item: QuestionSitemapEntry): MetadataRoute.Sitemap[number] {
  const date = item.last_modified ? new Date(item.last_modified) : null;
  return {
    url: canonicalUrl(item.url),
    ...(date && !Number.isNaN(date.getTime()) ? { lastModified: date } : {}),
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [profiles, questions, questionSets, resources] = await Promise.all([
    fetchPublicPeopleSitemapEntries(),
    getQuestionSitemapEntries(),
    getQuestionSetSitemapEntries(),
    getResourceSitemapEntries(),
  ]);

  return [
    ...profiles.map((profile) => ({
      url: canonicalUrl(profile.url),
      ...(profile.lastModified ? { lastModified: profile.lastModified } : {}),
    })),
    ...(questions.total >= 3 ? [{ url: canonicalUrl("/questions") }] : []),
    ...questions.items.map(sitemapEntry),
    ...(questionSets.total >= 3 ? [{ url: canonicalUrl("/question-sets") }] : []),
    ...questionSets.items.map(sitemapEntry),
    ...resources.map((item) => ({
      url: canonicalUrl(item.url),
      ...(item.lastModified ? { lastModified: item.lastModified } : {}),
    })),
  ];
}
