"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fetchPublicPeople, type MentorTrack, type OlympiadField, type PeopleKind, type PublicPerson } from "../lib/api";
import { ResponsiveMediaImage } from "./responsive-media-image";

type HomePeopleFilter = "all" | "olympiad" | MentorTrack | OlympiadField;
type LoadState = "loading" | "ready" | "failed";

const mentorTrackLabels: Record<MentorTrack, string> = {
  entrance_exam: "کنکور",
  physics_olympiad: "المپیاد فیزیک",
  computer_olympiad: "المپیاد کامپیوتر",
};

const tutorFieldLabels: Record<OlympiadField, string> = {
  physics: "فیزیک",
  computer: "کامپیوتر",
};

const mentorFilters: Array<{ value: HomePeopleFilter; label: string }> = [
  { value: "all", label: "همه" },
  { value: "entrance_exam", label: "کنکور" },
  { value: "olympiad", label: "المپیاد" },
];

const tutorFilters: Array<{ value: HomePeopleFilter; label: string }> = [
  { value: "all", label: "همه" },
  { value: "physics", label: "فیزیک" },
  { value: "computer", label: "کامپیوتر" },
];

function personTracks(person: PublicPerson): MentorTrack[] {
  if (person.mentor_tracks?.length) return person.mentor_tracks;
  return person.mentor_track ? [person.mentor_track] : [];
}

function matchesFilter(person: PublicPerson, kind: PeopleKind, filter: HomePeopleFilter): boolean {
  if (filter === "all") return true;
  if (kind === "tutors") {
    if (filter !== "physics" && filter !== "computer") return false;
    return person.field === filter;
  }
  const tracks = personTracks(person);
  if (filter === "olympiad") return tracks.some((track) => track === "physics_olympiad" || track === "computer_olympiad");
  return filter === "entrance_exam" && tracks.includes("entrance_exam");
}

function personDescription(person: PublicPerson, kind: PeopleKind): string {
  if (kind === "tutors") {
    return person.bio || person.teaching_topics || person.specialties || person.teaching_method || "اطلاعات تکمیلی این مدرس در پروفایل او قرار دارد.";
  }
  return person.bio || person.specialties || person.experience || "برای آشنایی بیشتر با سوابق و زمینه فعالیت این مشاور، پروفایل او را ببینید.";
}

function HomePersonCard({ person, kind }: { person: PublicPerson; kind: PeopleKind }) {
  const name = (person.first_name + " " + person.last_name).trim();
  const tracks = personTracks(person);
  const tags = kind === "mentors"
    ? tracks.slice(0, 2).map((track) => mentorTrackLabels[track])
    : person.field ? [tutorFieldLabels[person.field]] : [];
  const profileHref = (kind === "mentors" ? "/mentorship/" : "/tutoring/") + person.id;
  const requestHref = kind === "mentors" ? "/mentorship/apply" : "/tutoring#tutor-request";
  const roleLabel = kind === "tutors"
    ? "معلم خصوصی"
    : tracks.includes("entrance_exam")
      ? "مشاور کنکور"
      : tracks.length > 0
        ? "منتور المپیاد"
        : "مشاور تحصیلی";
  const profileHighlight = person.experience || person.medals || person.education;

  return (
    <article className="home-people-card">
      <div className="home-people-card-head">
        <div className="home-people-avatar">
          {person.image_url ? (
            <ResponsiveMediaImage
              src={person.image_url}
              media={person.media_assets}
              alt={person.image_alt?.trim() || "تصویر " + name}
              fallbackAlt={"تصویر " + name}
              width={112}
              height={112}
              sizes="(max-width: 680px) 76px, 88px"
              className="home-people-avatar-image"
              loading="lazy"
            />
          ) : (
            <span aria-hidden="true">{person.first_name.trim().slice(0, 1) || "چ"}</span>
          )}
        </div>
        <div className="home-people-card-identity">
          <h3>{name}</h3>
          <span className="home-people-role">{roleLabel}</span>
          <div className="home-people-tags" aria-label="زمینه فعالیت">
            {tags.length ? tags.map((tag) => <span key={tag}>{tag}</span>) : <span>زمینه فعالیت</span>}
          </div>
        </div>
      </div>

      <p className="home-people-card-description">{personDescription(person, kind)}</p>

      <div className="home-people-card-meta">
        {person.credentials_verified === true ? (
          <span className="home-people-verified"><i aria-hidden="true">✓</i> مدارک تأییدشده</span>
        ) : (
          <span className="home-people-public"><i aria-hidden="true">•</i> پروفایل عمومی</span>
        )}
        {profileHighlight ? <span className="home-people-experience">{profileHighlight}</span> : null}
      </div>

      <div className="home-people-card-actions">
        <Link href={profileHref} className="home-people-profile-link">مشاهده پروفایل <span aria-hidden="true">←</span></Link>
        <Link href={requestHref} className="home-people-request-link">{kind === "mentors" ? "درخواست همراهی" : "درخواست کلاس"}</Link>
      </div>
    </article>
  );
}

