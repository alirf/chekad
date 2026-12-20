import Image from "next/image";
import Link from "next/link";
import { SITE_FOOTER_LOGO_PATH } from "../lib/site-config";

const footerGroups = [
  {
    title: "خدمات",
    links: [
      { href: "/mentorship", label: "مشاوره و منتورینگ" },
      { href: "/tutoring", label: "کلاس خصوصی" },
      { href: "/exams", label: "آزمون‌های منتشرشده" },
    ],
  },
  {
    title: "المپیاد",
    links: [
      { href: "/olympiads/physics", label: "المپیاد فیزیک" },
      { href: "/olympiads/computer", label: "المپیاد کامپیوتر" },
      { href: "/resources/olympiad/physics", label: "منابع فیزیک" },
      { href: "/resources/olympiad/computer", label: "منابع کامپیوتر" },
    ],
  },
  {
    title: "کنکور",
    links: [
      { href: "/resources/konkur/humanities", label: "منابع علوم انسانی" },
      { href: "/resources/konkur/mathematics", label: "منابع ریاضی" },
      { href: "/resources/konkur/experimental_sciences", label: "منابع علوم تجربی" },
    ],
  },
  {
    title: "منابع و یادگیری",
    links: [
      { href: "/resources", label: "مرکز منابع" },
      { href: "/questions", label: "بانک سؤال" },
      { href: "/question-sets", label: "مجموعه سؤال‌ها" },
      { href: "/blog", label: "مجله و مقالات" },
    ],
  },
  {
    title: "چکاد",
    links: [
      { href: "/about", label: "درباره ما" },
      { href: "/contact", label: "ارتباط با چکاد" },
      { href: "/terms", label: "قوانین و مقررات" },
      { href: "/privacy", label: "حریم خصوصی" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <Link href="/" className="brand brand-light" aria-label="چکاد، صفحه اصلی">
              <Image
                src={SITE_FOOTER_LOGO_PATH}
                alt="لوگوی چکاد"
                width={104}
                height={104}
                className="brand-logo brand-logo-footer"
              />
            </Link>
            <p>
              مسیرهای آموزشی المپیاد و کنکور، آزمون‌ها، منابع و محتوای یادگیری چکاد را از مسیرهای مرتبط دنبال کنید.
            </p>
          </div>
          {footerGroups.map((group) => (
            <div className="footer-group" key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer-bottom">
          <span>© تمامی حقوق مادی و معنوی این وب‌سایت متعلق به چکاد است.</span>
          <span>ساخته‌شده برای مسیرهای جدی و مسئله‌های دشوار.</span>
        </div>
      </div>
    </footer>
  );
}
