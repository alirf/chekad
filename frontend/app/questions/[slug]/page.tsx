import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../components/site-ui";
import { MarkdownContent } from "../../../components/markdown-content";
import { buildContentMetadata, type SEORecord } from "../../../lib/content-seo";
import { isValidContentSlug } from "../../../lib/routes";

export const dynamic = "force-dynamic";

type PublicQuestion = {
  id: number;
  slug: string;
  title: string;
  prompt: string;
  track: "olympiad" | "konkur";
  field: string;
  topic: string;
  difficulty: string;
  question_type: string;
  year?: number | null;
  stage?: string | null;
  source_owner: string;
  source_reference?: string | null;
  solution_explanation?: string | null;
} & SEORecord;

async function getQuestion(slug: string): Promise<PublicQuestion | null> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/questions/" + encodeURIComponent(slug), origin), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for question ${slug}`);
  return await response.json() as PublicQuestion;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) return { title: "سؤال پیدا نشد", robots: { index: false, follow: false } };
  const question = await getQuestion(slug);
  if (!question) return { title: "سؤال پیدا نشد", robots: { index: false, follow: false } };
  return buildContentMetadata({
    record: question,
    title: question.title,
    description: question.topic + " · " + question.difficulty,
    pathname: "/questions/" + question.slug,
    openGraphType: "article",
    locale: "fa_IR",
  });
}

export default async function QuestionDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) notFound();
  const question = await getQuestion(slug);
  if (!question) notFound();
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <Breadcrumbs items={[
          { href: "/", label: "خانه" },
          { href: "/questions", label: "بانک سؤال" },
          { label: question.title },
        ]} />
        <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
          <p className="eyebrow">{question.field === "physics" ? "المپیاد فیزیک" : question.field === "computer" ? "المپیاد کامپیوتر" : question.field}</p>
          <h1 className="section-heading">{question.title}</h1>
          <p className="mb-6 text-sm text-slate-500">{question.topic} · {question.difficulty}{question.year ? " · " + question.year : ""}{question.stage ? " · " + question.stage : ""}</p>
          <section aria-labelledby="question-prompt">
            <h2 id="question-prompt" className="mb-3 text-lg font-extrabold text-slate-900">صورت سؤال</h2>
            <MarkdownContent source={question.prompt} />
          </section>
          {question.solution_explanation ? (
            <section aria-labelledby="question-solution" className="mt-8 border-t border-slate-100 pt-6">
              <h2 id="question-solution" className="mb-3 text-lg font-extrabold text-slate-900">توضیح راه‌حل</h2>
              <MarkdownContent source={question.solution_explanation} />
            </section>
          ) : null}
          <footer className="mt-8 border-t border-slate-100 pt-5 text-xs leading-7 text-slate-500">
            منبع: {question.source_owner}{question.source_reference ? " · " + question.source_reference : ""}
          </footer>
        </article>
        <Link href="/questions" className="mt-6 inline-flex text-sm font-bold text-blue-700">بازگشت به بانک سؤال</Link>
      </div>
    </main>
  );
}
