import type { PublicPerson } from "../lib/api";
import { canonicalUrl } from "../lib/public-seo";

type PersonKind = "mentor" | "tutor";

const trackLabels: Record<string, string> = {
  entrance_exam: "مشاوره کنکور",
  physics_olympiad: "المپیاد فیزیک",
  computer_olympiad: "المپیاد کامپیوتر",
};

function publicImageUrl(value?: string | null): string | undefined {
  const image = value?.trim();
  if (!image) return undefined;

  if (/^\/api\/content\/media\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i.test(image)) {
    return canonicalUrl(image);
  }
  try {
    const url = new URL(image);
    if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
      return url.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function tutorTopics(value?: string | null): string[] {
  return (value || "")
    .split(/[\n,;]+/)
    .map(item => item.trim())
    .filter(Boolean);
}

/** Emit Person JSON-LD using only the profile's explicitly public fields. */
export function PersonStructuredData({
  person,
  kind,
}: {
  person: PublicPerson;
  kind: PersonKind;
}) {
  const name = [person.first_name, person.last_name].filter(Boolean).join(" ").trim();
  const pathname = (kind === "mentor" ? "/mentorship/" : "/tutoring/") + person.id;
  const knowsAbout = kind === "mentor"
    ? [
        ...(person.mentor_tracks ?? []).map(track => trackLabels[track]).filter(Boolean),
        person.field === "physics" ? "المپیاد فیزیک" : person.field === "computer" ? "المپیاد کامپیوتر" : null,
        person.specialties,
      ]
    : [...tutorTopics(person.teaching_topics), person.specialties];

  const data = {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    url: canonicalUrl(pathname),
    jobTitle: kind === "mentor" ? "مشاور آموزشی" : "مدرس",
    ...(person.bio?.trim() ? { description: person.bio.trim() } : {}),
    ...(publicImageUrl(person.image_url) ? { image: publicImageUrl(person.image_url) } : {}),
    ...(knowsAbout.filter((item): item is string => Boolean(item?.trim())).length
      ? { knowsAbout: [...new Set(knowsAbout.filter((item): item is string => Boolean(item?.trim())))] }
      : {}),
  };

  const json = JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
