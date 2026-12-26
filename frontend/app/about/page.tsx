import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCmsPageMetadata } from "../../lib/cms-pages";
import { CmsPageOverride } from "../../components/cms-page-override";
import { PageBreadcrumbs } from "../../components/structured-data";
import "./about.css";

const fallbackMetadata: Metadata = {
  title: "درباره چکاد | همراه مسیر موفقیت در کنکور و المپیاد",
  description: "با داستان، مأموریت، توانمندی‌ها و دستاوردهای چکاد در مسیر آموزش، مشاوره و آمادگی کنکور و المپیاد آشنا شو.",
};

const heroFeatures = [
  { key: "outcome", title: "تمرکز بر نتیجه", icon: "target" },
  { key: "team", title: "تیم متخصص", icon: "team" },
  { key: "path", title: "مسیر شخصی‌سازی‌شده", icon: "shield" },
  { key: "experience", title: "تجربه درخشان", icon: "cup" },
] as const;

const missionCards = [
  {
    title: "آموزش باکیفیت",
    description: "تدریس تخصصی و رفع اشکال با بهترین معلمان و مدال‌آوران",
    icon: "target",
  },
  {
    title: "مشاوره هدفمند",
    description: "برنامه‌ریزی شخصی، تحلیل عملکرد و همراهی تا رسیدن به هدف",
    icon: "layers",
  },
  {
    title: "منابع معتبر",
    description: "مجموعه‌ای کامل از کتاب‌ها، جزوه‌ها و بانک سؤالات کنکور و المپیاد",
    icon: "cup",
  },
] as const;

const snapshotStats = [
  { value: "+۴", label: "سال تجربه", icon: "calendar" },
  { value: "+۳۰۰", label: "قبولی برتر کنکور", icon: "cap" },
  { value: "+۴۰", label: "مدال‌آور المپیاد", icon: "cup" },
  { value: "+۱,۲۰۰", label: "دانش‌آموز همراه", icon: "team" },
] as const;

function AboutIcon({ name }: { name: string }) {
  switch (name) {
    case "cup":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 4.5h8v2.3a4 4 0 0 0 3 4V11a5.5 5.5 0 0 1-5.5 5.5h-3A5.5 5.5 0 0 1 5 11v-.2a4 4 0 0 0 3-4V4.5Z" />
          <path d="M8 6H5.5A2.5 2.5 0 0 0 3 8.5 4.5 4.5 0 0 0 7.5 13H8M16 6h2.5A2.5 2.5 0 0 1 21 8.5 4.5 4.5 0 0 1 16.5 13H16" />
          <path d="M12 16.5V20M8.5 20h7" />
        </svg>
      );
    case "shield":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3l7 2.6v5.9c0 4.3-2.8 8.2-7 9.8-4.2-1.6-7-5.5-7-9.8V5.6L12 3Z" />
          <path d="m9 11.5 2 2 4-4" />
        </svg>
      );
    case "team":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19v-1a4.5 4.5 0 0 1 4.5-4.5h2A4.5 4.5 0 0 1 14.5 18v1" />
          <circle cx="17" cy="8.5" r="2.5" />
          <path d="M15.5 18.5a4 4 0 0 1 5-3.8" />
        </svg>
      );
    case "target":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4.6" />
          <circle cx="12" cy="12" r="1.5" />
          <path d="M16.5 7.5 21 3M16 4h5v5" />
        </svg>
      );
    case "layers":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m12 4 8 4-8 4-8-4 8-4Z" />
          <path d="m4 12 8 4 8-4" />
          <path d="m4 16 8 4 8-4" />
        </svg>
      );
    case "cap":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m2.5 9.5 9.5-5 9.5 5-9.5 5-9.5-5Z" />
          <path d="M6 12.5V17c2.7 2 9.3 2 12 0v-4.5" />
          <path d="M21 10v5" />
        </svg>
      );
    case "calendar":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2.5" />
          <path d="M8 3v4M16 3v4M3 10h18M8 14h3M8 17h6" />
        </svg>
      );
    default:
      return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata({ slug: "about", pathname: "/about", fallback: fallbackMetadata });
}

