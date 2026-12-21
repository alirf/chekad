"use client";

import Link from "next/link";
import { useState } from "react";
import type { MentorSearchResult, MentorTrack, PublicPerson } from "../lib/api";

type TrackFilter = "all" | MentorTrack;
type MentorFacets = Record<TrackFilter, number>;

const trackLabels: Record<MentorTrack, string> = {
  entrance_exam: "مشاوره کنکور",
  physics_olympiad: "المپیاد فیزیک",
  computer_olympiad: "المپیاد کامپیوتر",
};
const filters: Array<{ value: TrackFilter; label: string }> = [
  { value: "all", label: "همه مشاوران" },
  { value: "entrance_exam", label: "مشاوره کنکور" },
  { value: "physics_olympiad", label: "المپیاد فیزیک" },
  { value: "computer_olympiad", label: "المپیاد کامپیوتر" },
];
function MentorFilterIcon({ value }: { value: TrackFilter }) {
  if (value === "all") {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="12" cy="10" r="4" />
        <path d="M4.5 25v-2.2a7.5 7.5 0 0 1 15 0V25H4.5Z" />
        <path d="M21 6.7a4 4 0 0 1 0 7.6M23 18a6.4 6.4 0 0 1 4.5 6.1V25h-5" />
      </svg>
    );
  }
  if (value === "entrance_exam") {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="m2.8 12.2 13.2-7 13.2 7L16 19.3 2.8 12.2Z" />
        <path d="M8 15.1v6.2c4.9 3.8 11.1 3.8 16 0v-6.2M29.2 12.2v8" />
        <circle cx="29.2" cy="22" r="1.5" />
      </svg>
    );
  }
  if (value === "physics_olympiad") {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="16" rx="12" ry="5.2" />
        <ellipse cx="16" cy="16" rx="12" ry="5.2" transform="rotate(60 16 16)" />
        <ellipse cx="16" cy="16" rx="12" ry="5.2" transform="rotate(120 16 16)" />
        <circle cx="16" cy="16" r="2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="m11 7-8 9 8 9M21 7l8 9-8 9M18 5l-4 22" />
    </svg>
  );
}

const EMPTY_FACETS: MentorFacets = {
  all: 0,
  entrance_exam: 0,
  physics_olympiad: 0,
  computer_olympiad: 0,
};

function personTracks(person: PublicPerson): MentorTrack[] {
  if (person.mentor_tracks?.length) return person.mentor_tracks;
  return person.mentor_track ? [person.mentor_track] : [];
}

