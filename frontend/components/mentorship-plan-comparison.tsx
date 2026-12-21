"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type PlanVariant = "point" | "line" | "circle" | "sphere";

type MentorshipPlan = {
  number: string;
  title: string;
  description: string;
  variant: PlanVariant;
  features: string[];
  featured?: boolean;
};

const plans: MentorshipPlan[] = [
  {
    number: "۰۱",
    title: "طرح نقطه",
    description: "شروع سریع و جمع‌وجور",
    variant: "point",
    features: [
      "یک تماس تلفنی ۱ ساعته برای پرسش و پاسخ و برنامه‌ریزی با بهترین‌های این رشته",
      "برنامه‌ریزی شخصی",
      "تحلیل کارنامه",
    ],
  },
  {
    number: "۰۲",
    title: "طرح خط",
    description: "همراهی منظم در طول ماه",
    variant: "line",
    features: [
      "۴ تماس در طول یک ماه",
      "برنامه‌ریزی شخصی",
      "گزارش و تحلیل عملکرد روزانه",
      "تحلیل کارنامه",
      "تماس با اولیا",
      "گروه اختصاصی در پیام‌رسان‌ها",
    ],
  },
  {
    number: "۰۳",
    title: "طرح دایره",
    description: "پشتیبانی کامل‌تر و تخصصی‌تر",
    variant: "circle",
    features: [
      "۶ تماس در طول یک ماه",
      "برنامه‌ریزی شخصی",
      "گزارش و تحلیل عملکرد روزانه",
      "تحلیل کارنامه",
      "تماس با اولیا",
      "گروه اختصاصی در پیام‌رسان‌ها",
      "مشاوره با مدال نقره و برنز یا رتبه دو رقمی کنکور",
    ],
  },
  {
    number: "۰۴",
    title: "طرح کره",
    description: "بیشترین سطح همراهی و پشتیبانی",
    variant: "sphere",
    featured: true,
    features: [
      "۸ تماس در طول یک ماه",
      "برنامه‌ریزی شخصی",
      "گزارش و تحلیل عملکرد روزانه",
      "تحلیل کارنامه",
      "تماس با اولیا",
      "گروه اختصاصی در پیام‌رسان‌ها",
      "رفع اشکال درسی",
      "مشاوره با مدال طلا یا رتبه تک‌رقمی کنکور",
      "پشتیبانی ۱۰۰ درصدی",
    ],
  },
];

function PlanArtwork({ variant }: { variant: PlanVariant }) {
  return (
    <span className={`plan-comparison-art plan-comparison-art-${variant}`} aria-hidden="true">
      {variant === "point" && (
        <svg viewBox="0 0 80 80" fill="none">
          <circle cx="40" cy="40" r="7" className="plan-icon-point" />
        </svg>
      )}
      {variant === "line" && (
        <svg viewBox="0 0 80 80" fill="none">
          <path d="M22 40H58" className="plan-icon-line" />
        </svg>
      )}
      {variant === "circle" && (
        <svg viewBox="0 0 80 80" fill="none">
          <circle cx="40" cy="40" r="20" className="plan-icon-circle" />
        </svg>
      )}
      {variant === "sphere" && (
        <svg viewBox="0 0 100 100" fill="none">
          <circle cx="46" cy="48" r="27" className="plan-icon-globe" />
          <path d="M19 48H73M46 21C35 31 35 65 46 75M46 21C57 31 57 65 46 75M24 34C38 40 55 40 68 34M24 62C38 56 55 56 68 62" className="plan-icon-globe-lines" />
          <ellipse cx="46" cy="48" rx="43" ry="12" transform="rotate(-24 46 48)" className="plan-icon-orbit" />
        </svg>
      )}
    </span>
  );
}

function PlanCheck() {
  return <span className="plan-comparison-check" aria-hidden="true">✓</span>;
}

export function MentorshipPlanComparison() {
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
    <section className="mentorship-plan-comparison" aria-labelledby="mentorship-plan-comparison-title">
      <div className="container">
        <header className="mentorship-plan-comparison-heading">
          <span className="mentorship-plan-comparison-kicker">CHEKAD · ADVISORY</span>
          <h2 id="mentorship-plan-comparison-title">مقایسه پلن‌های مشاوره چکاد</h2>
          <p>ویژگی‌های هر طرح را مقایسه کن و مناسب‌ترین گزینه را برای مسیرت انتخاب کن.</p>
        </header>

        <div className="mentorship-plan-comparison-grid">
          {plans.map((plan) => (
            <article
              className={`plan-comparison-card${plan.featured ? " is-featured" : ""}`}
              key={plan.number}
            >
              {plan.featured && (
                <span className="plan-comparison-badge"><span aria-hidden="true">★</span> کامل‌ترین طرح</span>
              )}

              <div className="plan-comparison-card-head">
                <PlanArtwork variant={plan.variant} />
                <h3>{plan.title}</h3>
                <p>{plan.description}</p>
              </div>

              <ul className="plan-comparison-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <PlanCheck />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="plan-comparison-card-action">
                <button
                  type="button"
                  onClick={(event) => {
                    triggerRef.current = event.currentTarget;
                    setActivePlan(plan);
                  }}
                  aria-haspopup="dialog"
                  aria-expanded={activePlan?.number === plan.number}
                >
                  انتخاب طرح
                  {plan.featured && <span aria-hidden="true">←</span>}
                </button>
              </div>
            </article>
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
            <span className="mentorship-plan-modal-kicker">جزئیات طرح انتخابی</span>
            <h2 id="mentorship-plan-dialog-title">{activePlan.title}</h2>
            <p id="mentorship-plan-dialog-description">{activePlan.description}</p>
            <ul className="plan-comparison-modal-features">
              {activePlan.features.map((feature) => (
                <li key={feature}><PlanCheck /><span>{feature}</span></li>
              ))}
            </ul>
            <div className="mentorship-plan-modal-note">
              برای بررسی شرایط و شروع فرایند، درخواست مشاوره‌ات را ثبت کن.
            </div>
            <div className="mentorship-plan-modal-actions">
              <Link href="/mentorship/apply">ثبت درخواست مشاوره <span aria-hidden="true">←</span></Link>
              <button type="button" onClick={() => setActivePlan(null)}>بستن پنجره</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
