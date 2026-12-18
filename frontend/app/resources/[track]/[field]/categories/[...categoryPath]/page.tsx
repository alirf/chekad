import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../../../../components/site-ui";
import { buildContentMetadata } from "../../../../../../lib/content-seo";
import { getResourceCategories, getResourcePage, type ResourceCategory } from "../../../../../../lib/resource-center";
import { isValidResourceTrackField } from "../../../../../../lib/routes";

export const dynamic = "force-dynamic";

async function resolveCategory(track: string, field: string, path: string[]) {
  const categories = await getResourceCategories(track, field);
  let parentId: number | null = null;
  let category: ResourceCategory | undefined;
  for (const slug of path) {
    category = categories.find((item) => item.parent_id === parentId && item.slug === slug);
    if (!category) return null;
    parentId = category.id;
  }
  return category ? { categories, category } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ track: string; field: string; categoryPath: string[] }> }): Promise<Metadata> {
  const { track, field, categoryPath } = await params;
  if (!isValidResourceTrackField(track, field) || !categoryPath?.length) return { title: "دسته پیدا نشد", robots: { index: false, follow: false } };
  const resolved = await resolveCategory(track, field, categoryPath);
  if (!resolved) return { title: "دسته پیدا نشد", robots: { index: false, follow: false } };
  const page = await getResourcePage({ track, field, categoryId: resolved.category.id, page: 1, pageSize: 1 });
  return buildContentMetadata({ record: resolved.category, title: resolved.category.title, description: resolved.category.description, pathname: `/resources/${track}/${field}/categories/${categoryPath.join("/")}`, defaultIndex: page.pagination.total > 0 && Boolean(resolved.category.description.trim()), locale: "fa_IR" });
}

export default async function ResourceCategoryPage({ params }: { params: Promise<{ track: string; field: string; categoryPath: string[] }> }) {
  const { track, field, categoryPath } = await params;
  if (!isValidResourceTrackField(track, field) || !categoryPath?.length) notFound();
  const resolved = await resolveCategory(track, field, categoryPath);
  if (!resolved) notFound();
  const { categories, category } = resolved;
  const [page, children] = await Promise.all([
    getResourcePage({ track, field, categoryId: category.id, page: 1, pageSize: 20 }),
    Promise.resolve(categories.filter((item) => item.parent_id === category.id)),
  ]);
  const chain: ResourceCategory[] = [];
  let cursor: ResourceCategory | undefined = category;
  while (cursor) {
    chain.unshift(cursor);
    const parentId = cursor.parent_id;
    cursor = parentId ? categories.find((item) => item.id === parentId) : undefined;
  }
  const crumbs = chain.map((item, index) => ({
    href: `/resources/${track}/${field}/categories/${chain.slice(0, index + 1).map((part) => part.slug).join("/")}`,
    label: item.title,
  }));
  return (
    <main id="main-content" className="content-section"><div className="container content-narrow" dir="rtl">
      <Breadcrumbs items={[{ href: "/", label: "خانه" }, { href: "/resources", label: "مرکز منابع" }, { href: `/resources/${track}`, label: track }, { href: `/resources/${track}/${field}`, label: field }, ...crumbs]} />
      <h1 className="section-heading">{category.title}</h1>
      {category.description && <p className="mb-7 leading-8 text-slate-600">{category.description}</p>}
      {children.length > 0 && <section className="mb-8"><h2 className="mb-3 text-lg font-extrabold">زیر‌دسته‌ها</h2><ul className="grid gap-3 sm:grid-cols-2">{children.map((child) => <li key={child.id}><Link href={`/resources/${track}/${field}/categories/${[...categoryPath, child.slug].join("/")}`} className="block rounded-xl border border-slate-200 bg-white p-4 font-bold hover:border-blue-400">{child.title}</Link></li>)}</ul></section>}
      <section><h2 className="mb-3 text-lg font-extrabold">منابع این دسته</h2>{page.items.length ? <ul className="grid gap-3">{page.items.map((item) => <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-4"><Link href={`/resources/${track}/${field}/items/${item.slug}`} className="font-bold text-slate-900 hover:text-blue-700">{item.title}</Link>{item.description && <p className="mt-2 text-sm leading-7 text-slate-600">{item.description}</p>}</li>)}</ul> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">در این دسته منبع عمومی منتشرشده‌ای وجود ندارد.</p>}</section>
    </div></main>
  );
}
