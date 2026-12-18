import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CmsPageRenderer } from "../../../components/cms-page-renderer";
import { buildContentMetadata } from "../../../lib/content-seo";
import { getCmsPage } from "../../../lib/cms-pages";
import { isValidContentSlug } from "../../../lib/routes";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 120)) return { title: "صفحه پیدا نشد", robots: { index: false, follow: false }, alternates: null };
  const page = await getCmsPage(slug);
  if (!page) return { title: "صفحه پیدا نشد", robots: { index: false, follow: false } };

  return buildContentMetadata({
    record: page,
    title: page.title,
    description: page.description,
    pathname: `/pages/${page.slug}`,
    featureImageUrl: page.image_url,
    featureImageAlt: page.image_alt,
  });
}

export default async function CmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 120)) notFound();
  const page = await getCmsPage(slug);
  if (!page) notFound();

  return <CmsPageRenderer page={page} />;
}
