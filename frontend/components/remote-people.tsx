"use client";

import { ResponsiveMediaImage } from "./responsive-media-image";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fetchPublicPeople, type OlympiadField, type PeopleKind, type PublicPerson } from "../lib/api";
import { EmptyState } from "./site-ui";

const fieldLabels: Record<OlympiadField, string> = {
  physics: "المپیاد فیزیک",
  computer: "المپیاد کامپیوتر",
};

export function RemotePeople({
  kind,
  field,
  emptyTitle,
  emptyDescription,
  failureTitle,
  failureDescription,
}: {
  kind: PeopleKind;
  field?: OlympiadField;
  emptyTitle?: string;
  emptyDescription?: string;
  failureTitle?: string;
  failureDescription?: string;
}) {
  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = containerRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "400px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!nearViewport) return;
    let active = true;

    fetchPublicPeople(kind, field)
      .then((result) => {
        if (active) setPeople(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [kind, field, nearViewport]);

  if (!nearViewport || loading) {
    return (
      <div ref={containerRef} className="people-grid" role="status" aria-live="polite" aria-busy="true" aria-label="در حال دریافت فهرست افراد">
        {[1, 2].map((item) => <div className="person-skeleton" key={item}><span /><i /><i /><i /></div>)}
      </div>
    );
  }

  if (failed) {
    return (
      <EmptyState
        title={failureTitle || "دریافت اطلاعات ممکن نشد"}
        description={failureDescription || "در حال حاضر دسترسی به فهرست افراد برقرار نیست. لطفاً بعداً دوباره مراجعه کنید."}
        icon="!"
      />
    );
  }

  if (people.length === 0) {
    return (
      <EmptyState
        title={emptyTitle || (kind === "mentors" ? "پروفایل عمومی مشاوران هنوز منتشر نشده است" : "پروفایل عمومی مدرسان هنوز منتشر نشده است")}
        description={emptyDescription || "پس از تأیید و انتشار اطلاعات افراد، مشخصات تخصصی آن‌ها در همین بخش نمایش داده می‌شود."}
      />
    );
  }

  return (
    <div className="people-grid">
      {people.map((person) => {
        const name = person.first_name + " " + person.last_name;
        const fieldLabel = person.field ? fieldLabels[person.field] : "مشاوره";
        const description = person.bio || person.specialties || person.experience;
        const actionHref = kind === "mentors" ? "/mentorship/apply" : "/tutoring#request";
        const actionLabel = kind === "mentors" ? "درخواست همراهی" : "درخواست کلاس خصوصی";

        return (
          <article className="person-card" key={person.id}>
            {person.image_url ? <ResponsiveMediaImage src={person.image_url} media={person.media_assets} alt={person.image_alt?.trim() || undefined} fallbackAlt={"تصویر " + name} width={160} height={160} sizes="80px" className="person-avatar-image" loading="lazy" /> : <div className="person-avatar" aria-hidden="true">{person.first_name.slice(0, 1)}</div>}
            <div className="person-content">
              <span className="person-field">{fieldLabel}</span>
              <h3>{name}</h3>
              {description ? <p>{description}</p> : <p>اطلاعات تکمیلی این پروفایل در حال آماده‌سازی است.</p>}
              {person.education ? <p className="person-achievement">تحصیلات: {person.education}</p> : null}
              {person.experience ? <p className="person-achievement">تجربه: {person.experience}</p> : null}
              {person.medals ? <p className="person-achievement">مدال‌ها: {person.medals}</p> : null}
              {kind === "mentors" && person.achievements ? (
                <p className="person-achievement">{person.achievements}</p>
              ) : null}
              {kind === "tutors" && person.specialties ? (
                <p className="person-achievement">زمینه‌های تخصصی: {person.specialties}</p>
              ) : null}
              <Link className="person-link" href={actionHref}>{actionLabel} <span aria-hidden="true">←</span></Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