export default function AboutPage() {
  return (
    <CmsPageOverride pathname="/about" slug="about">
      <PageBreadcrumbs
        pathname="/about"
        items={[{ href: "/", label: "خانه" }, { label: "درباره ما" }]}
      />
      <main id="main-content" className="about-page">
        <section className="about-hero-section">
          <div className="container about-hero-layout">
            <div className="about-hero-visual">
              <div className="about-hero-image-wrap">
                <Image
                  src="/images/about-hero-mountain.webp"
                  alt="کوهستان با پرچم چکاد بر فراز قله"
                  width={462}
                  height={390}
                  priority
                  className="about-hero-image"
                />
              </div>
            </div>

            <div className="about-hero-copy">
              <span className="about-breadcrumb-pill">خانه / درباره ما</span>
              <h1>چکاد، همراه مسیر موفقیت<br />در <span>کنکور و المپیاد</span></h1>
              <p>
                ما در چکاد باور داریم که با آموزش هدفمند، مشاوره تخصصی و همراهی مستمر،
                هر دانش‌آموز می‌تواند به قله‌های بزرگ‌تری در مسیر تحصیلی خود برسد.
              </p>

              <div className="about-hero-features">
                {heroFeatures.map((item) => (
                  <article className="about-hero-feature" key={item.key}>
                    <AboutIcon name={item.icon} />
                    <h2>{item.title}</h2>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="about-story-section">
          <div className="container about-story-layout">
            <div className="about-story-visual">
              <div className="about-story-image-frame">
                <Image
                  src="/images/about-story-student.webp"
                  alt="دانش‌آموزی با کوله‌پشتی چکاد در برابر چشم‌انداز کوهستان"
                  width={497}
                  height={254}
                  className="about-story-image"
                />
              </div>
            </div>
            <div className="about-story-copy">
              <span className="about-section-kicker">داستان چکاد</span>
              <h2>چرا چکاد شکل گرفت؟</h2>
              <p>
                چکاد از دل تجربه دانش‌آموزانی شکل گرفت که به دنبال یک مسیر حرفه‌ای،
                منابع معتبر و همراهی واقعی برای موفقیت در کنکور و المپیاد بودند.
                ما تصمیم گرفتیم بستری بسازیم که این نیاز را به بهترین شکل برطرف کند.
              </p>
            </div>
          </div>
        </section>

        <section className="about-mission-section">
          <div className="container">
            <header className="about-centered-heading">
              <span className="about-section-kicker">ماموریت ما</span>
              <h2>کمک به رشد علمی و کشف توانایی‌های برتر</h2>
            </header>

            <div className="about-mission-grid">
              {missionCards.map((card) => (
                <article className="about-mission-card" key={card.title}>
                  <div className="about-mission-icon"><AboutIcon name={card.icon} /></div>
                  <div>
                    <h3>{card.title}</h3>
                    <p>{card.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="about-snapshot-section">
          <div className="container about-snapshot-layout">
            <div className="about-snapshot-copy">
              <h2>چکاد در یک نگاه</h2>
              <p>
                مجموعه‌ای تخصصی در حوزه آمادگی کنکور و المپیاد، با تکیه بر تجربه،
                تخصص و اعتماد دانش‌آموزان سراسر کشور.
              </p>
              <div className="about-snapshot-actions">
                <Link href="/mentorship">مشاهده مشاوران <b>←</b></Link>
                <Link href="/tutoring">مشاهده معلمان <b>←</b></Link>
              </div>
            </div>

            <div className="about-stats-grid">
              {snapshotStats.map((item) => (
                <article className="about-stat-card" key={item.label}>
                  <div className="about-stat-icon"><AboutIcon name={item.icon} /></div>
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </CmsPageOverride>
  );
}
