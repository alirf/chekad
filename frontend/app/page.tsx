import { SITE_LOGO_PATH } from "../lib/site-config";
import { StructuredData } from "../components/structured-data";
import type { Metadata } from "next";
import { SITE_BRAND_NAME } from "../lib/site-config";
import { getCmsPageMetadata } from "../lib/cms-pages";
import "./home-redesign.css";
import Link from "next/link";
import Image from "next/image";
import { CmsPageOverride } from "../components/cms-page-override";
import { HomePeopleShowcase } from "../components/home-people-showcase";

const fallbackMetadata: Metadata = {
  title: "چکاد | همراه مسیر کنکور و المپیاد",
  description:
    "چکاد همراه دانش‌آموزان در مسیر کنکور و المپیاد است؛ با آموزش هدفمند، مشاوره تخصصی، کلاس خصوصی و منابع آموزشی.",
  openGraph: {
    title: "چکاد | همراه مسیر کنکور و المپیاد",
    description:
      "آموزش هدفمند، مشاوره تخصصی و منابع آموزشی برای مسیر کنکور و المپیاد.",
    type: "website",
    locale: "fa_IR",
      images: [{ url: SITE_LOGO_PATH, alt: "لوگوی چکاد" }],
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata({ slug: "home", pathname: "/", fallback: fallbackMetadata });
}

const cooperationTopSteps = [
  {
    number: "۱",
    title: "ثبت درخواست",
    text: "دانش‌آموز درخواست خود را برای مشاوره، تدریس یا آزمون ثبت می‌کند.",
    artwork: "request" as const,
  },
  {
    number: "۲",
    title: "تماس پشتیبانی",
    text: "تیم پشتیبانی با دانش‌آموز تماس می‌گیرد و نیاز او را بررسی می‌کند.",
    artwork: "support" as const,
  },
];

const cooperationBottomSteps = [
  {
    number: "۴",
    title: "انتخاب نهایی",
    text: "دانش‌آموز فرد موردنظر خود را انتخاب می‌کند یا درخواست آزمون خود را نهایی می‌کند.",
    artwork: "selection" as const,
  },
  {
    number: "۵",
    title: "اتصال و هماهنگی",
    text: "موسسه دانش‌آموز را به فرد منتخب متصل می‌کند و هماهنگی‌های لازم انجام می‌شود.",
    artwork: "connection" as const,
  },
  {
    number: "۶",
    title: "ارائه خدمت و نظارت",
    text: "خدمات ارائه می‌شود و چکاد در طول مسیر بر کیفیت و روند فعالیت نظارت دارد.",
    artwork: "monitoring" as const,
  },
];

type CooperationArtworkType =
  | "request"
  | "support"
  | "exam"
  | "tutoring"
  | "selection"
  | "connection"
  | "monitoring";

type CooperationStep = {
  number: string;
  title: string;
  text: string;
  artwork: CooperationArtworkType;
};

function CooperationArtwork({ type }: { type: CooperationArtworkType }) {
  const common = {
    className: "home-process-artwork-svg",
    viewBox: "0 0 190 142",
    fill: "none",
    "aria-hidden": true as const,
  };

  switch (type) {
    case "request":
      return (
        <svg {...common}>
          <ellipse cx="94" cy="119" rx="76" ry="10" fill="#041b32" opacity=".55" />
          <path d="M52 22c0-6 5-11 11-11h62c6 0 11 5 11 11v91H52V22Z" fill="#d9e8f7" stroke="#86b9e8" strokeWidth="3" />
          <path d="M62 31h63M62 43h63M62 55h48M62 70h56M62 82h42" stroke="#7c9fbe" strokeWidth="4" strokeLinecap="round" />
          <path d="M78 11V7c0-7 6-12 13-12s13 5 13 12v7" transform="translate(0 11)" fill="#315d86" stroke="#9ac8ef" strokeWidth="3" />
          <path d="m63 93 8 8 15-18" stroke="#f7b52d" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m130 77 9-27c2-6 11-3 9 3l-9 27-12 12 3-15Z" fill="#f2a923" stroke="#ffd36d" strokeWidth="2" />
          <path d="m127 92 3-15 9 3-12 12Z" fill="#d9e8f7" />
          <path d="M40 112h112" stroke="#4e86b9" strokeWidth="4" strokeLinecap="round" />
          <path d="M22 117h35v8H22zM28 107h29v8H28z" fill="#b7d1e9" stroke="#6e9cc6" strokeWidth="2" />
        </svg>
      );
    case "support":
      return (
        <svg {...common}>
          <ellipse cx="94" cy="119" rx="77" ry="10" fill="#041b32" opacity=".55" />
          <path d="M45 75V61c0-28 20-49 48-49s48 21 48 49v14" stroke="#b6d4f0" strokeWidth="11" strokeLinecap="round" />
          <path d="M45 64c-8 0-14 7-14 15v20c0 8 6 14 14 14h12V64H45ZM141 64c8 0 14 7 14 15v20c0 8-6 14-14 14h-12V64h12Z" fill="#174b78" stroke="#8fc4ed" strokeWidth="4" />
          <path d="M130 105c-5 15-18 22-36 22h-9" stroke="#f3b12b" strokeWidth="6" strokeLinecap="round" />
          <path d="M78 83h47c8 0 14-6 14-14V40c0-8-6-14-14-14H78c-8 0-14 6-14 14v29c0 8 6 14 14 14Z" fill="#dceaf8" stroke="#8fc3e9" strokeWidth="3" />
          <circle cx="86" cy="55" r="5" fill="#f5b52f" /><circle cx="103" cy="55" r="5" fill="#f5b52f" /><circle cx="120" cy="55" r="5" fill="#f5b52f" />
          <path d="M77 91h-8l-9 13h20" fill="#dceaf8" stroke="#8fc3e9" strokeWidth="3" strokeLinejoin="round" />
          <path d="M26 116h54l-7 9H34l-8-9ZM118 116h43l-7 9h-29l-7-9Z" fill="#b8d3ec" stroke="#6f9fc9" strokeWidth="2" />
        </svg>
      );
    case "exam":
      return (
        <svg {...common}>
          <ellipse cx="94" cy="121" rx="76" ry="9" fill="#041b32" opacity=".55" />
          <path d="M48 22c0-5 4-9 9-9h65c5 0 9 4 9 9v91H48V22Z" fill="#dceafa" stroke="#8cbbe5" strokeWidth="3" />
          <path d="M80 14V8c0-6 5-10 11-10s11 4 11 10v8" fill="#315e88" stroke="#a8cef0" strokeWidth="3" />
          {[39,61,83].map((y) => <g key={y}><rect x="62" y={y} width="13" height="13" rx="3" fill="#f6b52d" /><path d={`m65 ${y+6} 4 4 7-9`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /><path d={`M84 ${y+6}h31`} stroke="#7397b8" strokeWidth="3" strokeLinecap="round" /></g>)}
          <path d="M141 110V83h11v27M157 110V65h11v45M125 110V94h11v16" fill="#f2ad25" stroke="#ffcf61" strokeWidth="2" />
          <path d="M121 113h51" stroke="#7ea9cf" strokeWidth="4" strokeLinecap="round" />
          <path d="M20 115h45l-6 9H27l-7-9ZM27 104h38l-5 9H33l-6-9Z" fill="#b9d4eb" stroke="#6d9cc5" strokeWidth="2" />
        </svg>
      );
    case "tutoring":
      return (
        <svg {...common}>
          <ellipse cx="95" cy="122" rx="80" ry="9" fill="#041b32" opacity=".55" />
          <path d="M24 105h130l-10 13H34l-10-13Z" fill="#315f89" stroke="#8cbbe2" strokeWidth="2" />
          <path d="M35 91h108l-9 13H44l-9-13Z" fill="#183f67" stroke="#79a8d0" strokeWidth="2" />
          <path d="m22 63 72-30 75 30-75 29-72-29Z" fill="#244f7b" stroke="#a6cbed" strokeWidth="3" />
          <path d="M53 76v18c24 17 62 17 86 0V76L94 93 53 76Z" fill="#d6e7f7" stroke="#8db9df" strokeWidth="2.5" />
          <path d="m149 66 1 36" stroke="#f4b52d" strokeWidth="4" strokeLinecap="round" />
          <path d="M144 102h12l-6 13-6-13Z" fill="#f4b52d" />
          <path d="M64 115h62" stroke="#9fc2e2" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "selection":
      return (
        <svg {...common}>
          <ellipse cx="95" cy="121" rx="78" ry="9" fill="#041b32" opacity=".55" />
          {[24,58,92].map((y, index) => <g key={y}><rect x="27" y={y} width="125" height="27" rx="8" fill={index === 1 ? "#f1ae29" : "#1c5787"} stroke={index === 1 ? "#ffd36a" : "#79b3e1"} strokeWidth="2" /><circle cx="45" cy={y+13.5} r="8" fill="#d8e9f8" /><path d={`M62 ${y+10}h48M62 ${y+17}h31`} stroke={index === 1 ? "#7b5513" : "#b8d4ed"} strokeWidth="3" strokeLinecap="round" /></g>)}
          <circle cx="143" cy="72" r="20" fill="#f8b52b" stroke="#ffe18b" strokeWidth="3" />
          <path d="m133 72 7 7 14-16" stroke="#173c60" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "connection":
      return (
        <svg {...common}>
          <ellipse cx="95" cy="121" rx="80" ry="9" fill="#041b32" opacity=".55" />
          <rect x="20" y="23" width="106" height="77" rx="9" fill="#193e67" stroke="#8dbde7" strokeWidth="3" />
          <rect x="28" y="31" width="90" height="60" rx="4" fill="#d8e9f8" />
          <circle cx="72" cy="54" r="12" fill="#83a9d0" />
          <path d="M51 83c2-14 11-21 21-21s19 7 21 21" fill="#83a9d0" />
          <path d="M12 102h123l-11 10H23l-11-10Z" fill="#b7d4ee" stroke="#78a8d2" strokeWidth="2" />
          <rect x="111" y="69" width="58" height="48" rx="7" fill="#dceafa" stroke="#8cbbe5" strokeWidth="3" />
          <path d="M111 83h58M125 62v14M155 62v14" stroke="#f3b32b" strokeWidth="4" strokeLinecap="round" />
          <path d="m126 99 6 6 13-14" stroke="#e9a323" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "monitoring":
      return (
        <svg {...common}>
          <ellipse cx="95" cy="122" rx="80" ry="9" fill="#041b32" opacity=".55" />
          <rect x="23" y="18" width="119" height="82" rx="8" fill="#153d67" stroke="#8dbde7" strokeWidth="3" />
          <rect x="31" y="26" width="103" height="66" rx="4" fill="#dceafa" />
          <path d="M43 78V67h12v11M63 78V57h12v21M83 78V47h12v31M103 78V37h12v41" fill="#5f94c4" />
          <path d="m42 61 24-13 18 5 26-23" stroke="#f1ae29" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m102 29 9 1-1 9" stroke="#f1ae29" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M75 100v12M53 114h46" stroke="#8ab5dc" strokeWidth="5" strokeLinecap="round" />
          <circle cx="137" cy="91" r="21" fill="#dceafa" stroke="#f0b12c" strokeWidth="5" />
          <path d="m151 106 16 17" stroke="#f0b12c" strokeWidth="7" strokeLinecap="round" />
          <path d="m129 91 6 6 11-13" stroke="#1c5687" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

function CooperationStepCard({ step, variant = "top" }: { step: CooperationStep; variant?: "top" | "standard" }) {
  return (
    <article className={`home-process-card home-process-card-${variant}`}>
      <div className="home-process-card-copy">
        <span className="home-process-number">{step.number}</span>
        <h3>{step.title}</h3>
        <span className="home-process-card-accent" aria-hidden="true" />
        <p>{step.text}</p>
      </div>
      <div className="home-process-card-art">
        <CooperationArtwork type={step.artwork} />
      </div>
    </article>
  );
}

const faqs = [
  {
    question: "چکاد در چه رشته‌هایی فعالیت می‌کند؟",
    answer:
      "تمرکز فعلی چکاد بر المپیاد فیزیک و المپیاد کامپیوتر است. خدمات و محتوای سایت نیز بر اساس نیازهای همین دو مسیر طراحی می‌شوند.",
  },
  {
    question: "منتورینگ چه تفاوتی با کلاس خصوصی دارد؟",
    answer:
      "منتورینگ برای هدایت مسیر، برنامه‌ریزی، تعیین اولویت‌ها و پیگیری روند پیشرفت است. کلاس خصوصی روی آموزش یک مبحث علمی، حل تمرین و رفع اشکال متمرکز می‌شود.",
  },
  {
    question: "بعد از ثبت درخواست چه اتفاقی می‌افتد؟",
    answer:
      "درخواست توسط تیم چکاد بررسی می‌شود. سپس گزینه‌های متناسب با نیاز دانش‌آموز معرفی می‌شوند تا امکان انتخاب آگاهانه وجود داشته باشد.",
  },
  {
    question: "آیا می‌توانم منتور یا مدرس را خودم انتخاب کنم؟",
    answer:
      "بله. پس از بررسی درخواست و معرفی گزینه‌های متناسب، انتخاب نهایی از میان گزینه‌های پیشنهادی با دانش‌آموز است.",
  },
  {
    question: "آیا چکاد دوره آموزشی ضبط‌شده ارائه می‌کند؟",
    answer:
      "تمرکز فعلی خدمات چکاد بر منتورینگ و کلاس خصوصی تخصصی است؛ نه رقابت مستقیم در تولید دوره‌های عمومی و انبوه.",
  },
];

function Arrow() {
  return <span aria-hidden="true">←</span>;
}

function ServiceTrackLinks() {
  return (
    <div className="home-service-showcase-tracks">
      <Link href="/resources/olympiad" aria-label="منابع مسیر المپیاد">
        <span>المپیاد</span>
        <svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.6"><ellipse cx="16" cy="16" rx="13" ry="5"/><ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(60 16 16)"/><ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(120 16 16)"/></g><circle cx="16" cy="16" r="2.5" fill="currentColor"/></svg>
      </Link>
      <Link href="/resources/konkur" aria-label="منابع مسیر کنکور">
        <span>کنکور</span>
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="m3 10 13-6 13 6-13 6L3 10Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M8 13v8c4 4 12 4 16 0v-8M29 11v12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M26 23h6l-3 5-3-5Z" fill="currentColor"/></svg>
      </Link>
    </div>
  );
}

export default function Home() {
  return (
    <CmsPageOverride pathname="/" slug="home">
      <StructuredData pathname="/" name={SITE_BRAND_NAME} />
      <main id="main-content" className="home-page">
        <section className="home-hero" aria-labelledby="home-hero-title">
          <div className="home-hero-rings" aria-hidden="true" />
          <div className="home-hero-mountains" aria-hidden="true" />
          <div className="container home-hero-grid">
            <div className="home-hero-copy">
              <span className="home-eyebrow">
                <i aria-hidden="true" />
                آموزش، مشاوره و همراهی تخصصی
              </span>
              <h1 id="home-hero-title">
                برای هدفت، مسیر درست را
                <br />
                با <span>چکاد</span> انتخاب کن.
              </h1>
              <p className="home-hero-description">
                از آمادگی کنکور تا مسیر تخصصی المپیاد، با آموزش هدفمند، مشاوره و همراهی افراد باتجربه.
              </p>
              <div className="home-hero-actions">
                <Link href="/register" className="button button-primary button-large">
                  شروع مسیر من <Arrow />
                </Link>
                <Link href="/mentorship" className="button button-secondary button-large">
                  آشنایی با خدمات <Arrow />
                </Link>
              </div>
              <nav className="home-hero-services" aria-label="خدمات چکاد">
                <Link href="/mentorship" className="home-hero-service-chip">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><path d="M4 12H3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v-7Zm16 0h1a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2v-7ZM20 19a4 4 0 0 1-4 3h-2"/></svg>
                  مشاوره تخصصی
                </Link>
                <Link href="/tutoring" className="home-hero-service-chip">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  کلاس خصوصی
                </Link>
                <Link href="/resources" className="home-hero-service-chip">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>
                  منابع آموزشی
                </Link>
              </nav>
            </div>

            <div className="home-hero-media">
              <Image
                src="/images/student-study-hero.webp"
                alt="دانش‌آموزی در حال مطالعه و یادداشت‌برداری پشت میز"
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 760px) 100vw, 50vw"
                className="home-hero-student-image"
              />
            </div>
          </div>
        </section>

        <section className="home-olympiad-promo" aria-label="مسیرهای آموزشی چکاد">
          <div className="container home-olympiad-promo-grid">
            <Link href="/resources/konkur" className="home-promo-card home-promo-exam">
              <div className="home-promo-copy">
                <h2>مسیر کنکور</h2>
                <p>برنامه‌ریزی، مشاوره و آمادگی آزمون</p>
              </div>
              <span className="home-promo-arrow" aria-hidden="true">←</span>
              <span className="home-promo-art home-promo-art-cap" aria-hidden="true">
                <svg viewBox="0 0 160 110" fill="none">
                  <path d="m12 39 68-27 68 27-68 27-68-27Z" fill="#3d6592" stroke="#8bbce8" strokeWidth="2" />
                  <path d="M43 53v25c21 18 54 18 75 0V53L80 68 43 53Z" fill="#234a75" stroke="#79a9d8" strokeWidth="2" />
                  <path d="m145 42 1 34" stroke="#f6b13b" strokeWidth="3" strokeLinecap="round" />
                  <path d="M142 77h8l-4 10-4-10Z" fill="#f6b13b" />
                  <path d="M26 91h108l-10 9H36l-10-9Z" fill="#557da7" />
                  <path d="M35 83h90l-8 7H43l-8-7Z" fill="#294f79" stroke="#779ec5" strokeWidth="1.5" />
                </svg>
              </span>
            </Link>
            <Link href="/resources/olympiad" className="home-promo-card home-promo-olympiad">
              <div className="home-promo-copy">
                <h2>مسیر المپیاد</h2>
                <p>آموزش تخصصی، منتورینگ و حل مسئله</p>
              </div>
              <span className="home-promo-arrow" aria-hidden="true">←</span>
              <span className="home-promo-art home-promo-art-atom" aria-hidden="true">
                <svg viewBox="0 0 160 110" fill="none">
                  <ellipse cx="80" cy="55" rx="67" ry="23" stroke="#91d8ff" strokeWidth="2.5" transform="rotate(-28 80 55)" />
                  <ellipse cx="80" cy="55" rx="67" ry="23" stroke="#91d8ff" strokeWidth="2.5" transform="rotate(28 80 55)" />
                  <ellipse cx="80" cy="55" rx="23" ry="50" stroke="#91d8ff" strokeWidth="2.5" />
                  <circle cx="80" cy="55" r="8" fill="#ffb02e" />
                  <circle cx="18" cy="35" r="4" fill="#ffb02e" />
                  <circle cx="137" cy="76" r="4" fill="#ffb02e" />
                  <circle cx="91" cy="5" r="3" fill="#91d8ff" />
                </svg>
              </span>
            </Link>
          </div>
        </section>

        <section className="home-service-showcase" id="services" aria-labelledby="home-service-showcase-title">
          <svg className="home-service-showcase-atom" viewBox="0 0 160 160" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="2.2" opacity=".8">
              <ellipse cx="80" cy="80" rx="68" ry="25" transform="rotate(-28 80 80)" />
              <ellipse cx="80" cy="80" rx="68" ry="25" transform="rotate(28 80 80)" />
              <ellipse cx="80" cy="80" rx="25" ry="68" />
            </g>
            <circle cx="80" cy="80" r="7" fill="#f4b43c" />
          </svg>
          <svg className="home-service-showcase-hexagons" viewBox="0 0 150 120" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".7">
              <path d="M30 12 49 12 59 29 49 46 30 46 20 29Z" />
              <path d="M72 34 91 34 101 51 91 68 72 68 62 51Z" />
              <path d="M111 2 130 2 140 19 130 36 111 36 101 19Z" />
            </g>
          </svg>
          <svg className="home-service-showcase-mountains" viewBox="0 0 1600 180" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="serviceMountainFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#dce9f8" stopOpacity=".88" />
                <stop offset="1" stopColor="#edf4fc" stopOpacity=".12" />
              </linearGradient>
            </defs>
            <path d="M0 180V120l42-35 22 17 42-45 48 52 39-30 52 48 52-57 48 37 44-27 53 40 56-49 57 42 57-67 63 59 49-31 50 42 58-51 63 49 58-30 45 38 61-52 57 47 54-31 46 39 61-58 52 44 59-35 49 43 58-52 52 43 52-26 60 41 45-38 62 50 50-32 58 45v61Z" fill="url(#serviceMountainFill)" />
            <path d="M0 136c170-38 270 42 440 15s255-32 420 1 270-33 400-12 230 12 340-14" fill="none" stroke="#fff" strokeWidth="3" opacity=".7" />
          </svg>

          <div className="container home-service-showcase-container">
            <header className="home-service-showcase-heading">
              <span className="home-service-showcase-kicker"><i aria-hidden="true" />خدمات ما<i aria-hidden="true" /></span>
              <h2 id="home-service-showcase-title">خدمات تخصصی <span>چکاد</span> برای کنکور و المپیاد</h2>
              <p>از مشاوره و برنامه‌ریزی تا آموزش خصوصی و آزمون‌های ارزیابی؛ خدمات چکاد متناسب با مسیر کنکور و المپیاد طراحی شده‌اند.</p>
            </header>

            <div className="home-service-showcase-grid">
              <article className="home-service-showcase-card">
                <div className="home-service-showcase-art">
                  <Image src="/images/service-counseling.webp" alt="تصویر سه‌بعدی هدست و نماد گفت‌وگو برای مشاوره تخصصی" fill sizes="(max-width: 680px) 100vw, (max-width: 900px) 50vw, 33vw" />
                </div>
                <div className="home-service-showcase-card-content">
                  <span className="home-service-showcase-accent" aria-hidden="true" />
                  <h3>مشاوره تخصصی</h3>
                  <p>برنامه‌ریزی آموزشی، انتخاب مسیر، پیگیری پیشرفت و همراهی مستمر برای دانش‌آموزان کنکور و المپیاد.</p>
                  <ServiceTrackLinks />
                </div>
              </article>

              <article className="home-service-showcase-card">
                <div className="home-service-showcase-art">
                  <Image src="/images/service-tutoring.webp" alt="تصویر سه‌بعدی لپ‌تاپ و نمودار آموزشی برای کلاس خصوصی" fill sizes="(max-width: 680px) 100vw, (max-width: 900px) 50vw, 33vw" />
                </div>
                <div className="home-service-showcase-card-content">
                  <span className="home-service-showcase-accent" aria-hidden="true" />
                  <h3>معلم خصوصی</h3>
                  <p>جلسات آموزشی یک‌به‌یک با مدرس مناسب، متناسب با سطح، هدف و نیاز هر دانش‌آموز.</p>
                  <ServiceTrackLinks />
                </div>
              </article>

              <article className="home-service-showcase-card">
                <div className="home-service-showcase-art">
                  <Image src="/images/service-assessment.webp" alt="تصویر سه‌بعدی برگه ارزیابی و نمودار پیشرفت آزمون" fill sizes="(max-width: 680px) 100vw, (max-width: 900px) 50vw, 33vw" />
                </div>
                <div className="home-service-showcase-card-content">
                  <span className="home-service-showcase-accent" aria-hidden="true" />
                  <h3>آزمون و ارزیابی</h3>
                  <p>سنجش منظم، تحلیل عملکرد و آزمون‌های هدفمند برای شناسایی نقاط قوت و ضعف.</p>
                  <ServiceTrackLinks />
                </div>
              </article>
            </div>

            <div className="home-service-showcase-actions">
              <Link href="/mentorship/apply" className="home-service-showcase-start">شروع همکاری <Arrow /></Link>
              <span className="home-service-showcase-divider" aria-hidden="true" />
              <Link href="/mentorship" className="button button-primary button-large home-service-showcase-details">مشاهده جزئیات خدمات <Arrow /></Link>
            </div>
          </div>
        </section>

        <section className="home-process-section" aria-labelledby="home-process-title">
          <svg className="home-process-atom" viewBox="0 0 160 160" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="2.2" opacity=".8">
              <ellipse cx="80" cy="80" rx="68" ry="25" transform="rotate(-28 80 80)" />
              <ellipse cx="80" cy="80" rx="68" ry="25" transform="rotate(28 80 80)" />
              <ellipse cx="80" cy="80" rx="25" ry="68" />
            </g>
            <circle cx="80" cy="80" r="7" fill="#f4b43c" />
          </svg>
          <svg className="home-process-hexagons" viewBox="0 0 150 120" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M30 13 48 3l18 10v21L48 44 30 34V13ZM76 39l18-10 18 10v21L94 70 76 60V39ZM111 4l18-10 18 10v21l-18 10-18-10V4Z" />
            </g>
          </svg>
          <svg className="home-process-mountains" viewBox="0 0 1600 180" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 180V122l75-40 48 25 86-70 84 78 90-52 90 60 92-82 92 77 82-45 82 48 94-69 82 76 87-47 82 42 88-64 91 68 90-41 88 34 85-55 94 59 81-44 88 55 84-37 84 43 90-58 81 53 75-37 85 48v61Z" fill="#dbeafa" opacity=".64" />
            <path d="M0 143c190-44 275 35 460 13s300-31 470 2 290-25 420-7 165 9 250-12" fill="none" stroke="#fff" strokeWidth="3" opacity=".85" />
          </svg>

          <div className="container home-process-container">
            <header className="home-process-heading">
              <span className="home-process-kicker"><i aria-hidden="true" />مراحل همکاری<i aria-hidden="true" /></span>
              <h2 id="home-process-title">از ثبت درخواست تا شروع <span>خدمات</span></h2>
              <p>فرآیند همکاری در چکاد شفاف، مرحله‌به‌مرحله و متناسب با نیاز هر دانش‌آموز طراحی شده است.</p>
            </header>

            <div className="home-process-top-grid" aria-label="مراحل آغاز درخواست">
              <CooperationStepCard step={cooperationTopSteps[0]} />
              <span className="home-process-flow-arrow home-process-flow-arrow-horizontal" aria-hidden="true">←</span>
              <CooperationStepCard step={cooperationTopSteps[1]} />
            </div>

            <div className="home-process-down-connector" aria-hidden="true"><span>↓</span></div>

            <div className="home-process-branch-heading">
              <span className="home-process-branch-number">۳</span>
              <strong>بررسی نوع خدمت</strong>
              <span className="home-process-branch-arrow" aria-hidden="true">←</span>
            </div>
            <div className="home-process-branches" aria-label="شاخه‌های بررسی نوع خدمت">
              <div className="home-process-branch-card">
                <div className="home-process-card-copy">
                  <h3>مشاوره یا تدریس</h3>
                  <span className="home-process-card-accent" aria-hidden="true" />
                  <p>پشتیبان با توجه به نیاز دانش‌آموز، منتور یا دبیر مناسب را معرفی می‌کند.</p>
                </div>
                <div className="home-process-card-art"><CooperationArtwork type="tutoring" /></div>
              </div>
              <div className="home-process-branch-card">
                <div className="home-process-card-copy">
                  <h3>آزمون</h3>
                  <span className="home-process-card-accent" aria-hidden="true" />
                  <p>پشتیبان توضیحات لازم درباره آزمون را ارائه می‌دهد و درخواست تکمیل می‌شود.</p>
                </div>
                <div className="home-process-card-art"><CooperationArtwork type="exam" /></div>
              </div>
            </div>

            <div className="home-process-down-connector home-process-down-connector-bottom" aria-hidden="true"><span>↓</span></div>

            <div className="home-process-bottom-grid" aria-label="مراحل نهایی همکاری">
              <CooperationStepCard step={cooperationBottomSteps[0]} variant="standard" />
              <span className="home-process-flow-arrow" aria-hidden="true">←</span>
              <CooperationStepCard step={cooperationBottomSteps[1]} variant="standard" />
              <span className="home-process-flow-arrow" aria-hidden="true">←</span>
              <CooperationStepCard step={cooperationBottomSteps[2]} variant="standard" />
            </div>

            <div className="home-process-actions">
              <Link href="/mentorship/apply" className="home-process-primary-action">شروع ثبت درخواست <span aria-hidden="true">←</span></Link>
              <Link href="/mentorship" className="home-process-secondary-action">آشنایی با خدمات <span aria-hidden="true">←</span></Link>
            </div>
          </div>
        </section>

        <section className="home-people-section" aria-labelledby="home-people-title">
          <div className="container home-people-container">
            <HomePeopleShowcase />
          </div>
        </section>

        <section className="home-faq-section" aria-labelledby="home-faq-title">
          <div className="container home-faq-layout">
            <div className="home-faq-intro">
              <span className="home-faq-kicker">FAQ</span>
              <h2 id="home-faq-title">قبل از شروع،<br /><span>هر سؤالی داری بپرس.</span></h2>
              <p>اگر درباره خدمات، انتخاب منتور یا مراحل درخواست ابهامی داری، پاسخ پرسش‌های پرتکرار را اینجا پیدا کن.</p>

              <div className="home-faq-topics" aria-label="موضوعات پرسش‌ها">
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 4.2a4 4 0 0 1 0 7.6M17 15h1.5a3.5 3.5 0 0 1 3.5 3.5V20"/></svg>
                  منتورینگ
                </span>
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                  کلاس خصوصی
                </span>
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v4a4 4 0 0 1-8 0V4ZM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 12v5m-4 3h8m-7-3h6"/></svg>
                  المپیاد
                </span>
              </div>

              <Link href="/contact" className="home-faq-contact-link">ارتباط با چکاد <Arrow /></Link>

              <div className="home-faq-art" aria-hidden="true">
                <svg viewBox="0 0 440 285" role="presentation">
                  <defs>
                    <linearGradient id="faq-book-blue" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#294d83"/>
                      <stop offset="1" stopColor="#10294d"/>
                    </linearGradient>
                    <linearGradient id="faq-book-cover" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#fdfefe"/>
                      <stop offset="1" stopColor="#dce5f0"/>
                    </linearGradient>
                    <linearGradient id="faq-cap" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#263f70"/>
                      <stop offset="1" stopColor="#0d1d3d"/>
                    </linearGradient>
                    <filter id="faq-art-shadow" x="-30%" y="-30%" width="160%" height="180%">
                      <feGaussianBlur stdDeviation="9"/>
                    </filter>
                  </defs>
                  <ellipse cx="225" cy="254" rx="170" ry="15" fill="#6f8fb8" opacity=".16" filter="url(#faq-art-shadow)"/>
                  <path d="M34 205c57-46 105-35 157-8 63 33 125 23 215-27v115H34Z" fill="#dce8fa" opacity=".55"/>
                  <g transform="translate(48 145)">
                    <path d="m22 48 260-31 45 21-264 36Z" fill="#10284b"/>
                    <path d="m22 48 260-31 45 21-264 36Z" fill="none" stroke="#d7a85d" strokeWidth="3"/>
                    <path d="m63 71 264-31v36L63 108Z" fill="url(#faq-book-cover)"/>
                    <path d="m22 48 41 23v37L22 83Z" fill="#d2ddeb"/>
                    <path d="m63 71 264-31M63 80l264-31M63 89l264-31" stroke="#c3cfde" strokeWidth="1.5" opacity=".7"/>
                    <path d="m5 108 286-34 51 24-290 39Z" fill="#17345d"/>
                    <path d="m5 108 286-34 51 24-290 39Z" fill="none" stroke="#d7a85d" strokeWidth="3"/>
                    <path d="m52 137 290-39v39L52 176Z" fill="url(#faq-book-cover)"/>
                    <path d="m5 108 47 29v39L5 148Z" fill="#cbd8e8"/>
                    <path d="m52 146 290-39M52 155l290-39M52 164l290-39" stroke="#bdcbdc" strokeWidth="1.5" opacity=".7"/>
                    <path d="m35 8 247-29 54 25-249 33Z" fill="#244879"/>
                    <path d="m35 8 247-29 54 25-249 33Z" fill="none" stroke="#e1b466" strokeWidth="3"/>
                    <path d="m87 37 249-33v27L87 64Z" fill="#f3f6fa"/>
                    <path d="m35 8 52 29v27L35 35Z" fill="#d6e0ed"/>
                  </g>
                  <g transform="translate(183 14)">
                    <path d="M33 53c7-17 68-22 83-2l-4 43c-17 22-62 24-79 0Z" fill="#101e3b"/>
                    <path d="m0 36 83-30 111 34-88 34Z" fill="url(#faq-cap)" stroke="#0c1a34" strokeWidth="2"/>
                    <path d="m83 40 111 0-88 34Z" fill="#1b3159" opacity=".65"/>
                    <path d="M82 39 166 57" stroke="#d9aa5d" strokeWidth="3" strokeLinecap="round"/>
                    <circle cx="166" cy="57" r="4" fill="#e6bd77"/>
                    <path d="M166 57v50" stroke="#d7a85d" strokeWidth="2.5"/>
                    <path d="M166 107c-9 10-10 21-5 25 6 3 12-4 10-13l-2-12Z" fill="#d9aa5d"/>
                    <path d="m161 130 10-1" stroke="#b98439" strokeWidth="2" strokeLinecap="round"/>
                  </g>
                </svg>
              </div>
            </div>

            <div className="home-faq-content">
              <div className="home-faq-list-heading">
                <span>پرسش‌های پرتکرار</span>
                <span>{faqs.length.toLocaleString("fa-IR")} پرسش و پاسخ</span>
              </div>
              <div className="home-faq-list">
                {faqs.map((item, index) => (
                  <details className="home-faq-item" key={item.question} open={index === 1}>
                    <summary>
                      <span className="home-faq-question-index" aria-hidden="true">
                        {(index + 1).toLocaleString("fa-IR", { minimumIntegerDigits: 2, useGrouping: false })}
                      </span>
                      <strong>{item.question}</strong>
                      <span className="home-faq-toggle" aria-hidden="true" />
                    </summary>
                    <div className="home-faq-answer">
                      <span className="home-faq-answer-label">پاسخ چکاد</span>
                      <p>{item.answer}</p>
                    </div>
                  </details>
                ))}
              </div>
              <p className="home-faq-footnote">برای مشاهده پاسخ، پرسش موردنظرت را انتخاب کن.</p>
            </div>
          </div>
        </section>

        <section className="home-final-cta">
          <div className="container">
            <div className="home-final-cta-inner">
              <div className="home-final-cta-art" aria-hidden="true">چ</div>
              <div className="home-final-cta-copy">
                <span className="home-section-kicker">YOUR NEXT STEP</span>
                <h2>قدم بعدی مسیرت را<br />با شناخت انتخاب کن.</h2>
                <p>نیازت را مشخص کن؛ از منتورینگ یا کلاس خصوصی متناسب با مسیر المپیادت شروع کن.</p>
              </div>
              <div className="home-final-cta-actions">
                <Link href="/mentorship/apply" className="button button-light button-large">درخواست منتورینگ <Arrow /></Link>
                <Link href="/tutoring#request" className="home-final-text-link">درخواست کلاس خصوصی</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </CmsPageOverride>
  );
}
