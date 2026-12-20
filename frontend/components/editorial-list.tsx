"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "./site-ui";
import { sitePaths } from "../lib/routes";

export type EditorialItem = {
  id?: number;
  slug: string;
  title: string;
  excerpt?: string;
  description?: string;
  category?: string;
  track?: "olympiad" | "konkur";
  field?: string;
  exam_type?: string | null;
  year?: number | null;
  session?: string | null;
  stage?: string;
  cover_image_alt?: string | null;
  starts_at?: string;
  duration_minutes?: number;
  cover_image_url?: string;
  published_at?: string | null;
  status: string;
};

type ExamFieldFilter = "all" | "physics" | "computer" | "humanities" | "mathematics" | "experimental_sciences";
type ExamTrackFilter = "all" | "olympiad" | "konkur";
type ExamStatusFilter = "all" | "registering" | "closed" | "completed";

const examStatusLabels: Record<string, string> = {
  published: "ثبت‌نام فعال",
  upcoming: "پیش‌رو",
  closed: "ثبت‌نام بسته",
  completed: "برگزارشده",
};

function formatExamDate(value?: string) {
  if (!value) return "اعلام نشده";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatArticleDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}


type ExamQueryFilters = {
  q: string;
  track: ExamTrackFilter;
  field: ExamFieldFilter;
  status: ExamStatusFilter | "published" | "upcoming";
};
type ExamPagination = { total: number; page: number; pages: number };

function examPageHref(filters: ExamQueryFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.track !== "all") params.set("track", filters.track);
  if (filters.field !== "all") params.set("field", filters.field);
  if (filters.status !== "all") params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return "/exams" + (query ? "?" + query : "");
}

