import type { Metadata } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/vazirmatn";
import { Vazirmatn } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { StudentSessionProvider } from "../components/student-session-provider";
import {
  getPublicSiteOrigin, SITE_BRAND_NAME, SITE_DEFAULT_DESCRIPTION,
  SITE_DEFAULT_TITLE, SITE_TITLE_TEMPLATE,
} from "../lib/site-config";

const vazirmatn = Vazirmatn({ subsets: ["arabic", "latin"], display: "swap" });
const publicSiteOrigin = getPublicSiteOrigin();

const baseMetadata: Metadata = {
  metadataBase: publicSiteOrigin,
  title: { default: SITE_DEFAULT_TITLE, template: SITE_TITLE_TEMPLATE },
  description: SITE_DEFAULT_DESCRIPTION,
  applicationName: "CHEKAD",
  openGraph: {
    type: "website", locale: "fa_IR", siteName: SITE_BRAND_NAME,
    title: SITE_DEFAULT_TITLE, description: SITE_DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image", title: SITE_DEFAULT_TITLE,
    description: SITE_DEFAULT_DESCRIPTION,
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const canonical = requestHeaders.get("x-chekad-canonical-url");
  return {
    ...baseMetadata,
    alternates: canonical ? { canonical } : undefined,
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.className}>
      <body>
        <StudentSessionProvider>
          <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
          <SiteHeader />
          {children}
          <SiteFooter />
        </StudentSessionProvider>
      </body>
    </html>
  );
}
