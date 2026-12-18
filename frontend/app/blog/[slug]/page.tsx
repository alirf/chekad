import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../components/site-ui";
import { MarkdownContent } from "../../../components/markdown-content";
import { buildContentMetadata, type SEORecord } from "../../../lib/content-seo";
import { isValidContentSlug } from "../../../lib/routes";

type Article = {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  cover_image_url?: string | null;
  cover_image_alt?: string | null;
  published_at?: string | null;
} & SEORecord;

async function getArticle(slug: string): Promise<Article | null> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/articles/" + encodeURIComponent(slug), origin), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for article ${slug}`);
  return await response.json() as Article;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) return { title: "مقاله پیدا نشد", robots: { index: false, follow: false }, alternates: null };
  const article = await getArticle(slug);
  if (!article) return { title: "مقاله پیدا نشد", robots: { index: false, follow: false } };

  return buildContentMetadata({
    record: article,
    title: article.title,
    description: article.excerpt,
    pathname: `/blog/${article.slug}`,
    featureImageUrl: article.cover_image_url,
    featureImageAlt: article.cover_image_alt,
    openGraphType: "article",
    publishedTime: article.published_at,
  });
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) notFound();
  const article = await getArticle(slug);
  if (!article) notFound();

  return (
    <main id="main-content">
      <Breadcrumbs items={[
        { href: "/", label: "خانه" },
        { href: "/blog", label: "مجله" },
        { label: article.title },
      ]} />
      <article className="content-section">
        <div className="container article-body">
          <div className="article-meta">
            <span>{article.category}</span>
            <span>{article.published_at ? new Date(article.published_at).toLocaleDateString("fa-IR") : ""}</span>
          </div>
          <h1>{article.title}</h1>
          {article.excerpt ? <p className="text-lg text-slate-600">{article.excerpt}</p> : null}
          {article.cover_image_url ? <img src={article.cover_image_url} alt={article.cover_image_alt || ""} className="my-8 w-full rounded-2xl object-cover" /> : null}
          <MarkdownContent source={article.body} />
        </div>
      </article>
    </main>
  );
}
