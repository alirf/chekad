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
import { MentorshipPlanComparison } from "../../components/mentorship-plan-comparison";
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
        <MentorshipPlanComparison />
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

        <MentorshipPlanComparison />

        <MentorDirectorySection initialResult={initialResult} filters={filters} />


        <section className="home-faq-section mentorship-home-faq" aria-labelledby="mentorship-faq-title">
          <div className="container home-faq-layout">
            <div className="home-faq-intro">
              <span className="home-faq-kicker">سوالات متداول مشاوره</span>
              <h2 id="mentorship-faq-title">قبل از انتخاب مشاور،<br /><span>هر سؤالی داری بپرس.</span></h2>
              <p>اگر درباره انتخاب مشاور، روند ثبت درخواست یا شیوه همکاری ابهامی داری، پاسخ پرسش‌های پرتکرار را اینجا پیدا کن.</p>

              <div className="home-faq-topics" aria-label="موضوعات پرسش‌ها">
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 4.2a4 4 0 0 1 0 7.6M17 15h1.5a3.5 3.5 0 0 1 3.5 3.5V20"/></svg>
                  انتخاب مشاور
                </span>
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                  ثبت درخواست
                </span>
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8v18.4M4.5 7.2h15M4.5 16.8h15M6.2 4.5l11.6 15M17.8 4.5 6.2 19.5"/></svg>
                  شیوه همکاری
                </span>
              </div>

              <Link href="/contact" className="home-faq-contact-link">ارتباط با چکاد <Arrow /></Link>

              <div className="home-faq-art" aria-hidden="true">
                <Image
                  src="/images/faq-books-cap.webp"
                  alt=""
                  width={1448}
                  height={1086}
                  className="home-faq-art-image"
                  sizes="(max-width: 560px) 0px, (max-width: 820px) 230px, 440px"
                />
              </div>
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
