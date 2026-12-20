import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CmsPageOverride } from "../../components/cms-page-override";
import { PageBreadcrumbs } from "../../components/structured-data";
import { EditorialList, type EditorialItem } from "../../components/editorial-list";
import { getCmsPage } from "../../lib/cms-pages";
import { buildContentMetadata } from "../../lib/content-seo";
import { normalizePublicSearchText } from "../../lib/public-seo";
import { PUBLIC_CACHE_TAGS, privateNoStoreOptions, publicCacheOptions } from "../../lib/public-cache";
import "./exams.css";



type SearchParams = Record<string, string | string[] | undefined>;
type ExamFilters = {
  q: string;
  track: "all" | "olympiad" | "konkur";
  field: "all" | "physics" | "computer" | "humanities" | "mathematics" | "experimental_sciences";
  status: "all" | "registering" | "published" | "upcoming" | "closed" | "completed";
  page: number;
};
type ExamPage = { items: EditorialItem[]; total: number; page: number; page_size: number; pages: number };
const PAGE_SIZE = 12;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] || "" : value || "";

function parseExamFilters(search: SearchParams): ExamFilters {
  const requestedTrack = first(search.track);
  const track = requestedTrack === "olympiad" || requestedTrack === "konkur" ? requestedTrack : "all";
  const requestedField = first(search.field);
  const validFields = track === "olympiad" ? ["physics", "computer"]
    : track === "konkur" ? ["humanities", "mathematics", "experimental_sciences"]
      : ["physics", "computer", "humanities", "mathematics", "experimental_sciences"];
  const field = validFields.includes(requestedField) ? requestedField as ExamFilters["field"] : "all";
  const requestedStatus = first(search.status);
  const status = ["registering", "published", "upcoming", "closed", "completed"].includes(requestedStatus)
    ? requestedStatus as ExamFilters["status"] : "all";
  const requestedPage = Number(first(search.page) || "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 8334 ? requestedPage : 1;
  return { q: normalizePublicSearchText(first(search.q)).slice(0, 120), track, field, status, page };
}

async function getPublicExams(filters: ExamFilters): Promise<ExamPage> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const query = new URLSearchParams({ page: String(filters.page), page_size: String(PAGE_SIZE) });
  if (filters.q) query.set("q", filters.q);
  if (filters.track !== "all") query.set("track", filters.track);
  if (filters.field !== "all") query.set("field", filters.field);
  if (filters.status !== "all") query.set("status", filters.status);
  const hasFilters = Boolean(filters.q || filters.track !== "all" || filters.field !== "all" || filters.status !== "all" || filters.page > 1);
  const response = await fetch(new URL("/exams?" + query.toString(), origin), hasFilters
    ? privateNoStoreOptions()
    : publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.exams, PUBLIC_CACHE_TAGS.media]));
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing public exams`);
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || !Array.isArray((payload as ExamPage).items)
    || typeof (payload as ExamPage).total !== "number" || typeof (payload as ExamPage).pages !== "number") {
    throw new Error("Invalid paginated public exams payload.");
  }
  const data = payload as ExamPage;
  const items = data.items.filter((item): item is EditorialItem => !!item && typeof item === "object"
    && typeof item.slug === "string" && typeof item.title === "string"
    && typeof item.field === "string" && typeof item.track === "string" && typeof item.status === "string");
  return { ...data, items };
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const filters = parseExamFilters(await searchParams);
  const filtered = Boolean(filters.q || filters.track !== "all" || filters.field !== "all" || filters.status !== "all" || filters.page > 1);
  const [exams, cms] = await Promise.all([getPublicExams({ ...filters, page: 1 }), getCmsPage("exams").catch(() => null)]);
  return {
    ...buildContentMetadata({
      record: cms || {},
      title: cms?.title || "آزمون‌ها | چکاد",
      description: cms?.description || "فهرست آزمون‌های منتشرشده چکاد در مسیرهای المپیاد و کنکور؛ جزئیات، زمان برگزاری و وضعیت هر آزمون را بررسی کن.",
      pathname: "/exams",
      featureImageUrl: cms?.image_url,
      featureImageAlt: cms?.image_alt,
      defaultIndex: !filtered && exams.total > 0,
    }),
    robots: {
      index: !filtered && exams.total > 0 && cms?.robots_index !== false,
      follow: cms?.robots_follow ?? true,
    },
  };
}

const steps = [
  {
    number: "۰۱",
    title: "آزمون را انتخاب کن",
    description: "رشته، مرحله، زمان و مدت آزمون را در فهرست بررسی کن. وضعیت ثبت‌نام هر آزمون هم مشخص است.",
    icon: "⌕",
  },
  {
    number: "۰۲",
    title: "از پنل ثبت‌نام کن",
    description: "با حساب دانش‌آموزی وارد شو و آزمون‌های مرتبط با رشته حسابت را ثبت‌نام و مدیریت کن.",
    icon: "↗",
  },
  {
    number: "۰۳",
    title: "در آزمون شرکت کن و نتیجه را ببین",
    description: "در بازه فعال از پنل وارد آزمون شو؛ کارنامه پس از تصحیح و انتشار نتیجه در همان پنل قابل مشاهده است.",
    icon: "✓",
  },
];

const faqs = [
  {
    question: "برای ثبت‌نام در آزمون از کجا باید شروع کنم؟",
    answer: "ابتدا وارد حساب دانش‌آموزی شو و از بخش آزمون‌ها، آزمون موردنظرت را بررسی کن. ثبت‌نام فقط برای آزمون‌هایی فعال است که وضعیت آن‌ها اجازه ثبت‌نام می‌دهد.",
  },
  {
    question: "چرا آزمون‌های یک رشته را در پنلم نمی‌بینم؟",
    answer: "فهرست پنل بر اساس رشته المپیاد ثبت‌شده در حساب نمایش داده می‌شود. اگر رشته حسابت اشتباه است، از راه ارتباطی رسمی چکاد برای اصلاح آن پیگیری کن.",
  },
  {
    question: "آیا بلافاصله بعد از آزمون کارنامه نمایش داده می‌شود؟",
    answer: "خیر. کارنامه زمانی نمایش داده می‌شود که پاسخ‌ها تصحیح شده و نتیجه آن آزمون توسط چکاد منتشر شده باشد.",
  },
  {
    question: "اطلاعات زمان و مدت آزمون را کجا ببینم؟",
    answer: "زمان برگزاری و مدت آزمون در کارت همان آزمون درج می‌شود. اگر اطلاعاتی هنوز اعلام نشده باشد، در فهرست با عبارت «اعلام نشده» مشخص است.",
  },
];

function ExamArtwork() {
  return (
    <div className="exam-hero-art" aria-hidden="true">
      <div className="exam-art-orbit exam-art-orbit-one" />
      <div className="exam-art-orbit exam-art-orbit-two" />
      <div className="exam-art-grid" />
      <div className="exam-art-paper">
        <div className="exam-art-paper-head">
          <span>CHEKAD · EXAM CENTER</span>
          <b>۰۱</b>
        </div>
        <div className="exam-art-paper-title">
          <span>OLYMPIAD PRACTICE</span>
          <strong>یک مسئله؛ چند مسیر برای فکر کردن</strong>
        </div>
        <div className="exam-art-equation">
          <span>F = ma</span>
          <i>∑</i>
        </div>
        <div className="exam-art-paper-lines">
          <i /><i /><i />
        </div>
        <div className="exam-art-paper-bottom">
          <span>PHYSICS</span><span>COMPUTER SCIENCE</span>
        </div>
      </div>
      <div className="exam-art-float exam-art-float-physics">
        <span>PHYSICS</span><b>∑</b>
      </div>
      <div className="exam-art-float exam-art-float-code">
        <span>COMPUTER</span><b>{"{ }"}</b>
      </div>
      <span className="exam-art-caption">THINK · SOLVE · REVIEW</span>
    </div>
  );
}

export default async function ExamsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = parseExamFilters(await searchParams);
  const exams = await getPublicExams(filters);
  if (filters.page > Math.max(1, exams.pages)) notFound();
  return (
    <CmsPageOverride pathname="/exams" slug="exams">
      <main id="main-content" className="exams-page">
        <section className="exams-hero">
          <div className="exams-hero-pattern" aria-hidden="true" />
          <div className="container">
            <PageBreadcrumbs pathname="/exams" kind="collection" items={[{ href: "/", label: "خانه" }, { label: "آزمون‌ها" }]} />
            <div className="exams-hero-layout">
              <div className="exams-hero-copy">
                <span className="exams-kicker"><i /> مرکز آزمون‌های المپیاد چکاد</span>
                <h1>آزمون بده؛<br /><em>دقیق‌تر پیش برو.</em></h1>
                <p>
                  آزمون‌های منتشرشده‌ی المپیاد فیزیک و کامپیوتر را پیدا کن، جزئیات هر آزمون را ببین
                  و ثبت‌نام و پیگیری نتیجه را از پنل دانش‌آموزی انجام بده.
                </p>
                <div className="exams-hero-actions">
                  <Link href="#exam-catalog" className="exams-button exams-button-primary">
                    جست‌وجوی آزمون‌ها <span aria-hidden="true">↓</span>
                  </Link>
                  <Link href="/dashboard/exams" className="exams-button exams-button-secondary">
                    ورود به پنل دانش‌آموزی <span aria-hidden="true">←</span>
                  </Link>
                </div>
                <div className="exams-hero-trustline">
                  <span><i>✓</i> المپیاد فیزیک</span>
                  <span><i>✓</i> المپیاد کامپیوتر</span>
                  <span><i>✓</i> ثبت‌نام و پیگیری در پنل</span>
                </div>
              </div>
              <ExamArtwork />
            </div>
          </div>
          <div className="exams-hero-bottom">
            <div className="container">
              <span>CHEKAD / OLYMPIAD EXAMS</span>
              <i />
              <span>PHYSICS</span>
              <i />
              <span>COMPUTER SCIENCE</span>
              <b>هر آزمون، فرصتی برای سنجش و یادگیری</b>
            </div>
          </div>
        </section>

        <section className="exams-catalog-section" id="exam-catalog">
          <div className="container">
            <header className="exams-section-heading exams-catalog-heading">
              <div>
                <span className="exams-eyebrow">EXAM LIBRARY</span>
                <h2>آزمون مناسب مرحله‌ات را پیدا کن.</h2>
                <p>رشته و وضعیت را انتخاب کن یا عنوان آزمون را جست‌وجو کن؛ فقط آزمون‌های منتشرشده در این فهرست نمایش داده می‌شوند.</p>
              </div>
              <Link href="/dashboard/exams" className="exams-catalog-link">آزمون‌های حساب من <span>←</span></Link>
            </header>
            <EditorialList
              kind="exams"
              initialItems={exams.items}
              pagination={{ total: exams.total, page: filters.page, pages: exams.pages }}
              filters={{ q: filters.q, track: filters.track, field: filters.field, status: filters.status }}
            />
            <div className="exams-catalog-note">
              <span className="exams-note-icon" aria-hidden="true">i</span>
              <p>ثبت‌نام، شرکت در آزمون و مشاهده‌ی کارنامه از پنل دانش‌آموزی انجام می‌شود. برای ورود به آزمون، ابتدا باید ثبت‌نام کرده باشی و آزمون در وضعیت قابل شروع باشد.</p>
            </div>
          </div>
        </section>

        <section className="exams-process-section">
          <div className="container">
            <div className="exams-process-layout">
              <header className="exams-section-heading exams-process-heading">
                <span className="exams-eyebrow">HOW IT WORKS</span>
                <h2>از انتخاب آزمون تا دیدن نتیجه.</h2>
                <p>مسیر شرکت در آزمون در پنل دانش‌آموزی چکاد دنبال می‌شود.</p>
                <Link href="/dashboard/exams" className="exams-process-link">رفتن به پنل آزمون‌ها <span>←</span></Link>
              </header>
              <div className="exams-steps-list">
                {steps.map((step) => (
                  <article className="exams-step" key={step.number}>
                    <div className="exams-step-marker">
                      <span>{step.number}</span>
                      <i />
                    </div>
                    <div className="exams-step-content">
                      <div className="exams-step-title">
                        <h3>{step.title}</h3>
                        <b aria-hidden="true">{step.icon}</b>
                      </div>
                      <p>{step.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="exams-faq-section">
          <div className="container exams-faq-layout">
            <header className="exams-section-heading exams-faq-heading">
              <span className="exams-eyebrow">HELP CENTER</span>
              <h2>پرسش‌های متداول</h2>
              <p>اگر درباره‌ی ثبت‌نام، زمان آزمون یا کارنامه سؤالی داری، پاسخ را اینجا پیدا کن.</p>
            </header>
            <div className="exams-faq-list">
              {faqs.map((item, index) => (
                <details className="exams-faq-item" key={item.question}>
                  <summary>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <b>{item.question}</b>
                    <i aria-hidden="true">+</i>
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="exams-final-section">
          <div className="container">
            <div className="exams-final-panel">
              <div>
                <span>YOUR STUDENT PORTAL</span>
                <h2>نوبت توست که آزمون بعدی را انتخاب کنی.</h2>
                <p>وارد پنل شو تا آزمون‌های منتشرشده برای رشته حسابت را ببینی.</p>
              </div>
              <Link href="/dashboard/exams">ورود به پنل آزمون‌ها <b>←</b></Link>
              <strong aria-hidden="true">∑</strong>
            </div>
          </div>
        </section>
      </main>
    </CmsPageOverride>
  );
}
