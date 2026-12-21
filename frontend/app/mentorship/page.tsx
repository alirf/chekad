import { SITE_LOGO_PATH } from "../../lib/site-config";
import Image from "next/image";
import { StructuredData } from "../../components/structured-data";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCmsPage, getCmsPageMetadata } from "../../lib/cms-pages";
import Link from "next/link";
import { CmsPageRenderer } from "../../components/cms-page-renderer";
import type { MentorSearchResult, MentorTrack } from "../../lib/api";
import { fetchPublicMentorSearch } from "../../lib/server-people";
import { normalizePublicSearchText } from "../../lib/public-seo";
import { MentorDirectory } from "../../components/mentor-directory";
import { MentorshipPlans } from "../../components/mentorship-plans";
import "./mentorship.css";
import "./mentor-directory-additions.css";

const fallbackMetadata: Metadata = {
  title: "مشاوران کنکور و المپیاد | چکاد",
  description:
    "مشاور مناسب مسیرت را پیدا کن؛ فهرست مشاوران کنکور، المپیاد فیزیک و المپیاد کامپیوتر چکاد را جست‌وجو و بررسی کن.",
  openGraph: {
    title: "مشاوران کنکور و المپیاد | چکاد",
    description: "زمینه مشاوره را انتخاب کن، تخصص مشاوران را ببین و مسیر مناسب خودت را پیدا کن.",
    type: "website",
    locale: "fa_IR",
      images: [{ url: SITE_LOGO_PATH, alt: "لوگوی چکاد" }],
  },
  alternates: { canonical: "/mentorship" },
};

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const search = await searchParams;
  const hasFilters = Object.keys(search).some((key) => key !== "_rsc");
  const [metadata, cms] = await Promise.all([
    getCmsPageMetadata({ slug: "mentorship", pathname: "/mentorship", fallback: fallbackMetadata }),
    getCmsPage("mentorship").catch(() => null),
  ]);
  return {
    ...metadata,
    alternates: { canonical: "/mentorship" },
    robots: { index: !hasFilters && (cms?.robots_index ?? true), follow: cms?.robots_follow ?? true },
  };
}

const benefits = [
  {
    number: "۰۱",
    icon: "⌕",
    title: "جست‌وجوی هدفمند",
    description: "بر اساس زمینه‌ای که دنبالش هستی، میان مشاوران کنکور، المپیاد فیزیک و المپیاد کامپیوتر جست‌وجو کن.",
  },
  {
    number: "۰۲",
    icon: "◈",
    title: "آشنایی با تخصص‌ها",
    description: "معرفی، زمینه‌های تخصصی، سوابق و اطلاعات منتشرشده هر مشاور را پیش از ثبت درخواست بررسی کن.",
  },
  {
    number: "۰۳",
    icon: "↗",
    title: "انتخاب آگاهانه",
    description: "درخواستت را ثبت کن؛ پس از بررسی نیازت، گزینه‌های متناسب معرفی می‌شوند و انتخاب نهایی با توست.",
  },
];

const process = [
  {
    number: "۱",
    title: "زمینه موردنظرت را پیدا کن",
    description: "کنکور، المپیاد فیزیک یا المپیاد کامپیوتر را انتخاب کن و پروفایل‌ها را ببین.",
  },
  {
    number: "۲",
    title: "درخواستت را ثبت کن",
    description: "شرایط، هدف و انتظارت را در فرم درخواست توضیح بده تا مسیرت بهتر شناخته شود.",
  },
  {
    number: "۳",
    title: "گزینه‌های متناسب را بررسی کن",
    description: "تیم چکاد بر اساس نیازت مشاوران مناسب را پیشنهاد می‌دهد و انتخاب نهایی با توست.",
  },
];

