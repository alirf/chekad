import Image from "next/image";
import type { ReactNode } from "react";

type HeroIconName = "stack" | "cap" | "medal" | "document" | "check" | "award" | "lock";

function HeroIcon({ name, className }: { name: HeroIconName; className?: string }) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "stack":
      return <svg {...common}><path d="m3 8 9-5 9 5-9 5-9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></svg>;
    case "cap":
      return <svg {...common}><path d="m2 9 10-5 10 5-10 5L2 9Z" /><path d="M6 11v5c3.5 2.5 8.5 2.5 12 0v-5M22 9v6" /></svg>;
    case "medal":
      return <svg {...common}><circle cx="12" cy="8" r="5" /><path d="m8.5 12-1.5 9 5-3 5 3-1.5-9" /><path d="m10 8 1.3 1.3L14 7" /></svg>;
    case "document":
      return <svg {...common}><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>;
    case "check":
      return <svg {...common}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m8 9 1.5 1.5L12 8M14 9h2M8 15h8" /></svg>;
    case "award":
      return <svg {...common}><path d="M8 4h8l2 4-6 4-6-4 2-4Z" /><path d="m8 11-2 10 6-3 6 3-2-10" /><path d="m10 7 1.5 1.5L14 6" /></svg>;
    case "lock":
      return <svg {...common}><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></svg>;
    default:
      return null;
  }
}

export function ResourcesHero({ breadcrumbs }: { breadcrumbs?: ReactNode }) {
  return (
    <section className="resources-hero" aria-labelledby="resources-hero-title">
      <div className="resources-hero-glow" aria-hidden="true" />
      {breadcrumbs ? <div className="resources-hero-breadcrumbs">{breadcrumbs}</div> : null}
      <div className="resources-hero-inner">
        <div className="resources-hero-copy">
          <div className="resources-hero-kicker">
            <span>کتاب، جزوه و مجموعه سوالات</span>
            <HeroIcon name="stack" />
          </div>
          <h1 id="resources-hero-title">
            منابع تخصصی کنکور و <span>المپیاد</span>
          </h1>
          <p className="resources-hero-description">
            مجموعه‌ای از کتاب‌ها، جزوه‌های برگزیده، درس‌نامه‌های جامع و بانک سوالات استاندارد برای آمادگی بهتر در کنکور سراسری و المپیادهای علمی.
          </p>
          <ul className="resources-hero-features" aria-label="ویژگی‌های منابع آموزشی چکاد">
            <li><span>دسته‌بندی موضوعی</span><HeroIcon name="stack" /></li>
            <li><span>به‌روز و معتبر</span><HeroIcon name="award" /></li>
            <li><span>دسترسی رایگان یا اختصاصی</span><HeroIcon name="lock" /></li>
          </ul>
        </div>

        <div className="resources-hero-art">
          <div className="resources-hero-orbit" aria-hidden="true" />
          <Image
            src="/images/resources-hero-books.webp"
            alt="کتاب‌های کنکور و المپیاد در کنار یک برگه PDF"
            width={1536}
            height={1024}
            priority
            sizes="(max-width: 760px) 90vw, 42vw"
            className="resources-hero-art-image"
          />
          <div className="resources-book-label resources-book-label-one" aria-hidden="true"><span>کنکور</span><HeroIcon name="cap" /></div>
          <div className="resources-book-label resources-book-label-two" aria-hidden="true"><span>المپیاد</span><HeroIcon name="medal" /></div>
          <div className="resources-book-label resources-book-label-three" aria-hidden="true"><span>جزوه و درس‌نامه</span><HeroIcon name="document" /></div>
          <div className="resources-book-label resources-book-label-four" aria-hidden="true"><span>مجموعه سوالات</span><HeroIcon name="check" /></div>
        </div>
      </div>
    </section>
  );
}
