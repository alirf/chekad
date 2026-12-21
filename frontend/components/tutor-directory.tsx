"use client";

import Link from "next/link";
import { useState } from "react";
import type { OlympiadField, PublicPerson } from "../lib/api";

type FieldFilter = "all" | OlympiadField;
const filters: Array<{ value: FieldFilter; label: string; icon: string }> = [
  { value: "all", label: "همه مدرسان", icon: "people" },
  { value: "physics", label: "المپیاد فیزیک", icon: "physics" },
  { value: "computer", label: "المپیاد کامپیوتر", icon: "computer" },
];

function FilterIcon({ name }: { name: string }) {
  if (name === "physics") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><ellipse cx="12" cy="12" rx="9" ry="3.8" stroke="currentColor" strokeWidth="1.7"/><ellipse cx="12" cy="12" rx="9" ry="3.8" stroke="currentColor" strokeWidth="1.7" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" stroke="currentColor" strokeWidth="1.7" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/></svg>;
  }
  if (name === "computer") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  }
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.7"/><path d="M3.5 19c.5-3 2.4-4.7 5.5-4.7s5 1.7 5.5 4.7M16 5.5a2.8 2.8 0 0 1 0 5.5M17 14.5c2.1.5 3.3 2 3.6 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>;
}

function TutorCard({ tutor }: { tutor: PublicPerson }) {
  const [imageFailed, setImageFailed] = useState(false);
  const name = (tutor.first_name + " " + tutor.last_name).trim();
  const fieldLabel = tutor.field === "physics" ? "مدرس المپیاد فیزیک" : tutor.field === "computer" ? "مدرس المپیاد کامپیوتر" : "مدرس چکاد";
  const details = [
    tutor.experience ? { label: "سابقه", value: tutor.experience, icon: "◷" } : null,
    tutor.medals ? { label: "مدال‌ها", value: tutor.medals, icon: "★" } : null,
    tutor.education ? { label: "تحصیلات", value: tutor.education, icon: "⌂" } : null,
  ].filter((item): item is { label: string; value: string; icon: string } => Boolean(item));
  const description = tutor.bio || tutor.teaching_method || tutor.achievements || "";
  const topics = tutor.teaching_topics || "";

  return (
    <article className="tutors-card">
      <div className="tutors-card-topline">
        <span className="tutors-card-published"><i aria-hidden="true">✓</i> پروفایل عمومی</span>
        {tutor.medals ? <span className="tutors-card-medal" title={tutor.medals}><i aria-hidden="true">★</i> سوابق مدالی</span> : null}
      </div>

      <div className="tutors-card-head">
        <div className="tutors-card-avatar">
          {tutor.image_url && !imageFailed
            ? <img src={tutor.image_url} alt={tutor.image_alt?.trim() || ("تصویر " + name)} loading="lazy" onError={() => setImageFailed(true)} />
            : <span aria-hidden="true">{tutor.first_name.trim().slice(0, 1) || "م"}</span>}
        </div>
        <div className="tutors-card-identity">
          <h3>{name}</h3>
          <p className="tutors-card-field">{fieldLabel}</p>
          {tutor.specialties ? <p className="tutors-card-specialty">{tutor.specialties}</p> : null}
        </div>
      </div>

      {description ? <p className="tutors-card-bio">{description}</p> : null}
      {topics ? <div className="tutors-card-topic"><span aria-hidden="true">✦</span>{topics}</div> : null}

      {details.length > 0 ? (
        <dl className="tutors-card-facts">
          {details.map((item) => <div key={item.label}>
            <dt><i aria-hidden="true">{item.icon}</i>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>)}
        </dl>
      ) : null}

      <div className="tutors-card-footer">
        <Link href={"/tutoring/" + tutor.id} className="tutors-card-profile-link">مشاهده پروفایل <span aria-hidden="true">←</span></Link>
        <Link href="#tutor-request" className="tutors-card-request-link">درخواست کلاس <span aria-hidden="true">↗</span></Link>
      </div>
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
      <div className="tutors-directory-toolbar">
        <div className="tutors-directory-filters" role="group" aria-label="فیلتر رشته مدرسان">
          {filters.map((item) => <Link
            key={item.value}
            href={tutorDirectoryHref({ ...queryFilters, field: item.value }, 1)}
            className={queryFilters.field === item.value ? "tutors-filter is-active" : "tutors-filter"}
            aria-current={queryFilters.field === item.value ? "page" : undefined}
          ><FilterIcon name={item.icon}/><span>{item.label}</span></Link>)}
        </div>

        <form method="get" action="/tutoring" className="tutors-directory-search-form">
          {queryFilters.field !== "all" ? <input type="hidden" name="field" value={queryFilters.field} /> : null}
          <label className="tutors-search">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8"/><path d="m16 16 5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
            <input type="search" name="q" maxLength={100} defaultValue={queryFilters.q} placeholder="جست‌وجوی نام مدرس، درس یا تخصص..." aria-label="جست‌وجوی مدرسان" />
          </label>
          <button type="submit" className="tutors-directory-search-submit"><span>جست‌وجو</span><i aria-hidden="true">⌕</i></button>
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
