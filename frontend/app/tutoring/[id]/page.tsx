import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TutorProfile } from "../../../components/tutor-profile";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "پروفایل مدرس | چکاد",
  description: "سوابق علمی، تخصص‌ها، روش تدریس و نمونه آموزش مدرسان تخصصی چکاد را بررسی کنید.",
};

export default async function TutorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\\d+$/.test(id)) notFound();
  const tutorId = Number(id);
  if (!Number.isSafeInteger(tutorId) || tutorId < 1) notFound();
  return <TutorProfile id={tutorId} />;
}
