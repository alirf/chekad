export const PUBLIC_CACHE_TTL_SECONDS = 60;
export const PUBLIC_CACHE_TAGS = {
  content: "chekad:content:public",
  articles: "chekad:content:articles",
  exams: "chekad:content:exams",
  questions: "chekad:content:questions",
  questionSets: "chekad:content:question-sets",
  resources: "chekad:content:resources",
  cmsPages: "chekad:content:cms-pages",
  media: "chekad:content:media",
  people: "chekad:people:public",
} as const;

/** A short bounded server-data cache; write hooks expire its tags immediately. */
export function publicCacheOptions(tags: readonly string[]) {
  return {
    headers: { Accept: "application/json" },
    next: {
      revalidate: PUBLIC_CACHE_TTL_SECONDS,
      tags: [...new Set(tags)],
    },
    signal: AbortSignal.timeout(5_000),
  };
}

/** Private, authenticated, preview and sitemap data must never enter a shared cache. */
export function privateNoStoreOptions(signal?: AbortSignal) {
  return {
    cache: "no-store" as const,
    headers: { Accept: "application/json" },
    ...(signal ? { signal } : { signal: AbortSignal.timeout(5_000) }),
  };
}
