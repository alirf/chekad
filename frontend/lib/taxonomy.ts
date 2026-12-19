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
    { href: "/resources", label: "مرکز منابع" },
    { href: `/resources/${track}`, label: learningTrackTitle(track) },
    { href: linkField ? `/resources/${track}/${field}` : undefined, label: learningFieldTitle(track, field) },
  ];
}

export function learningPathLinks(track: ResourceTrack, field: ResourceField) {
  return [
    {
      href: `/resources/${track}/${field}`,
      label: `منابع ${learningFieldTitle(track, field)}`,
    },
    {
      href: `/questions?track=${encodeURIComponent(track)}&field=${encodeURIComponent(field)}`,
      label: `سؤال‌های ${learningFieldTitle(track, field)}`,
    },
  ] as const;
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
