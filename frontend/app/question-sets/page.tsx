import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";
async function getArchiveCount(): Promise<number> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/question-sets", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while loading /question-sets`);
  const records = await response.json() as unknown;
  return Array.isArray(records) ? records.length : 0;
}

export async function generateMetadata(): Promise<Metadata> {
  const count = await getArchiveCount();
  return {
    title: "مجموعه سؤال‌های چکاد",
    description: "مجموعه‌های آموزشی بانک سؤال چکاد؛ فقط مجموعه‌های دارای مجوز انتشار و سؤال‌های تأییدشده نمایش داده می‌شوند.",
    alternates: { canonical: "/question-sets" },
    robots: { index: count > 0, follow: true },
  };
}

type PublicSet = { slug: string; title: string; description: string; track: string; field: string; topic?: string | null };

async function getSets(): Promise<PublicSet[]> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/question-sets", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing public question sets`);
  return await response.json() as PublicSet[];
}

export default async function QuestionSetsPage() {
  const sets = await getSets();
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <p className="eyebrow">CHEKAD · QUESTION SETS</p>
        <h1 className="section-heading">مجموعه سؤال‌ها</h1>
        <p className="mb-8 leading-8 text-slate-600">مجموعه‌های موضوعی از سؤال‌های منتشرشده و دارای مجوز؛ وضعیت انتشار هر مجموعه با وضعیت سؤال‌های عضو آن کنترل می‌شود.</p>
        {sets.length ? (
          <ul className="grid gap-4">
            {sets.map((set) => (
              <li key={set.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
                <Link href={"/question-sets/" + set.slug} className="text-lg font-extrabold text-slate-900 hover:text-blue-700">{set.title}</Link>
                {set.description ? <p className="mt-2 text-sm leading-7 text-slate-600">{set.description}</p> : null}
                <p className="mt-2 text-xs text-slate-500">{set.field} {set.topic ? "· " + set.topic : ""}</p>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-8 text-slate-600">در حال حاضر مجموعهٔ تأییدشده‌ای برای نمایش عمومی وجود ندارد.</p>}
      </div>
    </main>
  );
}
