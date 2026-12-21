import { ResponsiveMediaImage } from "../../../components/responsive-media-image";
import type { MediaAssetMetadataMap } from "../../../lib/media";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageBreadcrumbs } from "../../../components/structured-data";
import { MarkdownContent } from "../../../components/markdown-content";
import { LearningPathLinks } from "../../../components/learning-path-links";
import { buildContentMetadata, type SEORecord } from "../../../lib/content-seo";
import { isoTimestamp } from "../../../lib/structured-data";
import { isValidContentSlug } from "../../../lib/routes";
import { PUBLIC_CACHE_TAGS, publicCacheOptions } from "../../../lib/public-cache";
import "../blog.css";

type Article = {
  slug: string; title: string; excerpt: string; body: string; category: string;
  answer_summary?: string | null; key_takeaways?: string[];
  track?: "olympiad" | "konkur" | null; field?: string | null; author_name?: string | null;
  reviewer_name?: string | null; reviewed_at?: string | null;
  sources?: { title: string; url: string; publisher?: string; accessed_at?: string }[];
  cover_image_url?: string | null; cover_image_alt?: string | null;
  media_assets?: MediaAssetMetadataMap;
  published_at?: string | null; content_updated_at?: string | null; updated_at?: string | null;
} & SEORecord;
type RelatedArticle = {
  slug: string; title: string; excerpt: string; category: string;
  cover_image_url?: string | null; cover_image_alt?: string | null; media_assets?: MediaAssetMetadataMap; published_at?: string | null;
};
const getArticle = cache(async (slug: string): Promise<Article | null> => {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/articles/" + encodeURIComponent(slug), origin),
    publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.articles, PUBLIC_CACHE_TAGS.media]));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for article ${slug}`);
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || (payload as Article).slug !== slug) throw new Error("Invalid article payload.");
  return payload as Article;
});
const getRelatedArticles = cache(async (slug: string): Promise<RelatedArticle[]> => {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/articles/" + encodeURIComponent(slug) + "/related?limit=3", origin),
    publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.articles]));
  if (!response.ok) return [];
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) return [];
  return payload.filter((item): item is RelatedArticle => !!item && typeof item === "object"
    && typeof item.slug === "string" && typeof item.title === "string"
    && typeof item.excerpt === "string" && typeof item.category === "string");
});
function plainText(value: string): string {
  return value.replace(/```[\s\S]*?```/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_>#~-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 320);
}
function safeDescription(article: Article): string {
  return article.seo_description?.trim() || article.excerpt?.trim() || article.answer_summary?.trim() || plainText(article.body);
}
function displayDate(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "Asia/Tehran" }).format(date);
}
function taxonomyLabel(article: Article): string {
  if (article.track === "olympiad") return article.field === "physics" ? "المپیاد فیزیک" : article.field === "computer" ? "المپیاد کامپیوتر" : "المپیاد";
  if (article.track === "konkur") return article.field === "humanities" ? "علوم انسانی"
    : article.field === "mathematics" ? "ریاضی" : article.field === "experimental_sciences" ? "علوم تجربی" : "کنکور";
  return "";
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) return { title: "مقاله پیدا نشد", robots: { index: false, follow: false } };
  const article = await getArticle(slug);
  if (!article) return { title: "مقاله پیدا نشد", robots: { index: false, follow: false } };
  return buildContentMetadata({
    record: article, title: article.title, description: safeDescription(article),
    pathname: "/blog/" + article.slug, featureImageUrl: article.cover_image_url,
    featureImageAlt: article.cover_image_alt, openGraphType: "article",
    publishedTime: article.published_at, modifiedTime: article.content_updated_at, locale: "fa_IR",
  });
}
export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) notFound();
  const article = await getArticle(slug);
  if (!article) notFound();
  const description = safeDescription(article);
  const published = isoTimestamp(article.published_at);
  const modified = isoTimestamp(article.content_updated_at);
  const publishedLabel = displayDate(published);
  const updatedLabel = displayDate(modified);
  const wasUpdated = modified && (!published || modified > published);
  const taxonomy = taxonomyLabel(article);
  const related = await getRelatedArticles(slug);
  return (
    <main id="main-content" className="blog-article-page">
      <div className="container"><PageBreadcrumbs pathname={`/blog/${slug}`} kind="article"
        name={article.title} record={article} description={description} items={[
        { href: "/", label: "خانه" }, { href: "/blog", label: "مجله" }, { label: article.title },
      ]} /></div>
      <article className="content-section blog-article-content">
        <div className="container article-body">
          <div className="blog-article-meta">
            <span className="blog-category-chip">{article.category}</span>
            {taxonomy ? <span className="blog-taxonomy-chip">{taxonomy}</span> : null}
            {publishedLabel && article.published_at ? <time dateTime={article.published_at}>انتشار: {publishedLabel}</time> : null}
            {wasUpdated && updatedLabel && article.content_updated_at ? <time dateTime={article.content_updated_at}>به‌روزرسانی: {updatedLabel}</time> : null}
          </div>
          <h1>{article.title}</h1>
          {article.author_name ? <p className="blog-article-byline">نویسنده: <span id="author">{article.author_name}</span></p> : null}
          {article.reviewer_name ? <p className="blog-article-byline">بازبینی علمی: <span>{article.reviewer_name}</span>{article.reviewed_at ? <time dateTime={article.reviewed_at}> · {displayDate(article.reviewed_at)}</time> : null}</p> : null}
          {description ? <p className="blog-article-lead">{description}</p> : null}
          {article.answer_summary?.trim() ? (
            <section className="blog-article-answer" aria-labelledby="article-answer-heading">
              <h2 id="article-answer-heading">پاسخ کوتاه</h2>
              <p>{article.answer_summary}</p>
            </section>
          ) : null}
          {article.key_takeaways?.length ? (
            <section className="blog-article-takeaways" aria-labelledby="article-takeaways-heading">
              <h2 id="article-takeaways-heading">نکات کلیدی</h2>
              <ul>{article.key_takeaways.map((item, index) => <li key={index}>{item}</li>)}</ul>
            </section>
          ) : null}
          {article.cover_image_url ? <ResponsiveMediaImage src={article.cover_image_url} media={article.media_assets} alt={article.cover_image_alt || undefined} fallbackAlt={article.title}
            width={1200} height={675} sizes="(max-width: 780px) 100vw, 780px" priority className="blog-detail-cover" /> : null}
          <MarkdownContent source={article.body} />
          {article.sources?.length ? (
            <section className="blog-article-sources" aria-labelledby="article-sources-heading">
              <h2 id="article-sources-heading">منابع و مراجع</h2>
              <ol>{article.sources.map((source, index) => <li key={source.url + index}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                {source.publisher ? <span> — {source.publisher}</span> : null}
                {source.accessed_at ? <span> (تاریخ بررسی: {source.accessed_at})</span> : null}
              </li>)}</ol>
            </section>
          ) : null}
          {article.track && article.field ? <LearningPathLinks track={article.track} field={article.field} /> : null}
          <footer className="blog-article-footer"><Link href="/blog">بازگشت به مجله چکاد</Link><Link href="/about">درباره چکاد</Link></footer>
        </div>
      </article>
      {related.length ? (
        <section className="blog-related-section">
          <div className="container">
            <header><span className="blog-eyebrow">RELATED ARTICLES</span><h2>مطالب مرتبط</h2><p>این مقاله‌ها بر اساس مسیر آموزشی و رشته یا دسته‌بندی مشترک انتخاب شده‌اند.</p></header>
            <div className="blog-related-grid">{related.map((item) => <article className="blog-related-card" key={item.slug}>
              {item.cover_image_url ? <ResponsiveMediaImage src={item.cover_image_url} media={item.media_assets} alt={item.cover_image_alt || undefined} fallbackAlt={item.title} width={480} height={270} sizes="(max-width: 780px) 100vw, 480px" loading="lazy" className="h-auto w-full" /> : null}
              <div><span>{item.category}</span><h3><Link href={"/blog/" + item.slug}>{item.title}</Link></h3><p>{item.excerpt}</p>
                <Link href={"/blog/" + item.slug}>مطالعه مقاله <b aria-hidden="true">←</b></Link></div>
            </article>)}</div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
