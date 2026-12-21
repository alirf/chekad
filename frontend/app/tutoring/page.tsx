
import { getCmsPage, getCmsPageMetadata } from "../../lib/cms-pages";
import { StructuredData } from "../../components/structured-data";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { TutorDirectory } from "../../components/tutor-directory";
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
const steps = [
  { number: "۱", title: "نیاز آموزشی‌ات را مشخص کن", description: "رشته، مبحث، سطح فعلی و هدفی را که از کلاس داری توضیح بده." },
  { number: "۲", title: "مدرس‌ها و درخواستت بررسی می‌شوند", description: "تیم چکاد تناسب موضوع با تخصص و ظرفیت مدرس‌های فعال را بررسی می‌کند." },
  { number: "۳", title: "جزئیات همکاری روشن می‌شود", description: "درباره مدرس، زمان‌بندی، شیوه برگزاری و هزینه با تو و خانواده‌ات هماهنگ می‌کنیم." },
  { number: "۴", title: "پس از توافق، کلاس را شروع می‌کنی", description: "شروع کلاس پس از توافق دوطرفه بر سر جزئیات انجام می‌شود." },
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

      <section className="tutors-learning-section tutors-service-intro"><div className="container">
        <header className="tutors-section-heading">
          <span className="tutors-kicker">WHAT WE TEACH</span>
          <h2>خدمات کلاس خصوصی چکاد دقیقاً چیست؟</h2>
          <p>این خدمت برای آموزش تخصصی المپیاد است؛ موضوع کلاس با نیاز تو مشخص می‌شود و پیش از شروع، مدرس، شیوه برگزاری، زمان و هزینه هماهنگ خواهد شد.</p>
        </header>
        <div className="tutors-learning-grid tutors-service-grid">
          {tutoringServices.map((item) => (
            <article className="tutors-learning-card tutors-service-card" key={item.number}>
              <div className="tutors-learning-top"><span>{item.number}</span><b aria-hidden="true">{item.symbol}</b></div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <small>{item.tag}</small>
              <div className="tutors-service-subjects"><span>فیزیک</span><span>کامپیوتر</span></div>
            </article>
          ))}
        </div>
        <div className="tutors-service-note">
          <span className="tutors-service-note-mark">!</span>
          <div>
            <b>کلاس خصوصی با منتورینگ یکی نیست.</b>
            <p>در کلاس خصوصی روی یک مبحث علمی، سؤال و روش حل کار می‌شود. اگر به برنامه‌ریزی، هدف‌گذاری، پیگیری هفتگی و همراهی در مسیر المپیاد نیاز داری، خدمت مناسب تو منتورینگ است.</p>
          </div>
          <Link href="/mentorship">مشاهده خدمات مشاوران <Arrow /></Link>
        </div>
      </div></section>

      <section className="tutors-directory-section" id="tutor-directory"><div className="container">
        <header className="tutors-section-heading tutors-directory-heading"><div><span className="tutors-kicker">MEET THE TUTORS</span><h2>مدرسان چکاد را بشناس</h2><p>تخصص، سوابق و شیوه تدریس هر مدرس را بررسی کن و بعد درباره کلاس تصمیم بگیر.</p></div><span className="tutors-directory-note">فقط پروفایل‌های عمومی و فعال نمایش داده می‌شوند.</span></header>
        <TutorDirectory initialResult={initialTutors} queryFilters={{ q, field, page }} />
      </div></section>

      <section className="tutors-profile-guide"><div className="container tutors-profile-guide-layout">
        <div><span className="tutors-kicker">KNOW BEFORE YOU CHOOSE</span><h2>قبل از انتخاب، چه چیزهایی را بررسی کنی؟</h2><p>رزومه فقط بخشی از شناخت یک مدرس است. در پروفایل‌های تکمیل‌شده، اطلاعات آموزشی و نمونه تدریس هم در دسترس قرار می‌گیرند.</p></div>
        <div className="tutors-guide-list">
          <article><span>۰۱</span><div><b>زمینه تخصصی</b><p>مبحث‌ها و موضوعاتی که مدرس برای آموزش معرفی کرده است.</p></div></article>
          <article><span>۰۲</span><div><b>سوابق علمی و آموزشی</b><p>تحصیلات، تجربه تدریس و دستاوردهایی که در پروفایل ثبت شده‌اند.</p></div></article>
          <article><span>۰۳</span><div><b>روش تدریس</b><p>توضیح مدرس درباره شیوه آموزش، حل مسئله و تعامل در کلاس.</p></div></article>
          <article><span>۰۴</span><div><b>نمونه تدریس</b><p>در صورت ثبت نمونه عمومی، پیش از درخواست می‌توانی آن را مشاهده کنی.</p></div></article>
        </div>
      </div></section>

      <section className="tutors-process-section"><div className="container">
        <header className="tutors-section-heading tutors-section-heading-light"><span className="tutors-kicker">FROM REQUEST TO CLASS</span><h2>از شناخت مدرس تا شروع کلاس</h2><p>مراحل همکاری روشن است و جزئیات پیش از شروع کلاس با تو و خانواده‌ات هماهنگ می‌شود.</p></header>
        <div className="tutors-process-grid">{steps.map((step) => <article className="tutors-process-card" key={step.number}><span className="tutors-step-number">{step.number}</span><h3>{step.title}</h3><p>{step.description}</p></article>)}</div>
      </div></section>

      <section className="tutors-request-section" id="tutor-request"><div className="container tutors-request-layout">
        <aside className="tutors-request-aside"><span className="tutors-kicker">YOUR LEARNING NEED</span><h2>مبحثی هست که می‌خواهی بهتر یاد بگیری؟</h2><p>رشته و موضوع آموزشی موردنیازت را بنویس. درخواستت در چکاد بررسی می‌شود و درباره گزینه‌های متناسب و جزئیات کلاس با تو و خانواده‌ات هماهنگ می‌کنیم.</p>
          <div className="tutors-request-checklist"><span><i>✓</i> ویژه المپیاد فیزیک و کامپیوتر</span><span><i>✓</i> بررسی نیاز آموزشی پیش از معرفی مدرس</span><span><i>✓</i> اعلام هزینه و زمان‌بندی پیش از شروع</span></div>
          <div className="tutors-contact-card"><b>برای پرسش بیشتر</b><a href="tel:09918891553" dir="ltr">09918891553</a><a href="https://t.me/alirf11" target="_blank" rel="noreferrer">@alirf11 در تلگرام</a></div>
        </aside>
        <div className="tutors-request-form"><div className="tutors-form-heading"><span className="tutors-kicker">PRIVATE CLASS REQUEST</span><h2>درخواست کلاس خصوصی</h2><p>برای اتصال درخواست به پرونده آموزشی، ابتدا وارد حساب دانش‌آموزی شو.</p></div><RequestForm kind="tutoring" enabled={intakeEnabled} /></div>
      </div></section>

      <section className="tutors-teacher-invite"><div className="container tutors-teacher-invite-panel"><div><span className="tutors-kicker">FOR EDUCATORS</span><h2>مدرس المپیاد هستی؟</h2><p>برای معرفی سوابق علمی و آموزشی و بررسی امکان همکاری در حوزه فیزیک یا کامپیوتر، با تیم چکاد در ارتباط باش.</p></div><Link href="/contact">معرفی برای همکاری <Arrow /></Link></div></section>

      <section className="tutors-faq-section"><div className="container tutors-faq-layout">
        <header className="tutors-faq-heading"><span className="tutors-kicker">FAQ</span><h2>پرسش‌های متداول</h2><p>پاسخ پرسش‌هایی که ممکن است پیش از ثبت درخواست داشته باشی.</p><Link href="/contact">سؤال دیگری داری؟ با چکاد در ارتباط باش <Arrow /></Link></header>
        <div className="tutors-faq-list">{faqs.map((item, index) => <details className="tutors-faq-item" key={item.question}><summary><span>{String(index + 1).padStart(2, "0")}</span><b>{item.question}</b><i aria-hidden="true">+</i></summary><p>{item.answer}</p></details>)}</div>
      </div></section>

      <section className="tutors-final-cta"><div className="container"><div className="tutors-final-panel"><div><span>CHEKAD · YOUR NEXT STEP</span><h2>یادگیری را از یک سؤال روشن شروع کن.</h2><p>نیاز آموزشی‌ات را ثبت کن تا درباره قدم بعدی با تو هماهنگ کنیم.</p></div><Link href="#tutor-request">ثبت درخواست کلاس <Arrow /></Link><b aria-hidden="true">چ</b></div></div></section>
    </main>
  );
}
