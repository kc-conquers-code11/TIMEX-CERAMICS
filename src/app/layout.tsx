import type { Metadata, Viewport } from "next";
import React, { Suspense } from "react";
import { headers } from "next/headers";
import { Manrope, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import {
  getGlobalSeoSettingsAsync,
  getCustomCodeSettingsAsync,
  getSeoMetadata,
  serializePageSchemaPayloads,
  resolveWebmasterVerificationTags,
} from "@/services/seo";
import { CustomCodeInjector } from "@/components/common/CustomCodeInjector";
import { ScrollToTop } from "@/components/common/ScrollToTop";

const manrope = Manrope({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getGlobalSeoSettingsAsync();
  const baseUrl = (settings.site_url || "https://www.timexceramic.com").replace(/\/$/, "");
  const siteName = settings.site_name || "Timex Ceramic";
  const defaultTitle = `${siteName} | International Premium Tiles & Ceramics`;
  const description =
    settings.default_meta_description ||
    "Experience luxury surfaces with Timex Ceramic. Explore premium floor tiles, vitrified slabs, bathware, and interactive visualizers for luxury spaces.";
  const ogImage = settings.default_og_image || "/images/og-image.jpg";

  return {
    title: {
      default: defaultTitle,
      template: settings.default_title_template || `%s | ${siteName}`,
    },
    description,
    keywords: [
      "premium tiles",
      "luxury ceramics",
      "vitrified tiles",
      "italian tiles",
      "bathroom tiles",
      "living room slabs",
      "timex ceramic",
      "tile visualiser",
    ],
    authors: [{ name: siteName }],
    metadataBase: new URL(baseUrl),
    robots: {
      index: settings.default_robots_index !== false,
      follow: settings.default_robots_follow !== false,
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
        { url: "/icon.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [
        { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
      shortcut: ["/favicon.ico"],
    },
    alternates: {
      canonical: "/",
    },
    openGraph: {
      title: defaultTitle,
      description,
      url: baseUrl,
      siteName,
      locale: "en_US",
      type: "website",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${siteName} Premium Surfaces`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${siteName} | Premium Surfaces`,
      description,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getGlobalSeoSettingsAsync();
  const customCode = await getCustomCodeSettingsAsync();
  const baseOrgData = settings.organization_data || {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://www.timexceramic.com/#organization",
    "name": "Timex Ceramic",
    "url": "https://www.timexceramic.com/",
    "telephone": "+91-22-26122960",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "402, Pratik Avenue, Opp. Shiv Sagar Rest., Nehru Road, Vile Parle (E)",
      "addressLocality": "Mumbai",
      "addressRegion": "Maharashtra",
      "postalCode": "400057",
      "addressCountry": "IN"
    }
  };
  const orgData = {
    ...baseOrgData,
    logo: "https://www.timexceramic.com/timex-logo.png",
    email: "info@timexceramic.com",
  };

  const verificationTags = resolveWebmasterVerificationTags(customCode, settings);

  let pageSchemaPayloads: string[] = [];
  try {
    const reqHeaders = await headers();
    const pathname = reqHeaders.get("x-pathname") || "";
    if (pathname && !pathname.startsWith("/admin")) {
      const pageSeo = await getSeoMetadata(pathname);
      const rawOrg = orgData as Record<string, any>;
      const orgId =
        typeof rawOrg["@id"] === "string"
          ? rawOrg["@id"]
          : "https://www.timexceramic.com/#organization";
      pageSchemaPayloads = serializePageSchemaPayloads(pageSeo.schemaData, {
        deduplicateOrgId: orgId,
      });
    }
  } catch {
    // Allow static error/fallback prerendering without request headers
  }

  return (
    <html
      lang="en"
      className={`${manrope.variable} ${cormorant.variable} antialiased scroll-smooth`}
    >
      <head>
        <link rel="icon" href="/favicon.ico?v=2" sizes="any" />
        <link rel="icon" href="/favicon-32x32.png?v=2" type="image/png" sizes="32x32" />
        <link rel="icon" href="/favicon-16x16.png?v=2" type="image/png" sizes="16x16" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" sizes="180x180" />
        {verificationTags.map((tag) => (
          <meta key={`verify-${tag.name}`} name={tag.name} content={tag.content} />
        ))}
        {pageSchemaPayloads.map((payload, idx) => (
          <script
            key={`page-schema-${idx}`}
            id={idx === 0 ? "page-structured-schema" : `page-structured-schema-${idx}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: payload,
            }}
          />
        ))}
      </head>
      <body className="min-h-dvh flex flex-col font-sans">
        <Suspense fallback={null}>
          <ScrollToTop />
        </Suspense>
        <CustomCodeInjector initialSettings={customCode} />
        <LanguageProvider>
          {children}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(orgData),
            }}
          />
        </LanguageProvider>
      </body>
    </html>
  );
}

