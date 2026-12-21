import { ResponsiveMediaImage } from "./responsive-media-image";
import Link from "next/link";
import type { PublicPerson } from "../lib/api";
import { StructuredData } from "./structured-data";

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

/** Render a public tutor profile on the server so its teaching details exist in initial HTML. */
export function TutorProfile({ tutor }: { tutor: PublicPerson }) {
  const name = (tutor.first_name + " " + tutor.last_name).trim();
  const fieldLabel = tutor.field === "physics" ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
  const topics = lines(tutor.teaching_topics);
  const sampleUrl = safeHttps(tutor.sample_lesson_url);

  return (
    <>
      <StructuredData pathname={`/tutoring/${tutor.id}`} kind="profile" record={tutor}
        name={name} description={tutor.bio} role="مدرس" topics={[...topics, tutor.specialties || ""]}
        breadcrumbs={[{ href: "/", label: "خانه" }, { href: "/tutoring", label: "مدرسان" }, { label: name }]} />
      <main id="main-content" className="tutor-profile-page">
      <section className="tutor-profile-hero">
        <div className="tutor-profile-container">
          <nav className="tutor-profile-breadcrumb" aria-label="مسیر صفحه">
            <Link href="/">خانه</Link><span>/</span><Link href="/tutoring">مدرسان</Link><span>/</span><span aria-current="page">{name}</span>
          </nav>
          <div className="tutor-profile-identity">
            <div className="tutor-profile-avatar">
               {tutor.image_url ? <ResponsiveMediaImage src={tutor.image_url} media={tutor.media_assets} alt={tutor.image_alt?.trim() || undefined} fallbackAlt={"تصویر " + name} width={352} height={352} sizes="176px" className="h-full w-full object-cover" priority /> : <span aria-hidden="true">{tutor.first_name.slice(0, 1) || "م"}</span>}
            </div>
            <div className="tutor-profile-intro">
              <span className="tutor-profile-field">{fieldLabel}</span>
              <h1>{name}</h1>
              {tutor.specialties && <p className="tutor-profile-specialties">{tutor.specialties}</p>}
              <Link href={tutor.field === "physics" ? "/olympiads/physics" : "/olympiads/computer"} className="mt-3 inline-flex text-sm font-bold text-blue-700 hover:text-blue-900">
                آشنایی با مسیر {fieldLabel} <span className="mr-2" aria-hidden="true">←</span>
              </Link>
              {tutor.bio && <p className="tutor-profile-bio">{tutor.bio}</p>}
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
          {tutor.credentials_verified ? <p className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm leading-7 text-blue-900">سوابق تحصیلی و حرفه‌ای نمایش‌داده‌شده در این پروفایل با مستندات بررسی شده‌اند.</p> : null}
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
    </>
  );
}
