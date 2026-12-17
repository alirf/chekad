import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TutorProfile } from "../../../components/tutor-profile";

export const dynamic = "force-dynamic";

type TutorMetadata = {
  first_name?: string;
  last_name?: string;
  field?: "physics" | "computer";
  bio?: string | null;
  specialties?: string | null;
};

async function readTutor(id: number): Promise<TutorMetadata | null> {
  const base = (process.env.PEOPLE_INTERNAL_URL || "http://people-service:8000").replace(/\/$/, "");
  try {
    const response = await fetch(base + "/tutors/" + id, { cache: "no-store" });
    if (!response.ok) return null;
    return await response.json() as TutorMetadata;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!/^[0-9]+$/.test(id)) return { title: "پروفایل مدرس | چکاد" };
  const tutorId = Number(id);
  if (!Number.isSafeInteger(tutorId) || tutorId < 1) return { title: "پروفایل مدرس | چکاد" };
  const tutor = await readTutor(tutorId);
  if (!tutor) return { title: "پروفایل مدرس | چکاد" };
  const name = [tutor.first_name, tutor.last_name].filter(Boolean).join(" ").trim();
  const fieldLabel = tutor.field === "physics" ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
  const description = (tutor.bio || tutor.specialties || "سوابق علمی، تخصص‌ها، روش تدریس و نمونه آموزش این مدرس را در چکاد بررسی کنید.").slice(0, 160);
  return {
    title: name ? name + " | مدرس " + fieldLabel : "پروفایل مدرس | چکاد",
    description,
    openGraph: { title: name + " | مدرسان چکاد", description, type: "profile", locale: "fa_IR" },
  };
}

export default async function TutorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9]+$/.test(id)) notFound();
  const tutorId = Number(id);
  if (!Number.isSafeInteger(tutorId) || tutorId < 1) notFound();
  return <TutorProfile id={tutorId} />;
}
