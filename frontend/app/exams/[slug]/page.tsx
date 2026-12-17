import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../components/site-ui";
import { canonicalUrl } from "../../../lib/public-seo";
import { isValidContentSlug } from "../../../lib/routes";

type PublicExam = {
  slug: string;
  title: string;
  description: string;
  field: "physics" | "computer";
  stage: string;
  starts_at: string;
  duration_minutes: number;
  registration_url?: string | null;
  status: "published" | "upcoming" | "closed" | "completed";
  cover_image_url?: string | null;
};

async function getExam(slug: string): Promise<PublicExam | null> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/exams", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing public exams`);
  const exams = await response.json() as PublicExam[];
  return exams.find((exam) => exam.slug === slug) || null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) return { title: "آزمون پیدا نشد", robots: { index: false, follow: false }, alternates: { canonical: undefined } };
  const exam = await getExam(slug);
  if (!exam) return { title: "آزمون پیدا نشد", robots: { index: false, follow: false } };

  return {
    title: exam.title,
    description: exam.description || undefined,
    alternates: { canonical: canonicalUrl(`/exams/${exam.slug}`) },
    openGraph: {
      type: "website",
      title: exam.title,
      description: exam.description || undefined,
      images: exam.cover_image_url ? [exam.cover_image_url] : undefined,
    },
  };
}

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) notFound();
  const exam = await getExam(slug);
  if (!exam) notFound();

  const fieldLabel = exam.field === "physics" ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
  const statusLabel = {
    published: "منتشرشده",
    upcoming: "پیش‌رو",
    closed: "ثبت‌نام بسته",
    completed: "برگزارشده",
  }[exam.status];

  return (
    <main id="main-content">
      <Breadcrumbs items={[
        { href: "/", label: "خانه" },
        { href: "/exams", label: "آزمون‌ها" },
        { label: exam.title },
      ]} />
      <article className="content-section">
        <div className="container content-narrow">
          <span className="eyebrow">{fieldLabel}</span>
          <h1 className="section-heading">{exam.title}</h1>
          <p className="text-sm text-slate-500">{statusLabel}{exam.stage ? ` · ${exam.stage}` : ""}</p>
          {exam.cover_image_url && <img src={exam.cover_image_url} alt={exam.title} className="my-7 w-full rounded-2xl object-cover" />}
          {exam.description && <p className="whitespace-pre-wrap leading-9 text-slate-700">{exam.description}</p>}
          {exam.starts_at && <p className="mt-4 text-sm text-slate-600">زمان برگزاری: {exam.starts_at}</p>}
          {exam.duration_minutes > 0 && <p className="mt-2 text-sm text-slate-600">مدت آزمون: {exam.duration_minutes} دقیقه</p>}
          {exam.registration_url && exam.status !== "closed" && exam.status !== "completed" && (
            <a href={exam.registration_url} rel="noreferrer" className="mt-7 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white">اطلاعات ثبت‌نام</a>
          )}
        </div>
      </article>
    </main>
  );
}
