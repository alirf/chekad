import "server-only";
import { isPrivatePath, isPublicCanonicalPath } from "./public-seo";
import { isValidContentSlug, ROUTE_REGISTRY } from "./routes";
import { fetchPublicPeopleSitemapEntries } from "./server-people";
import {
  getQuestionSetSitemapEntries, getQuestionSitemapEntries, MIN_INDEXABLE_QUESTIONS,
} from "./question-bank";
import { getSitemapOrigin } from "./site-config";
import { sitemapDocument, type SitemapPath } from "./sitemap-xml";

const archives = new Set(["/blog", "/exams", "/resources", "/questions", "/question-sets"]);
const staticPages = ROUTE_REGISTRY.filter(({ path, access }) =>
  access === "public" && !path.includes("[") && !isPrivatePath(path) && !archives.has(path),
);

type ContentSnapshot = {
  items: SitemapPath[];
  overrides: (SitemapPath & { indexable: boolean })[];
};

async function contentSnapshot(signal: AbortSignal): Promise<ContentSnapshot> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/sitemap", origin), { cache: "no-store", signal, redirect: "error" });
  if (!response.ok) throw new Error("Content sitemap unavailable");
  const data = await response.json() as ContentSnapshot;
  if (!Array.isArray(data?.items) || !Array.isArray(data.overrides) ||
      data.overrides.some((row) => typeof row.indexable !== "boolean" || !isPublicCanonicalPath(row.url) || isPrivatePath(row.url))) {
    throw new Error("Invalid Content sitemap");
  }
  return data;
}

async function source<T>(name: string, load: (signal: AbortSignal) => Promise<T>): Promise<T> {
  try {
    return await load(AbortSignal.timeout(15000));
  } catch {
    // Never log upstream bodies, request parameters or credentials.
    console.error("[sitemap] Failed to read", name);
    throw new Error("Sitemap source unavailable");
  }
}

async function paths(): Promise<SitemapPath[]> {
  const [content, profiles, questions, sets] = await Promise.all([
    source("Content", contentSnapshot),
    source("People", fetchPublicPeopleSitemapEntries),
    source("questions", getQuestionSitemapEntries),
    source("question sets", getQuestionSetSitemapEntries),
  ]);
  const overrides = new Map(content.overrides.map((row) => [row.url, row]));
  const entries = new Map<string, SitemapPath>();
  function add(row: SitemapPath) {
    const path = row.url;
    if (typeof path !== "string" || isPrivatePath(path) || !isPublicCanonicalPath(path)) {
      throw new Error("Invalid discovery path");
    }
    const [, family, slug] = path.split("/");
    if (slug && ["blog", "pages", "exams", "questions", "question-sets"].includes(family) &&
        !isValidContentSlug(slug, family === "pages" ? 120 : 160)) throw new Error("Invalid discovery slug");
    const override = overrides.get(path);
    if (override && !override.indexable) return;
    entries.set(path, override || row);
  }

  for (const { path } of staticPages) add({ url: path });
  for (const row of content.items) {
    if (!/^\/(blog|exams|pages|resources)(\/|$)/.test(row.url)) throw new Error("Invalid Content path");
    add(row);
  }
  for (const row of profiles) add(row);
  for (const [path, result] of [["/questions", questions], ["/question-sets", sets]] as const) {
    if (!Number.isSafeInteger(result?.total) || !Array.isArray(result.items) || result.total < result.items.length) {
      throw new Error("Invalid question collection");
    }
    if (path !== "/questions" && result.total >= MIN_INDEXABLE_QUESTIONS) add({ url: path });
    for (const item of result.items) {
      if (!item.url.startsWith(path + "/")) throw new Error("Invalid question path");
      add(item);
    }
  }
  return [...entries.values()].sort((a, b) => a.url < b.url ? -1 : a.url > b.url ? 1 : 0);
}

// A metadata urlset alone cannot represent a sitemapindex or set a 503 Retry-After.
// Both the root and its optional parts use this single, uncached Next.js handler.
export async function serveSitemap(part?: number) {
  const headers = { "Cache-Control": "no-store" };
  try {
    const origin = getSitemapOrigin();
    const xml = sitemapDocument(origin, await paths(), part);
    if (xml === null) return new Response(null, { status: 404, headers });
    return new Response(xml, { headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" } });
  } catch {
    console.error("[sitemap] Generation failed, withholding incomplete XML");
    return new Response("Sitemap temporarily unavailable", {
      status: 503, headers: { ...headers, "Retry-After": "60" },
    });
  }
}
