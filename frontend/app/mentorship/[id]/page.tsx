import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildContentMetadata, type SEORecord } from "../../../lib/content-seo";

export const dynamic = "force-dynamic";

type MentorProfile = {
  id: number;
  first_name: string;
  last_name: string;
  field?: "physics" | "computer" | null;
  mentor_tracks?: string[];
  bio?: string | null;
  achievements?: string | null;
  specialties?: string | null;
  experience?: string | null;
  image_url?: string | null;
  image_alt?: string | null;
  medals?: string | null;
  education?: string | null;
} & SEORecord;

const trackLabels: Record<string, string> = {
  entrance_exam: "مشاوره کنکور",
  physics_olympiad: "المپیاد فیزیک",
  computer_olympiad: "المپیاد کامپیوتر",
};

async function readMentor(id: number): Promise<MentorProfile | null> {
  const base = (process.env.PEOPLE_INTERNAL_URL || "http://people-service:8000").replace(/\/$/, "");
  try {
    const response = await fetch(base + "/mentors/" + id, { cache: "no-store" });
    if (!response.ok) return null;
    const value = await response.json() as MentorProfile;
    if (value.id !== id || !value.first_name || !value.last_name) return null;
    return value;
  } catch {
    return null;
  }
}

function mentorName(mentor: MentorProfile): string {
  return [mentor.first_name, mentor.last_name].filter(Boolean).join(" ").trim();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!/^[1-9][0-9]*$/.test(id)) {
    return { title: "پروفایل مشاور | چکاد", robots: { index: false, follow: true } };
  }
  const mentor = await readMentor(Number(id));
  if (!mentor) {
    return { title: "پروفایل مشاور | چکاد", robots: { index: false, follow: true } };
  }
  const name = mentorName(mentor);
  const title = name ? name + " | مشاور چکاد" : "پروفایل مشاور چکاد";
  const trackDescription = (mentor.mentor_tracks || [])
    .map((track) => trackLabels[track])
    .filter(Boolean)
    .join("، ");
  const description = mentor.bio || mentor.specialties || trackDescription;
  return buildContentMetadata({
    record: mentor,
    title,
    description,
    pathname: "/mentorship/" + id,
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
  if (!/^[1-9][0-9]*$/.test(id)) notFound();
  const mentor = await readMentor(Number(id));
  if (!mentor) notFound();

  const name = mentorName(mentor);
  const tracks = (mentor.mentor_tracks || []).map((track) => trackLabels[track]).filter(Boolean);
  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-12" dir="rtl">
      <nav aria-label="مسیر صفحه" className="mb-8 text-sm text-slate-500">
        <Link href="/mentorship" className="hover:text-blue-700">مشاوران</Link>
        <span className="mx-2" aria-hidden="true">/</span>
        <span>{name}</span>
      </nav>
      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="grid gap-8 p-6 sm:grid-cols-[180px_minmax(0,1fr)] sm:p-10">
          {mentor.image_url ? (
            <img
              src={mentor.image_url}
              alt={mentor.image_alt?.trim() || ("تصویر " + name)}
              className="h-44 w-44 rounded-2xl border border-slate-200 object-cover"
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
            {mentor.specialties ? <p className="mt-5 text-sm leading-8 text-slate-600">{mentor.specialties}</p> : null}
          </div>
        </header>
        <div className="grid gap-4 border-t border-slate-100 bg-slate-50 p-6 sm:grid-cols-2 sm:p-8">
          <ProfileFact label="معرفی" value={mentor.bio} />
          <ProfileFact label="تحصیلات" value={mentor.education} />
          <ProfileFact label="سابقه و تجربه" value={mentor.experience} />
          <ProfileFact label="افتخارات" value={mentor.achievements || mentor.medals} />
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 p-6 sm:px-8">
          <p className="text-sm leading-7 text-slate-600">برای بررسی تناسب این مشاور با نیاز آموزشی‌ات، درخواستت را ثبت کن.</p>
          <Link href="/mentorship/apply" className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">
            ثبت درخواست مشاوره
          </Link>
        </footer>
      </article>
    </main>
  );
}