function MentorCard({ person }: { person: PublicPerson }) {
  const [imageFailed, setImageFailed] = useState(false);
  const name = (person.first_name + " " + person.last_name).trim();
  const tracks = personTracks(person);
  const highlights = [
    person.education ? { label: "تحصیلات", value: person.education } : null,
    person.experience ? { label: "تجربه", value: person.experience } : null,
    person.medals || person.achievements
      ? { label: "افتخارات", value: person.medals || person.achievements || "" }
      : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));

  return (
    <article className="mentor-directory-card">
      <div className="mentor-directory-card-head">
        <div className="mentor-directory-avatar">
          {person.image_url && !imageFailed ? (
            <img
              src={person.image_url}
              alt={person.image_alt?.trim() || ("تصویر " + name)}
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <span aria-hidden="true">{person.first_name.trim().slice(0, 1) || "م"}</span>
          )}
        </div>
        <div className="mentor-directory-identity">
          <div className="mentor-directory-card-badges">
            {tracks.length > 0 ? (
              <span className="mentor-directory-status"><i aria-hidden="true">✓</i> زمینه مشاوره ثبت شده</span>
            ) : (
              <span className="mentor-directory-status is-muted">زمینه مشاوره ثبت نشده</span>
            )}
            {person.credentials_verified ? (
              <span className="mentor-directory-verified"><i aria-hidden="true">✓</i> اطلاعات تأییدشده</span>
            ) : null}
          </div>
          <h3>{name}</h3>
          {person.field && (
            <span className="mentor-directory-field">
              <i aria-hidden="true">{person.field === "physics" ? "⚛" : "</>"}</i>
              حوزه علمی: {person.field === "physics" ? "فیزیک" : "کامپیوتر"}
            </span>
          )}
        </div>
      </div>
      {tracks.length > 0 && (
        <div className="mentor-directory-track-list" role="group" aria-label="زمینه‌های مشاوره">
          {tracks.map((track) => (
            <span className="mentor-directory-track" key={track}>{trackLabels[track]}</span>
          ))}
        </div>
      )}
      {person.bio && <p className="mentor-directory-bio">{person.bio}</p>}

      {person.specialties && (
        <div className="mentor-directory-specialties">
          <span>زمینه‌های تخصصی</span>
          <p>{person.specialties}</p>
        </div>
      )}
      {highlights.length > 0 && (
        <dl className="mentor-directory-facts">
          {highlights.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mentor-directory-card-footer">
        <Link
          href={"/mentorship/" + person.id}
          aria-label={"مشاهده پروفایل " + name}
        >
          مشاهده پروفایل <span aria-hidden="true">←</span>
        </Link>
        <Link
          href="/mentorship/apply"
          aria-label={"ثبت درخواست مشاوره برای " + name}
          className="mentor-directory-apply-link"
        >
          شروع درخواست
        </Link>
        <small>پس از بررسی درخواست، گزینه‌های متناسب معرفی می‌شوند.</small>
      </div>
    </article>
  );
}

type MentorDirectoryFilters = { q: string; mentorTrack: TrackFilter; page: number };

function mentorDirectoryHref(filters: MentorDirectoryFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.mentorTrack !== "all") params.set("mentor_track", filters.mentorTrack);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return "/mentorship" + (query ? "?" + query : "");
}

export function MentorDirectory({
  initialResult,
  queryFilters,
}: {
  initialResult: MentorSearchResult | null;
  queryFilters: MentorDirectoryFilters;
}) {
  const people = initialResult?.items ?? [];
  const facets = initialResult?.facets ?? EMPTY_FACETS;
  const total = initialResult?.total ?? 0;
  const page = queryFilters.page;
  const pageCount = Math.max(1, initialResult?.pages ?? 0);
  const hasFilters = Boolean(queryFilters.q || queryFilters.mentorTrack !== "all");

  return (
    <div className="mentor-directory">
      <div className="mentor-directory-controls">
        <div className="mentor-directory-filters" role="group" aria-label="فیلتر زمینه مشاوره">
          {filters.map((filter) => {
            const href = mentorDirectoryHref({ ...queryFilters, mentorTrack: filter.value }, 1);
            return (
              <Link
                href={href}
                key={filter.value}
                className={queryFilters.mentorTrack === filter.value ? "mentor-filter is-active" : "mentor-filter"}
                aria-current={queryFilters.mentorTrack === filter.value ? "page" : undefined}
              >
                <span>{filter.label}</span>
                <i className="mentor-filter-icon"><MentorFilterIcon value={filter.value} /></i>
              </Link>
            );
          })}
        </div>
        <form method="get" action="/mentorship" className="mentor-directory-search-form">
          {queryFilters.mentorTrack !== "all" ? <input type="hidden" name="mentor_track" value={queryFilters.mentorTrack} /> : null}
          <label className="mentor-directory-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" name="q" maxLength={100} defaultValue={queryFilters.q} placeholder="جست‌وجوی نام، تخصص یا سابقه..." aria-label="جست‌وجوی مشاوران" />
          </label>
          <button type="submit" className="mentor-directory-search-submit"><span>جست‌وجو</span><i aria-hidden="true">⌕</i></button>
          {hasFilters ? <Link href="/mentorship" className="mentor-directory-reset">حذف فیلترها</Link> : null}
        </form>
      </div>
      <div className="mentor-directory-results" aria-live="polite">
        <span>{initialResult ? `${total.toLocaleString("fa-IR")} مشاور` : "فهرست مشاوران در دسترس نیست"}</span>
        {queryFilters.mentorTrack !== "all" ? <span>زمینه انتخاب‌شده: {trackLabels[queryFilters.mentorTrack]}</span> : null}
      </div>
      {!initialResult ? (
        <div className="mentor-directory-empty" role="alert"><span className="mentor-directory-empty-icon">!</span><h3>دریافت فهرست مشاوران ممکن نشد.</h3><p>سرویس اطلاعات مشاوران در دسترس نیست. کمی بعد دوباره تلاش کن.</p></div>
      ) : people.length === 0 ? (
        <div className="mentor-directory-empty">
          <span className="mentor-directory-empty-icon">⌕</span>
          <h3>{facets.all === 0 ? "هنوز پروفایل مشاوری برای نمایش منتشر نشده است." : "مشاوری با این مشخصات پیدا نشد."}</h3>
          <p>{facets.all === 0 ? "پس از ثبت و انتشار پروفایل مشاوران در پنل مدیریت، اطلاعات آن‌ها در همین بخش نمایش داده می‌شود." : "فیلتر دیگری را امتحان کن یا جست‌وجویت را کوتاه‌تر بنویس."}</p>
          {hasFilters ? <Link href="/mentorship">نمایش همه مشاوران</Link> : null}
        </div>
      ) : (
        <>
          <div className="mentor-directory-grid">
            {people.map((person) => <MentorCard key={person.id} person={person} />)}
          </div>
          {pageCount > 1 ? (
            <nav className="mentor-directory-pagination" aria-label="صفحه‌بندی مشاوران">
              {page > 1 ? <Link rel="prev" href={mentorDirectoryHref(queryFilters, page - 1)}>صفحه قبل</Link> : null}
              <span aria-current="page">صفحه {page.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")}</span>
              {page < pageCount ? <Link rel="next" href={mentorDirectoryHref(queryFilters, page + 1)}>صفحه بعد</Link> : null}
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
