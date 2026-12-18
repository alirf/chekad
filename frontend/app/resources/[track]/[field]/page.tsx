import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../../components/site-ui";
import { buildContentMetadata } from "../../../../lib/content-seo";
import { getResourceCategories, getResourcePage, RESOURCE_TRACKS } from "../../../../lib/resource-center";
import { isValidResourceTrackField } from "../../../../lib/routes";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ track: string; field: string }> }): Promise<Metadata> {
  const { track, field } = await params;
  if (!isValidResourceTrackField(track, field)) return { title: "منابع پیدا نشد", robots: { index: false, follow: false } };
  const title = RESOURCE_TRACKS[track as keyof typeof RESOURCE_TRACKS].fields.find((item) => item.value === field)?.title || "منابع آموزشی";
  const page = await getResourcePage({ track, field, page: 1, pageSize: 1 });
  return buildContentMetadata({ record: {}, title: `${title} | مرکز منابع چکاد`, description: `منابع آموزشی منتشرشده و دارای مجوز برای ${title}.`, pathname: `/resources/${track}/${field}`, defaultIndex: page.pagination.total > 0, locale: "fa_IR" });
}

export default async function ResourceFieldPage({ params }: { params: Promise<{ track: string; field: string }> }) {
  const { track, field } = await params;
  if (!isValidResourceTrackField(track, field)) notFound();
  const trackEntry = RESOURCE_TRACKS[track as keyof typeof RESOURCE_TRACKS];
  const fieldTitle = trackEntry.fields.find((item) => item.value === field)?.title || "منابع آموزشی";
  const [categories, page] = await Promise.all([getResourceCategories(track, field), getResourcePage({ track, field, page: 1, pageSize: 20 })]);
  const roots = categories.filter((category) => category.parent_id === null);
  return (
    <main id="main-content" className="content-section"><div className="container content-narrow" dir="rtl">
      <Breadcrumbs items={[{ href: "/", label: "خانه" }, { href: "/resources", label: "مرکز منابع" }, { href: `/resources/${track}`, label: trackEntry.title }, { label: fieldTitle }]} />
      <h1 className="section-heading">{fieldTitle}</h1>
      <p className="mb-7 leading-8 text-slate-600">فهرست دسته‌ها و منابع منتشرشده در این گروه آموزشی. فقط محتوای واقعی و دارای مجوز نمایش داده می‌شود.</p>
      {roots.length > 0 && <section className="mb-8"><h2 className="mb-3 text-lg font-extrabold">دسته‌بندی‌ها</h2><ul className="grid gap-3 sm:grid-cols-2">{roots.map((category) => <li key={category.id}><Link href={`/resources/${track}/${field}/categories/${category.slug}`} className="block rounded-xl border border-slate-200 bg-white p-4 font-bold hover:border-blue-400">{category.title}</Link></li>)}</ul></section>}
      <section><h2 className="mb-3 text-lg font-extrabold">منابع منتشرشده</h2>{page.items.length ? <ul className="grid gap-3">{page.items.map((item) => <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-4"><Link href={`/resources/${track}/${field}/items/${item.slug}`} className="font-bold text-slate-900 hover:text-blue-700">{item.title}</Link>{item.description && <p className="mt-2 text-sm leading-7 text-slate-600">{item.description}</p>}</li>)}</ul> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">هنوز منبع عمومی و مجاز در این گروه ثبت نشده است.</p>}</section>
    </div></main>
  );
}
