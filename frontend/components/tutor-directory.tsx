"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, fetchPublicPeople, type OlympiadField, type PublicPerson } from "../lib/api";

type FieldFilter = "all" | OlympiadField;
const filters: Array<{ value: FieldFilter; label: string }> = [
  { value: "all", label: "همه مدرسان" },
  { value: "physics", label: "المپیاد فیزیک" },
  { value: "computer", label: "المپیاد کامپیوتر" },
];
function normalize(value: string) {
  return value.toLocaleLowerCase("fa").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ");
}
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
export function TutorDirectory({ initialTutors = null }: { initialTutors?: PublicPerson[] | null } = {}) {
  const skipInitialFetch = useRef(initialTutors !== null);
  const [tutors, setTutors] = useState<PublicPerson[]>(initialTutors ?? []);
  const [filter, setFilter] = useState<FieldFilter>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(initialTutors === null);
  const [failed, setFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    let active = true;
    setLoading(true);
    setFailed(false);
    fetchPublicPeople("tutors").then((result) => { if (active) setTutors(result); })
      .catch((error: unknown) => {
        if (!active) return;
        setFailed(true);
        setErrorMessage(error instanceof ApiError ? error.message : "ارتباط با فهرست مدرسان برقرار نشد. دوباره تلاش کن.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);
  const counts = useMemo(() => ({
    all: tutors.length,
    physics: tutors.filter((item) => item.field === "physics").length,
    computer: tutors.filter((item) => item.field === "computer").length,
  }), [tutors]);
  const visibleTutors = useMemo(() => {
    const term = normalize(query.trim());
    return tutors.filter((tutor) => {
      if (filter !== "all" && tutor.field !== filter) return false;
      if (!term) return true;
      const searchable = normalize([
        tutor.first_name, tutor.last_name, tutor.bio || "", tutor.specialties || "",
        tutor.experience || "", tutor.education || "", tutor.medals || "",
        tutor.teaching_method || "", tutor.teaching_topics || "",
      ].join(" "));
      return searchable.includes(term);
    });
  }, [tutors, filter, query]);
  return (
    <div className="tutors-directory">
      <div className="tutors-directory-controls">
        <div className="tutors-directory-filters" role="group" aria-label="فیلتر رشته مدرسان">
          {filters.map((item) => <button type="button" key={item.value} onClick={() => setFilter(item.value)} className={filter === item.value ? "tutors-filter is-active" : "tutors-filter"} aria-pressed={filter === item.value}><span>{item.label}</span><b>{counts[item.value].toLocaleString("fa-IR")}</b></button>)}
        </div>
        <label className="tutors-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجوی نام، مبحث یا تخصص..." aria-label="جست‌وجوی مدرسان" />{query && <button type="button" onClick={() => setQuery("")} aria-label="پاک کردن جست‌وجو">×</button>}</label>
      </div>
      <div className="tutors-directory-meta" aria-live="polite">{loading ? "در حال دریافت فهرست مدرسان..." : failed ? "فهرست مدرسان دریافت نشد" : String(visibleTutors.length.toLocaleString("fa-IR")) + " مدرس"}{!loading && !failed && filter !== "all" && <span>رشته: {filter === "physics" ? "فیزیک" : "کامپیوتر"}</span>}</div>
      {loading ? (
        <div className="tutors-directory-grid" aria-label="در حال بارگذاری مدرسان">{[1, 2, 3].map((item) => <div className="tutors-card-skeleton" key={item}><i /><b /><span /><span /></div>)}</div>
      ) : failed ? (
        <div className="tutors-directory-state" role="alert"><span className="tutors-state-icon">!</span><h3>دریافت فهرست مدرسان ممکن نشد.</h3><p>{errorMessage}</p><button type="button" onClick={() => { setLoading(true); setFailed(false); setRetry((value) => value + 1); }}>تلاش دوباره</button></div>
      ) : visibleTutors.length === 0 ? (
        <div className="tutors-directory-state"><span className="tutors-state-icon">⌕</span><h3>{tutors.length === 0 ? "پروفایل عمومی مدرسان هنوز منتشر نشده است." : "مدرسی با این مشخصات پیدا نشد."}</h3><p>{tutors.length === 0 ? "پس از ثبت و انتشار پروفایل مدرسان در پنل مدیریت، اطلاعات آن‌ها در همین بخش نمایش داده می‌شود." : "فیلتر دیگری را امتحان کن یا عبارت جست‌وجو را تغییر بده."}</p>{(query || filter !== "all") && <button type="button" onClick={() => { setQuery(""); setFilter("all"); }}>حذف فیلترها</button>}</div>
      ) : <div className="tutors-directory-grid">{visibleTutors.map((tutor) => <TutorCard key={tutor.id} tutor={tutor} />)}</div>}
    </div>
  );
}
