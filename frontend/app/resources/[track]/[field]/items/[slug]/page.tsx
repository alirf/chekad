import { ResponsiveMediaImage } from "../../../../../../components/responsive-media-image";
import type { MediaAssetMetadataMap } from "../../../../../../lib/media";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBreadcrumbs } from "../../../../../../components/structured-data";
import { LearningPathLinks } from "../../../../../../components/learning-path-links";
import { learningPathBreadcrumbs } from "../../../../../../lib/taxonomy";
import { buildContentMetadata, type SEORecord } from "../../../../../../lib/content-seo";
import { getResourceCategories, RESOURCE_TRACKS, type ResourceCategory } from "../../../../../../lib/resource-center";
import { isValidContentSlug, isValidResourceTrackField } from "../../../../../../lib/routes";
import { PUBLIC_CACHE_TAGS, publicCacheOptions } from "../../../../../../lib/public-cache";

type PublicResource = {
  id: number;
  slug: string;
  title: string;
  description: string;
  track: string;
  field: string;
  resource_type: "book" | "pdf";
  resource_kind?: string;
  year?: number | null;
  stage?: string | null;
  exam_organization?: string | null;
  translator?: string | null;
  edition?: string | null;
  page_count?: number | null;
  topic?: string | null;
  category_id?: number | null;
  category_ids?: number[];
  categories?: Array<{ id: number; slug: string; title: string }>;
  topic_ids?: number[];
  topics?: Array<{ id: number; slug: string; title: string }>;
  level?: string | null;
  audience?: string | null;
  round?: string | null;
  access_level?: "public" | "restricted";
  source_reference?: string | null;
  source_owner?: string | null;
  license_name?: string | null;
  cover_image_url?: string | null;
  cover_image_alt?: string | null;
  media_assets?: MediaAssetMetadataMap;
  attachments?: Array<{ id: number; display_title: string; description: string; attachment_kind: "booklet" | "answer_key" | "solution" | "supplement"; size_bytes: number; download_url: string; pdf_title?: string | null; pdf_author?: string | null; pdf_subject?: string | null; pdf_keywords?: string[]; pdf_language?: string | null }>;
  related_resources?: Array<{ id: number; slug: string; title: string; description: string; resource_kind: string; resource_type: "book" | "pdf"; year?: number | null; author?: string | null }>;
  author?: string | null;
  publisher?: string | null;
  publication_year?: number | null;
  isbn?: string | null;
  language?: string | null;
  download_url?: string | null;
} & SEORecord;

