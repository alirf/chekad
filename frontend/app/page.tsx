import { SITE_LOGO_PATH } from "../lib/site-config";
import { StructuredData } from "../components/structured-data";
import type { Metadata } from "next";
import { SITE_BRAND_NAME } from "../lib/site-config";
import { getCmsPageMetadata } from "../lib/cms-pages";
import "./home-redesign.css";
import Link from "next/link";
import Image from "next/image";
import { CmsPageOverride } from "../components/cms-page-override";
import { RemotePeople } from "../components/remote-people";

const fallbackMetadata: Metadata = {
  title: "چکاد | همراه مسیر کنکور و المپیاد",
  description:
    "چکاد همراه دانش‌آموزان در مسیر کنکور و المپیاد است؛ با آموزش هدفمند، مشاوره تخصصی، کلاس خصوصی و منابع آموزشی.",
  openGraph: {
    title: "چکاد | همراه مسیر کنکور و المپیاد",
    description:
      "آموزش هدفمند، مشاوره تخصصی و منابع آموزشی برای مسیر کنکور و المپیاد.",
    type: "website",
    locale: "fa_IR",
      images: [{ url: SITE_LOGO_PATH, alt: "لوگوی چکاد" }],
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata({ slug: "home", pathname: "/", fallback: fallbackMetadata });
}

const processSteps = [
  {
    number: "۰۱",
    title: "نیازت را مشخص کن",
    text: "رشته و نوع همراهی موردنظرت را انتخاب کن و درخواست را با اطلاعات لازم ثبت کن.",
  },
  {
    number: "۰۲",
    title: "درخواست بررسی می‌شود",
    text: "تیم چکاد شرایط و هدف آموزشی را بررسی می‌کند تا گزینه‌های متناسب مشخص شوند.",
  },
  {
    number: "۰۳",
    title: "گزینه‌ها را بشناس و انتخاب کن",
    text: "اطلاعات افراد پیشنهادی در اختیار دانش‌آموز قرار می‌گیرد تا انتخاب آگاهانه‌ای داشته باشد.",
  },
  {
    number: "۰۴",
    title: "همراهی را شروع کن",
    text: "پس از هماهنگی، مسیر ارتباط و جزئیات ادامه همکاری با شفافیت مشخص می‌شود.",
  },
];

const faqs = [
  {
    question: "چکاد در چه رشته‌هایی فعالیت می‌کند؟",
    answer:
      "تمرکز فعلی چکاد بر المپیاد فیزیک و المپیاد کامپیوتر است. خدمات و محتوای سایت نیز بر اساس نیازهای همین دو مسیر طراحی می‌شوند.",
  },
  {
    question: "منتورینگ چه تفاوتی با کلاس خصوصی دارد؟",
    answer:
      "منتورینگ برای هدایت مسیر، برنامه‌ریزی، تعیین اولویت‌ها و پیگیری روند پیشرفت است. کلاس خصوصی روی آموزش یک مبحث علمی، حل تمرین و رفع اشکال متمرکز می‌شود.",
  },
  {
    question: "بعد از ثبت درخواست چه اتفاقی می‌افتد؟",
    answer:
      "درخواست توسط تیم چکاد بررسی می‌شود. سپس گزینه‌های متناسب با نیاز دانش‌آموز معرفی می‌شوند تا امکان انتخاب آگاهانه وجود داشته باشد.",
  },
  {
    question: "آیا می‌توانم منتور یا مدرس را خودم انتخاب کنم؟",
    answer:
      "بله. پس از بررسی درخواست و معرفی گزینه‌های متناسب، انتخاب نهایی از میان گزینه‌های پیشنهادی با دانش‌آموز است.",
  },
  {
    question: "آیا چکاد دوره آموزشی ضبط‌شده ارائه می‌کند؟",
    answer:
      "تمرکز فعلی خدمات چکاد بر منتورینگ و کلاس خصوصی تخصصی است؛ نه رقابت مستقیم در تولید دوره‌های عمومی و انبوه.",
  },
];

function Arrow() {
  return <span aria-hidden="true">←</span>;
}

function BenefitIcon({ kind }: { kind: "target" | "people" | "progress" | "shield" }) {
  if (kind === "target") {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 5 41 12v11c0 10-7 16-17 20C14 39 7 33 7 23V12L24 5Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <path d="m16 24 5 5 11-12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "people") {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="14" r="7" fill="currentColor" />
        <circle cx="10" cy="18" r="5" fill="currentColor" opacity=".8" />
        <circle cx="38" cy="18" r="5" fill="currentColor" opacity=".8" />
        <path d="M10 39c0-8 5-13 14-13s14 5 14 13v2H10v-2Z" fill="currentColor" />
        <path d="M2 39c0-6 3-10 9-11m35 11c0-6-3-10-9-11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "progress") {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M6 39h37" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <path d="M10 32V24h7v8m6 0V15h7v17m6 0V8h7v24" fill="currentColor" opacity=".9" />
        <path d="m8 17 10-7 8 4 14-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M34 5h6v6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="m24 5 17 7v11c0 10-7 16-17 20C14 39 7 33 7 23V12l17-7Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="m17 24 5 5 10-11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Home() {
  return (
    <CmsPageOverride pathname="/" slug="home">
      <StructuredData pathname="/" name={SITE_BRAND_NAME} />
      <main id="main-content" className="home-page">
        <section className="home-hero" aria-labelledby="home-hero-title">
          <div className="home-hero-rings" aria-hidden="true" />
          <div className="home-hero-mountains" aria-hidden="true" />
          <div className="container home-hero-grid">
            <div className="home-hero-copy">
              <span className="home-eyebrow">
                <i aria-hidden="true" />
                آموزش، مشاوره و همراهی تخصصی
              </span>
              <h1 id="home-hero-title">
                برای هدفت، مسیر درست را
                <br />
                با <span>چکاد</span> انتخاب کن.
              </h1>
              <p className="home-hero-description">
                از آمادگی کنکور تا مسیر تخصصی المپیاد، با آموزش هدفمند، مشاوره و همراهی افراد باتجربه.
              </p>
              <div className="home-hero-actions">
                <Link href="/register" className="button button-primary button-large">
                  شروع مسیر من <Arrow />
                </Link>
                <Link href="/mentorship" className="button button-secondary button-large">
                  آشنایی با خدمات <Arrow />
                </Link>
              </div>
              <nav className="home-hero-services" aria-label="خدمات چکاد">
                <Link href="/mentorship" className="home-hero-service-chip">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><path d="M4 12H3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v-7Zm16 0h1a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2v-7ZM20 19a4 4 0 0 1-4 3h-2"/></svg>
                  مشاوره تخصصی
                </Link>
                <Link href="/tutoring" className="home-hero-service-chip">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  کلاس خصوصی
                </Link>
                <Link href="/resources" className="home-hero-service-chip">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>
                  منابع آموزشی
                </Link>
              </nav>
            </div>

            <div className="home-hero-media">
              <Image
                src="/images/student-study-hero.webp"
                alt="دانش‌آموزی در حال مطالعه و یادداشت‌برداری پشت میز"
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 760px) 100vw, 50vw"
                className="home-hero-student-image"
              />
            </div>
          </div>
        </section>

        <section className="home-olympiad-promo" aria-label="مسیرهای آموزشی چکاد">
          <div className="container home-olympiad-promo-grid">
            <Link href="/resources/konkur" className="home-promo-card home-promo-exam">
              <div className="home-promo-copy">
                <h2>مسیر کنکور</h2>
                <p>برنامه‌ریزی، مشاوره و آمادگی آزمون</p>
              </div>
              <span className="home-promo-arrow" aria-hidden="true">←</span>
              <span className="home-promo-art home-promo-art-cap" aria-hidden="true">
                <svg viewBox="0 0 160 110" fill="none">
                  <path d="m12 39 68-27 68 27-68 27-68-27Z" fill="#3d6592" stroke="#8bbce8" strokeWidth="2" />
                  <path d="M43 53v25c21 18 54 18 75 0V53L80 68 43 53Z" fill="#234a75" stroke="#79a9d8" strokeWidth="2" />
                  <path d="m145 42 1 34" stroke="#f6b13b" strokeWidth="3" strokeLinecap="round" />
                  <path d="M142 77h8l-4 10-4-10Z" fill="#f6b13b" />
                  <path d="M26 91h108l-10 9H36l-10-9Z" fill="#557da7" />
                  <path d="M35 83h90l-8 7H43l-8-7Z" fill="#294f79" stroke="#779ec5" strokeWidth="1.5" />
                </svg>
              </span>
            </Link>
            <Link href="/resources/olympiad" className="home-promo-card home-promo-olympiad">
              <div className="home-promo-copy">
                <h2>مسیر المپیاد</h2>
                <p>آموزش تخصصی، منتورینگ و حل مسئله</p>
              </div>
              <span className="home-promo-arrow" aria-hidden="true">←</span>
              <span className="home-promo-art home-promo-art-atom" aria-hidden="true">
                <svg viewBox="0 0 160 110" fill="none">
                  <ellipse cx="80" cy="55" rx="67" ry="23" stroke="#91d8ff" strokeWidth="2.5" transform="rotate(-28 80 55)" />
                  <ellipse cx="80" cy="55" rx="67" ry="23" stroke="#91d8ff" strokeWidth="2.5" transform="rotate(28 80 55)" />
                  <ellipse cx="80" cy="55" rx="23" ry="50" stroke="#91d8ff" strokeWidth="2.5" />
                  <circle cx="80" cy="55" r="8" fill="#ffb02e" />
                  <circle cx="18" cy="35" r="4" fill="#ffb02e" />
                  <circle cx="137" cy="76" r="4" fill="#ffb02e" />
                  <circle cx="91" cy="5" r="3" fill="#91d8ff" />
                </svg>
              </span>
            </Link>
          </div>
        </section>

        <section className="home-why-section">
          <div className="container">
            <div className="home-why-heading">
              <span className="home-section-kicker">چرا چکاد؟</span>
              <h2>انتخابی حرفه‌ای برای مسیر المپیاد</h2>
            </div>
            <div className="home-benefits-grid">
              <article className="home-benefit-card">
                <span className="home-benefit-icon home-benefit-orange"><BenefitIcon kind="target" /></span>
                <h3>آموزش هدفمند</h3>
                <p>برنامه‌ریزی علمی و متناسب با نیاز هر دانش‌آموز</p>
              </article>
              <article className="home-benefit-card">
                <span className="home-benefit-icon"><BenefitIcon kind="people" /></span>
                <h3>مدرسان و منتورهای باتجربه</h3>
                <p>انتخاب همراه آموزشی بر اساس نیاز و هدف دانش‌آموز</p>
              </article>
              <article className="home-benefit-card">
                <span className="home-benefit-icon"><BenefitIcon kind="progress" /></span>
                <h3>پیگیری پیشرفت</h3>
                <p>ارزیابی منظم، بازبینی برنامه و گزارش روند پیشرفت</p>
              </article>
              <article className="home-benefit-card">
                <span className="home-benefit-icon home-benefit-orange"><BenefitIcon kind="shield" /></span>
                <h3>انتخاب منتور مناسب</h3>
                <p>بررسی سوابق و تخصص افراد پیش از معرفی به دانش‌آموز</p>
              </article>
            </div>
          </div>
        </section>

        <section className="home-feature-section">
          <div className="container home-feature-layout">
            <div
              className="home-feature-image"
              role="img"
              aria-label="کتاب‌های فیزیک و علوم کامپیوتر و دفتر یادداشت روی میز مطالعه"
            >
              <Image
                src="https://images.pexels.com/photos/6550408/pexels-photo-6550408.jpeg?auto=compress&cs=tinysrgb&w=1500"
                alt=""
                fill
                sizes="(max-width: 760px) 100vw, 45vw"
                loading="lazy"
                unoptimized
                className="home-feature-background-image"
              />
            </div>
            <div className="home-feature-copy">
              <span className="home-section-kicker">خدمات ما</span>
              <h2>دو مسیر، یک هدف: موفقیت در المپیاد</h2>
              <p>
                در چکاد، هم منتورینگ تخصصی و هم کلاس‌های خصوصی با توجه به نیاز و
                سطح دانش‌آموز ارائه می‌شوند تا مسیر یادگیری و پیشرفت روشن‌تر و
                منظم‌تر دنبال شود.
              </p>
              <div className="home-feature-actions">
                <Link href="/tutoring" className="button button-outline-orange">
                  مشاهده جزئیات کلاس خصوصی <Arrow />
                </Link>
                <Link href="/mentorship" className="button button-outline-blue">
                  مشاهده جزئیات منتورینگ <Arrow />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="home-process-section">
          <div className="container home-process-layout">
            <div className="home-process-intro">
              <span className="home-section-kicker">HOW IT WORKS</span>
              <h2>شروع همکاری،<br /><span>قدم‌به‌قدم و شفاف.</span></h2>
              <p>از ثبت درخواست تا انتخاب فرد مناسب، مسیر را روشن نگه می‌داریم تا دانش‌آموز و خانواده بدانند در هر مرحله چه اتفاقی می‌افتد.</p>
              <Link href="/mentorship" className="home-inline-link">آشنایی با فرایند منتورینگ <Arrow /></Link>
              <div className="home-process-aside">
                <span className="home-process-aside-icon" aria-hidden="true">↗</span>
                <div><strong>انتخاب نهایی با دانش‌آموز است</strong><p>پس از بررسی نیاز، گزینه‌های متناسب معرفی می‌شوند و فرصت انتخاب وجود دارد.</p></div>
              </div>
            </div>
            <div className="home-process-steps" role="group" aria-label="مراحل شروع همکاری">
              <div className="home-process-steps-heading">
                <div>
                  <span>مسیر همکاری</span>
                  <strong>از درخواست تا شروع همراهی</strong>
                </div>
                <span className="home-process-count">۴ مرحله ساده</span>
              </div>
              <div className="home-process-timeline">
                {processSteps.map((step, index) => (
                  <article className="home-process-step" key={step.number}>
                    <div className="home-process-step-index">
                      <span>{step.number}</span>
                      {index < processSteps.length - 1 ? <i /> : null}
                    </div>
                    <div className="home-process-step-content">
                      <div className="home-process-step-heading">
                        <h3>{step.title}</h3>
                        <span>مرحله {step.number}</span>
                      </div>
                      <p>{step.text}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="home-people-section">
          <div className="container">
            <div className="home-section-heading home-section-heading-light">
              <div>
                <span className="home-section-kicker">PEOPLE & EXPERIENCE</span>
                <h2>آدم‌های باتجربه،<br />کنار مسیر تو.</h2>
              </div>
              <div className="home-people-intro">
                <p>منتور و مدرس باید متناسب با نیاز دانش‌آموز انتخاب شوند. پروفایل‌های عمومی چکاد از اطلاعات ثبت‌شده در سامانه دریافت می‌شوند.</p>
                <Link href="/mentorship" className="home-inline-link home-inline-link-light">آشنایی با منتورینگ <Arrow /></Link>
              </div>
            </div>
            <RemotePeople kind="mentors" />
            <p className="home-people-disclaimer">سوابق و اطلاعات افراد فقط پس از بررسی و انتشار در پروفایل عمومی نمایش داده می‌شود.</p>
          </div>
        </section>

        <section className="home-faq-section">
          <div className="container home-faq-layout">
            <div className="home-faq-intro">
              <span className="home-section-kicker">FAQ</span>
              <h2>قبل از شروع،<br /><span>هر سؤالی داری بپرس.</span></h2>
              <p>اگر درباره خدمات، انتخاب منتور یا مراحل درخواست ابهامی داری، پاسخ پرسش‌های پرتکرار را اینجا پیدا کن.</p>
              <Link href="/contact" className="home-inline-link">ارتباط با چکاد <Arrow /></Link>
            </div>
            <div className="home-faq-list">
              {faqs.map((item) => (
                <details className="home-faq-item" key={item.question}>
                  <summary><strong>{item.question}</strong><i aria-hidden="true">+</i></summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="home-final-cta">
          <div className="container">
            <div className="home-final-cta-inner">
              <div className="home-final-cta-art" aria-hidden="true">چ</div>
              <div className="home-final-cta-copy">
                <span className="home-section-kicker">YOUR NEXT STEP</span>
                <h2>قدم بعدی مسیرت را<br />با شناخت انتخاب کن.</h2>
                <p>نیازت را مشخص کن؛ از منتورینگ یا کلاس خصوصی متناسب با مسیر المپیادت شروع کن.</p>
              </div>
              <div className="home-final-cta-actions">
                <Link href="/mentorship/apply" className="button button-light button-large">درخواست منتورینگ <Arrow /></Link>
                <Link href="/tutoring#request" className="home-final-text-link">درخواست کلاس خصوصی</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </CmsPageOverride>
  );
}
