import type { Metadata } from "next";
import Link from "next/link";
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

function JournalArtwork() {
  return (
    <div className="blog-art" aria-hidden="true">
      <svg viewBox="0 0 560 390" role="presentation">
        <defs>
          <linearGradient id="journalBookA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3d78ad" /><stop offset="1" stopColor="#102d4b" />
          </linearGradient>
          <linearGradient id="journalBookB" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f8fbff" /><stop offset="1" stopColor="#a9c2d8" />
          </linearGradient>
          <linearGradient id="journalPaper" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d8e6f3" />
          </linearGradient>
          <filter id="journalShadow" x="-30%" y="-30%" width="160%" height="180%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="10" />
            <feOffset dy="14" />
            <feComponentTransfer><feFuncA type="linear" slope=".45" /></feComponentTransfer>
            <feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <ellipse cx="282" cy="324" rx="226" ry="28" fill="#020d1b" opacity=".38" />
        <ellipse cx="280" cy="190" rx="228" ry="126" fill="none" stroke="#1db8c0" strokeWidth="2" opacity=".45" transform="rotate(-13 280 190)" />
        <ellipse cx="280" cy="190" rx="248" ry="90" fill="none" stroke="#f4b64f" strokeWidth="3" opacity=".7" transform="rotate(13 280 190)" />
        <path d="M58 242c48-55 102-66 157-42" fill="none" stroke="#f4b64f" strokeWidth="3" strokeLinecap="round" />
        <path d="M380 67c42-29 87-27 122 1" fill="none" stroke="#1db8c0" strokeWidth="3" strokeLinecap="round" />
        <g filter="url(#journalShadow)" transform="translate(95 170) rotate(-8 140 85)">
          <path d="M15 72 254 52l28 28L44 106Z" fill="#071b30" />
          <path d="M15 47 254 27l28 28L44 81Z" fill="url(#journalBookA)" stroke="#77a9ce" strokeWidth="2" />
          <path d="M15 47 44 81v25L15 72Z" fill="#0c2945" />
          <path d="M15 14 254-6l28 28L44 48Z" fill="#e6eff7" />
          <path d="M15 14 254-6v25L44 73Z" fill="#17466d" />
          <path d="M44 48 282 22v26L44 73Z" fill="#0c3153" />
          <path d="M30 4 258-15l23 24L52 29Z" fill="url(#journalBookB)" />
          <path d="M30 4 52 29v19L30 26Z" fill="#9ebbd2" />
          <path d="M52 29 281 9v17L52 48Z" fill="#d5e4ef" />
          <path d="M52 48 281 26v14L52 63Z" fill="#0e385c" />
          <path d="M72 84 251 69" stroke="#74a7c8" strokeWidth="2" opacity=".7" />
        </g>
        <g filter="url(#journalShadow)" transform="translate(294 74) rotate(7 80 125)">
          <path d="M10 15 147 1l34 26-15 225-140 15Z" fill="url(#journalPaper)" stroke="#a8c0d5" strokeWidth="3" />
          <path d="m147 1 34 26-35 3Z" fill="#b9cede" />
          <rect x="37" y="51" width="79" height="42" rx="8" fill="#d94a3f" />
          <text x="76" y="78" fill="#fff" textAnchor="middle" fontSize="21" fontWeight="900">NEWS</text>
          <path d="M34 119h99M34 139h87M34 159h96M34 179h69" stroke="#91abc2" strokeWidth="7" strokeLinecap="round" opacity=".8" />
          <path d="M35 205h70" stroke="#c3d3e1" strokeWidth="6" strokeLinecap="round" />
        </g>
        <g transform="translate(385 277) rotate(18)">
          <path d="M0 0 12-10 18 2 6 13Z" fill="#f3bd55" />
          <path d="m6 13 12-11 5 54-12 8Z" fill="#d9e7f2" />
          <path d="m11 56 12-8-4 23Z" fill="#e7c58d" />
        </g>
        <g transform="translate(170 120)">
          <path d="M0 14 25 0l25 14-25 14Z" fill="#f5c46e" />
          <path d="M8 16v18c10 9 25 9 35 0V16L25 26Z" fill="#d99c36" />
          <path d="M50 14v20" stroke="#f5c46e" strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx="77" cy="122" r="6" fill="#22c0bd" /><circle cx="466" cy="283" r="5" fill="#f4b64f" />
      </svg>
    </div>
  );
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
          <div className="blog-hero-grid" aria-hidden="true" />
          <div className="container">
            <div className="blog-hero-layout">
              <div className="blog-hero-copy">
                <span className="blog-kicker"><i /> مرجع مقالات و اخبار چکاد</span>
                <h1>مقالات مشاوره‌ای و<br /><em>اخبار کنکور و المپیاد</em></h1>
                <p>در این صفحه به مجموعه‌ای از مقالات مشاوره تحصیلی، روش‌های مطالعه، برنامه‌ریزی، انتخاب رشته و همچنین جدیدترین اخبار و اطلاعیه‌های کنکور و المپیاد دسترسی دارید.</p>
                <div className="blog-hero-actions">
                  <a className="blog-button blog-button-primary" href="#articles">مشاهده مقالات <span aria-hidden="true">←</span></a>
                  <a className="blog-button blog-button-outline" href="#latest">آخرین اخبار <span aria-hidden="true">♧</span></a>
                </div>
              </div>
              <JournalArtwork />
            </div>
          </div>
        </section>
      </main>
    </CmsPageOverride>
  );
}
