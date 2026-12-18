import type { Metadata } from "next";
import { ResourceDraftPreview } from "../../../../../../../components/resource-draft-preview";

export const metadata: Metadata = {
  title: "پیش‌نمایش خصوصی منبع | پنل چکاد",
  robots: { index: false, follow: false, nocache: true },
};

export default async function ResourcePreviewPage({ params }: { params: Promise<{ resourceId: string }> }) {
  const { resourceId } = await params;
  const id = Number(resourceId);
  if (!Number.isInteger(id) || id < 1) return <p className="text-sm text-red-700">شناسه منبع معتبر نیست.</p>;
  return <ResourceDraftPreview resourceId={id} />;
}
