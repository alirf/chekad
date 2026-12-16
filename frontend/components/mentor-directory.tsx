"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchPublicPeople, type MentorTrack, type PublicPerson } from "../lib/api";

type TrackFilter = "all" | MentorTrack;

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

function normalizeSearch(value: string) {
  return value
    .toLocaleLowerCase("fa")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ")
    .trim();
}

function trackLabel(track?: MentorTrack | null) {
  return track ? trackLabels[track] : "زمینه مشاوره ثبت نشده";
}

function MentorCard({ person }: { person: PublicPerson }) {
  const [imageFailed, setImageFailed] = useState(false);
  const name = (person.first_name + " " + person.last_name).trim();
  const fieldLabel = person.field === "physics" ? "فیزیک" : "کامپیوتر";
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
              alt={"تصویر " + name}
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <span aria-hidden="true">{person.first_name.trim().slice(0, 1) || "م"}</span>
          )}
        </div>
        <div className="mentor-directory-identity">
          <span className="mentor-directory-track">{trackLabel(person.mentor_track)}</span>
          <h3>{name}</h3>
          {person.mentor_track !== "entrance_exam" && (
            <span className="mentor-directory-field">حوزه علمی: {fieldLabel}</span>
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
        <Link href="/mentorship/apply" aria-label={"ثبت درخواست مشاوره در زمینه " + trackLabel(person.mentor_track)}>
          شروع درخواست <span aria-hidden="true">←</span>
        </Link>
        <small>پس از بررسی درخواست، گزینه‌های متناسب معرفی می‌شوند.</small>
      </div>
    </article>
  );
}

export function MentorDirectory() {
  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<TrackFilter>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<{ message: string; status?: number } | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    fetchPublicPeople("mentors")
      .then((result) => {
        if (active) {
          setPeople(result);
          setFailure(null);
          setFailed(false);
        }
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
  }, [retry]);

  const counts = useMemo(() => ({
    all: people.length,
    entrance_exam: people.filter((person) => person.mentor_track === "entrance_exam").length,
    physics_olympiad: people.filter((person) => person.mentor_track === "physics_olympiad").length,
    computer_olympiad: people.filter((person) => person.mentor_track === "computer_olympiad").length,
  }), [people]);

  const visiblePeople = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);
    return people.filter((person) => {
      if (selectedTrack !== "all" && person.mentor_track !== selectedTrack) return false;
      if (!normalizedQuery) return true;
      const searchable = normalizeSearch([
        person.first_name,
        person.last_name,
        person.bio,
        person.specialties,
        person.experience,
        person.achievements,
        person.medals,
        person.education,
        person.mentor_track ? trackLabels[person.mentor_track] : "",
        person.field === "physics" ? "فیزیک" : "کامپیوتر",
      ].filter(Boolean).join(" "));
      return searchable.includes(normalizedQuery);
    });
  }, [people, query, selectedTrack]);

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
              onClick={() => setSelectedTrack(filter.value)}
            >
              <span>{filter.label}</span>
              <b>{counts[filter.value].toLocaleString("fa-IR")}</b>
            </button>
          ))}
        </div>
        <label className="mentor-directory-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی نام، تخصص یا سابقه..."
            aria-label="جست‌وجوی مشاوران"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="پاک کردن جست‌وجو">×</button>
          )}
        </label>
      </div>

      <div className="mentor-directory-results" aria-live="polite">
        <span>{loading ? "در حال دریافت فهرست مشاوران..." : visiblePeople.length.toLocaleString("fa-IR") + " مشاور"}</span>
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
      ) : visiblePeople.length === 0 ? (
        <div className="mentor-directory-empty">
          <span className="mentor-directory-empty-icon">⌕</span>
          <h3>{people.length === 0 ? "هنوز پروفایل مشاوری برای نمایش منتشر نشده است." : "مشاوری با این مشخصات پیدا نشد."}</h3>
          <p>
            {people.length === 0
              ? "پس از ثبت و انتشار پروفایل مشاوران در پنل مدیریت، اطلاعات آن‌ها در همین بخش نمایش داده می‌شود."
              : "فیلتر دیگری را امتحان کن یا جست‌وجویت را کوتاه‌تر بنویس."}
          </p>
          {people.length > 0 && (
            <button type="button" onClick={() => { setSelectedTrack("all"); setQuery(""); }}>حذف فیلترها</button>
          )}
        </div>
      ) : (
        <div className="mentor-directory-grid">
          {visiblePeople.map((person) => <MentorCard key={person.id} person={person} />)}
        </div>
      )}
    </div>
  );
}
