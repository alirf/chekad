import Link from "next/link";
import { isValidResourceTrackField, type ResourceField, type ResourceTrack } from "../lib/routes";
import { learningPathLinks } from "../lib/taxonomy";

export function LearningPathLinks({ track, field, excludeHref }: { track: string; field: string; excludeHref?: string }) {
  if (!isValidResourceTrackField(track, field)) return null;
  const links = learningPathLinks(track as ResourceTrack, field as ResourceField)
    .filter((item) => item.href !== excludeHref);
  return (
    <nav aria-label="مسیرهای مرتبط آموزشی" className="mt-5 flex flex-wrap gap-2">
      {links.map((item) => (
        <Link key={item.href} href={item.href}
          className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
