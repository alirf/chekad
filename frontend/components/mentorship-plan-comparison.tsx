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
    description: "یک جلسه هدفمند برای روشن شدن مسیر و برنامه‌ریزی اولیه",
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
    description: "همراهی منظم و پیگیری عملکرد در طول یک ماه",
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
    description: "پشتیبانی گسترده‌تر همراه با رفع اشکال و راهنمایی تخصصی",
    variant: "circle",
    features: [
      "۶ تماس در طول یک ماه",
      "برنامه‌ریزی شخصی",
      "گزارش و تحلیل عملکرد روزانه",
      "تحلیل کارنامه",
      "تماس با اولیا",
      "گروه اختصاصی در پیام‌رسان‌ها",
      "رفع اشکال درسی",
      "مشاوره با مدال نقره و برنز یا رتبه دو رقمی کنکور",
    ],
  },
  {
    number: "۰۴",
    title: "طرح کره",
    description: "کامل‌ترین سطح همراهی با پشتیبانی ۱۰۰ درصدی",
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
          <circle cx="40" cy="40" r="23" className="plan-icon-circle" opacity=".28" />
        </svg>
      )}
      {variant === "line" && (
        <svg viewBox="0 0 80 80" fill="none">
          <path d="M17 40H63" className="plan-icon-line" />
          <circle cx="17" cy="40" r="4" className="plan-icon-point" />
          <circle cx="63" cy="40" r="4" className="plan-icon-point" />
        </svg>
      )}
      {variant === "circle" && (
        <svg viewBox="0 0 80 80" fill="none">
          <circle cx="40" cy="40" r="23" className="plan-icon-circle" />
          <circle cx="40" cy="40" r="4" className="plan-icon-point" />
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
  const triggerRef = useRef<HTMLElement | null>(null);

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

  const openPlan = (plan: MentorshipPlan, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setActivePlan(plan);
  };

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
              role="button"
              tabIndex={0}
              aria-haspopup="dialog"
              aria-expanded={activePlan?.number === plan.number}
              aria-label={`${plan.title}. ${plan.description}. برای مشاهده جزئیات انتخاب کن.`}
              onClick={(event) => openPlan(plan, event.currentTarget)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  openPlan(plan, event.currentTarget);
                }
              }}
            >
              {plan.featured && (
                <span className="plan-comparison-badge"><span aria-hidden="true">★</span> کامل‌ترین طرح</span>
              )}

              <div className="plan-comparison-card-head">
                <PlanArtwork variant={plan.variant} />
                <span className="plan-comparison-card-number">پلن {plan.number}</span>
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
                <span>مشاهده جزئیات طرح <b aria-hidden="true">←</b></span>
              </div>
            </article>
          ))}
        </div>
        <p className="plan-comparison-hint"><span aria-hidden="true">✦</span> برای دیدن توضیحات کامل و ثبت درخواست، روی کارت طرح موردنظرت بزن.</p>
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
            className={`mentorship-plan-modal mentorship-plan-modal-comparison plan-modal-${activePlan.variant}`}
            role="dialog"
            tabIndex={-1}
            aria-modal="true"
            aria-labelledby="mentorship-plan-dialog-title"
            aria-describedby="mentorship-plan-dialog-description"
          >
            <div className="plan-modal-top">
              <span className="plan-modal-brand">CHEKAD <i /> ADVISORY <b>·</b> PLAN {activePlan.number}</span>
              <button type="button" onClick={() => setActivePlan(null)} aria-label="بستن پنجره">×</button>
            </div>

            <div className="plan-modal-hero">
              <div className="plan-modal-hero-copy">
                <span className="plan-modal-kicker">جزئیات طرح انتخابی</span>
                <h2 id="mentorship-plan-dialog-title">{activePlan.title}</h2>
                <p id="mentorship-plan-dialog-description">{activePlan.description}</p>
                <div className="plan-modal-stats">
                  <span><strong>{activePlan.features.length.toLocaleString("fa-IR")}</strong> خدمت در این طرح</span>
                  <span>مشاوره متناسب با هدف تو</span>
                </div>
              </div>
              <div className="plan-modal-art-wrap">
                <PlanArtwork variant={activePlan.variant} />
              </div>
            </div>

            <div className="plan-modal-services">
              <div className="plan-modal-services-heading">
                <div>
                  <span>WHAT'S INCLUDED</span>
                  <h3>در این طرح چه خدماتی دریافت می‌کنی؟</h3>
                </div>
                <b>{activePlan.features.length.toLocaleString("fa-IR")} مورد</b>
              </div>
              <ul className="plan-comparison-modal-features">
                {activePlan.features.map((feature, index) => (
                  <li className={feature.length > 48 ? "is-long" : ""} key={feature}>
                    <span className="plan-modal-feature-number">{(index + 1).toLocaleString("fa-IR", { minimumIntegerDigits: 2 })}</span>
                    <PlanCheck />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="plan-modal-bottom">
              <div className="plan-modal-bottom-copy">
                <strong>برای شروع مسیرت آماده‌ای؟</strong>
                <p>درخواستت را ثبت کن تا مراحل مشاوره را پیگیری کنی.</p>
              </div>
              <div className="mentorship-plan-modal-actions">
                <Link href="/mentorship/apply">ثبت درخواست مشاوره <span aria-hidden="true">←</span></Link>
                <button type="button" onClick={() => setActivePlan(null)}>فعلاً نه</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
