import Link from "next/link";
import { notFound } from "next/navigation";
import { PUBLIC_CACHE_TAGS, privateNoStoreOptions, publicCacheOptions } from "../lib/public-cache";

export const articleArchiveBreadcrumbs = [{ href: "/", label: "خانه" }, { label: "مجله چکاد" }];

type ArticleSummary = {
  slug: string; title: string; excerpt: string; category: string;
  track?: "olympiad" | "konkur" | null; field?: string | null;
  author_name?: string | null; cover_image_url?: string | null;
  cover_image_alt?: string | null; published_at?: string | null; updated_at?: string | null;
};
type ArticleCategory = { name: string; count: number };
type ArticleArchiveResponse = { items: ArticleSummary[]; total: number; offset: number; limit: number; categories: ArticleCategory[] };
type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 12;
const FIELD_LABELS: Record<string, string> = {
  physics: "المپیاد فیزیک", computer: "المپیاد کامپیوتر",
  humanities: "علوم انسانی", mathematics: "ریاضی", experimental_sciences: "علوم تجربی",
};
function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || "" : value || "";
}
function articleDate(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran" }).format(date);
}
function safePage(value: string): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, 8334) : 1;
}
function isArchiveResponse(value: unknown): value is ArticleArchiveResponse {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<ArticleArchiveResponse>;
  return Array.isArray(data.items) && typeof data.total === "number"
    && typeof data.offset === "number" && typeof data.limit === "number"
    && Array.isArray(data.categories)
    && data.items.every((item) => !!item && typeof item.slug === "string"
      && typeof item.title === "string" && typeof item.excerpt === "string" && typeof item.category === "string");
}
export async function fetchArticleArchive(params: { q: string; category: string; track: string; field: string; page: number }): Promise<ArticleArchiveResponse> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const query = new URLSearchParams({ archive: "true", offset: String((params.page - 1) * PAGE_SIZE), limit: String(PAGE_SIZE) });
  if (params.q) query.set("q", params.q);
  if (params.category) query.set("category", params.category);
  if (params.track) query.set("track", params.track);
  if (params.field) query.set("field", params.field);
  const hasFilters = Boolean(params.q || params.category || params.track || params.field || params.page > 1);
  const response = await fetch(new URL("/articles?" + query.toString(), origin), hasFilters
    ? privateNoStoreOptions()
    : publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.articles, PUBLIC_CACHE_TAGS.media]));
  if (!response.ok) throw new Error("Article archive is unavailable.");
  const payload: unknown = await response.json();
  if (!isArchiveResponse(payload)) throw new Error("Article archive response is invalid.");
  return payload;
}
function archiveUrl(current: URLSearchParams, changes: Record<string, string | null>): string {
  const next = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value); else next.delete(key);
  }
  if (!("page" in changes)) next.delete("page");
  const suffix = next.toString();
  return "/blog" + (suffix ? "?" + suffix : "");
}
function trackLabel(track: string, field: string): string {
  if (!track) return "";
  return FIELD_LABELS[field] || (track === "olympiad" ? "المپیاد" : "کنکور");
}
function ArticleVisual({ article, featured = false, compact = false }: { article: ArticleSummary; featured?: boolean; compact?: boolean }) {
  const className = compact ? "blog-mini-feature-art" : featured ? "blog-featured-art" : "blog-article-art";
  const imageClass = compact ? "blog-mini-feature-image" : featured ? "blog-featured-image" : "blog-article-image";
  return article.cover_image_url ? (
    // Public article covers are served by the content service and already carry editorial alt text.
    <img className={imageClass}
      src={article.cover_image_url} alt={article.cover_image_alt || article.title}
      width={1200} height={675} loading={featured ? "eager" : "lazy"}
      sizes={featured ? "(max-width: 760px) 100vw, 58vw" : compact ? "(max-width: 760px) 36vw, 15vw" : "(max-width: 760px) 50vw, 30vw"}
      fetchPriority={featured ? "high" : "auto"} decoding="async" />
  ) : (
    <div className={className} aria-hidden="true">
      <span>چ</span><small>CHEKAD · JOURNAL</small>
      <i /><b>READ · THINK · DISCOVER</b>
    </div>
  );
}
function ArticleMeta({ article }: { article: ArticleSummary }) {
  const date = articleDate(article.published_at);
  const taxonomy = trackLabel(article.track || "", article.field || "");
  return (
    <div className="blog-article-meta">
      <span className="blog-category-chip">{article.category}</span>
      {taxonomy ? <span className="blog-taxonomy-chip">{taxonomy}</span> : null}
      {date && article.published_at ? <time dateTime={article.published_at}>{date}</time> : null}
    </div>
  );
}
function FeaturedArticle({ article, compact = false }: { article: ArticleSummary; compact?: boolean }) {
  return (
    <article className={compact ? "blog-mini-feature" : "blog-featured-card"}>
      <div className={compact ? "blog-mini-feature-content" : "blog-featured-content"}>
        <ArticleMeta article={article} />
        {!compact ? <span className="blog-featured-label">تازه‌ترین مطلب</span> : null}
        {compact ? <h3><Link href={"/blog/" + article.slug}>{article.title}</Link></h3>
          : <h2><Link href={"/blog/" + article.slug}>{article.title}</Link></h2>}
        <p>{article.excerpt || "برای آشنایی با محتوای این مطلب، ادامه آن را بخوان."}</p>
        <Link className="blog-read-link" href={"/blog/" + article.slug}>مطالعه مقاله <b aria-hidden="true">←</b></Link>
      </div>
      <Link href={"/blog/" + article.slug} className={compact ? "blog-mini-feature-media" : "blog-featured-media"}
        aria-label={"مطالعه " + article.title}>
        <ArticleVisual article={article} featured={!compact} compact={compact} />
      </Link>
    </article>
  );
}
function ArticleCard({ article }: { article: ArticleSummary }) {
  return (
    <article className="blog-article-card">
      <Link className="blog-card-media" href={"/blog/" + article.slug} aria-label={"مطالعه " + article.title}>
        <ArticleVisual article={article} />
      </Link>
      <div className="blog-article-body">
        <ArticleMeta article={article} />
        <h3><Link href={"/blog/" + article.slug}>{article.title}</Link></h3>
        <p>{article.excerpt || "برای آشنایی با محتوای این مطلب، ادامه آن را بخوان."}</p>
        <div className="blog-card-footer">
          {article.author_name ? <span>نویسنده: {article.author_name}</span> : <span>مجله چکاد</span>}
          <Link className="blog-read-link" href={"/blog/" + article.slug}>مطالعه مقاله <b aria-hidden="true">←</b></Link>
        </div>
      </div>
    </article>
  );
}
export async function ArticleArchive({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const raw = await searchParams;
  const q = first(raw.q).trim().slice(0, 100);
  const category = first(raw.category).trim().slice(0, 80);
  const requestedTrack = first(raw.track);
  const requestedField = first(raw.field);
  const track = requestedTrack === "olympiad" || requestedTrack === "konkur" ? requestedTrack : "";
  const validFields = track === "olympiad" ? ["physics", "computer"]
    : track === "konkur" ? ["humanities", "mathematics", "experimental_sciences"] : [];
  const field = validFields.includes(requestedField) ? requestedField : "";
  const page = safePage(first(raw.page));
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (category) query.set("category", category);
  if (track) query.set("track", track);
  if (field) query.set("field", field);
  if (page > 1) query.set("page", String(page));
  let archive: ArticleArchiveResponse | null = null;
  let unavailable = false;
  try { archive = await fetchArticleArchive({ q, category, track, field, page }); }
  catch { unavailable = true; }
  const total = archive?.total || 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (page > pageCount) notFound();
  const items = archive?.items || [];
  const fieldOptions = track === "olympiad" ? ["physics", "computer"]
    : track === "konkur" ? ["humanities", "mathematics", "experimental_sciences"] : [];
  const filterParams = new URLSearchParams(query);
  filterParams.delete("page");
  const featured = items.slice(0, 3);
  const latest = items.slice(3);
  return (
    <section className="blog-articles-section blog-archive-section" id="articles">
      <div className="container">
        <nav className="blog-topic-nav" aria-label="دسته‌بندی مطالب">
          <Link className={!track && !category ? "is-active" : ""} href="/blog">همه مطالب</Link>
          <Link className={track === "konkur" ? "is-active" : ""} href={archiveUrl(filterParams, { track: "konkur", field: null, category: null })}>کنکور</Link>
          <Link className={track === "olympiad" ? "is-active" : ""} href={archiveUrl(filterParams, { track: "olympiad", field: null, category: null })}>المپیاد</Link>
          {archive?.categories.slice(0, 5).map((item) => (
            <Link key={item.name} className={category === item.name ? "is-active" : ""}
              href={archiveUrl(filterParams, { category: category === item.name ? null : item.name })}>{item.name}</Link>
          ))}
        </nav>

        {!unavailable && featured.length ? (
          <section className="blog-featured-section" aria-label="مطالب منتخب">
            <div className="blog-featured-stack">
              {featured[0] ? <FeaturedArticle article={featured[0]} /> : null}
              <div className="blog-mini-feature-list">
                {featured.slice(1).map((article) => <FeaturedArticle key={article.slug} article={article} compact />)}
              </div>
            </div>
          </section>
        ) : null}

        <div className="blog-archive-toolbar">
          <form method="get" action="/blog" className="blog-archive-search">
            <label htmlFor="blog-search">جست‌وجو در مقاله‌ها</label>
            <div>
              <input id="blog-search" type="search" name="q" maxLength={100} defaultValue={q} placeholder="جست‌وجو در مقالات و اخبار..." />
              {category ? <input type="hidden" name="category" value={category} /> : null}
              {track ? <input type="hidden" name="track" value={track} /> : null}
              {field ? <input type="hidden" name="field" value={field} /> : null}
              <button type="submit" aria-label="جست‌وجو">⌕</button>
            </div>
          </form>
          <div className="blog-toolbar-selects">
            <div className="blog-archive-filters">
              <span className="blog-filter-label">مسیر آموزشی</span>
              <div className="blog-filter-options">
                <Link className={"blog-filter-chip" + (!track ? " is-active" : "")} aria-current={!track ? "page" : undefined} href={archiveUrl(filterParams, { track: null, field: null })}>همه مسیرها</Link>
                <Link className={"blog-filter-chip" + (track === "olympiad" ? " is-active" : "")} aria-current={track === "olympiad" ? "page" : undefined} href={archiveUrl(filterParams, { track: "olympiad", field: null })}>المپیاد</Link>
                <Link className={"blog-filter-chip" + (track === "konkur" ? " is-active" : "")} aria-current={track === "konkur" ? "page" : undefined} href={archiveUrl(filterParams, { track: "konkur", field: null })}>کنکور</Link>
              </div>
            </div>
            {fieldOptions.length ? (
              <div className="blog-archive-filters" role="group" aria-label="فیلتر گروه و رشته">
                <span className="blog-filter-label">رشته</span>
                <div className="blog-filter-options">
                  {fieldOptions.map((option) => <Link key={option}
                    className={"blog-filter-chip" + (field === option ? " is-active" : "")}
                    aria-current={field === option ? "page" : undefined}
                    href={archiveUrl(filterParams, { field: field === option ? null : option })}>{FIELD_LABELS[option]}</Link>)}
                </div>
              </div>
            ) : null}
            {archive?.categories.length ? (
              <div className="blog-archive-filters" role="group" aria-label="فیلتر دسته‌بندی">
                <span className="blog-filter-label">دسته‌بندی</span>
                <div className="blog-filter-options">
                  <Link className={"blog-filter-chip" + (!category ? " is-active" : "")} aria-current={!category ? "page" : undefined} href={archiveUrl(filterParams, { category: null })}>همه</Link>
                  {archive.categories.map((item) => <Link key={item.name}
                    className={"blog-filter-chip" + (category === item.name ? " is-active" : "")}
                    aria-current={category === item.name ? "page" : undefined}
                    href={archiveUrl(filterParams, { category: category === item.name ? null : item.name })}>
                    {item.name}<span>{item.count.toLocaleString("fa-IR")}</span>
                  </Link>)}
                </div>
              </div>
            ) : null}
          </div>
          {q || category || track || field ? <Link href="/blog" className="blog-clear-filters">پاک‌کردن فیلترها</Link> : null}
        </div>

        <div className="blog-archive-results" id="latest" role="status" aria-live="polite" aria-atomic="true">
          <div><span className="blog-eyebrow">LATEST STORIES</span><h2>جدیدترین مقالات و اخبار</h2>
            <p>جدیدترین مطالب آموزشی، نکات مشاوره‌ای و اخبار کنکور و المپیاد را در این بخش دنبال کنید.</p></div>
          <div className="blog-result-total"><strong>{total.toLocaleString("fa-IR")}</strong><span>مطلب منتشرشده</span></div>
        </div>

        {unavailable ? (
          <div className="blog-archive-empty" role="status"><h3>دریافت مقاله‌ها موقتاً ممکن نیست</h3><p>سرویس محتوا در دسترس نیست. لطفاً بعداً دوباره تلاش کنید.</p></div>
        ) : !items.length ? (
          <div className="blog-archive-empty" role="status"><h3>مقاله‌ای با این مشخصات پیدا نشد</h3><p>فیلترها را تغییر بده یا همه مقاله‌های منتشرشده را ببین.</p><Link href="/blog">نمایش همه مقاله‌ها</Link></div>
        ) : (
          <div className="blog-latest-layout">
            <div className="blog-latest-main">
              {latest.length ? <div className="blog-article-grid">{latest.map((article) => <ArticleCard key={article.slug} article={article} />)}</div>
                : <div className="blog-single-article-note">برای نمایش مطالب بیشتر، صفحه بعد را ببینید یا فیلترها را تغییر دهید.</div>}
              {pageCount > 1 ? (
                <nav className="blog-pagination" aria-label="صفحه‌بندی مقاله‌ها">
                  {page > 1 ? <Link rel="prev" href={archiveUrl(query, { page: page > 2 ? String(page - 1) : null })}>قبلی</Link> : <span aria-disabled="true">قبلی</span>}
                  <span aria-current="page">{page.toLocaleString("fa-IR")}</span>
                  {page < pageCount ? <Link rel="next" href={archiveUrl(query, { page: String(page + 1) })}>بعدی</Link> : <span aria-disabled="true">بعدی</span>}
                </nav>
              ) : null}
            </div>
            <aside className="blog-archive-sidebar">
              <section className="blog-sidebar-panel">
                <h3><span aria-hidden="true">✦</span> دسته‌بندی مطالب</h3>
                <p>مطالب را بر اساس موضوع موردنیازت پیدا کن.</p>
                <div className="blog-sidebar-categories">
                  {archive?.categories.slice(0, 7).map((item) => (
                    <Link key={item.name} href={archiveUrl(filterParams, { category: item.name })}>
                      <span>{item.name}</span><b>{item.count.toLocaleString("fa-IR")}</b>
                    </Link>
                  ))}
                </div>
              </section>
              <section className="blog-sidebar-cta">
                <span className="blog-sidebar-cta-icon" aria-hidden="true">✉</span>
                <h3>برای مسیرت راهنمایی می‌خواهی؟</h3>
                <p>با مشاوران چکاد درباره انتخاب مسیر و برنامه‌ریزی تحصیلی گفت‌وگو کن.</p>
                <Link href="/mentorship">آشنایی با مشاوره <b aria-hidden="true">←</b></Link>
              </section>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