function ExamDirectory({ items, pagination, filters }: {
  items: EditorialItem[];
  pagination: ExamPagination;
  filters: ExamQueryFilters;
}) {
  const fieldOptions = filters.track === "olympiad"
    ? [["physics", "فیزیک"], ["computer", "کامپیوتر"]]
    : filters.track === "konkur"
      ? [["humanities", "علوم انسانی"], ["mathematics", "ریاضی و فیزیک"], ["experimental_sciences", "علوم تجربی"]]
      : [["physics", "فیزیک"], ["computer", "کامپیوتر"], ["humanities", "علوم انسانی"], ["mathematics", "ریاضی و فیزیک"], ["experimental_sciences", "علوم تجربی"]];
  const pageCount = Math.max(1, pagination.pages);
  const hasFilters = Boolean(filters.q || filters.track !== "all" || filters.field !== "all" || filters.status !== "all");
  return (
    <div className="exam-catalog">
      <form method="get" action="/exams" className="exam-catalog-toolbar">
        <div className="exam-field-filters">
          <label className="text-sm font-bold">مسیر آموزشی
            <select name="track" defaultValue={filters.track} className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option value="all">همه مسیرها</option><option value="olympiad">المپیاد</option><option value="konkur">کنکور</option>
            </select>
          </label>
          <label className="text-sm font-bold">گروه / رشته
            <select name="field" defaultValue={filters.field} className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option value="all">همه گروه‌ها</option>
              {fieldOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">وضعیت آزمون
            <select name="status" defaultValue={filters.status} className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option value="all">همه وضعیت‌ها</option><option value="registering">قابل ثبت‌نام</option>
              <option value="published">ثبت‌نام فعال</option><option value="upcoming">پیش‌رو</option>
              <option value="closed">ثبت‌نام بسته</option><option value="completed">برگزارشده</option>
            </select>
          </label>
        </div>
        <label className="exam-search">
          <span className="exam-search-icon" aria-hidden="true">⌕</span><span className="sr-only">جست‌وجو در آزمون‌ها</span>
          <input type="search" name="q" maxLength={120} defaultValue={filters.q} placeholder="جست‌وجوی عنوان، مرحله یا توضیحات..." />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white">اعمال فیلترها</button>
          {hasFilters ? <Link href="/exams" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">حذف فیلترها</Link> : null}
        </div>
      </form>
      <div className="exam-results-line" role="status" aria-live="polite" aria-atomic="true">
        <p><strong>{pagination.total.toLocaleString("fa-IR")}</strong> آزمون منطبق با این فیلترها</p>
        <span className="exam-results-hint" aria-current="page">صفحه {pagination.page.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")}</span>
      </div>
      {items.length ? (
        <div className="exam-card-grid">
          {items.map((item, index) => {
            const isPhysics = item.field === "physics";
            const examFieldLabel = item.track === "konkur"
              ? item.field === "humanities" ? "کنکور علوم انسانی"
                : item.field === "mathematics" ? "کنکور ریاضی و فیزیک" : "کنکور علوم تجربی"
              : (isPhysics ? "المپیاد فیزیک" : "المپیاد کامپیوتر");
            const trackLabel = item.track === "konkur" ? "کنکور" : "المپیاد";
            const statusLabel = examStatusLabels[item.status] || "اطلاعات آزمون";
            const statusClass = ["published", "upcoming", "closed", "completed"].includes(item.status) ? item.status : "unknown";
            const actionHref = item.track === "konkur" ? "/contact" : "/dashboard/exams";
            const actionLabel = item.track === "konkur" ? "ارتباط با چکاد" : item.status === "closed" ? "بررسی وضعیت در پنل" : "ورود به پنل دانش‌آموزی";
            return (
              <article className={"exam-catalog-card exam-catalog-card-" + (isPhysics ? "physics" : "computer")} key={item.slug}>
                <div className="exam-card-visual">
                  {item.cover_image_url ? <img className="exam-cover-image" src={item.cover_image_url} alt={item.cover_image_alt || item.title} width={1200} height={675} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" /> : (
                    <div className={"exam-cover-art exam-cover-art-" + (isPhysics ? "physics" : "computer")} aria-hidden="true"><span className="exam-cover-symbol">{isPhysics ? "∑" : "{ }"}</span><span className="exam-cover-orbit exam-cover-orbit-one" /><span className="exam-cover-orbit exam-cover-orbit-two" /><span className="exam-cover-caption">CHEKAD · OLYMPIAD</span></div>
                  )}
                  <div className="exam-card-visual-top"><span className="exam-field-tag">{examFieldLabel}</span><span className={"exam-status-chip exam-status-" + statusClass}>{statusLabel}</span></div>
                  <span className="exam-cover-index" aria-hidden="true">EXAM / {item.year || "CHEKAD"}</span>
                </div>
                <div className="exam-card-content">
                  <div className="exam-card-stage"><span>{item.stage || item.exam_type || "نوع آزمون اعلام نشده"}</span><span className="exam-card-category">{trackLabel}</span></div>
                  <h3><Link href={"/exams/" + item.slug}>{item.title}</Link></h3>
                  <p className="exam-card-description">{item.description || "اطلاعات تکمیلی این آزمون در اطلاعیه رسمی اعلام می‌شود."}</p>
                  <div className="exam-card-facts"><div><span className="exam-fact-icon" aria-hidden="true">◷</span><span><small>زمان برگزاری</small><b>{formatExamDate(item.starts_at)}</b></span></div><div><span className="exam-fact-icon" aria-hidden="true">◫</span><span><small>مدت آزمون</small><b>{item.duration_minutes ? item.duration_minutes.toLocaleString("fa-IR") + " دقیقه" : "اعلام نشده"}</b></span></div></div>
                  <div className="exam-card-footer"><Link className="exam-card-primary" href={"/exams/" + item.slug}>مشاهده جزئیات<span aria-hidden="true">←</span></Link><Link className="exam-card-notice" href={actionHref}>{actionLabel}</Link></div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="exam-filter-empty" role="status"><span aria-hidden="true">⌕</span><h3>آزمونی با این مشخصات پیدا نشد</h3><p>رشته، وضعیت یا عبارت جست‌وجو را تغییر بده تا آزمون‌های بیشتری ببینی.</p>{hasFilters ? <Link href="/exams">نمایش همه آزمون‌ها</Link> : null}</div>
      )}
      {pageCount > 1 ? <nav aria-label="صفحه‌بندی آزمون‌ها" className="mt-8 flex items-center justify-center gap-3">
        {pagination.page > 1 ? <Link rel="prev" href={examPageHref(filters, pagination.page - 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه قبل</Link> : null}
        <span className="text-sm text-slate-600" aria-current="page">{pagination.page.toLocaleString("fa-IR")} / {pageCount.toLocaleString("fa-IR")}</span>
        {pagination.page < pageCount ? <Link rel="next" href={examPageHref(filters, pagination.page + 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه بعد</Link> : null}
      </nav> : null}
    </div>
  );
}

function normalizeSearch(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("fa-IR")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ");
}

export function EditorialList({ kind, initialItems, pagination, filters }: {
  kind: "articles" | "exams";
  initialItems?: EditorialItem[];
  pagination?: ExamPagination;
  filters?: ExamQueryFilters;
}) {
  const [remoteItems, setRemoteItems] = useState<EditorialItem[]>([]);
  const items = initialItems ?? remoteItems;
  const [loading, setLoading] = useState(initialItems === undefined);
  const [failed, setFailed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("همه مطالب");
  const [selectedTrack, setSelectedTrack] = useState<ExamTrackFilter>("all");
  const [selectedField, setSelectedField] = useState<ExamFieldFilter>("all");
  const [selectedStatus, setSelectedStatus] = useState<ExamStatusFilter>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (initialItems !== undefined) {
      return;
    }
    let active = true;
    fetch("/api/content/" + kind, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("request failed");
        return response.json();
      })
      .then((data: unknown) => {
        if (active && Array.isArray(data)) setRemoteItems(data as EditorialItem[]);
        else if (active) throw new Error("invalid response");
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [kind, initialItems]);

  const normalizedQuery = normalizeSearch(query);
  const trackItems = useMemo(
    () => selectedTrack === "all" ? items : items.filter((item) => item.track === selectedTrack),
    [items, selectedTrack],
  );
  const fieldItems = useMemo(
    () => selectedField === "all" ? trackItems : trackItems.filter((item) => item.field === selectedField),
    [trackItems, selectedField],
  );
  const visibleExams = useMemo(() => fieldItems.filter((item) => {
    const matchesStatus =
      selectedStatus === "all" ||
      (selectedStatus === "registering" && (item.status === "published" || item.status === "upcoming")) ||
      (selectedStatus === "closed" && item.status === "closed") ||
      (selectedStatus === "completed" && item.status === "completed");
    const searchableText = normalizeSearch([
      item.title,
      item.description || "",
      item.stage || "",
      item.track === "konkur" ? "کنکور" : "المپیاد",
      item.field === "physics" ? "فیزیک physics" :
        item.field === "computer" ? "کامپیوتر computer" :
          item.field === "humanities" ? "علوم انسانی humanities" :
            item.field === "mathematics" ? "ریاضی mathematics" : "علوم تجربی experimental sciences",
    ].join(" "));
    return matchesStatus && (!normalizedQuery || searchableText.includes(normalizedQuery));
  }), [fieldItems, normalizedQuery, selectedStatus]);

  if (kind === "exams" && pagination && filters) {
    return <ExamDirectory items={items} pagination={pagination} filters={filters} />;
  }

  const trackFilters: { value: ExamTrackFilter; label: string; count: number }[] = [
    { value: "all", label: "همه مسیرها", count: items.length },
    { value: "olympiad", label: "المپیاد", count: items.filter((item) => item.track === "olympiad").length },
    { value: "konkur", label: "کنکور", count: items.filter((item) => item.track === "konkur").length },
  ];
  const fieldLabels: Record<Exclude<ExamFieldFilter, "all">, string> = {
    physics: "فیزیک", computer: "کامپیوتر", humanities: "علوم انسانی",
    mathematics: "ریاضی و فیزیک", experimental_sciences: "علوم تجربی",
  };
  const fieldFilters: { value: ExamFieldFilter; label: string; count: number }[] = [
    { value: "all", label: "همه گروه‌ها", count: trackItems.length },
    ...(["physics", "computer", "humanities", "mathematics", "experimental_sciences"] as const)
      .filter((field) => trackItems.some((item) => item.field === field))
      .map((field) => ({ value: field, label: fieldLabels[field], count: trackItems.filter((item) => item.field === field).length })),
  ];

  const statusFilters: { value: ExamStatusFilter; label: string; count: number }[] = [
    { value: "all", label: "همه وضعیت‌ها", count: fieldItems.length },
    { value: "registering", label: "قابل ثبت‌نام", count: fieldItems.filter((item) => item.status === "published" || item.status === "upcoming").length },
    { value: "closed", label: "ثبت‌نام بسته", count: fieldItems.filter((item) => item.status === "closed").length },
    { value: "completed", label: "برگزارشده", count: fieldItems.filter((item) => item.status === "completed").length },
  ];

  if (loading) {
    return kind === "exams"
      ? <div className="exam-list-loading" role="status"><span className="exam-loading-mark" /> در حال دریافت فهرست آزمون‌ها...</div>
      : <div className="blog-list-loading" role="status">در حال آماده‌کردن مجله چکاد...</div>;
  }

  if (failed) {
    return (
      <EmptyState
        title="دریافت اطلاعات ممکن نشد"
        description="سرویس محتوا در دسترس نیست. لطفاً بعداً دوباره تلاش کنید."
      />
    );
  }

  if (!items.length) {
    return (
      <EmptyState
        title={kind === "articles" ? "هنوز مقاله‌ای منتشر نشده است" : "در حال حاضر آزمون منتشرشده‌ای وجود ندارد"}
        description={kind === "articles"
          ? "با انتشار نخستین مطلب، مقاله‌ها و راهنماهای چکاد در این بخش نمایش داده می‌شوند."
          : "با انتشار آزمون فیزیک یا کامپیوتر، عنوان و وضعیت آن در این بخش نمایش داده می‌شود."}
      />
    );
  }

  if (kind === "exams") {
    const hasActiveFilters = selectedTrack !== "all" || selectedField !== "all" || selectedStatus !== "all" || Boolean(query.trim());
    return (
      <div className="exam-catalog">
        <div className="exam-catalog-toolbar">
          <div className="exam-field-filters" role="group" aria-label="فیلتر بر اساس مسیر آموزشی">
            {trackFilters.map((filter) => (
              <button type="button" key={filter.value}
                className={"exam-field-filter" + (selectedTrack === filter.value ? " is-active" : "")}
                aria-pressed={selectedTrack === filter.value}
                onClick={() => { setSelectedTrack(filter.value); setSelectedField("all"); }}>
                <span>{filter.label}</span><small>{filter.count.toLocaleString("fa-IR")}</small>
              </button>
            ))}
          </div>
          <div className="exam-field-filters" role="group" aria-label="فیلتر بر اساس گروه یا رشته">
            {fieldFilters.map((filter) => (
              <button
                type="button"
                key={filter.value}
                className={"exam-field-filter" + (selectedField === filter.value ? " is-active" : "")}
                aria-pressed={selectedField === filter.value}
                onClick={() => setSelectedField(filter.value)}
              >
                <span>{filter.label}</span>
                <small>{filter.count.toLocaleString("fa-IR")}</small>
              </button>
            ))}
          </div>
          <label className="exam-search">
            <span className="exam-search-icon" aria-hidden="true">⌕</span>
            <span className="sr-only">جست‌وجو در آزمون‌ها</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جست‌وجوی عنوان، مرحله یا توضیحات..."
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} aria-label="پاک کردن جست‌وجو">×</button>
            ) : null}
          </label>
        </div>

        <div className="exam-status-filters" role="group" aria-label="فیلتر بر اساس وضعیت">
          {statusFilters.map((filter) => (
            <button
              type="button"
              key={filter.value}
              className={"exam-status-filter" + (selectedStatus === filter.value ? " is-active" : "")}
              aria-pressed={selectedStatus === filter.value}
              onClick={() => setSelectedStatus(filter.value)}
            >
              {filter.label}
              <span>{filter.count.toLocaleString("fa-IR")}</span>
            </button>
          ))}
        </div>

        <div className="exam-results-line" role="status" aria-live="polite" aria-atomic="true">
          <p><strong>{visibleExams.length.toLocaleString("fa-IR")}</strong> آزمون از <span>{items.length.toLocaleString("fa-IR")}</span> آزمون منتشرشده</p>
          {hasActiveFilters ? (
            <button type="button" onClick={() => { setSelectedTrack("all"); setSelectedField("all"); setSelectedStatus("all"); setQuery(""); }}>
              پاک کردن فیلترها <span aria-hidden="true">×</span>
            </button>
          ) : <span className="exam-results-hint">اطلاعات هر آزمون در کارت آن آمده است.</span>}
        </div>

        {visibleExams.length ? (
          <div className="exam-card-grid">
            {visibleExams.map((item, index) => {
              const isPhysics = item.field === "physics";
              const examFieldLabel = item.track === "konkur"
                ? item.field === "humanities" ? "کنکور علوم انسانی"
                  : item.field === "mathematics" ? "کنکور ریاضی و فیزیک" : "کنکور علوم تجربی"
                : (isPhysics ? "المپیاد فیزیک" : "المپیاد کامپیوتر");
              const trackLabel = item.track === "konkur" ? "کنکور" : "المپیاد";
              const statusLabel = examStatusLabels[item.status] || "اطلاعات آزمون";
              const statusClass = ["published", "upcoming", "closed", "completed"].includes(item.status) ? item.status : "unknown";
              const actionHref = item.track === "konkur" ? "/contact" : "/dashboard/exams";
              const actionLabel = item.track === "konkur"
                ? "ارتباط با چکاد"
                : item.status === "closed" ? "بررسی وضعیت در پنل" : "ورود به پنل دانش‌آموزی";

              return (
                <article className={"exam-catalog-card exam-catalog-card-" + (isPhysics ? "physics" : "computer")} key={item.slug}>
                  <div className="exam-card-visual">
                    {item.cover_image_url ? (
                      <img className="exam-cover-image" src={item.cover_image_url} alt={item.cover_image_alt || item.title} width={1200} height={675} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" />
                    ) : (
                      <div className={"exam-cover-art exam-cover-art-" + (isPhysics ? "physics" : "computer")} aria-hidden="true">
                        <span className="exam-cover-symbol">{isPhysics ? "∑" : "{ }"}</span>
                        <span className="exam-cover-orbit exam-cover-orbit-one" />
                        <span className="exam-cover-orbit exam-cover-orbit-two" />
                        <span className="exam-cover-caption">CHEKAD · OLYMPIAD</span>
                      </div>
                    )}
                    <div className="exam-card-visual-top">
                      <span className="exam-field-tag">{examFieldLabel}</span>
                      <span className={"exam-status-chip exam-status-" + statusClass}>{statusLabel}</span>
                    </div>
                    <span className="exam-cover-index" aria-hidden="true">EXAM / {item.year || "CHEKAD"}</span>
                  </div>

                  <div className="exam-card-content">
                    <div className="exam-card-stage">
                      <span>{item.stage || item.exam_type || "نوع آزمون اعلام نشده"}</span>
                      <span className="exam-card-category">{trackLabel}</span>
                    </div>
                    <h3><Link href={"/exams/" + item.slug}>{item.title}</Link></h3>
                    <p className="exam-card-description">{item.description || "اطلاعات تکمیلی این آزمون در اطلاعیه رسمی اعلام می‌شود."}</p>

                    <div className="exam-card-facts">
                      <div><span className="exam-fact-icon" aria-hidden="true">◷</span><span><small>زمان برگزاری</small><b>{formatExamDate(item.starts_at)}</b></span></div>
                      <div><span className="exam-fact-icon" aria-hidden="true">◫</span><span><small>مدت آزمون</small><b>{item.duration_minutes ? item.duration_minutes.toLocaleString("fa-IR") + " دقیقه" : "اعلام نشده"}</b></span></div>
                    </div>

                    <div className="exam-card-footer">
                      <Link className="exam-card-primary" href={"/exams/" + item.slug}>
                        مشاهده جزئیات<span aria-hidden="true">←</span>
                      </Link>
                      <Link className="exam-card-notice" href={actionHref}>{actionLabel}</Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="exam-filter-empty" role="status">
            <span aria-hidden="true">⌕</span>
            <h3>آزمونی با این مشخصات پیدا نشد</h3>
            <p>رشته، وضعیت یا عبارت جست‌وجو را تغییر بده تا آزمون‌های بیشتری ببینی.</p>
            <button type="button" onClick={() => { setSelectedTrack("all"); setSelectedField("all"); setSelectedStatus("all"); setQuery(""); }}>
              نمایش همه آزمون‌ها
            </button>
          </div>
        )}
      </div>
    );
  }

  const categories = ["همه مطالب", ...Array.from(new Set(items.map((item) => item.category?.trim() || "یادداشت")))];
  const visibleArticles = selectedCategory === "همه مطالب"
    ? items
    : items.filter((item) => (item.category?.trim() || "یادداشت") === selectedCategory);
  const featuredArticle = visibleArticles[0];
  const remainingArticles = visibleArticles.slice(1);

  return (
    <div className="blog-editorial-list">
      <div className="blog-filter-bar" role="group" aria-label="فیلتر دسته‌بندی مقاله‌ها">
        <span className="blog-filter-label">دسته‌بندی</span>
        <div className="blog-filter-options">
          {categories.map((category) => (
            <button
              type="button"
              key={category}
              className={"blog-filter-chip" + (selectedCategory === category ? " is-active" : "")}
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
              {category === "همه مطالب" ? <span>{items.length.toLocaleString("fa-IR")}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {featuredArticle ? (
        <article className="blog-featured-card">
          {featuredArticle.cover_image_url
            ? <img className="blog-featured-image" src={featuredArticle.cover_image_url} alt="" loading="lazy" />
            : <div className="blog-featured-art" aria-hidden="true"><span>چ</span><small>CHEKAD · JOURNAL</small><i /><b>01</b></div>}
          <div className="blog-featured-content">
            <div className="blog-article-meta">
              <span className="blog-category-chip">{featuredArticle.category?.trim() || "یادداشت"}</span>
              {formatArticleDate(featuredArticle.published_at) ? <time>{formatArticleDate(featuredArticle.published_at)}</time> : null}
            </div>
            <span className="blog-featured-label">پیشنهاد مجله</span>
            <h2><Link href={sitePaths.article(featuredArticle.slug)}>{featuredArticle.title}</Link></h2>
            <p>{featuredArticle.excerpt || featuredArticle.description || "برای آشنایی با محتوای این مطلب، ادامه آن را بخوان."}</p>
            <Link className="blog-read-link" href={sitePaths.article(featuredArticle.slug)}>مطالعه مقاله <b>←</b></Link>
          </div>
        </article>
      ) : null}

      {remainingArticles.length ? (
        <div className="blog-article-grid">
          {remainingArticles.map((item) => (
            <article className="blog-article-card" key={item.slug}>
              {item.cover_image_url
                ? <img className="blog-article-image" src={item.cover_image_url} alt="" loading="lazy" />
                : <div className="blog-article-art" aria-hidden="true"><span>چ</span><small>CHEKAD JOURNAL</small></div>}
              <div className="blog-article-body">
                <div className="blog-article-meta">
                  <span className="blog-category-chip">{item.category?.trim() || "یادداشت"}</span>
                  {formatArticleDate(item.published_at) ? <time>{formatArticleDate(item.published_at)}</time> : null}
                </div>
                <h3><Link href={sitePaths.article(item.slug)}>{item.title}</Link></h3>
                <p>{item.excerpt || item.description || "برای آشنایی با محتوای این مطلب، ادامه آن را بخوان."}</p>
                <Link className="blog-read-link" href={sitePaths.article(item.slug)}>ادامه مطالعه <b>←</b></Link>
              </div>
            </article>
          ))}
        </div>
      ) : visibleArticles.length === 1 ? (
        <div className="blog-single-article-note">در این دسته‌بندی فعلاً همین یک مطلب منتشر شده است.</div>
      ) : null}
      <p className="blog-result-count" aria-live="polite">{visibleArticles.length.toLocaleString("fa-IR")} مطلب در این فهرست</p>
    </div>
  );
}
