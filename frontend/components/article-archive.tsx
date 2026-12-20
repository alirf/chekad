import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "./site-ui";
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
function ArticleCard({ article, featured = false }: { article: ArticleSummary; featured?: boolean }) {
  const date = articleDate(article.published_at);
  const taxonomy = trackLabel(article.track || "", article.field || "");
  return (
    <article className={featured ? "blog-featured-card" : "blog-article-card"}>
      {article.cover_image_url ? (
        <img className={featured ? "blog-featured-image" : "blog-article-image"}
          src={article.cover_image_url} alt={article.cover_image_alt || article.title}
          width={1200} height={675} loading={featured ? "eager" : "lazy"}
          sizes={featured ? "(max-width: 760px) 100vw, 50vw" : "(max-width: 760px) 50vw, 33vw"}
          fetchPriority={featured ? "high" : "auto"} decoding="async" />
      ) : <div className={featured ? "blog-featured-art" : "blog-article-art"} aria-hidden="true"><span>چ</span><small>CHEKAD · JOURNAL</small></div>}
      <div className={featured ? "blog-featured-content" : "blog-article-body"}>
        <div className="blog-article-meta">
          <span className="blog-category-chip">{article.category}</span>
          {taxonomy ? <span className="blog-taxonomy-chip">{taxonomy}</span> : null}
          {date && article.published_at ? <time dateTime={article.published_at}>{date}</time> : null}
        </div>
        {featured ? <span className="blog-featured-label">تازه‌ترین نوشته</span> : null}
        {featured ? <h2><Link href={"/blog/" + article.slug}>{article.title}</Link></h2>
          : <h3><Link href={"/blog/" + article.slug}>{article.title}</Link></h3>}
        <p>{article.excerpt || "برای آشنایی با محتوای این مطلب، ادامه آن را بخوان."}</p>
        {article.author_name ? <span className="blog-article-author">نویسنده: {article.author_name}</span> : null}
        <Link className="blog-read-link" href={"/blog/" + article.slug}>مطالعه مقاله <b aria-hidden="true">←</b></Link>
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
  return (
    <section className="blog-articles-section blog-archive-section" id="articles">
      <div className="container">
        <Breadcrumbs items={articleArchiveBreadcrumbs} />
        <header className="blog-section-heading">
          <div><span className="blog-eyebrow">THE JOURNAL</span><h2>مطالب منتشرشده</h2></div>
          <p>مقاله‌های منتشرشده را بر اساس دسته، مسیر آموزشی یا عبارت دلخواه پیدا کن.</p>
        </header>
        <div className="blog-archive-toolbar">
          <form method="get" action="/blog" className="blog-archive-search">
            <label htmlFor="blog-search">جست‌وجو در مقاله‌ها</label>
            <div>
              <input id="blog-search" type="search" name="q" maxLength={100} defaultValue={q} placeholder="عنوان، خلاصه یا متن مقاله..." />
              {category ? <input type="hidden" name="category" value={category} /> : null}
              {track ? <input type="hidden" name="track" value={track} /> : null}
              {field ? <input type="hidden" name="field" value={field} /> : null}
              <button type="submit">جست‌وجو</button>
            </div>
          </form>
          <div className="blog-archive-filters">
            <span className="blog-filter-label">مسیر آموزشی</span>
            <div className="blog-filter-options">
              <Link className={"blog-filter-chip" + (!track ? " is-active" : "")} aria-current={!track ? "page" : undefined} href={archiveUrl(filterParams, { track: null, field: null })}>همه مسیرها</Link>
              <Link className={"blog-filter-chip" + (track === "olympiad" ? " is-active" : "")} aria-current={track === "olympiad" ? "page" : undefined} href={archiveUrl(filterParams, { track: "olympiad", field: null })}>المپیاد</Link>
              <Link className={"blog-filter-chip" + (track === "konkur" ? " is-active" : "")} aria-current={track === "konkur" ? "page" : undefined} href={archiveUrl(filterParams, { track: "konkur", field: null })}>کنکور</Link>
            </div>
          </div>
          {fieldOptions.length ? (
            <div className="blog-archive-filters" role="group" aria-label="فیلتر گروه و رشته"><span className="blog-filter-label">گروه / رشته</span>
              <div className="blog-filter-options">
                {fieldOptions.map((option) => <Link key={option}
                  className={"blog-filter-chip" + (field === option ? " is-active" : "")}
                  aria-current={field === option ? "page" : undefined}
                  href={archiveUrl(filterParams, { field: field === option ? null : option })}>{FIELD_LABELS[option]}</Link>)}
              </div>
            </div>
          ) : null}
          {archive?.categories.length ? (
            <div className="blog-archive-filters" role="group" aria-label="فیلتر دسته‌بندی"><span className="blog-filter-label">دسته‌بندی</span>
              <div className="blog-filter-options">
                <Link className={"blog-filter-chip" + (!category ? " is-active" : "")} aria-current={!category ? "page" : undefined} href={archiveUrl(filterParams, { category: null })}>همه مطالب</Link>
                {archive.categories.map((item) => <Link key={item.name}
                  className={"blog-filter-chip" + (category === item.name ? " is-active" : "")}
                  aria-current={category === item.name ? "page" : undefined}
                  href={archiveUrl(filterParams, { category: category === item.name ? null : item.name })}>
                  {item.name}<span>{item.count.toLocaleString("fa-IR")}</span>
                </Link>)}
              </div>
            </div>
          ) : null}
          {q || category || track || field ? <Link href="/blog" className="blog-clear-filters">پاک‌کردن همه فیلترها</Link> : null}
        </div>
        {unavailable ? (
          <div className="blog-archive-empty" role="status"><h3>دریافت مقاله‌ها موقتاً ممکن نیست</h3><p>سرویس محتوا در دسترس نیست. لطفاً بعداً دوباره تلاش کنید.</p></div>
        ) : !items.length ? (
          <div className="blog-archive-empty" role="status"><h3>مقاله‌ای با این مشخصات پیدا نشد</h3><p>فیلترها را تغییر بده یا همه مقاله‌های منتشرشده را ببین.</p><Link href="/blog">نمایش همه مقاله‌ها</Link></div>
        ) : (
          <>
            <div className="blog-archive-results" role="status" aria-live="polite" aria-atomic="true">
              <p><strong>{total.toLocaleString("fa-IR")}</strong> مقاله منتشرشده</p>
              <span aria-current="page">صفحه {page.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")}</span>
            </div>
            {items[0] ? <ArticleCard article={items[0]} featured /> : null}
            {items.length > 1 ? <div className="blog-article-grid">{items.slice(1).map((article) => <ArticleCard key={article.slug} article={article} />)}</div> : null}
            {pageCount > 1 ? (
              <nav className="blog-pagination" aria-label="صفحه‌بندی مقاله‌ها">
                {page > 1 ? <Link rel="prev" href={archiveUrl(query, { page: page > 2 ? String(page - 1) : null })}>صفحه قبل</Link> : <span aria-disabled="true">صفحه قبل</span>}
                <span aria-current="page">صفحه {page.toLocaleString("fa-IR")}</span>
                {page < pageCount ? <Link rel="next" href={archiveUrl(query, { page: String(page + 1) })}>صفحه بعد</Link> : <span aria-disabled="true">صفحه بعد</span>}
              </nav>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
