import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TutorProfile } from "../../../components/tutor-profile";
import { buildContentMetadata } from "../../../lib/content-seo";
import { fetchPublicTutorProfile } from "../../../lib/server-people";

export const dynamic = "force-dynamic";

function parseProfileId(value: string): number | null {
  if (!/^[1-9][0-9]*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const tutorId = parseProfileId(id);
  if (tutorId === null) {
    return { title: "پروفایل مدرس | چکاد", robots: { index: false, follow: true } };
  }

  const tutor = await fetchPublicTutorProfile(tutorId);
  if (!tutor) {
    return { title: "پروفایل مدرس | چکاد", robots: { index: false, follow: true } };
  }

  const name = [tutor.first_name, tutor.last_name].filter(Boolean).join(" ").trim();
  const fieldLabel = tutor.field === "physics" ? "المپیاد فیزیک" : "المپیاد کامپیوتر";
  const description = tutor.bio || tutor.specialties || tutor.teaching_topics || tutor.teaching_method ||
    "مدرس " + fieldLabel + " در چکاد.";

  return buildContentMetadata({
    record: tutor,
    title: name ? name + " | مدرس " + fieldLabel : "پروفایل مدرس",
    description,
    pathname: "/tutoring/" + tutorId,
    featureImageUrl: tutor.image_url,
    featureImageAlt: tutor.image_alt,
    openGraphType: "profile",
    locale: "fa_IR",
  });
}

export default async function TutorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tutorId = parseProfileId(id);
  if (tutorId === null) notFound();

  const tutor = await fetchPublicTutorProfile(tutorId);
  if (!tutor) notFound();

  return <TutorProfile tutor={tutor} />;
}
