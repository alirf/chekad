"use client";

import Link from "next/link";
import { useState } from "react";
import type { OlympiadField, PublicPerson } from "../lib/api";

type FieldFilter = "all" | OlympiadField;
const filters: Array<{ value: FieldFilter; label: string }> = [
  { value: "all", label: "همه مدرسان" },
  { value: "physics", label: "المپیاد فیزیک" },
  { value: "computer", label: "المپیاد کامپیوتر" },
];
function TutorCard({ tutor }: { tutor: PublicPerson }) {
  const [imageFailed, setImageFailed] = useState(false);
  const name = (tutor.first_name + " " + tutor.last_name).trim();
  const fieldLabel = tutor.field === "physics" ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
  const highlights = [
    tutor.education ? { label: "تحصیلات", value: tutor.education } : null,
    tutor.experience ? { label: "سابقه", value: tutor.experience } : null,
    tutor.medals ? { label: "مدال‌ها", value: tutor.medals } : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));
  return (
    <article className="tutors-card">
      <div className="tutors-card-head">
        <div className="tutors-card-avatar">{tutor.image_url && !imageFailed ? <img src={tutor.image_url} alt={tutor.image_alt?.trim() || ("تصویر " + name)} loading="lazy" onError={() => setImageFailed(true)} /> : <span aria-hidden="true">{tutor.first_name.trim().slice(0, 1) || "م"}</span>}</div>
        <div className="tutors-card-identity"><span className="tutors-card-field">{fieldLabel}</span><h3>{name}</h3>{tutor.specialties && <p>{tutor.specialties}</p>}</div>
      </div>
      {tutor.bio && <p className="tutors-card-bio">{tutor.bio}</p>}
      {highlights.length > 0 && <dl className="tutors-card-facts">{highlights.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>}
      <div className="tutors-card-footer"><Link href={"/tutoring/" + tutor.id}>مشاهده پروفایل مدرس <span aria-hidden="true">←</span></Link><small>اطلاعات بیشتر و نمونه تدریس در پروفایل</small></div>
    </article>
  );
}
type TutorPageResult = { items: PublicPerson[]; total: number; page: number; pages: number };
type TutorDirectoryFilters = { q: string; field: "all" | OlympiadField; page: number };

function tutorDirectoryHref(filters: TutorDirectoryFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.field !== "all") params.set("field", filters.field);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return "/tutoring" + (query ? "?" + query : "");
}

export function TutorDirectory({ initialResult, queryFilters }: {
  initialResult: TutorPageResult | null;
  queryFilters: TutorDirectoryFilters;
}) {
  const tutors = initialResult?.items ?? [];
  const pageCount = Math.max(1, initialResult?.pages ?? 0);
  const hasFilters = Boolean(queryFilters.q || queryFilters.field !== "all");
  return (
    <div className="tutors-directory">
      <div className="tutors-directory-controls">
        <div className="tutors-directory-filters" role="group" aria-label="فیلتر رشته مدرسان">
          {filters.map((item) => <Link
            key={item.value}
            href={tutorDirectoryHref({ ...queryFilters, field: item.value }, 1)}
            className={queryFilters.field === item.value ? "tutors-filter is-active" : "tutors-filter"}
            aria-current={queryFilters.field === item.value ? "page" : undefined}
          ><span>{item.label}</span></Link>)}
        </div>
        <form method="get" action="/tutoring" className="tutors-directory-search-form">
          {queryFilters.field !== "all" ? <input type="hidden" name="field" value={queryFilters.field} /> : null}
          <label className="tutors-search"><span aria-hidden="true">⌕</span><input type="search" name="q" maxLength={100} defaultValue={queryFilters.q} placeholder="جست‌وجوی نام، مبحث یا تخصص..." aria-label="جست‌وجوی مدرسان" /></label>
          <button type="submit" className="tutors-directory-search-submit">جست‌وجو</button>
          {hasFilters ? <Link href="/tutoring" className="tutors-directory-reset">حذف فیلترها</Link> : null}
        </form>
      </div>
      <div className="tutors-directory-meta" aria-live="polite">
        {initialResult ? `${initialResult.total.toLocaleString("fa-IR")} مدرس` : "فهرست مدرسان در دسترس نیست"}
        {queryFilters.field !== "all" ? <span>رشته: {queryFilters.field === "physics" ? "فیزیک" : "کامپیوتر"}</span> : null}
      </div>
      {!initialResult ? (
        <div className="tutors-directory-state" role="alert"><span className="tutors-state-icon">!</span><h3>دریافت فهرست مدرسان ممکن نشد.</h3><p>سرویس اطلاعات مدرسان در دسترس نیست. کمی بعد دوباره تلاش کن.</p></div>
      ) : tutors.length === 0 ? (
        <div className="tutors-directory-state"><span className="tutors-state-icon">⌕</span><h3>{initialResult.total === 0 && !hasFilters ? "پروفایل عمومی مدرسان هنوز منتشر نشده است." : "مدرسی با این مشخصات پیدا نشد."}</h3><p>{initialResult.total === 0 && !hasFilters ? "پس از ثبت و انتشار پروفایل مدرسان در پنل مدیریت، اطلاعات آن‌ها در همین بخش نمایش داده می‌شود." : "فیلتر دیگری را امتحان کن یا عبارت جست‌وجو را تغییر بده."}</p>{hasFilters ? <Link href="/tutoring">نمایش همه مدرسان</Link> : null}</div>
      ) : (
        <>
          <div className="tutors-directory-grid">{tutors.map((tutor) => <TutorCard key={tutor.id} tutor={tutor} />)}</div>
          {pageCount > 1 ? <nav className="tutors-directory-pagination" aria-label="صفحه‌بندی مدرسان">
            {queryFilters.page > 1 ? <Link rel="prev" href={tutorDirectoryHref(queryFilters, queryFilters.page - 1)}>صفحه قبل</Link> : null}
            <span aria-current="page">صفحه {queryFilters.page.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")}</span>
            {queryFilters.page < pageCount ? <Link rel="next" href={tutorDirectoryHref(queryFilters, queryFilters.page + 1)}>صفحه بعد</Link> : null}
          </nav> : null}
        </>
      )}
    </div>
  );
}