async function getResource(track: string, field: string, slug: string): Promise<PublicResource | null> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const path = `/resources/${track}/${field}/items/${encodeURIComponent(slug)}`;
  const response = await fetch(new URL(path, origin),
    publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.resources, PUBLIC_CACHE_TAGS.media]));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for resource ${slug}`);
  return await response.json() as PublicResource;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ track: string; field: string; slug: string }>;
}): Promise<Metadata> {
  const { track, field, slug } = await params;
  if (!isValidResourceTrackField(track, field) || !isValidContentSlug(slug, 160)) {
    return { title: "منبع پیدا نشد", robots: { index: false, follow: false } };
  }
  const resource = await getResource(track, field, slug);
  if (!resource) return { title: "منبع پیدا نشد", robots: { index: false, follow: false } };
  return buildContentMetadata({
    record: resource,
    title: resource.title,
    description: resource.description,
    pathname: `/resources/${track}/${field}/items/${resource.slug}`,
    locale: "fa_IR",
  });
}

export default async function ResourceDetailPage({
  params,
}: {
  params: Promise<{ track: string; field: string; slug: string }>;
}) {
  const { track, field, slug } = await params;
  if (!isValidResourceTrackField(track, field) || !isValidContentSlug(slug, 160)) notFound();
  const resource = await getResource(track, field, slug);
  if (!resource) notFound();
  const categories = resource.category_id ? await getResourceCategories(track, field) : [];
  const trackEntry = RESOURCE_TRACKS[track as keyof typeof RESOURCE_TRACKS];
  const fieldTitle = trackEntry.fields.find((item) => item.value === field)?.title || field;
  const categoryChain: ResourceCategory[] = [];
  let category = categories.find((item) => item.id === resource.category_id);
  while (category) {
    categoryChain.unshift(category);
    const parentId = category.parent_id;
    category = parentId ? categories.find((item) => item.id === parentId) : undefined;
  }
  const linkedCategories = categories.filter((item) => (resource.category_ids || (resource.category_id ? [resource.category_id] : [])).includes(item.id));
  const categoryPathFor = (categoryId: number) => {
    const chain: ResourceCategory[] = [];
    let cursor = categories.find((item) => item.id === categoryId);
    while (cursor) {
      chain.unshift(cursor);
      const parentId: number | null = cursor.parent_id;
      cursor = parentId !== null ? categories.find((item) => item.id === parentId) : undefined;
    }
    return chain.map((item) => item.slug).join("/");
  };
  const kindLabels: Record<string, string> = {
    book: "کتاب", pdf: "فایل PDF", handout: "جزوه و درس‌نامه",
    sample_question: "نمونه سؤال", problem_set: "مجموعه مسئله",
    past_exam: "آزمون سال‌های گذشته", past_exam_answer: "پاسخ‌نامه آزمون",
    solution: "راه‌حل تشریحی",
  };
  const kindLabel = kindLabels[resource.resource_kind || resource.resource_type] || "منبع آموزشی";
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <PageBreadcrumbs pathname={`/resources/${track}/${field}/items/${slug}`} kind="resource"
          record={resource} description={resource.description} kindLabel={kindLabel} items={[
          ...learningPathBreadcrumbs(track as "olympiad" | "konkur", field as "physics" | "computer" | "humanities" | "mathematics" | "experimental_sciences", true),
          ...categoryChain.map((item, index) => ({
            href: `/resources/${track}/${field}/categories/${categoryChain.slice(0, index + 1).map((part) => part.slug).join("/")}`,
            label: item.title,
          })),
          { label: resource.title },
        ]} />
        <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
          <p className="eyebrow">{kindLabel} · {fieldTitle}</p>
          <h1 className="section-heading">{resource.title}</h1>
          {resource.cover_image_url ? <ResponsiveMediaImage src={resource.cover_image_url} media={resource.media_assets} alt={resource.cover_image_alt || undefined} fallbackAlt={resource.title} width={1200} height={675} sizes="(max-width: 780px) 100vw, 780px" className="mb-6 max-h-80 w-full rounded-2xl object-contain" priority fit="contain" /> : null}
          {resource.description ? <p className="whitespace-pre-line leading-8 text-slate-700">{resource.description}</p> : null}
          {resource.topic ? <p className="mt-4 text-sm text-slate-600">مبحث: <span className="font-bold text-slate-800">{resource.topic}</span></p> : null}
          {resource.topics?.length ? <div className="mt-4 flex flex-wrap gap-2">{resource.topics.map((topic) => <span key={topic.id} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">{topic.title}</span>)}</div> : null}
          {linkedCategories.length ? <div className="mt-4 flex flex-wrap items-center gap-2"><span className="text-xs text-slate-500">دسته‌بندی‌ها:</span>{linkedCategories.map((item) => <Link key={item.id} href={`/resources/${track}/${field}/categories/${categoryPathFor(item.id)}`} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700">{item.title}</Link>)}</div> : null}
          <dl className="mt-7 grid gap-3 sm:grid-cols-2">
            {resource.author ? <div><dt className="text-xs text-slate-500">نویسنده</dt><dd id="author" className="mt-1 font-bold">{resource.author}</dd></div> : null}
            {resource.translator ? <div><dt className="text-xs text-slate-500">مترجم</dt><dd id="translator" className="mt-1 font-bold">{resource.translator}</dd></div> : null}
            {resource.publisher ? <div><dt className="text-xs text-slate-500">ناشر</dt><dd id="publisher" className="mt-1 font-bold">{resource.publisher}</dd></div> : null}
            {resource.edition ? <div><dt className="text-xs text-slate-500">ویرایش</dt><dd className="mt-1 font-bold">{resource.edition}</dd></div> : null}
            {resource.publication_year ? <div><dt className="text-xs text-slate-500">سال انتشار</dt><dd className="mt-1 font-bold">{resource.publication_year}</dd></div> : null}
            {resource.year ? <div><dt className="text-xs text-slate-500">سال آزمون / آرشیو</dt><dd className="mt-1 font-bold">{resource.year}</dd></div> : null}
            {resource.stage ? <div><dt className="text-xs text-slate-500">مرحله / نوبت</dt><dd className="mt-1 font-bold">{resource.stage}</dd></div> : null}
            {resource.exam_organization ? <div><dt className="text-xs text-slate-500">برگزارکننده</dt><dd className="mt-1 font-bold">{resource.exam_organization}</dd></div> : null}
            {resource.page_count ? <div><dt className="text-xs text-slate-500">تعداد صفحه</dt><dd className="mt-1 font-bold">{resource.page_count}</dd></div> : null}
            {resource.isbn ? <div><dt className="text-xs text-slate-500">ISBN</dt><dd className="mt-1 font-bold" dir="ltr">{resource.isbn}</dd></div> : null}
            {resource.language ? <div><dt className="text-xs text-slate-500">زبان</dt><dd className="mt-1 font-bold">{resource.language}</dd></div> : null}
            {resource.level ? <div><dt className="text-xs text-slate-500">سطح</dt><dd className="mt-1 font-bold">{resource.level}</dd></div> : null}
            {resource.audience ? <div><dt className="text-xs text-slate-500">مخاطب</dt><dd className="mt-1 font-bold">{resource.audience}</dd></div> : null}
            {resource.round ? <div><dt className="text-xs text-slate-500">دور / نوبت</dt><dd className="mt-1 font-bold">{resource.round}</dd></div> : null}
            {resource.source_owner ? <div><dt className="text-xs text-slate-500">مالک / صاحب اثر</dt><dd className="mt-1 font-bold">{resource.source_owner}</dd></div> : null}
            {resource.license_name ? <div><dt className="text-xs text-slate-500">مجوز</dt><dd className="mt-1 font-bold">{resource.license_name}</dd></div> : null}
            {resource.source_reference ? <div><dt className="text-xs text-slate-500">منبع</dt><dd className="mt-1 break-all font-bold" dir="ltr">{resource.source_reference}</dd></div> : null}
          </dl>
          <LearningPathLinks track={track} field={field} />
          {resource.download_url ? (
            <a href={resource.download_url} rel="noreferrer" className="mt-8 inline-flex rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">دریافت فایل PDF</a>
          ) : null}
          {resource.attachments?.length ? (
            <section className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="mb-3 text-lg font-extrabold text-slate-900">فایل‌های مرتبط</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {resource.attachments.map((attachment) => (
                  <li key={attachment.id} className="rounded-xl border border-slate-200 p-4">
                    <p className="font-bold text-slate-800">{attachment.display_title}</p>
                    {attachment.description ? <p className="mt-1 text-sm leading-6 text-slate-600">{attachment.description}</p> : null}
                    <p className="mt-2 text-xs text-slate-500">{attachment.attachment_kind === "booklet" ? "دفترچه" : attachment.attachment_kind === "answer_key" ? "پاسخ‌نامه" : attachment.attachment_kind === "solution" ? "راه‌حل تشریحی" : "ضمیمه"} · {(attachment.size_bytes / 1024 / 1024).toFixed(2)} MB</p>
                    {(attachment.pdf_title || attachment.pdf_author || attachment.pdf_subject || attachment.pdf_language) && <p className="mt-2 text-xs leading-6 text-slate-500">{[attachment.pdf_title, attachment.pdf_author, attachment.pdf_subject, attachment.pdf_language].filter(Boolean).join(" · ")}</p>}
                    {attachment.pdf_keywords?.length ? <p className="mt-1 text-[11px] text-slate-400">کلیدواژه‌ها: {attachment.pdf_keywords.join("، ")}</p> : null}
                    <a href={attachment.download_url} rel="noreferrer" className="mt-3 inline-flex text-sm font-bold text-blue-700">دریافت فایل</a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {resource.related_resources?.length ? (
            <section className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="mb-3 text-lg font-extrabold text-slate-900">منابع مرتبط</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {resource.related_resources.map((item) => <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-4"><Link href={`/resources/${track}/${field}/items/${item.slug}`} className="font-bold text-slate-900 hover:text-blue-700">{item.title}</Link><p className="mt-2 text-xs text-slate-500">{item.author || ""}{item.year ? ` · ${item.year}` : ""}</p>{item.description && <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>}</li>)}
              </ul>
            </section>
          ) : null}
        </article>
        <Link href="/resources" className="mt-6 inline-flex text-sm font-bold text-blue-700">بازگشت به منابع آموزشی</Link>
      </div>
    </main>
  );
}
