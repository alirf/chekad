
import { getCmsPage, getCmsPageMetadata } from "../../lib/cms-pages";
import { StructuredData } from "../../components/structured-data";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { TutorDirectory } from "../../components/tutor-directory";
import { TutoringJourney } from "../../components/tutoring-journey";
import { fetchPublicTutorSearch } from "../../lib/server-people";
import { normalizePublicSearchText } from "../../lib/public-seo";
import { RequestForm } from "../../components/request-form";
import { isPublicApplicationIntakeEnabled } from "../../lib/public-intake";
import { buildPageMetadata } from "../../lib/content-seo";
import "./tutoring.css";
import "./tutoring-redesign.css";

const fallbackMetadata: Metadata = buildPageMetadata({
  title: "مدرسان المپیاد فیزیک و کامپیوتر | چکاد",
  description: "مدرسان تخصصی المپیاد فیزیک و کامپیوتر چکاد را بشناسید؛ سوابق، زمینه‌های تدریس و شیوه آموزش هر مدرس را بررسی و درخواست کلاس خصوصی ثبت کنید.",
  pathname: "/tutoring",
});

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] || "" : value || "";

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const search = await searchParams;
  const hasFilters = Object.keys(search).some((key) => key !== "_rsc");
  const [cms, metadata] = await Promise.all([
    getCmsPage("tutoring").catch(() => null),
    getCmsPageMetadata({ slug: "tutoring", pathname: "/tutoring", fallback: fallbackMetadata }),
  ]);
  return {
    ...metadata,
    robots: {
      index: !hasFilters && (cms?.robots_index ?? true),
      follow: cms?.robots_follow ?? true,
    },
  };
}

