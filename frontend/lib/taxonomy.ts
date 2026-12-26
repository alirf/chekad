export type ResourceTrack = "olympiad" | "konkur";
export type ResourceField = "physics" | "computer" | "humanities" | "mathematics" | "experimental_sciences";

export type LearningBreadcrumb = { label: string; href?: string };

export const LEARNING_PATHS: Record<ResourceTrack, {
  title: string;
  fields: readonly { value: ResourceField; title: string }[];
}> = {
  olympiad: {
    title: "المپیاد",
    fields: [
      { value: "physics", title: "المپیاد فیزیک" },
      { value: "computer", title: "المپیاد کامپیوتر" },
    ],
  },
  konkur: {
    title: "کنکور",
    fields: [
      { value: "humanities", title: "کنکور علوم انسانی" },
      { value: "mathematics", title: "کنکور ریاضی" },
      { value: "experimental_sciences", title: "کنکور علوم تجربی" },
    ],
  },
};

export function learningFieldTitle(track: string, field: string): string {
  if (track !== "olympiad" && track !== "konkur") return field;
  return LEARNING_PATHS[track].fields.find((item) => item.value === field)?.title || field;
}

export function learningTrackTitle(track: string): string {
  return track === "olympiad" ? "المپیاد" : track === "konkur" ? "کنکور" : track;
}

export function learningPathBreadcrumbs(track: ResourceTrack, field: ResourceField, linkField = false): LearningBreadcrumb[] {
  return [
    { href: "/", label: "خانه" },
    { href: "/resources", label: "منابع آموزشی" },
    { href: `/resources/${track}`, label: learningTrackTitle(track) },
    { href: linkField ? `/resources/${track}/${field}` : undefined, label: learningFieldTitle(track, field) },
  ];
}

/**
 * Canonical internal discovery paths for each real learning track/field.
 * Search/filter destinations intentionally retain their query parameters so
 * visitors and crawlers land in the matching subject context.
 */
export function learningPathLinks(track: ResourceTrack, field: ResourceField) {
  const title = learningFieldTitle(track, field);
  const links = [
    { href: `/resources/${track}/${field}`, label: `منابع ${title}` },
    { href: `/resources?content=questions&track=${track}&field=${field}`, label: `سؤال‌های ${title}` },
    { href: `/blog?track=${track}&field=${field}`, label: `مقاله‌های ${title}` },
    { href: `/exams?track=${track}&field=${field}`, label: `آزمون‌های ${title}` },
  ];

  if (track === "olympiad") {
    const mentorTrack = field === "physics" ? "physics_olympiad" : "computer_olympiad";
    links.unshift({
      href: `/olympiads/${field}`,
      label: `راهنمای ${title}`,
    });
    links.push(
      { href: `/mentorship?mentor_track=${mentorTrack}`, label: `مشاوران ${title}` },
      { href: `/tutoring?field=${field}`, label: `مدرسان ${title}` },
    );
  } else {
    links.push({ href: "/mentorship?mentor_track=entrance_exam", label: "مشاوران کنکور" });
  }

  return links;
}

export function normalizeTaxonomyLabel(value: string): string {
  return value.normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[ؤ]/g, "و")
    .replace(/[إأ]/g, "ا")
    .replace(/[\u0640]/g, "")
    .replace(/[\u200c\u200d]/g, " ")
    .replace(/\p{M}/gu, "")
    .replace(/[\t\r\n\f\v ]+/g, " ")
    .trim()
    .toLocaleLowerCase("fa");
}
