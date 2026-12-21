import { ResponsiveMediaImage } from "../../../components/responsive-media-image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildContentMetadata } from "../../../lib/content-seo";
import { fetchPublicMentorProfile } from "../../../lib/server-people";
import { StructuredData } from "../../../components/structured-data";

const trackLabels: Record<string, string> = {
  entrance_exam: "مشاوره کنکور",
  physics_olympiad: "المپیاد فیزیک",
  computer_olympiad: "المپیاد کامپیوتر",
};

function parseProfileId(value: string): number | null {
  if (!/^[1-9][0-9]*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function mentorName(mentor: { first_name: string; last_name: string }): string {
  return [mentor.first_name, mentor.last_name].filter(Boolean).join(" ").trim();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const mentorId = parseProfileId(id);
  if (mentorId === null) {
    return { title: "پروفایل مشاور | چکاد", robots: { index: false, follow: true } };
  }

  const mentor = await fetchPublicMentorProfile(mentorId);
  if (!mentor) {
    return { title: "پروفایل مشاور | چکاد", robots: { index: false, follow: true } };
  }

  const name = mentorName(mentor);
  const title = name ? name + " | مشاور چکاد" : "پروفایل مشاور چکاد";
  const trackDescription = (mentor.mentor_tracks || [])
    .map((track) => trackLabels[track])
    .filter(Boolean)
    .join("، ");
  const fieldDescription = mentor.field === "physics"
    ? "المپیاد فیزیک"
    : mentor.field === "computer"
      ? "المپیاد کامپیوتر"
      : "";
  const description = mentor.bio || mentor.specialties || trackDescription ||
    (fieldDescription ? "مشاور آموزشی در زمینه " + fieldDescription + " در چکاد." : "پروفایل مشاور آموزشی در چکاد.");

  return buildContentMetadata({
    record: mentor,
    title,
    description,
    pathname: "/mentorship/" + mentorId,
    featureImageUrl: mentor.image_url,
    featureImageAlt: mentor.image_alt,
    openGraphType: "profile",
    locale: "fa_IR",
  });
}

function ProfileFact({ label, value }: { label: string; value?: string | null }) {
  if (!value?.trim()) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <dt className="text-sm font-bold text-slate-500">{label}</dt>
      <dd className="mt-2 whitespace-pre-line text-sm leading-8 text-slate-800">{value}</dd>
    </div>
  );
}

export default async function MentorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const mentorId = parseProfileId(id);
  if (mentorId === null) notFound();

  const mentor = await fetchPublicMentorProfile(mentorId);
  if (!mentor) notFound();

  const name = mentorName(mentor);
  const tracks = (mentor.mentor_tracks || [])
    .map((track) => trackLabels[track])
    .filter(Boolean);
  const specialtyLinks = [
    ...(mentor.field === "physics" || mentor.mentor_tracks?.includes("physics_olympiad")
      ? [{ href: "/olympiads/physics", label: "المپیاد فیزیک" }]
      : []),
    ...(mentor.field === "computer" || mentor.mentor_tracks?.includes("computer_olympiad")
      ? [{ href: "/olympiads/computer", label: "المپیاد کامپیوتر" }]
      : []),
  ];

  return (
    <>
      <StructuredData pathname={`/mentorship/${mentorId}`} kind="profile" record={mentor}
        name={name} description={mentor.bio} role="مشاور"
        topics={[...tracks, ...specialtyLinks.map(item => item.label), mentor.specialties || ""]}
        breadcrumbs={[{ href: "/mentorship", label: "مشاوران" }, { label: name }]} />
      <main id="main-content" className="mx-auto min-h-screen w-full max-w-5xl px-4 py-12" dir="rtl">
      <nav aria-label="مسیر صفحه" className="mb-8 text-sm text-slate-500">
        <Link href="/mentorship" className="hover:text-blue-700">مشاوران</Link>
        <span className="mx-2" aria-hidden="true">/</span>
        <span>{name}</span>
      </nav>
      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="grid gap-8 p-6 sm:grid-cols-[180px_minmax(0,1fr)] sm:p-10">
          {mentor.image_url ? (
            <ResponsiveMediaImage
              src={mentor.image_url}
              media={mentor.media_assets}
              alt={mentor.image_alt?.trim() || undefined}
              fallbackAlt={"تصویر " + name}
              width={352}
              height={352}
              sizes="176px"
              className="h-44 w-44 rounded-2xl border border-slate-200 object-cover"
              priority
            />
          ) : null}
          <div className="min-w-0">
            <p className="text-sm font-bold text-teal-700">پروفایل مشاور چکاد</p>
            <h1 className="mt-3 text-3xl font-black leading-relaxed text-slate-900">{name}</h1>
            {tracks.length > 0 ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {tracks.map((track) => (
                  <li key={track} className="rounded-full bg-blue-50 px-3 py-2 text-sm font-bold text-blue-800">{track}</li>
                ))}
              </ul>
            ) : null}
            {mentor.credentials_verified ? <p className="mt-3 inline-flex rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800">سوابق تحصیلی و حرفه‌ای نمایش‌داده‌شده با مستندات بررسی شده‌اند.</p> : null}
            {mentor.specialties ? <p className="mt-5 text-sm leading-8 text-slate-600">{mentor.specialties}</p> : null}
            {specialtyLinks.length > 0 ? (
              <nav aria-label="صفحات رشته و تخصص" className="mt-5 flex flex-wrap gap-3">
                {specialtyLinks.map((item) => (
                  <Link key={item.href} href={item.href} className="inline-flex text-sm font-bold text-blue-700 hover:text-blue-900">
                    آشنایی با مسیر {item.label} <span className="mr-2" aria-hidden="true">←</span>
                  </Link>
                ))}
              </nav>
            ) : null}
          </div>
        </header>
        <dl className="grid gap-4 border-t border-slate-100 bg-slate-50 p-6 sm:grid-cols-2 sm:p-8">
          <ProfileFact label="معرفی" value={mentor.bio} />
          <ProfileFact label="تحصیلات" value={mentor.education} />
          <ProfileFact label="سابقه و تجربه" value={mentor.experience} />
          <ProfileFact label="افتخارات" value={mentor.achievements || mentor.medals} />
        </dl>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 p-6 sm:px-8">
          <p className="text-sm leading-7 text-slate-600">برای بررسی تناسب این مشاور با نیاز آموزشی‌ات، درخواستت را ثبت کن.</p>
          <Link href="/mentorship/apply" className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">
            ثبت درخواست مشاوره
          </Link>
        </footer>
      </article>
      </main>
    </>
  );
}
