import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CmsPageRenderer } from "../../../../../components/cms-page-renderer";
import {
  CmsPagePreviewAccessError,
  getCmsPagePreview,
} from "../../../../../lib/cms-page-preview";
import { isValidContentSlug } from "../../../../../lib/routes";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "پیش‌نمایش محتوا | پنل مدیریت چکاد",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noarchive: true,
    },
  },
  alternates: null,
};

export default async function CmsPagePreview({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 120)) notFound();

  let page;
  try {
    page = await getCmsPagePreview(slug);
  } catch (error) {
    if (error instanceof CmsPagePreviewAccessError) {
      redirect("/admin/login");
    }
    throw error;
  }

  if (!page) notFound();
  return <CmsPageRenderer page={page} preview />;
}
