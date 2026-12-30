import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { EnquiryDrawer } from "@/components/enquiry/EnquiryDrawer";
import { ExploreTilesMegaMenuSection } from "@/components/home/ExploreTilesMegaMenuSection";
import { StickyVerticalCta } from "@/components/home/StickyVerticalCta";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { isPublicPageDraftOrTrashed } from "@/services/pagesServer";

export const dynamic = "force-dynamic";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hdrs = await headers();
  const pathname = hdrs.get("x-pathname") || "";
  if (pathname && (await isPublicPageDraftOrTrashed(pathname))) {
    notFound();
  }
  return (
    <div className="flex flex-col min-h-screen pb-16 md:pb-0">
      <Header />
      <main className="flex-grow">{children}</main>
      <ExploreTilesMegaMenuSection />
      <Footer />
      <EnquiryDrawer />
      <StickyVerticalCta />
      <MobileBottomNav />
    </div>
  );
}
