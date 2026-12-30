import type { Metadata } from "next";
import { WishlistClient } from "./WishlistClient";
import { getSeoMetadata, buildPageMetadata } from "@/services/seo";
import { getProducts } from "@/services/product";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoMetadata("/wishlist");
  return buildPageMetadata(seo);
}

export default async function WishlistPage() {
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
    console.warn("Notice loading initial products for wishlist:", err);
  }

  return <WishlistClient initialProducts={initialProducts} />;
}
