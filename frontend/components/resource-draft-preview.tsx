"use client";

import { useEffect, useState } from "react";

type PreviewResource = {
  id: number; slug: string; title: string; description: string; track: string; field: string;
  topic?: string | null; resource_kind?: string; resource_type?: string; year?: number | null;
  stage?: string | null; author?: string | null; publisher?: string | null; publication_year?: number | null;
  translator?: string | null; edition?: string | null; page_count?: number | null;
  level?: string | null; audience?: string | null; round?: string | null;
  access_level?: "public" | "restricted"; source_reference?: string | null; source_owner?: string | null; license_name?: string | null;
  category_ids?: number[]; topic_ids?: number[]; topics?: Array<{ id: number; slug: string; title: string }>;
  cover_image_url?: string | null; cover_image_alt?: string | null; status: string;
  publication_permission_status?: string; permission_note?: string | null; seo_title?: string | null;
  seo_description?: string | null; canonical_path?: string | null; robots_index?: boolean;
  attachments?: Array<{ id: number; display_title: string; attachment_kind: string; status: string; publication_permission_status: string; size_bytes: number; pdf_title?: string | null; pdf_author?: string | null; pdf_subject?: string | null; pdf_keywords?: string[]; pdf_language?: string | null }>;
};

export function ResourceDraftPreview({ resourceId }: { resourceId: number }) {
  const [resource, setResource] = useState<PreviewResource | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mediaPreviewUrls, setMediaPreviewUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/content/admin/media", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return [];
        const data = await response.json().catch(() => []);
        return Array.isArray(data) ? data as Array<{ url: string; preview_url: string }> : [];
      })
      .then((items) => {
        if (!active) return;
        const map: Record<string, string> = {};
        for (const item of items) map[item.url] = item.preview_url;
        setMediaPreviewUrls(map);
      })
      .catch(() => undefined);
    fetch("/api/content/admin/resources", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => []);
        if (!response.ok || !Array.isArray(data)) throw new Error("دریافت پیش‌نمایش منبع ناموفق بود.");
        const item = (data as PreviewResource[]).find((row) => row.id === resourceId);
        if (!item) throw new Error("منبع پیدا نشد یا دسترسی آن وجود ندارد.");
        if (active) setResource(item);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "خطای ارتباط"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [resourceId]);

  if (loading) return <p className="text-sm text-slate-500">در حال بارگذاری پیش‌نمایش…</p>;
  if (error || !resource) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error || "منبع پیدا نشد."}</p>;

  return (
    <main dir="rtl" className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-bold text-blue-700">پیش‌نمایش خصوصی · بدون ایندکس</p><h1 className="mt-1 text-2xl font-black text-slate-900">پیش‌نمایش منبع</h1></div>
        <a href="/admin/content" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold">بازگشت به مدیریت محتوا</a>
      </header>
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900">این صفحه فقط برای بازبینی مدیر است؛ وضعیت Draft و اطلاعات مجوز در آن نمایش داده می‌شود و به‌عنوان صفحه عمومی یا قابل ایندکس ارائه نمی‌شود.</p>
      <article className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-slate-100 px-3 py-1">{resource.status}</span><span className="rounded-full bg-slate-100 px-3 py-1">مجوز: {resource.publication_permission_status || "نامشخص"}</span><span className="rounded-full bg-slate-100 px-3 py-1">Noindex: {resource.robots_index ? "خیر" : "بله"}</span><span className="rounded-full bg-slate-100 px-3 py-1">دسترسی: {resource.access_level === "restricted" ? "محدود" : "عمومی"}</span></div>
        {resource.cover_image_url && <img src={mediaPreviewUrls[resource.cover_image_url] || resource.cover_image_url} alt={resource.cover_image_alt || ""} width={1200} height={675} className="mb-5 max-h-72 w-full rounded-xl object-contain" />}
        <p className="text-xs text-slate-500">{resource.track} · {resource.field} · {resource.resource_kind || resource.resource_type}</p>
        <h2 className="mt-2 text-2xl font-black text-slate-900">{resource.title}</h2>
        {resource.description && <p className="mt-4 whitespace-pre-line leading-8 text-slate-700">{resource.description}</p>}
        <dl className="mt-6 grid gap-3 sm:grid-cols-2 text-sm">
          {resource.topic && <div><dt className="text-xs text-slate-500">مبحث</dt><dd className="mt-1 font-bold">{resource.topic}</dd></div>}
          {resource.author && <div><dt className="text-xs text-slate-500">نویسنده</dt><dd className="mt-1 font-bold">{resource.author}</dd></div>}
          {resource.publisher && <div><dt className="text-xs text-slate-500">ناشر</dt><dd className="mt-1 font-bold">{resource.publisher}</dd></div>}
          {resource.publication_year && <div><dt className="text-xs text-slate-500">سال انتشار</dt><dd className="mt-1 font-bold">{resource.publication_year}</dd></div>}
          {resource.year && <div><dt className="text-xs text-slate-500">سال آزمون</dt><dd className="mt-1 font-bold">{resource.year}</dd></div>}
          {resource.stage && <div><dt className="text-xs text-slate-500">مرحله</dt><dd className="mt-1 font-bold">{resource.stage}</dd></div>}
          {resource.level && <div><dt className="text-xs text-slate-500">سطح</dt><dd className="mt-1 font-bold">{resource.level}</dd></div>}
          {resource.audience && <div><dt className="text-xs text-slate-500">مخاطب</dt><dd className="mt-1 font-bold">{resource.audience}</dd></div>}
          {resource.round && <div><dt className="text-xs text-slate-500">دور / نوبت</dt><dd className="mt-1 font-bold">{resource.round}</dd></div>}
          {resource.source_owner && <div><dt className="text-xs text-slate-500">مالک / صاحب اثر</dt><dd className="mt-1 font-bold">{resource.source_owner}</dd></div>}
          {resource.license_name && <div><dt className="text-xs text-slate-500">مجوز</dt><dd className="mt-1 font-bold">{resource.license_name}</dd></div>}
          {resource.source_reference && <div><dt className="text-xs text-slate-500">منبع</dt><dd className="mt-1 break-all font-bold" dir="ltr">{resource.source_reference}</dd></div>}
          {resource.topics?.length ? <div className="sm:col-span-2"><dt className="text-xs text-slate-500">مباحث متصل</dt><dd className="mt-1 font-bold">{resource.topics.map((topic) => topic.title).join("، ")}</dd></div> : null}
          {resource.category_ids?.length ? <div><dt className="text-xs text-slate-500">دسته‌بندی‌های متصل</dt><dd className="mt-1 font-bold">{resource.category_ids.join("، ")}</dd></div> : null}
        </dl>
        <section className="mt-7 border-t border-slate-200 pt-5">
          <h3 className="font-extrabold text-slate-900">پیش‌نمایش اطلاعات سئو</h3>
          <p className="mt-2 font-bold text-blue-800">{resource.seo_title || resource.title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">{resource.seo_description || resource.description}</p>
          <p className="mt-2 break-all text-xs text-slate-500" dir="ltr">{resource.canonical_path || `/resources/${resource.track}/${resource.field}/items/${resource.slug}`}</p>
        </section>
        <section className="mt-7 border-t border-slate-200 pt-5">
          <h3 className="font-extrabold text-slate-900">ضمیمه‌ها</h3>
          {resource.attachments?.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{resource.attachments.map((item) => <li key={item.id} className="rounded-lg border border-slate-200 p-3 text-sm"><p className="font-bold">{item.display_title}</p><p className="mt-1 text-xs text-slate-500">{item.attachment_kind} · {item.status} · مجوز {item.publication_permission_status} · {(item.size_bytes / 1024 / 1024).toFixed(2)} MB</p>{[item.pdf_title, item.pdf_author, item.pdf_subject, item.pdf_language].filter(Boolean).length > 0 && <p className="mt-1 text-xs text-slate-500">{[item.pdf_title, item.pdf_author, item.pdf_subject, item.pdf_language].filter(Boolean).join(" · ")}</p>}<a href={`/api/content/admin/resources/${resourceId}/attachments/${item.id}/download`} className="mt-2 inline-flex text-xs font-bold text-blue-700">بازکردن فایل PDF</a></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">ضمیمه‌ای ثبت نشده است.</p>}
        </section>
        {resource.permission_note && <p className="mt-6 rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">یادداشت مجوز: {resource.permission_note}</p>}
      </article>
    </main>
  );
}
