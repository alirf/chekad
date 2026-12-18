import { canonicalUrl } from "./public-seo";
export type BlogPostingInput = {
  slug: string; title: string; description: string; published_at?: string | null; updated_at?: string | null;
  cover_image_url?: string | null; og_image_url?: string | null; category?: string | null; author_name?: string | null;
};
function isoDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
export function buildBlogPostingJsonLd(article: BlogPostingInput): Record<string, unknown> {
  const canonical = canonicalUrl("/blog/" + article.slug);
  const image = article.og_image_url?.trim() || article.cover_image_url?.trim();
  const published = isoDate(article.published_at);
  const modified = isoDate(article.updated_at);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    url: canonical,
    inLanguage: "fa-IR",
    ...(article.category ? { articleSection: article.category } : {}),
    ...(image ? { image: [image] } : {}),
    ...(published ? { datePublished: published } : {}),
    ...(modified ? { dateModified: modified } : {}),
    ...(article.author_name?.trim() ? { author: { "@type": "Person", name: article.author_name.trim() } } : {}),
    publisher: { "@type": "Organization", name: "چکاد" },
  };
}
export function serializeJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
