import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";
async function getArchiveCount(): Promise<number> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/resources", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while loading /resources`);
  const records = await response.json() as unknown;
  return Array.isArray(records) ? records.length : 0;
}

export async function generateMetadata(): Promise<Metadata> {
  const count = await getArchiveCount();
  return {
    title: "مرکز منابع چکاد | کتاب‌ها و جزوه‌ها",
    description: "فهرست کتاب‌ها و منابع آموزشی چکاد؛ فایل‌های قابل دریافت فقط پس از تأیید مجوز انتشار نمایش داده می‌شوند.",
    alternates: { canonical: "/resources" },
    robots: { index: count > 0, follow: true },
  };
}

type PublicResource = {
  slug: string;
  title: string;
  description: string;
  track: string;
  field: string;
  resource_type: "book" | "pdf";
  author?: string | null;
  publisher?: string | null;
  publication_year?: number | null;
};

async function getResources(): Promise<PublicResource[]> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/resources", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing public resources`);
  return await response.json() as PublicResource[];
}

export default async function ResourcesPage() {
  const resources = await getResources();
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <p className="eyebrow">CHEKAD · RESOURCE CENTER</p>
        <h1 className="section-heading">مرکز منابع آموزشی</h1>
        <p className="mb-8 leading-8 text-slate-600">اطلاعات کتاب‌ها و منابع مرتبط با مسیر المپیاد و کنکور. فایل‌های PDF تنها با مجوز مستند و پس از بررسی منتشر می‌شوند.</p>
        {resources.length ? (
          <ul className="grid gap-4">
            {resources.map((resource) => (
              <li key={resource.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
                <Link
                  href={"/resources/" + resource.track + "/" + resource.field + "/items/" + resource.slug}
                  className="text-lg font-extrabold text-slate-900 hover:text-blue-700"
                >{resource.title}</Link>
                {resource.description ? <p className="mt-2 text-sm leading-7 text-slate-600">{resource.description}</p> : null}
                <p className="mt-2 text-xs text-slate-500">
                  {resource.author ? resource.author : ""}{resource.publisher ? " · " + resource.publisher : ""}{resource.publication_year ? " · " + resource.publication_year : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-8 text-slate-600">در حال حاضر منبعی با مجوز انتشار تأییدشده برای نمایش عمومی ثبت نشده است.</p>}
      </div>
    </main>
  );
}
