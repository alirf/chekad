"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, searchPublicMentors, type MentorSearchResult, type MentorTrack, type PublicPerson } from "../lib/api";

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
const PAGE_SIZE = 12;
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
          <div className="mentor-directory-track-list" aria-label="زمینه‌های مشاوره">
            {tracks.length > 0 ? tracks.map((track) => (
              <span className="mentor-directory-track" key={track}>{trackLabels[track]}</span>
            )) : <span className="mentor-directory-track">زمینه مشاوره ثبت نشده</span>}
          </div>
          <h3>{name}</h3>
          {person.field && (
            <span className="mentor-directory-field">
              حوزه علمی: {person.field === "physics" ? "فیزیک" : "کامپیوتر"}
            </span>
          )}
        </div>
      </div>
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

export function MentorDirectory({ initialResult = null }: { initialResult?: MentorSearchResult | null } = {}) {
  const skipInitialFetch = useRef(initialResult !== null);
  const [people, setPeople] = useState<PublicPerson[]>(initialResult?.items ?? []);
  const [selectedTrack, setSelectedTrack] = useState<TrackFilter>("all");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [facets, setFacets] = useState<MentorFacets>(initialResult?.facets ?? EMPTY_FACETS);
  const [total, setTotal] = useState(initialResult?.total ?? 0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(initialResult === null);
  const [failed, setFailed] = useState(initialResult === null);
  const [failure, setFailure] = useState<{ message: string; status?: number } | null>(
    initialResult === null ? { message: "دریافت اولیه فهرست مشاوران از سرویس اطلاعات ممکن نشد." } : null,
  );
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    let active = true;
    setLoading(true);
    setFailed(false);
    setFailure(null);
    searchPublicMentors({
      track: selectedTrack === "all" ? undefined : selectedTrack,
      query: debouncedQuery,
      offset: page * PAGE_SIZE,
      limit: PAGE_SIZE,
    })
      .then((result) => {
        if (!active) return;
        setPeople(result.items);
        setTotal(result.total);
        setFacets(result.facets);
        setFailure(null);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setFailed(true);
        setFailure(
          error instanceof ApiError
            ? { message: error.message, status: error.status }
            : { message: "خطای پیش‌بینی‌نشده هنگام دریافت فهرست مشاوران رخ داد." },
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTrack, debouncedQuery, page, retry]);

  const pageCount = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total]);

  function selectTrack(track: TrackFilter) {
    if (selectedTrack !== track) setLoading(true);
    setSelectedTrack(track);
    setPage(0);
  }

  function updateSearch(value: string) {
    if (value.trim() !== debouncedQuery) setLoading(true);
    setQuery(value);
    setPage(0);
  }

  return (
    <div className="mentor-directory">
      <div className="mentor-directory-controls">
        <div className="mentor-directory-filters" role="group" aria-label="فیلتر زمینه مشاوره">
          {filters.map((filter) => (
            <button
              type="button"
              key={filter.value}
              className={selectedTrack === filter.value ? "mentor-filter is-active" : "mentor-filter"}
              aria-pressed={selectedTrack === filter.value}
              onClick={() => selectTrack(filter.value)}
            >
              <span>{filter.label}</span>
              <b>{(facets[filter.value] ?? 0).toLocaleString("fa-IR")}</b>
            </button>
          ))}
        </div>
        <label className="mentor-directory-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => updateSearch(event.target.value)}
            placeholder="جست‌وجوی نام، تخصص یا سابقه..."
            aria-label="جست‌وجوی مشاوران"
          />
          {query && (
            <button type="button" onClick={() => updateSearch("")} aria-label="پاک کردن جست‌وجو">×</button>
          )}
        </label>
      </div>
      <div className="mentor-directory-results" aria-live="polite">
        <span>{loading ? "در حال دریافت فهرست مشاوران..." : `${total.toLocaleString("fa-IR")} مشاور`}</span>
        {!loading && !failed && selectedTrack !== "all" && (
          <span>زمینه انتخاب‌شده: {trackLabels[selectedTrack]}</span>
        )}
      </div>
      {loading ? (
        <div className="mentor-directory-grid" aria-label="در حال بارگذاری مشاوران">
          {[1, 2, 3].map((item) => (
            <div className="mentor-directory-skeleton" key={item}>
              <i /><b /><span /><span /><span />
            </div>
          ))}
        </div>
      ) : failed ? (
        <div className="mentor-directory-empty" role="alert">
          <span className="mentor-directory-empty-icon">!</span>
          <h3>دریافت فهرست مشاوران ممکن نشد.</h3>
          <p>{failure?.message ?? "ارتباط با سرویس اطلاعات مشاوران برقرار نشد. وضعیت سرویس را بررسی کن و دوباره تلاش کن."}</p>
          {failure?.status && <small>کد پاسخ درگاه: HTTP {failure.status}</small>}
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setFailed(false);
              setFailure(null);
              setRetry((value) => value + 1);
            }}
          >
            تلاش دوباره
          </button>
        </div>
      ) : people.length === 0 ? (
        <div className="mentor-directory-empty">
          <span className="mentor-directory-empty-icon">⌕</span>
          <h3>{facets.all === 0 ? "هنوز پروفایل مشاوری برای نمایش منتشر نشده است." : "مشاوری با این مشخصات پیدا نشد."}</h3>
          <p>
            {facets.all === 0
              ? "پس از ثبت و انتشار پروفایل مشاوران در پنل مدیریت، اطلاعات آن‌ها در همین بخش نمایش داده می‌شود."
              : "فیلتر دیگری را امتحان کن یا جست‌وجویت را کوتاه‌تر بنویس."}
          </p>
          {(query || selectedTrack !== "all") && (
            <button type="button" onClick={() => { updateSearch(""); selectTrack("all"); }}>حذف فیلترها</button>
          )}
        </div>
      ) : (
        <>
          <div className="mentor-directory-grid">
            {people.map((person) => <MentorCard key={person.id} person={person} />)}
          </div>
          {pageCount > 1 && (
            <nav className="mentor-directory-pagination" aria-label="صفحه‌بندی مشاوران">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => { setLoading(true); setPage((value) => Math.max(0, value - 1)); }}
              >
                صفحه قبل
              </button>
              <span>صفحه { (page + 1).toLocaleString("fa-IR") } از { pageCount.toLocaleString("fa-IR") }</span>
              <button
                type="button"
                disabled={page + 1 >= pageCount}
                onClick={() => { setLoading(true); setPage((value) => Math.min(pageCount - 1, value + 1)); }}
              >
                صفحه بعد
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
