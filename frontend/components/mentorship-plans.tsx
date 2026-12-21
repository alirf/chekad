type PlanVariant = "point" | "line" | "circle" | "sphere";

type HeroPlan = {
  number: string;
  title: string;
  variant: PlanVariant;
  callout: string;
  summary: string;
  highlights: string[];
};

const plans: HeroPlan[] = [
  {
    number: "۰۱",
    title: "طرح نقطه",
    variant: "point",
    callout: "۱ تماس تلفنی · ۶۰ دقیقه",
    summary: "پرسش‌وپاسخ و برنامه‌ریزی با بهترین‌های این رشته",
    highlights: ["برنامه‌ریزی شخصی", "تحلیل کارنامه"],
  },
  {
    number: "۰۲",
    title: "طرح خط",
    variant: "line",
    callout: "۴ تماس در طول یک ماه",
    summary: "برنامه‌ریزی شخصی، گزارش و تحلیل عملکرد روزانه و تماس با اولیا",
    highlights: ["تحلیل کارنامه", "گروه اختصاصی در پیام‌رسان‌ها"],
  },
  {
    number: "۰۳",
    title: "طرح دایره",
    variant: "circle",
    callout: "۶ تماس در طول یک ماه",
    summary: "تمام خدمات طرح خط، همراه با رفع اشکال درسی",
    highlights: ["مشاوره مدال نقره و برنز", "رتبه دو رقمی کنکور"],
  },
  {
    number: "۰۴",
    title: "طرح کره",
    variant: "sphere",
    callout: "۸ تماس در طول یک ماه",
    summary: "تمام خدمات طرح دایره، همراه با پشتیبانی ۱۰۰ درصدی",
    highlights: ["مشاوره مدال طلا", "رتبه تک‌رقمی کنکور"],
  },
];

function PlanArtwork({ variant }: { variant: PlanVariant }) {
  return (
    <span className={`mentorship-hero-plan-art mentorship-hero-plan-art-${variant}`} aria-hidden="true">
      {variant === "point" && (
        <svg viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="31" className="hero-plan-icon-ring" />
          <circle cx="50" cy="50" r="7" className="hero-plan-icon-dot" />
          <path d="M50 10V20M50 80V90M10 50H20M80 50H90" className="hero-plan-icon-tick" />
        </svg>
      )}
      {variant === "line" && (
        <svg viewBox="0 0 100 100" fill="none">
          <path d="M17 50H83" className="hero-plan-icon-line" />
          <circle cx="17" cy="50" r="6" className="hero-plan-icon-dot" />
          <circle cx="83" cy="50" r="6" className="hero-plan-icon-dot-gold" />
        </svg>
      )}
      {variant === "circle" && (
        <svg viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="34" className="hero-plan-icon-ring" />
          <circle cx="50" cy="50" r="23" className="hero-plan-icon-ring-inner" />
          <circle cx="50" cy="50" r="7" className="hero-plan-icon-dot-gold" />
        </svg>
      )}
      {variant === "sphere" && (
        <svg viewBox="0 0 100 100" fill="none">
          <circle cx="48" cy="50" r="29" className="hero-plan-icon-sphere" />
          <path d="M19 50H77M48 21C35 31 35 69 48 79M48 21C61 31 61 69 48 79M25 35C39 41 58 41 71 35M25 65C39 59 58 59 71 65" className="hero-plan-icon-meridian" />
          <ellipse cx="48" cy="50" rx="43" ry="13" transform="rotate(-24 48 50)" className="hero-plan-icon-orbit" />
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
  return (
    <section className="mentorship-plans" aria-label="خلاصه طرح‌های مشاوره چکاد">
      <div className="mentorship-plans-heading">
        <span className="mentorship-plans-heading-icon"><PlansLayersIcon /></span>
        <div className="mentorship-plans-heading-copy">
          <span>CHEKAD · ADVISORY</span>
          <strong>چهار طرح برای همراهی بهتر</strong>
          <small>از یک جلسه هدفمند تا پشتیبانی کامل در مسیر تحصیلی</small>
        </div>
      </div>

      <div className="mentorship-plans-list">
        {plans.map((plan, index) => (
          <article
            className={`mentorship-plan-card mentorship-plan-card-${plan.variant}${index === 3 ? " is-featured" : ""}`}
            key={plan.number}
          >
            <div className="mentorship-plan-card-copy">
              <div className="mentorship-plan-card-meta">
                <span className="mentorship-plan-card-number">طرح {plan.number}</span>
                <span className="mentorship-plan-card-callout">{plan.callout}</span>
              </div>
              <strong>{plan.title}</strong>
              <span className="mentorship-plan-card-summary">{plan.summary}</span>
              <ul className="mentorship-plan-card-highlights">
                {plan.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
              </ul>
            </div>
            <PlanArtwork variant={plan.variant} />
          </article>
        ))}
      </div>
      <p className="mentorship-plans-footnote">برای مشاهده همه جزئیات و مقایسه خدمات، بخش مقایسه طرح‌ها را ببین.</p>
    </section>
  );
}