const faqs = [
  { question: "کلاس خصوصی چکاد برای چه کسانی مناسب است؟", answer: "برای دانش‌آموزانی که در مسیر المپیاد فیزیک یا کامپیوتر به یادگیری عمیق‌تر یک مبحث، حل مسئله یا رفع اشکال نیاز دارند. هنگام ثبت درخواست، سطح و موضوع موردنظرت را توضیح بده تا امکان بررسی دقیق‌تر وجود داشته باشد." },
  { question: "کلاس خصوصی چه تفاوتی با منتورینگ دارد؟", answer: "کلاس خصوصی بر آموزش علمی یک یا چند مبحث، حل تمرین و رفع اشکال تمرکز دارد. منتورینگ به مسیر کلی المپیاد، هدف‌گذاری، برنامه‌ریزی و پیگیری پیشرفت می‌پردازد. برای آشنایی با منتورینگ، صفحه مشاوران را ببین." },
  { question: "برای چه مباحثی می‌توانم درخواست کلاس بدهم؟", answer: "می‌توانی رشته، مبحث یا مهارتی را که در آن به آموزش یا رفع اشکال نیاز داری در فرم بنویسی. درخواست‌های فیزیک و کامپیوتر بر اساس موضوع و ظرفیت مدرس‌های موجود بررسی می‌شوند." },
  { question: "آیا می‌توانم مدرس موردنظرم را انتخاب کنم؟", answer: "می‌توانی پروفایل مدرس‌ها را بررسی کنی و نام مدرس موردنظرت را در توضیحات درخواست بنویسی. تیم چکاد پس از بررسی موضوع، ظرفیت و شرایط، امکان هماهنگی را اعلام می‌کند؛ ثبت درخواست به معنی تخصیص قطعی مدرس نیست." },
  { question: "هزینه و زمان کلاس چه زمانی مشخص می‌شود؟", answer: "پس از بررسی درخواست، جزئیات مربوط به مدرس، زمان‌بندی، شیوه برگزاری و هزینه پیش از شروع کلاس با دانش‌آموز و خانواده هماهنگ می‌شود. ثبت درخواست به‌تنهایی تعهدی برای پرداخت یا شروع همکاری ایجاد نمی‌کند." },
  { question: "کلاس‌ها آنلاین هستند یا حضوری؟", answer: "شیوه برگزاری بر اساس امکان مدرس و شرایط دانش‌آموز در مرحله هماهنگی مشخص می‌شود. جزئیات شیوه برگزاری پیش از شروع کلاس اعلام خواهد شد." },
  { question: "آیا برای ثبت درخواست به حساب دانش‌آموزی نیاز دارم؟", answer: "بله. درخواست از حساب دانش‌آموزی ثبت می‌شود تا به پرونده همان دانش‌آموز متصل باشد و بتوان وضعیت آن را در پنل پیگیری کرد. تأییدهای لازم دانش‌آموز و سرپرست نیز باید تکمیل شده باشد." },
  { question: "اطلاعات هر مدرس از کجا می‌آید؟", answer: "اطلاعات پروفایل از طریق پنل مدیریت چکاد ثبت می‌شود و فقط پروفایل‌هایی که فعال و برای نمایش عمومی منتشر شده‌اند در فهرست قرار می‌گیرند. اطلاعاتی که ثبت نشده باشد، به‌صورت حدس یا امتیاز ساختگی نمایش داده نمی‌شود." },
];
const tutoringServices = [
  {
    number: "01",
    symbol: "∑",
    title: "آموزش مفهومی و مبحث‌محور",
    description: "وقتی در فهم یک مبحث یا پیش‌نیاز آن مشکل داری، درخواست کلاس را روی همان موضوع متمرکز می‌کنی؛ مدرس مفاهیم را مرحله‌به‌مرحله توضیح می‌دهد و ارتباط بخش‌های مختلف را روشن می‌کند.",
    tag: "CONCEPTUAL LEARNING",
  },
  {
    number: "02",
    symbol: "⌁",
    title: "حل مسئله و تحلیل راه‌حل",
    description: "روی خواندن دقیق صورت سؤال، انتخاب راهبرد، ساختن استدلال و بررسی مسیرهای حل کار می‌کنی؛ هدف فقط دیدن جواب نهایی نیست، بلکه فهمیدن چرایی هر گام است.",
    tag: "PROBLEM SOLVING",
  },
  {
    number: "03",
    symbol: "↗",
    title: "رفع اشکال و بررسی تمرین",
    description: "سؤال‌ها، تمرین‌ها یا بخش‌هایی را که هنگام مطالعه مستقل در آن‌ها متوقف شده‌ای مشخص می‌کنی تا در کلاس، اشکال‌ها و روش درست ادامه‌دادن بررسی شوند.",
    tag: "TARGETED FEEDBACK",
  },
];
function Arrow() { return <span aria-hidden="true">←</span>; }

