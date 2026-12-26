import { permanentRedirect } from "next/navigation";
import type { QuestionSearchParams } from "../../lib/question-bank";

const LEGACY_FILTERS = [
  "q",
  "track",
  "field",
  "subject_id",
  "topic_id",
  "topic",
  "difficulty",
  "question_type",
  "page",
] as const;

export default async function LegacyQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<QuestionSearchParams>;
}) {
  const search = await searchParams;
  const params = new URLSearchParams({ content: "questions" });

  for (const key of LEGACY_FILTERS) {
    const value = search[key];
    const firstValue = Array.isArray(value) ? value[0] : value;
    if (firstValue) params.set(key, firstValue);
  }

  permanentRedirect(`/resources?${params.toString()}`);
}
