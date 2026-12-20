"use client";

import { useEffect, useRef, useState } from "react";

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
  const dialogRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!activePlan) return;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscapeAndTrapFocus = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActivePlan(null);
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.getAttribute("aria-hidden") !== "true");
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (document.activeElement === dialog) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    document.addEventListener("keydown", closeOnEscapeAndTrapFocus);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscapeAndTrapFocus);
      triggerRef.current?.focus();
    };
  }, [activePlan]);

  return (
    <>
      <div className="mentorship-plans" role="group" aria-label="طرح‌های مشاوره چکاد">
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
              onClick={(event) => {
                triggerRef.current = event.currentTarget;
                setActivePlan(plan);
              }}
              aria-haspopup="dialog"
              aria-expanded={activePlan?.number === plan.number}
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
            ref={dialogRef}
            className="mentorship-plan-modal"
            role="dialog"
            tabIndex={-1}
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