export default async function TutoringPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const search = await searchParams;
  const requestedField = first(search.field);
  const field = requestedField === "physics" || requestedField === "computer" ? requestedField : "all";
  const q = normalizePublicSearchText(first(search.q)).slice(0, 100);
  const requestedPage = Number(first(search.page) || "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 8334 ? requestedPage : 1;
  const intakeEnabled = isPublicApplicationIntakeEnabled();
  const initialTutors = await fetchPublicTutorSearch({ q, field: field === "all" ? undefined : field, page });
  if (initialTutors && page > Math.max(1, initialTutors.pages)) notFound();
  return (
    <main id="main-content" className="tutors-page">
      <StructuredData pathname="/tutoring" kind="service" serviceType="کلاس خصوصی المپیاد" name="مدرسان"
        breadcrumbs={[{ href: "/", label: "خانه" }, { label: "مدرسان" }]} />
      <section className="tutors-hero">
        <div className="tutors-hero-orbit tutors-orbit-one" aria-hidden="true" />
        <div className="tutors-hero-orbit tutors-orbit-two" aria-hidden="true" />
        <div className="container">
          <nav className="tutors-breadcrumb" aria-label="مسیر صفحه">
            <Link href="/">خانه</Link><span>/</span><span aria-current="page">کلاس خصوصی</span>
          </nav>

          <div className="tutors-hero-layout">
            <div className="tutors-hero-copy">
              <span className="tutors-eyebrow"><i /> آموزش خصوصی تخصصی در چکاد</span>
              <h1>
                کلاس خصوصی مناسب
                <br />
                <em>برای مسیر المپیاد</em>
                <br />
                را پیدا کن.
              </h1>
              <p>
                چکاد کمک می‌کند با توجه به نیاز، سطح و هدف آموزشی‌ات، کلاس خصوصی مناسب را پیدا کنی؛
                از یادگیری مفهومی و حل تمرین تا رفع اشکال و آمادگی تخصصی المپیاد فیزیک و کامپیوتر.
              </p>

              <div className="tutors-hero-service-list" role="group" aria-label="ویژگی‌های کلاس خصوصی">
                <span><i>✓</i> تدریس مفهومی و هدفمند</span>
                <span><i>✓</i> حل تمرین و رفع اشکال</span>
                <span><i>✓</i> آمادگی المپیاد فیزیک</span>
                <span><i>✓</i> آموزش تخصصی المپیاد کامپیوتر</span>
              </div>

              <div className="tutors-hero-actions">
                <Link href="#tutor-directory" className="tutors-button tutors-button-primary">
                  مشاهده مدرسان <Arrow />
                </Link>
                <Link href="#tutor-request" className="tutors-button tutors-button-ghost">
                  ثبت نیاز آموزشی
                </Link>
              </div>

              <p className="tutors-hero-boundary">
                تخصص و سوابق هر مدرس را بررسی کن و بعد درباره کلاس تصمیم بگیر.
                <Link href="/mentorship">برای برنامه‌ریزی مسیر، مشاوران چکاد را ببین <Arrow /></Link>
              </p>

              <div className="tutors-hero-tracks" role="group" aria-label="زمینه‌های آموزشی">
                <span><i aria-hidden="true">⚛</i> المپیاد فیزیک</span>
                <span><i aria-hidden="true">⌘</i> المپیاد کامپیوتر</span>
                <span><i aria-hidden="true">✎</i> رفع اشکال</span>
                <span><i aria-hidden="true">∑</i> حل مسئله</span>
              </div>
            </div>

            <div className="tutors-hero-visual">
              <div className="tutors-hero-visual-stack">
                <div className="tutors-hero-image-wrap">
                  <Image
                    src="/images/tutoring-hero-session.webp"
                    alt="مدرس در حال توضیح درس به دانش‌آموز و بررسی تمرین‌ها کنار لپ‌تاپ"
                    width={1280}
                    height={800}
                    quality={86}
                    sizes="(max-width: 760px) 100vw, (max-width: 1200px) 52vw, 680px"
                    className="tutors-hero-photo"
                    priority
                  />
                  <div className="tutors-hero-board" aria-hidden="true">
                    <span>PHYSICS · COMPUTER SCIENCE</span>
                    <strong>F = ma</strong>
                    <small>f(x) = ax² + bx + c</small>
                    <i>⌘</i>
                  </div>
                  <span className="tutors-image-tag tutors-image-tag-physics">
                    <i aria-hidden="true">⚛</i>
                    <span><b>المپیاد</b><small>آموزش و آمادگی تخصصی</small></span>
                  </span>
                  <span className="tutors-image-tag tutors-image-tag-computer">
                    <i aria-hidden="true">⌘</i>
                    <span><b>کلاس خصوصی</b><small>یادگیری عمیق و هدفمند</small></span>
                  </span>
                </div>

                <div className="tutors-hero-highlights" role="group" aria-label="مزیت‌های کلاس خصوصی چکاد">
                  <article>
                    <span className="tutors-highlight-icon" aria-hidden="true">
                      <svg viewBox="0 0 48 48" fill="none"><path d="M24 5 28.5 17.5 41 22l-12.5 4.5L24 39l-4.5-12.5L7 22l12.5-4.5L24 5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="m18 23 4 4 9-10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </span>
                    <span><b>مدرسان قابل بررسی</b><small>سوابق و تخصص شفاف</small></span>
                  </article>
                  <article>
                    <span className="tutors-highlight-icon" aria-hidden="true">
                      <svg viewBox="0 0 48 48" fill="none"><path d="m24 5 17 9-17 9-17-9 17-9Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="m7 23 17 9 17-9M7 32l17 9 17-9" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></svg>
                    </span>
                    <span><b>مسیرهای آموزشی متنوع</b><small>فیزیک و کامپیوتر</small></span>
                  </article>
                  <article>
                    <span className="tutors-highlight-icon" aria-hidden="true">
                      <svg viewBox="0 0 48 48" fill="none"><circle cx="21" cy="21" r="13" stroke="currentColor" strokeWidth="2"/><path d="m30.5 30.5 10 10M15 21l4 4 8-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </span>
                    <span><b>انتخاب بر اساس نیاز</b><small>متناسب با هدف و سطح تو</small></span>
                  </article>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="tutors-hero-bottom">
          <div className="container">
            <span>CHEKAD · PRIVATE TUTORING</span><i /><span>PHYSICS</span><i /><span>COMPUTER SCIENCE</span>
            <b>یادگیری با فهمیدن شروع می‌شود</b>
          </div>
        </div>
      </section>

      <TutoringJourney />

      <section className="tutors-directory-section" id="tutor-directory">
        <div className="container">
          <header className="tutors-directory-heading">
            <span className="tutors-directory-eyebrow"><i aria-hidden="true" /> مدرسان منتشرشده در چکاد</span>
            <h2>با بهترین <em>معلمان</em> چکاد یاد بگیر</h2>
            <p>دسترسی به معلمان تخصصی برای تدریس، رفع اشکال و آمادگی المپیاد فیزیک و کامپیوتر.</p>
          </header>
          <TutorDirectory initialResult={initialTutors} queryFilters={{ q, field, page }} />
        </div>
      </section>

      <section className="home-faq-section tutoring-home-faq" aria-labelledby="tutoring-faq-title">
        <div className="container home-faq-layout">
          <div className="home-faq-intro">
            <span className="home-faq-kicker">سؤالات متداول کلاس خصوصی</span>
            <h2 id="tutoring-faq-title">قبل از انتخاب مدرس،<br /><span>هر سؤالی داری بپرس.</span></h2>
            <p>اگر درباره انتخاب مدرس، موضوع کلاس، ثبت درخواست یا هماهنگی جلسه ابهامی داری، پاسخ پرسش‌های پرتکرار را اینجا پیدا کن.</p>

            <div className="home-faq-topics" aria-label="موضوعات پرسش‌ها">
              <span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" /><path d="M3.5 20v-1.5A4.5 4.5 0 0 1 8 14h2a4.5 4.5 0 0 1 4.5 4.5V20M16 4.5a3.5 3.5 0 0 1 0 7M17 15h1a3 3 0 0 1 3 3v2" /></svg>
                انتخاب مدرس
              </span>
              <span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z" /><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10h6" /></svg>
                آموزش و رفع اشکال
              </span>
              <span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h6" /></svg>
                زمان و هماهنگی
              </span>
            </div>

            <Link href="/contact" className="home-faq-contact-link">ارتباط با چکاد <Arrow /></Link>
          </div>

          <div className="home-faq-content">
            <div className="home-faq-list-heading">
              <span>پرسش‌های پرتکرار</span>
              <span>{faqs.length.toLocaleString("fa-IR")} پرسش و پاسخ</span>
            </div>
            <div className="home-faq-list">
              {faqs.map((item, index) => (
                <details className="home-faq-item" key={item.question} open={index === 0}>
                  <summary>
                    <span className="home-faq-question-index" aria-hidden="true">
                      {(index + 1).toLocaleString("fa-IR", { minimumIntegerDigits: 2, useGrouping: false })}
                    </span>
                    <strong>{item.question}</strong>
                    <span className="home-faq-toggle" aria-hidden="true" />
                  </summary>
                  <div className="home-faq-answer">
                    <span className="home-faq-answer-label">پاسخ چکاد</span>
                    <p>{item.answer}</p>
                  </div>
                </details>
              ))}
            </div>
            <p className="home-faq-footnote">برای مشاهده پاسخ، پرسش موردنظرت را انتخاب کن.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
