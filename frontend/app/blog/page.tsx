import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArticleArchive, articleArchiveBreadcrumbs, fetchArticleArchive } from "../../components/article-archive";
import { CmsPageOverride } from "../../components/cms-page-override";
import { getCmsPage } from "../../lib/cms-pages";
import { buildContentMetadata } from "../../lib/content-seo";
import "./blog.css";

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const params = await searchParams;
  const [cms, archive] = await Promise.all([
    getCmsPage("blog").catch(() => null),
    Object.keys(params).length ? null :
      fetchArticleArchive({ q: "", category: "", track: "", field: "", page: 1 }).catch(() => null),
  ]);
  return {
    ...buildContentMetadata({
      record: cms || {},
      title: cms?.title || "مجله چکاد | مقالات مشاوره‌ای و اخبار کنکور و المپیاد",
      description: cms?.description || "مقالات مشاوره تحصیلی، راهنمای مطالعه و تازه‌ترین اخبار کنکور و المپیادهای علمی در مجله چکاد.",
      pathname: "/blog",
      featureImageUrl: cms?.image_url,
      featureImageAlt: cms?.image_alt,
      defaultIndex: Boolean(archive?.items.length),
    }),
    robots: {
      index: Boolean(archive?.items.length) && cms?.robots_index !== false,
      follow: cms?.robots_follow ?? true,
    },
  };
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CmsPageOverride
      pathname="/blog"
      slug="blog"
      collectionBreadcrumbs={articleArchiveBreadcrumbs}
      appendContent={
        <div className="blog-page">
          <ArticleArchive searchParams={searchParams} />
          <section className="blog-bottom-section">
            <div className="container blog-bottom-panel">
              <div>
                <span>CHEKAD · KEEP LEARNING</span>
                <h2>برای قدم بعدی مسیرت، همراهت هستیم.</h2>
                <p>برای برنامه‌ریزی تحصیلی یا یادگیری عمیق‌تر یک مبحث، با خدمات آموزشی چکاد آشنا شو.</p>
              </div>
              <div className="blog-bottom-actions">
                <Link href="/mentorship">مشاوره و منتورینگ <b aria-hidden="true">←</b></Link>
                <Link href="/tutoring">کلاس خصوصی <b aria-hidden="true">←</b></Link>
              </div>
              <strong aria-hidden="true">C.</strong>
            </div>
          </section>
        </div>
      }
    >
      <main id="main-content" className="blog-page">
        <section className="blog-hero">
          <div className="container">
            <div className="blog-hero-layout">
              <div className="blog-hero-copy">
                <span className="blog-kicker"><i /> مرجع مقالات و اخبار چکاد</span>
                <h1>مقالات مشاوره‌ای و<br /><em>اخبار کنکور و المپیاد</em></h1>
                <p>در این صفحه به مجموعه‌ای از مقالات مشاوره تحصیلی، روش‌های مطالعه، برنامه‌ریزی، انتخاب رشته و همچنین جدیدترین اخبار و اطلاعیه‌های کنکور و المپیاد دسترسی دارید.</p>
                <div className="blog-hero-actions">
                  <a className="blog-button blog-button-primary" href="#articles">مشاهده مقالات <span aria-hidden="true">←</span></a>
                  <a className="blog-button blog-button-outline" href="#latest">آخرین اخبار
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                      <path d="M10 21h4" />
                    </svg>
                  </a>
                </div>
              </div>
              <div className="blog-art">
                <Image
                  src="/images/blog-hero-editorial.webp"
                  alt=""
                  aria-hidden="true"
                  width={625}
                  height={383}
                  priority
                  fetchPriority="high"
                  sizes="(max-width: 760px) 100vw, 50vw"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
    </CmsPageOverride>
  );
}
