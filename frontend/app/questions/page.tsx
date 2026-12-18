import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";
async function getArchiveCount(): Promise<number> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/questions", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while loading /questions`);
  const records = await response.json() as unknown;
  return Array.isArray(records) ? records.length : 0;
}

export async function generateMetadata(): Promise<Metadata> {
  const count = await getArchiveCount();
  return {
    title: "بانک سؤال چکاد | پرسش‌های آموزشی",
    description: "بانک سؤال آموزشی چکاد با تفکیک رشته، مبحث و سطح دشواری؛ فقط سؤال‌های دارای مجوز انتشار نمایش داده می‌شوند.",
    alternates: { canonical: "/questions" },
    robots: { index: count > 0, follow: true },
  };
}

type QuestionSummary = {
  slug: string;
  title: string;
  topic: string;
  track: string;
  field: string;
  difficulty: string;
  question_type: string;
};

async function getQuestions(): Promise<QuestionSummary[]> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/questions", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing public questions`);
  return await response.json() as QuestionSummary[];
}

export default async function QuestionsPage() {
  const questions = await getQuestions();
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <p className="eyebrow">CHEKAD · QUESTION BANK</p>
        <h1 className="section-heading">بانک سؤال چکاد</h1>
        <p className="mb-8 leading-8 text-slate-600">سؤال‌های آموزشی منتشرشده، با مشخصات رشته و مبحث. محتوای این بخش فقط پس از بررسی مجوز انتشار نمایش داده می‌شود.</p>
        {questions.length ? (
          <ul className="grid gap-4">
            {questions.map((question) => (
              <li key={question.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
                <Link href={"/questions/" + question.slug} className="text-lg font-extrabold text-slate-900 hover:text-blue-700">{question.title}</Link>
                <p className="mt-2 text-sm text-slate-500">{question.field === "physics" ? "فیزیک" : question.field === "computer" ? "کامپیوتر" : question.field} · {question.topic} · {question.difficulty}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-8 text-slate-600">در حال حاضر سؤالِ تأییدشده‌ای برای نمایش عمومی وجود ندارد.</p>
        )}
      </div>
    </main>
  );
}
