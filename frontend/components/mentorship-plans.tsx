"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type MentorshipPlan = {
  number: string;
  title: string;
  description: string;
  variant: "path" | "focus" | "growth";
};

const plans: MentorshipPlan[] = [
  {
    number: "۰۱",
    title: "مشاوره شروع مسیر",
    description: "برای آشنایی با مسیرهای تحصیلی و طراحی یک نقشه راه اولیه متناسب با شرایط و نقطه شروع تو.",
    variant: "path",
  },
  {
    number: "۰۲",
    title: "مشاوره انتخاب هدف",
    description: "برای مشخص‌کردن هدف دقیق در کنکور یا المپیاد و رسیدن به یک برنامه‌ریزی واقع‌بینانه و قابل پیگیری.",
    variant: "focus",
  },
  {
    number: "۰۳",
    title: "مشاوره پیشرفته",
    description: "برای همراهی مستمر، بررسی روند پیشرفت و بهینه‌سازی مسیر در ادامه راه تا رسیدن به هدف.",
    variant: "growth",
  },
];

function PlanArtwork({ variant }: { variant: MentorshipPlan["variant"] }) {
  return (
    <span className={"mentorship-plan-art mentorship-plan-art-" + variant} aria-hidden="true">
      {variant === "path" && (
        <svg viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="51" r="34" className="plan-art-outer" />
          <circle cx="50" cy="51" r="27" className="plan-art-inner" />
          <path d="M50 24V31M50 71V78M23 51H30M70 51H77" className="plan-art-ticks" />
          <path d="M36 64L61 34L56 58L36 64Z" className="plan-art-needle" />
          <path d="M50 51L61 34" className="plan-art-needle-line" />
          <circle cx="50" cy="51" r="3.5" className="plan-art-center" />
          <circle cx="72" cy="21" r="7" className="plan-art-orbit" />
        </svg>
      )}
      {variant === "focus" && (
        <svg viewBox="0 0 100 100" fill="none">
          <circle cx="46" cy="55" r="31" className="plan-art-target target-one" />
          <circle cx="46" cy="55" r="21" className="plan-art-target target-two" />
          <circle cx="46" cy="55" r="10" className="plan-art-target target-three" />
          <path d="M46 55L76 23M66 23H76V33" className="plan-art-arrow" />
          <path d="M76 23L82 17" className="plan-art-arrow-head" />
          <circle cx="46" cy="55" r="3" className="plan-art-center" />
        </svg>
      )}
      {variant === "growth" && (
        <svg viewBox="0 0 100 100" fill="none">
          <path d="M17 79H84" className="plan-art-axis" />
          <rect x="22" y="61" width="13" height="18" rx="3" className="plan-art-bar bar-one" />
          <rect x="43" y="46" width="13" height="33" rx="3" className="plan-art-bar bar-two" />
          <rect x="64" y="29" width="13" height="50" rx="3" className="plan-art-bar bar-three" />
          <path d="M19 54C34 54 38 43 50 42C62 41 65 27 81 17" className="plan-art-growth-line" />
          <path d="M70 17H81V28" className="plan-art-growth-arrow" />
          <circle cx="50" cy="42" r="3" className="plan-art-growth-dot" />
        </svg>
      )}
    </span>
  );
}

function PlansLayersIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 7L42 17L24 27L6 17L24 7Z" />
      <path d="M8 25L24 34L40 25" />
      <path d="M8 33L24 42L40 33" />
    </svg>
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
          <span className="mentorship-plans-heading-icon"><PlansLayersIcon /></span>
          <div className="mentorship-plans-heading-copy">
            <span>CHEKAD · ADVISORY</span>
            <strong>طرح‌های مشاوره چکاد</strong>
            <small>متناسب با هدف و نیازت، بهترین نوع مشاوره را انتخاب کن.</small>
          </div>
        </div>

        <div className="mentorship-plans-list">
          {plans.map((plan, index) => (
            <button
              className={`mentorship-plan-card mentorship-plan-card-${plan.variant}${index === 0 ? " is-featured" : ""}`}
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
                <span className="mentorship-plan-card-number">پلن {plan.number}</span>
                <strong>{plan.title}</strong>
                <span className="mentorship-plan-card-description">{plan.description}</span>
                <small>مشاهده جزئیات <span aria-hidden="true">←</span></small>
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
              برای بررسی شرایط و شروع فرایند، درخواست مشاوره‌ات را ثبت کن.
            </div>
            <div className="mentorship-plan-modal-actions">
              <Link href="/mentorship/apply">ثبت درخواست مشاوره <span aria-hidden="true">←</span></Link>
              <button
                type="button"
                onClick={() => setActivePlan(null)}
              >
                بستن پنجره
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
