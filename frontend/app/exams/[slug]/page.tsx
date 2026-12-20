import { ResponsiveMediaImage } from "../../../components/responsive-media-image";
import type { MediaAssetMetadataMap } from "../../../lib/media";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageBreadcrumbs } from "../../../components/structured-data";
import { LearningPathLinks } from "../../../components/learning-path-links";
import { buildContentMetadata, type SEORecord } from "../../../lib/content-seo";
import { isValidContentSlug } from "../../../lib/routes";
import { PUBLIC_CACHE_TAGS, publicCacheOptions } from "../../../lib/public-cache";

type PublicExam = {
  slug: string; title: string; description: string;
  track: "olympiad" | "konkur";
  field: "physics" | "computer" | "humanities" | "mathematics" | "experimental_sciences";
  exam_type?: string | null; stage?: string | null; year?: number | null; session?: string | null;
  starts_at?: string | null; duration_minutes: number;
  status: "published" | "upcoming" | "closed" | "completed";
  cover_image_url?: string | null; cover_image_alt?: string | null; media_assets?: MediaAssetMetadataMap;
  published_at?: string | null; content_updated_at?: string | null; updated_at?: string | null;
} & SEORecord;

const getExam = cache(async (slug: string): Promise<PublicExam | null> => {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/exams/" + encodeURIComponent(slug), origin),
    publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.exams, PUBLIC_CACHE_TAGS.media]));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for exam ${slug}`);
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || (payload as PublicExam).slug !== slug) {
    throw new Error("Invalid public exam payload.");
  }
  return payload as PublicExam;
});

function fieldLabel(exam: PublicExam): string {
  if (exam.track === "olympiad") return exam.field === "physics" ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
  if (exam.field === "humanities") return "کنکور علوم انسانی";
  if (exam.field === "mathematics") return "کنکور ریاضی و فیزیک";
  return "کنکور علوم تجربی";
}
function displayDate(value?: string | null, withTime = false): string {
  if (!value) return "اعلام نشده";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "اعلام نشده";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "long",
    ...(withTime ? { timeStyle: "short" as const } : {}),
    timeZone: "Asia/Tehran",
  }).format(date);
}
const statusLabels: Record<PublicExam["status"], string> = {
  published: "ثبت‌نام فعال", upcoming: "پیش‌رو", closed: "ثبت‌نام بسته", completed: "برگزارشده",
};

type RelatedArticle = { slug: string; title: string; excerpt?: string };

async function getRelatedArticles(track: string, field: string, currentSlug: string): Promise<RelatedArticle[]> {
  try {
    const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
    const query = new URLSearchParams({ track, field, archive: "true", offset: "0", limit: "4" });
    const response = await fetch(new URL(`/articles?${query.toString()}`, origin),
      publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.articles]));
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object" || !Array.isArray((payload as { items?: unknown }).items)) return [];
    return ((payload as { items: unknown[] }).items).filter((item): item is RelatedArticle =>
      !!item && typeof item === "object" && typeof (item as RelatedArticle).slug === "string"
      && typeof (item as RelatedArticle).title === "string"
      && (item as RelatedArticle).slug !== currentSlug
    ).slice(0, 3);
  } catch {
    // Related content is optional; the exam page remains available if the archive is unavailable.
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) return { title: "آزمون پیدا نشد", robots: { index: false, follow: false } };
  const exam = await getExam(slug);
  if (!exam) return { title: "آزمون پیدا نشد", robots: { index: false, follow: false } };
  return buildContentMetadata({
    record: exam, title: exam.title, description: exam.description,
    pathname: `/exams/${exam.slug}`, featureImageUrl: exam.cover_image_url,
    featureImageAlt: exam.cover_image_alt, publishedTime: exam.published_at,
    modifiedTime: exam.content_updated_at, locale: "fa_IR",
  });
}

export default async function ExamDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) notFound();
  const exam = await getExam(slug);
  if (!exam) notFound();
  const relatedArticles = await getRelatedArticles(exam.track, exam.field, exam.slug);
  const taxonomy = fieldLabel(exam);
  const eventLabel = exam.track === "olympiad"
    ? (exam.stage?.trim() || exam.exam_type?.trim())
    : (exam.exam_type?.trim() || "آزمون کنکور");
  const actionHref = exam.track === "olympiad" ? "/dashboard/exams" : "/contact";
  const actionLabel = exam.track === "olympiad" ? "ورود به پنل آزمون‌ها" : "ارتباط با چکاد";

  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow">
        <PageBreadcrumbs pathname={`/exams/${slug}`} kind="exam"
          record={exam} description={exam.description} items={[
          { href: "/", label: "خانه" }, { href: "/exams", label: "آزمون‌ها" }, { label: exam.title },
        ]} />
        <article className="mt-8">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="rounded-full bg-blue-50 px-3 py-1 font-bold text-blue-700">{taxonomy}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1">{statusLabels[exam.status]}</span>
            {eventLabel ? <span>{eventLabel}</span> : null}
          </div>
          <h1 className="section-heading mt-5">{exam.title}</h1>
          {exam.description ? <p className="mt-4 whitespace-pre-wrap text-base leading-9 text-slate-700">{exam.description}</p> : null}
          {exam.cover_image_url ? <ResponsiveMediaImage src={exam.cover_image_url} media={exam.media_assets} alt={exam.cover_image_alt || undefined} fallbackAlt={exam.title}
            width={1200} height={675} sizes="(max-width: 780px) 100vw, 780px" priority
            className="my-7 w-full rounded-2xl object-cover" /> : null}
          <dl className="mt-7 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
            {exam.year ? <div><dt className="text-xs text-slate-500">سال آزمون</dt><dd className="mt-1 font-bold">{exam.year.toLocaleString("fa-IR")}</dd></div> : null}
            {exam.session ? <div><dt className="text-xs text-slate-500">نوبت</dt><dd className="mt-1 font-bold">{exam.session}</dd></div> : null}
            <div><dt className="text-xs text-slate-500">زمان برگزاری</dt><dd className="mt-1 font-bold">{displayDate(exam.starts_at, true)}</dd></div>
            <div><dt className="text-xs text-slate-500">مدت آزمون</dt><dd className="mt-1 font-bold">{exam.duration_minutes > 0 ? `${exam.duration_minutes.toLocaleString("fa-IR")} دقیقه` : "اعلام نشده"}</dd></div>
            {exam.published_at ? <div><dt className="text-xs text-slate-500">تاریخ انتشار</dt><dd className="mt-1 font-bold"><time dateTime={exam.published_at}>{displayDate(exam.published_at)}</time></dd></div> : null}
            {exam.content_updated_at && (!exam.published_at || exam.content_updated_at > exam.published_at) ? <div><dt className="text-xs text-slate-500">آخرین به‌روزرسانی محتوا</dt><dd className="mt-1 font-bold"><time dateTime={exam.content_updated_at}>{displayDate(exam.content_updated_at)}</time></dd></div> : null}
          </dl>
          <LearningPathLinks track={exam.track} field={exam.field} />
          {relatedArticles.length ? (
            <section aria-labelledby="related-exam-content" className="mt-8 border-t border-slate-200 pt-6">
              <h2 id="related-exam-content" className="mb-3 text-lg font-extrabold text-slate-900">مطالب مرتبط با این مسیر</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {relatedArticles.map((article) => (
                  <li key={article.slug} className="rounded-xl border border-slate-200 bg-white p-4">
                    <Link href={`/blog/${article.slug}`} className="font-bold text-slate-900 hover:text-blue-700">{article.title}</Link>
                    {article.excerpt ? <p className="mt-2 text-sm leading-6 text-slate-600">{article.excerpt}</p> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={actionHref} className="inline-flex items-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white">
              {actionLabel}
            </Link>
            <Link href="/exams" className="inline-flex items-center rounded-xl px-4 py-3 text-sm font-bold text-slate-600">بازگشت به فهرست آزمون‌ها</Link>
          </div>
        </article>
      </div>
    </main>
  );
}
