"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "./site-ui";
import { sitePaths } from "../lib/routes";

type EditorialItem = {
  id: number;
  slug: string;
  title: string;
  excerpt?: string;
  description?: string;
  category?: string;
  field?: string;
  stage?: string;
  starts_at?: string;
  duration_minutes?: number;
  registration_url?: string;
  cover_image_url?: string;
  published_at?: string | null;
  status: string;
};

type ExamFieldFilter = "all" | "physics" | "computer";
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

function normalizeSearch(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("fa-IR")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ");
}

export function EditorialList({ kind }: { kind: "articles" | "exams" }) {
  const [items, setItems] = useState<EditorialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("همه مطالب");
  const [selectedField, setSelectedField] = useState<ExamFieldFilter>("all");
  const [selectedStatus, setSelectedStatus] = useState<ExamStatusFilter>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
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
        if (active && Array.isArray(data)) setItems(data as EditorialItem[]);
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
  }, [kind]);

  const normalizedQuery = normalizeSearch(query);
  const fieldItems = useMemo(
    () => selectedField === "all" ? items : items.filter((item) => item.field === selectedField),
    [items, selectedField],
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
      item.field === "physics" ? "فیزیک المپیاد فیزیک physics" : "کامپیوتر المپیاد کامپیوتر computer",
    ].join(" "));
    return matchesStatus && (!normalizedQuery || searchableText.includes(normalizedQuery));
  }), [fieldItems, normalizedQuery, selectedStatus]);

  const fieldFilters: { value: ExamFieldFilter; label: string; count: number }[] = [
    { value: "all", label: "همه رشته‌ها", count: items.length },
    { value: "physics", label: "المپیاد فیزیک", count: items.filter((item) => item.field === "physics").length },
    { value: "computer", label: "المپیاد کامپیوتر", count: items.filter((item) => item.field === "computer").length },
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
    const hasActiveFilters = selectedField !== "all" || selectedStatus !== "all" || Boolean(query.trim());
    return (
      <div className="exam-catalog">
        <div className="exam-catalog-toolbar">
          <div className="exam-field-filters" role="group" aria-label="فیلتر بر اساس رشته">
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

        <div className="exam-results-line" aria-live="polite">
          <p><strong>{visibleExams.length.toLocaleString("fa-IR")}</strong> آزمون از <span>{items.length.toLocaleString("fa-IR")}</span> آزمون منتشرشده</p>
          {hasActiveFilters ? (
            <button type="button" onClick={() => { setSelectedField("all"); setSelectedStatus("all"); setQuery(""); }}>
              پاک کردن فیلترها <span aria-hidden="true">×</span>
            </button>
          ) : <span className="exam-results-hint">اطلاعات هر آزمون در کارت آن آمده است.</span>}
        </div>

        {visibleExams.length ? (
          <div className="exam-card-grid">
            {visibleExams.map((item) => {
              const isPhysics = item.field === "physics";
              const fieldLabel = isPhysics ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
              const statusLabel = examStatusLabels[item.status] || "اطلاعات آزمون";
              const statusClass = ["published", "upcoming", "closed", "completed"].includes(item.status) ? item.status : "unknown";
              const actionLabel = item.status === "completed"
                ? "پیگیری وضعیت و کارنامه"
                : item.status === "closed"
                  ? "بررسی وضعیت در پنل"
                  : "ثبت‌نام و ورود به پنل";

              return (
                <article className={"exam-catalog-card exam-catalog-card-" + (isPhysics ? "physics" : "computer")} key={item.id}>
                  <div className="exam-card-visual">
                    {item.cover_image_url ? (
                      <img className="exam-cover-image" src={item.cover_image_url} alt="" loading="lazy" />
                    ) : (
                      <div className={"exam-cover-art exam-cover-art-" + (isPhysics ? "physics" : "computer")} aria-hidden="true">
                        <span className="exam-cover-symbol">{isPhysics ? "∑" : "{ }"}</span>
                        <span className="exam-cover-orbit exam-cover-orbit-one" />
                        <span className="exam-cover-orbit exam-cover-orbit-two" />
                        <span className="exam-cover-caption">CHEKAD · OLYMPIAD</span>
                      </div>
                    )}
                    <div className="exam-card-visual-top">
                      <span className="exam-field-tag">{fieldLabel}</span>
                      <span className={"exam-status-chip exam-status-" + statusClass}>{statusLabel}</span>
                    </div>
                    <span className="exam-cover-index" aria-hidden="true">EXAM / {String(item.id).padStart(2, "0")}</span>
                  </div>

                  <div className="exam-card-content">
                    <div className="exam-card-stage">
                      <span>{item.stage || "مرحله اعلام نشده"}</span>
                      <span className="exam-card-category">{isPhysics ? "PHYSICS" : "COMPUTER SCIENCE"}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p className="exam-card-description">{item.description || "اطلاعات تکمیلی این آزمون در اطلاعیه رسمی اعلام می‌شود."}</p>

                    <div className="exam-card-facts">
                      <div><span className="exam-fact-icon" aria-hidden="true">◷</span><span><small>زمان برگزاری</small><b>{formatExamDate(item.starts_at)}</b></span></div>
                      <div><span className="exam-fact-icon" aria-hidden="true">◫</span><span><small>مدت آزمون</small><b>{item.duration_minutes ? item.duration_minutes.toLocaleString("fa-IR") + " دقیقه" : "اعلام نشده"}</b></span></div>
                    </div>

                    <div className="exam-card-footer">
                      <Link className="exam-card-primary" href="/dashboard/exams">
                        {actionLabel}<span aria-hidden="true">←</span>
                      </Link>
                      {item.registration_url ? (
                        <a className="exam-card-notice" href={item.registration_url} target="_blank" rel="noreferrer">
                          اطلاعیه <span aria-hidden="true">↗</span>
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="exam-filter-empty">
            <span aria-hidden="true">⌕</span>
            <h3>آزمونی با این مشخصات پیدا نشد</h3>
            <p>رشته، وضعیت یا عبارت جست‌وجو را تغییر بده تا آزمون‌های بیشتری ببینی.</p>
            <button type="button" onClick={() => { setSelectedField("all"); setSelectedStatus("all"); setQuery(""); }}>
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
      <div className="blog-filter-bar" aria-label="فیلتر دسته‌بندی مقاله‌ها">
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
            <article className="blog-article-card" key={item.id}>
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
