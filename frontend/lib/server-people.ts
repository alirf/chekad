import type { MediaAssetMetadataMap } from "./media";
import "server-only";

import type { MentorSearchResult, MentorTrack, PublicPerson, OlympiadField } from "./api";

type PersonKind = "mentors" | "tutors";
type JsonObject = Record<string, unknown>;

const mentorTracks = new Set<MentorTrack>([
  "entrance_exam",
  "physics_olympiad",
  "computer_olympiad",
]);

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function optionalBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

/**
 * Copy only fields allowed on public people endpoints. This is intentionally
 * narrower than the admin profile representation so an accidental API
 * response expansion cannot serialize operational fields into the page.
 */
function toPublicPerson(value: unknown, kind: PersonKind): PublicPerson | null {
  if (!isObject(value)) return null;

  const id = value.id;
  const firstName = value.first_name;
  const lastName = value.last_name;
  const rawField = value.field;

  if (
    !Number.isSafeInteger(id) ||
    (id as number) < 1 ||
    typeof firstName !== "string" ||
    !firstName.trim() ||
    typeof lastName !== "string" ||
    !lastName.trim()
  ) {
    return null;
  }

  const field: OlympiadField | null =
    rawField === "physics" || rawField === "computer" ? rawField : null;
  if (kind === "tutors" && field === null) return null;
  if (kind === "mentors" && rawField !== null && rawField !== undefined && field === null) return null;

  const rawTracks = Array.isArray(value.mentor_tracks) ? value.mentor_tracks : [];
  const tracks = rawTracks.filter(
    (track): track is MentorTrack => typeof track === "string" && mentorTracks.has(track as MentorTrack),
  );
  const rawLegacyTrack = value.mentor_track;
  const legacyTrack =
    typeof rawLegacyTrack === "string" && mentorTracks.has(rawLegacyTrack as MentorTrack)
      ? (rawLegacyTrack as MentorTrack)
      : null;
  const normalizedTracks = tracks.length > 0 ? tracks : legacyTrack ? [legacyTrack] : [];

  return {
    id: id as number,
    first_name: firstName,
    last_name: lastName,
    field,
    mentor_track: legacyTrack,
    mentor_tracks: kind === "mentors" ? normalizedTracks : tracks,
    bio: optionalText(value.bio),
    achievements: optionalText(value.achievements),
    specialties: optionalText(value.specialties),
    experience: optionalText(value.experience),
    image_url: optionalText(value.image_url),
    image_alt: optionalText(value.image_alt),
    medals: optionalText(value.medals),
    seo_title: optionalText(value.seo_title),
    seo_description: optionalText(value.seo_description),
    canonical_path: optionalText(value.canonical_path),
    robots_index: optionalBoolean(value.robots_index),
    robots_follow: optionalBoolean(value.robots_follow),
    og_title: optionalText(value.og_title),
    og_description: optionalText(value.og_description),
    og_image_url: optionalText(value.og_image_url),
    og_image_alt: optionalText(value.og_image_alt),
    seo_updated_at: optionalText(value.seo_updated_at),
    education: optionalText(value.education),
    teaching_topics: optionalText(value.teaching_topics),
    teaching_method: optionalText(value.teaching_method),
    sample_lesson_title: optionalText(value.sample_lesson_title),
    sample_lesson_url: optionalText(value.sample_lesson_url),
  };
}

async function readPeopleService(path: string): Promise<unknown | null> {
  const origin = (process.env.PEOPLE_INTERNAL_URL || "http://people-service:8000").replace(/\/+$/, "");
  const response = await fetch(new URL(path, origin), {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`People Service returned HTTP ${response.status} for ${path}`);
  }
  return await response.json() as unknown;
}

async function attachPeopleMediaAssets(items: PublicPerson[], kind: PersonKind): Promise<PublicPerson[]> {
  const ownerType = kind === "mentors" ? "mentor" : "tutor";
  const metadataByOwner = new Map<number, MediaAssetMetadataMap>();
  const batches: PublicPerson[][] = [];
  for (let offset = 0; offset < items.length; offset += 20) batches.push(items.slice(offset, offset + 20));

  const origin = (process.env.CONTENT_INTERNAL_URL || "http://content-service:8000").replace(/\/+$/, "");
  await Promise.all(batches.map(async (batch) => {
    const urls = [...new Set(batch.flatMap((person) => [person.image_url, person.og_image_url]).filter((url): url is string => Boolean(url)))];
    if (!urls.length) {
      for (const person of batch) metadataByOwner.set(person.id, {});
      return;
    }
    try {
      const params = new URLSearchParams({ owner_type: ownerType });
      for (const person of batch) params.append("owner_id", String(person.id));
      for (const url of urls) params.append("url", url);
      const response = await fetch(new URL("/media/metadata/owners?" + params.toString(), origin), {
        headers: { Accept: "application/json" }, cache: "no-store",
      });
      if (!response.ok) return;
      const metadata = await response.json() as Record<string, MediaAssetMetadataMap>;
      for (const person of batch) metadataByOwner.set(person.id, metadata[String(person.id)] || {});
    } catch {
      // A profile remains available without optional responsive metadata.
    }
  }));

  return items.map((person) => ({ ...person, media_assets: metadataByOwner.get(person.id) || {} }));
}

function nonNegativeInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Fetch the first page of public mentors for server-rendered HTML. */
export async function fetchPublicMentorSearch(): Promise<MentorSearchResult | null> {
  const payload = await readPeopleService("/mentors/search?offset=0&limit=12").catch(() => null);
  if (!isObject(payload) || !Array.isArray(payload.items) || !isObject(payload.facets)) return null;

  const items = payload.items
    .map((item) => toPublicPerson(item, "mentors"))
    .filter((item): item is PublicPerson => item !== null);
  const all = nonNegativeInteger(payload.facets.all);
  const entranceExam = nonNegativeInteger(payload.facets.entrance_exam);
  const physics = nonNegativeInteger(payload.facets.physics_olympiad);
  const computer = nonNegativeInteger(payload.facets.computer_olympiad);
  const total = nonNegativeInteger(payload.total);
  if (all === null || entranceExam === null || physics === null || computer === null || total === null) return null;

  return {
    items: await attachPeopleMediaAssets(items, "mentors"),
    total,
    facets: {
      all,
      entrance_exam: entranceExam,
      physics_olympiad: physics,
      computer_olympiad: computer,
    },
    offset: 0,
    limit: 12,
  };
}

/** Fetch all currently public tutors for server-rendered HTML. */
export async function fetchPublicTutors(): Promise<PublicPerson[] | null> {
  const payload = await readPeopleService("/tutors").catch(() => null);
  if (!Array.isArray(payload)) return null;
  const tutors = payload
    .map((item) => toPublicPerson(item, "tutors"))
    .filter((item): item is PublicPerson => item !== null);
  return attachPeopleMediaAssets(tutors, "tutors");
}

/** Fetch one currently public mentor; private and inactive profiles resolve to null. */
export async function fetchPublicMentorProfile(id: number): Promise<PublicPerson | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const person = toPublicPerson(await readPeopleService("/mentors/" + id), "mentors");
  if (!person) return null;
  return (await attachPeopleMediaAssets([person], "mentors"))[0];
}

/** Fetch one currently public tutor; private and inactive profiles resolve to null. */
export async function fetchPublicTutorProfile(id: number): Promise<PublicPerson | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const person = toPublicPerson(await readPeopleService("/tutors/" + id), "tutors");
  if (!person) return null;
  return (await attachPeopleMediaAssets([person], "tutors"))[0];
}

export type PublicPeopleSitemapEntry = {
  url: string;
  lastModified?: Date;
};

function personSitemapEntry(person: PublicPerson, kind: PersonKind): PublicPeopleSitemapEntry | null {
  if (person.robots_index === false) return null;

  const pathname = (kind === "mentors" ? "/mentorship/" : "/tutoring/") + person.id;
  const configuredCanonical = person.canonical_path?.trim();
  if (configuredCanonical && configuredCanonical !== pathname) return null;

  const entry: PublicPeopleSitemapEntry = { url: pathname };
  if (person.seo_updated_at) {
    const modifiedAt = new Date(person.seo_updated_at);
    if (!Number.isNaN(modifiedAt.getTime())) entry.lastModified = modifiedAt;
  }
  return entry;
}

/**
 * Return only public, active, indexable people profiles for the dynamic sitemap.
 * The People Service owns publication filtering; a failed or malformed service
 * response throws so the route never emits a misleading partial sitemap.
 */
export async function fetchPublicPeopleSitemapEntries(): Promise<PublicPeopleSitemapEntry[]> {
  const [mentorPayload, tutorPayload] = await Promise.all([
    readPeopleService("/mentors"),
    readPeopleService("/tutors"),
  ]);

  if (!Array.isArray(mentorPayload) || !Array.isArray(tutorPayload)) {
    throw new Error("People Service returned an invalid public profile collection for sitemap generation");
  }

  const mentors = mentorPayload
    .map((item) => toPublicPerson(item, "mentors"))
    .filter((item): item is PublicPerson => item !== null)
    .map((person) => personSitemapEntry(person, "mentors"))
    .filter((entry): entry is PublicPeopleSitemapEntry => entry !== null);
  const tutors = tutorPayload
    .map((item) => toPublicPerson(item, "tutors"))
    .filter((item): item is PublicPerson => item !== null)
    .map((person) => personSitemapEntry(person, "tutors"))
    .filter((entry): entry is PublicPeopleSitemapEntry => entry !== null);

  const unique = new Map<string, PublicPeopleSitemapEntry>();
  for (const entry of [...mentors, ...tutors]) unique.set(entry.url, entry);
  return [...unique.values()].sort((left, right) => left.url.localeCompare(right.url));
}
