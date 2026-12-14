import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogueMakerClient } from "./CatalogueMakerClient";
import { getSeoMetadata, buildPageMetadata } from "@/services/seo";
import { getProducts } from "@/services/product";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoMetadata("/catalogue-maker");
  return buildPageMetadata(seo);
}

export default async function CatalogueMakerPage() {
  let initialProducts: any[] = [];
  try {
    const raw = await getProducts({ includeInactive: false });
    if (Array.isArray(raw)) {
      initialProducts = raw.filter(
        (p) =>
          p &&
          !p.is_trashed &&
          !p.isTrashed &&
          p.isActive !== false &&
          p.is_active !== false &&
          String(p.status || "").toLowerCase() !== "draft" &&
          String(p.status || "").toLowerCase() !== "inactive"
      );
    }
  } catch (err) {
    console.warn("Notice loading initial products for catalogue maker:", err);
  }

  return (
    <Suspense
      fallback={
        <div className="bg-[#F7F5F0] min-h-screen py-16 flex items-center justify-center text-xs text-[#333333]/60">
          Loading Catalogue Maker...
        </div>
      }
    >
      <CatalogueMakerClient initialProducts={initialProducts} />
    </Suspense>
  );
}