export function HomePeopleShowcase() {
  const [activeKind, setActiveKind] = useState<PeopleKind>("mentors");
  const [activeFilter, setActiveFilter] = useState<HomePeopleFilter>("all");
  const [mentors, setMentors] = useState<PublicPerson[]>([]);
  const [tutors, setTutors] = useState<PublicPerson[]>([]);
  const [mentorState, setMentorState] = useState<LoadState>("loading");
  const [tutorState, setTutorState] = useState<LoadState>("loading");
  const [nearViewport, setNearViewport] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = containerRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "420px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!nearViewport) return;
    let active = true;

    fetchPublicPeople("mentors")
      .then((result) => {
        if (active) {
          setMentors(result);
          setMentorState("ready");
        }
      })
      .catch(() => {
        if (active) setMentorState("failed");
      });

    fetchPublicPeople("tutors")
      .then((result) => {
        if (active) {
          setTutors(result);
          setTutorState("ready");
        }
      })
      .catch(() => {
        if (active) setTutorState("failed");
      });

    return () => {
      active = false;
    };
  }, [nearViewport]);

  const activePeople = activeKind === "mentors" ? mentors : tutors;
  const activeState = activeKind === "mentors" ? mentorState : tutorState;
  const filters = activeKind === "mentors" ? mentorFilters : tutorFilters;
  const filteredPeople = activePeople.filter((person) => matchesFilter(person, activeKind, activeFilter));
  const visiblePeople = filteredPeople.slice(0, 4);
  const directoryHref = activeKind === "mentors" ? "/mentorship" : "/tutoring";

  function changeKind(kind: PeopleKind) {
    setActiveKind(kind);
    setActiveFilter("all");
  }

  return (
    <div className="home-people-layout" ref={containerRef}>
      <aside className="home-people-intro-panel">
        <span className="home-people-kicker">PEOPLE &amp; EXPERIENCE</span>
        <h2 id="home-people-title">آدم‌های باتجربه،<br /><span>کنار مسیر تو.</span></h2>
        <p>از برنامه‌ریزی و مشاوره کنکور تا آموزش خصوصی و مسیر المپیاد؛ همراهی با افراد متخصص، متناسب با هدف و نیاز تو.</p>
        <div className="home-people-update-note">
          <span className="home-people-update-icon" aria-hidden="true">◎</span>
          <p>این فهرست به‌صورت خودکار از پروفایل‌های عمومی منتشرشده در سامانه چکاد به‌روزرسانی می‌شود.</p>
        </div>
        <Link href={directoryHref} className="home-people-all-link">مشاهده همه {activeKind === "mentors" ? "مشاوران" : "مدرسان"} <span aria-hidden="true">←</span></Link>
      </aside>

      <div className="home-people-directory">
        <div className="home-people-toolbar">
          <div className="home-people-tabs" role="tablist" aria-label="انتخاب نوع همراه">
            <button
              type="button"
              role="tab"
              id="home-people-mentors-tab"
              aria-selected={activeKind === "mentors"}
              aria-controls="home-people-results"
              className={activeKind === "mentors" ? "is-active" : ""}
              onClick={() => changeKind("mentors")}
            >
              مشاور تحصیلی
            </button>
            <button
              type="button"
              role="tab"
              id="home-people-tutors-tab"
              aria-selected={activeKind === "tutors"}
              aria-controls="home-people-results"
              className={activeKind === "tutors" ? "is-active" : ""}
              onClick={() => changeKind("tutors")}
            >
              معلم خصوصی
            </button>
          </div>

          <div className="home-people-filter-bar" role="group" aria-label="فیلتر زمینه فعالیت">
            <span className="home-people-filter-label">زمینه:</span>
            {filters.map((filter) => (
              <button
                type="button"
                key={filter.value}
                aria-pressed={activeFilter === filter.value}
                className={activeFilter === filter.value ? "is-active" : ""}
                onClick={() => setActiveFilter(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className="home-people-results"
          id="home-people-results"
          role="tabpanel"
          aria-labelledby={activeKind === "mentors" ? "home-people-mentors-tab" : "home-people-tutors-tab"}
          aria-live="polite"
          aria-busy={activeState === "loading"}
        >
          {!nearViewport || activeState === "loading" ? (
            <div className="home-people-grid" aria-label="در حال دریافت فهرست افراد">
              {[1, 2, 3, 4].map((item) => <div className="home-people-skeleton" key={item}><span /><i /><i /><i /></div>)}
            </div>
          ) : activeState === "failed" ? (
            <div className="home-people-empty" role="alert">
              <span aria-hidden="true">!</span>
              <h3>دریافت فهرست افراد ممکن نشد.</h3>
              <p>سرویس اطلاعات افراد در دسترس نیست. کمی بعد دوباره تلاش کن.</p>
            </div>
          ) : visiblePeople.length === 0 ? (
            <div className="home-people-empty">
              <span aria-hidden="true">⌕</span>
              <h3>{filteredPeople.length === 0 ? "هنوز پروفایل عمومی برای این دسته منتشر نشده است." : "فردی با این مشخصات پیدا نشد."}</h3>
              <p>پس از تأیید و انتشار پروفایل افراد در پنل مدیریت، اطلاعات آن‌ها در همین بخش نمایش داده می‌شود.</p>
              <Link href={directoryHref}>مشاهده فهرست کامل <span aria-hidden="true">←</span></Link>
            </div>
          ) : (
            <div className="home-people-grid">
              {visiblePeople.map((person) => <HomePersonCard key={activeKind + "-" + person.id} person={person} kind={activeKind} />)}
            </div>
          )}
        </div>

        {activeState === "ready" && filteredPeople.length > 4 ? (
          <div className="home-people-more">
            <span>{filteredPeople.length.toLocaleString("fa-IR")} پروفایل قابل نمایش</span>
            <Link href={directoryHref}>مشاهده همه افراد <span aria-hidden="true">←</span></Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