const faqs = [
  {
    question: "برای پیدا کردن مشاور مناسب از کجا شروع کنم؟",
    answer: "ابتدا زمینه موردنظرت را از فیلترهای فهرست انتخاب کن. سپس معرفی و تخصص‌های مشاوران همان حوزه را بخوان و برای شروع فرایند، درخواستت را ثبت کن.",
  },
  {
    question: "مشاوره کنکور با منتورینگ المپیاد چه تفاوتی دارد؟",
    answer: "زمینه مشاوره کنکور و منتورینگ المپیاد دو مسیر متفاوت‌اند. هنگام ثبت درخواست، هدف و شرایطت را روشن بنویس تا بررسی بر اساس همان مسیر انجام شود.",
  },
  {
    question: "آیا با انتخاب یک زمینه، مشاور مستقیماً برایم تعیین می‌شود؟",
    answer: "خیر. پس از ثبت درخواست، نیاز و شرایطت بررسی می‌شود و گزینه‌های متناسب معرفی می‌شوند. انتخاب نهایی مشاور با خودت است.",
  },
  {
    question: "اطلاعات و سوابق مشاوران از کجا می‌آید؟",
    answer: "اطلاعات کارت‌ها از پروفایل‌هایی نمایش داده می‌شود که در پنل مدیریت چکاد ثبت و برای نمایش عمومی منتشر شده‌اند. اگر بخشی از اطلاعات موجود نباشد، در صفحه نمایش داده نمی‌شود.",
  },
  {
    question: "چطور درباره هزینه و شیوه همکاری مطلع می‌شوم؟",
    answer: "جزئیات خدمت، شیوه ارتباط، زمان‌بندی و هزینه پیش از شروع همکاری اعلام می‌شود تا بتوانی با آگاهی تصمیم بگیری.",
  },
];

function Arrow() {
  return <span aria-hidden="true">←</span>;
}

type MentorPageFilters = { q: string; mentorTrack: "all" | MentorTrack; page: number };

function MentorDirectorySection({ initialResult, filters }: { initialResult: MentorSearchResult | null; filters: MentorPageFilters }) {
  return (
    <section className="mentorship-directory-section" id="mentor-directory">
      <div className="container">
        <div className="mentorship-directory-heading">
          <div className="mentorship-directory-heading-copy">
            <span className="mentorship-directory-aside"><i aria-hidden="true" /> پروفایل‌های منتشرشده در چکاد</span>
            <h2>دنبال چه نوع <em>مشاوری</em> هستی؟</h2>
            <p>زمینه موردنظرت را انتخاب کن یا نام و تخصص مشاور را جست‌وجو کن.</p>
          </div>
          <div className="mentorship-directory-visual" aria-hidden="true">
            <Image
              src="/images/mentorship-journey-books.webp"
              alt=""
              width={1112}
              height={712}
              sizes="(max-width: 760px) 48vw, 360px"
            />
          </div>
        </div>
        <MentorDirectory initialResult={initialResult} queryFilters={filters} />
      </div>
    </section>
  );
}

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] || "" : value || "";
const mentorTrackValues = new Set<MentorTrack>(["entrance_exam", "physics_olympiad", "computer_olympiad"]);

