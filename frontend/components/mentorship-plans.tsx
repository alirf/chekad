"use client";

import { useEffect, useState } from "react";

type MentorshipPlan = {
  number: string;
  title: string;
  description: string;
  variant: "path" | "focus" | "growth";
};

const plans: MentorshipPlan[] = [
  {
    number: "۰۱",
    title: "طرح مشاوره اول",
    description: "توضیحات این طرح پس از نهایی‌شدن جزئیات خدمات چکاد، در همین پنجره نمایش داده می‌شود.",
    variant: "path",
  },
  {
    number: "۰۲",
    title: "طرح مشاوره دوم",
    description: "توضیحات این طرح پس از نهایی‌شدن جزئیات خدمات چکاد، در همین پنجره نمایش داده می‌شود.",
    variant: "focus",
  },
  {
    number: "۰۳",
    title: "طرح مشاوره سوم",
    description: "توضیحات این طرح پس از نهایی‌شدن جزئیات خدمات چکاد، در همین پنجره نمایش داده می‌شود.",
    variant: "growth",
  },
];

function PlanArtwork({ variant }: { variant: MentorshipPlan["variant"] }) {
  return (
    <span className={"mentorship-plan-art mentorship-plan-art-" + variant} aria-hidden="true">
      <i className="mentorship-plan-art-ring" />
      <i className="mentorship-plan-art-core" />
      <i className="mentorship-plan-art-line mentorship-plan-art-line-one" />
      <i className="mentorship-plan-art-line mentorship-plan-art-line-two" />
      <i className="mentorship-plan-art-dot" />
    </span>
  );
}

export function MentorshipPlans() {
  const [activePlan, setActivePlan] = useState<MentorshipPlan | null>(null);

  useEffect(() => {
    if (!activePlan) return;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActivePlan(null);
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [activePlan]);

  return (
    <>
      <div className="mentorship-plans" aria-label="طرح‌های مشاوره چکاد">
        <div className="mentorship-plans-heading">
          <span>CHEKAD · ADVISORY</span>
          <strong>طرح‌های مشاوره چکاد</strong>
          <small>برای دیدن توضیحات، هر طرح را انتخاب کن.</small>
        </div>

        <div className="mentorship-plans-list">
          {plans.map((plan) => (
            <button
              className="mentorship-plan-card"
              key={plan.number}
              type="button"
              onClick={() => setActivePlan(plan)}
              aria-haspopup="dialog"
            >
              <span className="mentorship-plan-card-copy">
                <span className="mentorship-plan-card-number">PLAN {plan.number}</span>
                <strong>{plan.title}</strong>
                <small>مشاهده توضیحات <span aria-hidden="true">←</span></small>
              </span>
              <PlanArtwork variant={plan.variant} />
              <span className="mentorship-plan-card-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </div>
      </div>

      {activePlan && (
        <div
          role="presentation"
          className="mentorship-plan-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActivePlan(null);
          }}
        >
          <section
            className="mentorship-plan-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mentorship-plan-dialog-title"
            aria-describedby="mentorship-plan-dialog-description"
          >
            <div className="mentorship-plan-modal-top">
              <span>CHEKAD · ADVISORY PLAN {activePlan.number}</span>
              <button
                type="button"
                onClick={() => setActivePlan(null)}
                aria-label="بستن پنجره"
              >
                ×
              </button>
            </div>

            <PlanArtwork variant={activePlan.variant} />
            <span className="mentorship-plan-modal-kicker">معرفی طرح مشاوره</span>
            <h2 id="mentorship-plan-dialog-title">{activePlan.title}</h2>
            <p id="mentorship-plan-dialog-description">{activePlan.description}</p>
            <div className="mentorship-plan-modal-note">
              جزئیات نهایی این بخش بعداً تکمیل می‌شود.
            </div>
            <button
              type="button"
              className="mentorship-plan-modal-close"
              onClick={() => setActivePlan(null)}
            >
              بستن پنجره
            </button>
          </section>
        </div>
      )}
    </>
  );
}
