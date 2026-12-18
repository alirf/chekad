"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchPublicTutor, type PublicPerson } from "../lib/api";

function lines(value?: string | null) {
  return (value || "").split(/[\n,;]+/).map((part) => part.trim()).filter(Boolean);
}
function safeHttps(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
function TutorProfileContent({ tutor }: { tutor: PublicPerson }) {
  const name = (tutor.first_name + " " + tutor.last_name).trim();
  const fieldLabel = tutor.field === "physics" ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
  const topics = useMemo(() => lines(tutor.teaching_topics), [tutor.teaching_topics]);
  const sampleUrl = safeHttps(tutor.sample_lesson_url);
  return (
    <main id="main-content" className="tutor-profile-page">
      <section className="tutor-profile-hero">
        <div className="tutor-profile-container">
          <nav className="tutor-profile-breadcrumb" aria-label="مسیر صفحه">
            <Link href="/">خانه</Link><span>/</span><Link href="/tutoring">مدرسان</Link><span>/</span><span aria-current="page">{name}</span>
          </nav>
          <div className="tutor-profile-identity">
            <div className="tutor-profile-avatar">
              {tutor.image_url ? <img src={tutor.image_url} alt={tutor.image_alt || ""} /> : <span aria-hidden="true">{tutor.first_name.slice(0, 1) || "م"}</span>}
            </div>
            <div className="tutor-profile-intro">
              <span className="tutor-profile-field">{fieldLabel}</span>
              <h1>{name}</h1>
              {tutor.specialties && <p className="tutor-profile-specialties">{tutor.specialties}</p>}
              <p className="tutor-profile-bio">{tutor.bio || "اطلاعات معرفی این مدرس هنوز تکمیل نشده است."}</p>
              <div className="tutor-profile-actions">
                <Link href="/tutoring#tutor-request" className="tutor-profile-primary">درخواست کلاس خصوصی <span aria-hidden="true">←</span></Link>
                <Link href="/tutoring#tutor-directory" className="tutor-profile-secondary">بازگشت به فهرست مدرسان</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="tutor-profile-container tutor-profile-content">
        <section className="tutor-profile-main">
          {(tutor.education || tutor.experience || tutor.medals) && (
            <article className="tutor-profile-panel">
              <span className="tutor-profile-kicker">ACADEMIC BACKGROUND</span>
              <h2>سوابق علمی و آموزشی</h2>
              <dl className="tutor-profile-facts">
                {tutor.education && <div><dt>تحصیلات</dt><dd>{tutor.education}</dd></div>}
                {tutor.experience && <div><dt>تجربه آموزشی</dt><dd>{tutor.experience}</dd></div>}
                {tutor.medals && <div><dt>مدال‌ها و افتخارات</dt><dd>{tutor.medals}</dd></div>}
              </dl>
            </article>
          )}

          {topics.length > 0 && (
            <article className="tutor-profile-panel">
              <span className="tutor-profile-kicker">TEACHING TOPICS</span>
              <h2>مباحث قابل تدریس</h2>
              <ul className="tutor-profile-topics">{topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
            </article>
          )}

          {tutor.teaching_method && (
            <article className="tutor-profile-panel">
              <span className="tutor-profile-kicker">TEACHING APPROACH</span>
              <h2>روش تدریس</h2>
              <p className="tutor-profile-body">{tutor.teaching_method}</p>
            </article>
          )}

          {sampleUrl && (
            <article className="tutor-profile-sample">
              <span className="tutor-profile-kicker">SAMPLE LESSON</span>
              <h2>{tutor.sample_lesson_title || "نمونه تدریس"}</h2>
              <p>برای آشنایی بیشتر با شیوه توضیح و آموزش این مدرس، نمونه منتشرشده را مشاهده کن.</p>
              <a href={sampleUrl} target="_blank" rel="noopener noreferrer">مشاهده نمونه تدریس <span aria-hidden="true">↗</span></a>
            </article>
          )}

          {!tutor.education && !tutor.experience && !tutor.medals && topics.length === 0 && !tutor.teaching_method && !sampleUrl && (
            <article className="tutor-profile-panel tutor-profile-incomplete">
              <h2>اطلاعات تکمیلی در حال آماده‌سازی است.</h2>
              <p>اطلاعاتی که در پروفایل ثبت و برای نمایش عمومی منتشر شود، در همین صفحه نمایش داده خواهد شد.</p>
            </article>
          )}
        </section>

        <aside className="tutor-profile-aside">
          <div className="tutor-profile-aside-card">
            <span className="tutor-profile-kicker">NEXT STEP</span>
            <h2>این مدرس با نیاز آموزشی تو متناسب است؟</h2>
            <p>درخواستت را ثبت کن و نام این مدرس یا مبحث موردنظرت را در توضیحات بنویس. امکان هماهنگی پس از بررسی ظرفیت اعلام می‌شود.</p>
            <Link href="/tutoring#tutor-request">ثبت درخواست کلاس <span aria-hidden="true">←</span></Link>
          </div>
          <div className="tutor-profile-aside-note">
            <b>پیش از شروع کلاس</b>
            <p>زمان‌بندی، شیوه برگزاری و هزینه پیش از شروع همکاری با دانش‌آموز و خانواده هماهنگ می‌شود.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}

export function TutorProfile({ id }: { id: number }) {
  const [tutor, setTutor] = useState<PublicPerson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetchPublicTutor(id)
      .then((result) => { if (active) setTutor(result); })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof ApiError ? cause.message : "دریافت پروفایل مدرس ممکن نشد.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <main className="tutor-profile-state"><span className="tutor-profile-state-mark">چ</span><p>در حال دریافت پروفایل مدرس...</p></main>;
  if (error || !tutor) return <main className="tutor-profile-state"><span className="tutor-profile-state-mark">!</span><h1>پروفایل مدرس در دسترس نیست.</h1><p>{error || "این پروفایل وجود ندارد یا برای نمایش عمومی منتشر نشده است."}</p><Link href="/tutoring">بازگشت به صفحه مدرسان</Link></main>;
  return <TutorProfileContent tutor={tutor} />;
}