export default async function MentorshipPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const search = await searchParams;
  const requestedTrack = first(search.mentor_track);
  const mentorTrack = mentorTrackValues.has(requestedTrack as MentorTrack) ? requestedTrack as MentorTrack : "all";
  const q = normalizePublicSearchText(first(search.q)).slice(0, 100);
  const requestedPage = Number(first(search.page) || "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 8334 ? requestedPage : 1;
  const filters: MentorPageFilters = { q, mentorTrack, page };
  const [initialResult, cmsPage] = await Promise.all([
    fetchPublicMentorSearch({ q, mentorTrack: mentorTrack === "all" ? undefined : mentorTrack, page }),
    getCmsPage("mentorship").catch(() => null),
  ]);
  if (initialResult && page > Math.max(1, initialResult.pages ?? 0)) notFound();

  if (cmsPage) {
    return (
      <CmsPageRenderer page={cmsPage}>
        <StructuredData pathname="/mentorship" kind="service" serviceType="مشاوره کنکور" record={cmsPage} name={cmsPage.title} description={cmsPage.description} />
        <MentorDirectorySection initialResult={initialResult} filters={filters} />
      </CmsPageRenderer>
    );
  }

  return (
      <main id="main-content" className="mentorship-page">
        <StructuredData pathname="/mentorship" kind="service" serviceType="مشاوره کنکور" name="مشاوران"
          breadcrumbs={[{ href: "/", label: "خانه" }, { label: "مشاوران" }]} />
        <section className="mentorship-hero">
          <div className="mentorship-hero-grid" aria-hidden="true" />
          <div className="container">
            <nav className="mentorship-breadcrumb" aria-label="مسیر صفحه">
              <Link href="/">خانه</Link><span>/</span><span aria-current="page">مشاوران</span>
            </nav>
            <div className="mentorship-hero-layout">
              <div className="mentorship-hero-copy">
                <span className="mentorship-eyebrow"><i /> راهنمای انتخاب مشاور در چکاد</span>
                <h1>مشاور مناسب مسیرت را <em>پیدا کن.</em></h1>
                <p>
                  برای کنکور، المپیاد و برنامه‌ریزی تحصیلی، با توجه به هدف، شرایط و سبک یادگیری‌ات
                  مشاور مناسب را انتخاب کن و مسیرت را دقیق‌تر و مطمئن‌تر پیش ببر.
                </p>
                <div className="mentorship-hero-actions">
                  <Link href="#mentor-directory" className="mentorship-button mentorship-button-primary">
                    پیدا کردن مشاور <Arrow />
                  </Link>
                  <Link href="/mentorship/apply" className="mentorship-button mentorship-button-ghost">
                    ثبت درخواست مشاوره
                  </Link>
                </div>
                <div className="mentorship-hero-points">
                  <span><i>✓</i> انتخاب متناسب با هدف</span>
                  <span><i>✓</i> مشاهده تخصص مشاوران</span>
                  <span><i>✓</i> فرایند روشن و مطمئن</span>
                </div>
                <div className="mentorship-hero-art" aria-hidden="true">
                  <Image
                    src="/images/mentorship-journey-books.webp"
                    alt=""
                    width={1112}
                    height={712}
                    priority
                    sizes="(max-width: 760px) 90vw, (max-width: 1100px) 70vw, 40vw"
                  />
                </div>
              </div>
              <MentorshipPlans />
            </div>
          </div>
        </section>

        <MentorDirectorySection initialResult={initialResult} filters={filters} />

        <section className="mentorship-benefits-section">
          <div className="container">
            <div className="mentorship-section-heading">
              <span className="mentorship-section-kicker">A BETTER WAY TO CHOOSE</span>
              <h2>انتخاب مشاور، با شناخت شروع می‌شود.</h2>
              <p>پروفایل‌ها را ببین و بر اساس نیاز واقعی خودت تصمیم بگیر.</p>
            </div>
            <div className="mentorship-benefit-grid">
              {benefits.map((benefit) => (
                <article className="mentorship-benefit-card" key={benefit.number}>
                  <div className="mentorship-benefit-top"><span>{benefit.number}</span><b aria-hidden="true">{benefit.icon}</b></div>
                  <h3>{benefit.title}</h3>
                  <p>{benefit.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mentorship-process-section" id="mentorship-process">
          <div className="container">
            <div className="mentorship-section-heading mentorship-section-heading-light">
              <span className="mentorship-section-kicker">HOW IT WORKS</span>
              <h2>از جست‌وجو تا انتخاب مشاور.</h2>
              <p>فرایند روشن است؛ درخواست می‌دهی، گزینه‌های متناسب را می‌بینی و خودت انتخاب می‌کنی.</p>
            </div>
            <div className="mentorship-process-grid">
              {process.map((item) => (
                <article className="mentorship-process-step" key={item.number}>
                  <div className="mentorship-process-number">{item.number}<span>· · ·</span></div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mentorship-faq-section">
          <div className="container mentorship-faq-layout">
            <div className="mentorship-section-heading">
              <span className="mentorship-section-kicker">FAQ</span>
              <h2>پرسش‌های متداول</h2>
              <p>پاسخ چند پرسش پیش از انتخاب مشاور.</p>
              <Link href="/contact" className="mentorship-text-link">سؤال دیگری داری؟ با ما در ارتباط باش <Arrow /></Link>
            </div>
            <div className="mentorship-faq-list">
              {faqs.map((item, index) => (
                <details key={item.question} className="mentorship-faq-item">
                  <summary><span>{String(index + 1).padStart(2, "0")}</span><b>{item.question}</b><i aria-hidden="true">+</i></summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mentorship-cta-section">
          <div className="container">
            <div className="mentorship-cta-panel">
              <div className="mentorship-cta-mark" aria-hidden="true">چ</div>
              <div className="mentorship-cta-copy">
                <span className="mentorship-section-kicker">YOUR NEXT STEP</span>
                <h2>هنوز مطمئن نیستی کدام مسیر مناسب توست؟</h2>
                <p>درخواستت را ثبت کن تا درباره شرایط و هدف آموزشی‌ات گفت‌وگو کنیم.</p>
              </div>
              <div className="mentorship-cta-actions">
                <Link href="/mentorship/apply" className="mentorship-button mentorship-button-light">شروع درخواست <Arrow /></Link>
                <a className="mentorship-contact-link" href="tel:09918891553">تماس با چکاد: ۰۹۹۱ ۸۸۹ ۱۵۵۳</a>
                <a className="mentorship-contact-link" href="https://t.me/alirf11" target="_blank" rel="noreferrer">تلگرام: @alirf11</a>
              </div>
            </div>
          </div>
        </section>
      </main>
  );
}
