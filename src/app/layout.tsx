import type { Metadata } from "next";
import { Noto_Sans_TC } from "next/font/google";
import "./globals.css";
import { getCategoriesCatalog } from "@/lib/data";
import { CompareProvider } from "@/components/CompareContext";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE_DEFAULT,
  SITE_URL,
} from "@config/site";

const notoSansTC = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-noto-sans-tc",
  display: "swap",
});

const GSC_VERIFICATION = process.env.NEXT_PUBLIC_GSC_VERIFICATION?.trim();
const CF_BEACON_TOKEN = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim();
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE_DEFAULT,
    template: `%s｜${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  ...(GSC_VERIFICATION
    ? {
        verification: {
          google: GSC_VERIFICATION,
        },
      }
    : {}),
  openGraph: {
    type: "website",
    locale: "zh_TW",
    siteName: SITE_NAME,
    title: SITE_TITLE_DEFAULT,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    images: [
      {
        url: `${SITE_URL}/og/home.png`,
        width: 1200,
        height: 630,
        alt: SITE_TITLE_DEFAULT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE_DEFAULT,
    description: SITE_DESCRIPTION,
    images: [`${SITE_URL}/og/home.png`],
  },
};

const SPECULATION_RULES = JSON.stringify({
  prefetch: [
    {
      tag: "buywuzhi-prefetch",
      where: {
        and: [
          { href_matches: "/*" },
          { not: { selector_matches: "[rel~=nofollow]" } },
        ],
      },
      eagerness: "moderate",
    },
  ],
  prerender: [
    {
      tag: "buywuzhi-prerender",
      where: {
        and: [
          { href_matches: "/*" },
          { not: { href_matches: "/compare/*" } },
          { not: { selector_matches: "[rel~=nofollow]" } },
        ],
      },
      eagerness: "moderate",
    },
  ],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const catalog = getCategoriesCatalog();
  // P1-5 RSC Payload 瘦身：只序列化導覽列實際需要的最小欄位，剔除 40 個品類長簡介
  const navCategories = catalog.categories.map((c) => ({
    id: c.id,
    shortName: c.shortName,
    icon: c.icon,
    group: c.group,
    productCount: c.productCount,
  }));

  const categoryNameMap = Object.fromEntries(
    catalog.categories.map((c) => [c.id, c.shortName || c.name])
  );

  return (
    <html lang="zh-Hant-TW" className={notoSansTC.variable}>
      <body className="min-h-screen flex flex-col font-sans">
        <div className="reading-progress-bar" aria-hidden="true" />
        <script
          type="speculationrules"
          dangerouslySetInnerHTML={{ __html: SPECULATION_RULES }}
        />
        <CompareProvider categoryNameMap={categoryNameMap}>
          <SiteHeader categories={navCategories} />
          <main className="flex-1">{children}</main>
          <SiteFooter categories={navCategories} />
        </CompareProvider>
        {CF_BEACON_TOKEN && (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: CF_BEACON_TOKEN })}
          />
        )}
        {GA_MEASUREMENT_ID && (
          <>
            <script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
                GA_MEASUREMENT_ID
              )}`}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(
                  GA_MEASUREMENT_ID
                )});`,
              }}
            />
          </>
        )}
      </body>
    </html>
  );
}
