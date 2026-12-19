import type { MediaAssetMetadataMap } from "./media";
import "server-only";

import type { MentorSearchResult, MentorTrack, PublicPerson, OlympiadField } from "./api";
import { PUBLIC_CACHE_TAGS, privateNoStoreOptions, publicCacheOptions } from "./public-cache";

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

async function readPeopleService(path: string, signal?: AbortSignal, privateResponse = false): Promise<unknown | null> {
  const origin = (process.env.PEOPLE_INTERNAL_URL || "http://people-service:8000").replace(/\/+$/, "");
  const response = await fetch(new URL(path, origin), {
    method: "GET",
    ...(privateResponse || signal
      ? privateNoStoreOptions(signal)
      : publicCacheOptions([PUBLIC_CACHE_TAGS.people])),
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
      const response = await fetch(
        new URL("/media/metadata/owners?" + params.toString(), origin),
        publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.media, PUBLIC_CACHE_TAGS.people]),
      );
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

export type PublicPeoplePage = {
  items: PublicPerson[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

const PUBLIC_PEOPLE_PAGE_SIZE = 12;
const MAX_PUBLIC_PEOPLE_PAGE = Math.floor(100_000 / PUBLIC_PEOPLE_PAGE_SIZE) + 1;

function safePage(value: number | undefined): number {
  return Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= MAX_PUBLIC_PEOPLE_PAGE
    ? value as number
    : 1;
}


/** Fetch a bounded, server-rendered mentor result page from the public API. */
export async function fetchPublicMentorSearch(filters: {
  q?: string;
  mentorTrack?: MentorTrack;
  page?: number;
} = {}): Promise<(MentorSearchResult & { pages: number }) | null> {
  const page = safePage(filters.page);
  const offset = (page - 1) * PUBLIC_PEOPLE_PAGE_SIZE;
  const params = new URLSearchParams({ offset: String(offset), limit: String(PUBLIC_PEOPLE_PAGE_SIZE) });
  if (filters.q?.trim()) params.set("q", filters.q.trim().slice(0, 100));
  if (filters.mentorTrack) params.set("mentor_tracks", filters.mentorTrack);
  const payload = await readPeopleService("/mentors/search?" + params.toString(), undefined,
    Boolean(filters.q?.trim() || (filters.page ?? 1) > 1)).catch(() => null);
  if (!isObject(payload) || !Array.isArray(payload.items) || !isObject(payload.facets)) return null;
  const items = payload.items
    .map((item) => toPublicPerson(item, "mentors"))
    .filter((item): item is PublicPerson => item !== null);
  const all = nonNegativeInteger(payload.facets.all);
  const entranceExam = nonNegativeInteger(payload.facets.entrance_exam);
  const physics = nonNegativeInteger(payload.facets.physics_olympiad);
  const computer = nonNegativeInteger(payload.facets.computer_olympiad);
  const total = nonNegativeInteger(payload.total);
  const pages = nonNegativeInteger(payload.pages);
  if (all === null || entranceExam === null || physics === null || computer === null || total === null || pages === null) return null;

  return {
    items: await attachPeopleMediaAssets(items, "mentors"),
    total,
    facets: { all, entrance_exam: entranceExam, physics_olympiad: physics, computer_olympiad: computer },
    offset,
    limit: PUBLIC_PEOPLE_PAGE_SIZE,
    page,
    page_size: PUBLIC_PEOPLE_PAGE_SIZE,
    pages,
  };
}

/** Fetch a bounded, server-rendered tutor result page from the public API. */
export async function fetchPublicTutorSearch(filters: {
  q?: string;
  field?: OlympiadField;
  page?: number;
} = {}): Promise<PublicPeoplePage | null> {
  const page = safePage(filters.page);
  const offset = (page - 1) * PUBLIC_PEOPLE_PAGE_SIZE;
  const params = new URLSearchParams({ offset: String(offset), limit: String(PUBLIC_PEOPLE_PAGE_SIZE) });
  if (filters.q?.trim()) params.set("q", filters.q.trim().slice(0, 100));
  if (filters.field) params.set("field", filters.field);
  const payload = await readPeopleService("/tutors/search?" + params.toString(), undefined,
    Boolean(filters.q?.trim() || (filters.page ?? 1) > 1)).catch(() => null);
  if (!isObject(payload) || !Array.isArray(payload.items)) return null;
  const items = payload.items
    .map((item) => toPublicPerson(item, "tutors"))
    .filter((item): item is PublicPerson => item !== null);
  const total = nonNegativeInteger(payload.total);
  const pages = nonNegativeInteger(payload.pages);
  if (total === null || pages === null) return null;
  return {
    items: await attachPeopleMediaAssets(items, "tutors"),
    total,
    page,
    page_size: PUBLIC_PEOPLE_PAGE_SIZE,
    pages,
  };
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

/** No media lookups or operational fields are needed for discovery. */
export async function fetchPublicPeopleSitemapEntries(signal: AbortSignal) {
  async function profiles(kind: PersonKind) {
    const result = [];
    const limit = 100;
    for (let offset = 0; ; offset += limit) {
      const path = kind === "mentors"
        ? `/mentors/search?offset=${offset}&limit=${limit}`
        : `/tutors/search?offset=${offset}&limit=${limit}`;
      const payload = await readPeopleService(path, signal, true);
      if (!isObject(payload) || !Array.isArray(payload.items)) throw new Error("Invalid profile collection");
      const total = nonNegativeInteger(payload.total);
      for (const row of payload.items) {
        const person = toPublicPerson(row, kind);
        if (!person) throw new Error("Invalid public profile");
        const url = (kind === "mentors" ? "/mentorship/" : "/tutoring/") + person.id;
        if (person.robots_index !== true || (person.canonical_path && person.canonical_path !== url)) continue;
        result.push({ url, last_modified: person.seo_updated_at });
      }
      if (payload.items.length < limit || (total !== null && offset + payload.items.length >= total)) break;
      if (offset >= 100_000) throw new Error("Public profile sitemap exceeded the pagination safety limit");
    }
    return result;
  }
  return (await Promise.all([profiles("mentors"), profiles("tutors")])).flat();
}
