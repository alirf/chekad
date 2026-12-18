import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../components/site-ui";
import { MarkdownContent } from "../../../components/markdown-content";
import { buildContentMetadata, type SEORecord } from "../../../lib/content-seo";
import { isValidContentSlug } from "../../../lib/routes";

export const dynamic = "force-dynamic";

type SetQuestion = { slug: string; title: string; prompt: string; solution_explanation?: string | null; topic: string; difficulty: string };
type PublicQuestionSet = {
  slug: string;
  title: string;
  description: string;
  track: string;
  field: string;
  topic?: string | null;
  questions: SetQuestion[];
} & SEORecord;

async function getQuestionSet(slug: string): Promise<PublicQuestionSet | null> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/question-sets/" + encodeURIComponent(slug), origin), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for question set ${slug}`);
  return await response.json() as PublicQuestionSet;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) return { title: "مجموعه سؤال پیدا نشد", robots: { index: false, follow: false } };
  const set = await getQuestionSet(slug);
  if (!set) return { title: "مجموعه سؤال پیدا نشد", robots: { index: false, follow: false } };
  return buildContentMetadata({
    record: set,
    title: set.title,
    description: set.description,
    pathname: "/question-sets/" + set.slug,
    openGraphType: "article",
    locale: "fa_IR",
  });
}

export default async function QuestionSetDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) notFound();
  const set = await getQuestionSet(slug);
  if (!set) notFound();
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <Breadcrumbs items={[
          { href: "/", label: "خانه" },
          { href: "/question-sets", label: "مجموعه سؤال‌ها" },
          { label: set.title },
        ]} />
        <header className="mb-8">
          <p className="eyebrow">{set.field} {set.topic ? "· " + set.topic : ""}</p>
          <h1 className="section-heading">{set.title}</h1>
          {set.description ? <p className="leading-8 text-slate-600">{set.description}</p> : null}
        </header>
        <div className="grid gap-5">
          {set.questions.map((question, index) => (
            <article key={question.slug} className="rounded-2xl border border-slate-200 bg-white p-6">
              <p className="mb-2 text-xs font-bold text-teal-700">سؤال {index + 1} · {question.topic} · {question.difficulty}</p>
              <h2 className="mb-3 text-lg font-extrabold text-slate-900">
                <Link href={"/questions/" + question.slug}>{question.title}</Link>
              </h2>
              <MarkdownContent source={question.prompt} />
              {question.solution_explanation ? (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <h3 className="mb-2 font-bold text-slate-800">توضیح راه‌حل</h3>
                  <MarkdownContent source={question.solution_explanation} />
                </div>
              ) : null}
            </article>
          ))}
        </div>
        <Link href="/question-sets" className="mt-7 inline-flex text-sm font-bold text-blue-700">بازگشت به مجموعه سؤال‌ها</Link>
      </div>
    </main>
  );
}
