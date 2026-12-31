import { HomeHeroSection } from "@/components/home/HomeHeroSection";
import { TrustCredibilitySection } from "@/components/home/TrustCredibilitySection";
import { NewCollectionsCarouselSection } from "@/components/home/NewCollectionsCarouselSection";
import { FeaturedCollectionsCarouselSection } from "@/components/home/FeaturedCollectionsCarouselSection";
import { TilesBySpacesSection } from "@/components/home/TilesBySpacesSection";
import { AllCollectionsGridSection } from "@/components/home/AllCollectionsGridSection";
import { WhyTimexSection } from "@/components/home/WhyTimexSection";
import { VideoGallerySection } from "@/components/home/VideoGallerySection";
import { InspirationGallerySection } from "@/components/home/InspirationGallerySection";
import { BlogJournalSection } from "@/components/home/BlogJournalSection";
import { InspirationVideoSection } from "@/components/home/InspirationVideoSection";

import { Metadata } from "next";
import { getSeoMetadata, buildPageMetadata } from "@/services/seo";
import { getProducts } from "@/services/product";
import { getPublishedCategories } from "@/services/categories";
import { getBlogs } from "@/services/blog";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoMetadata("/");
  return buildPageMetadata(seo);
}

export default async function HomePage() {
  const [allProducts, initialBlogs] = await Promise.all([
    getProducts({ includeInactive: false }),
    getBlogs(),
  ]);
  const publishedCategories = getPublishedCategories();

  const seenNew = new Set<string>();
  const initialNewArrivals = allProducts
    .filter((p: any) => {
      if (p.is_trashed || p.isTrashed) return false;
      if (p.isActive === false || p.is_active === false || p.status === "Inactive" || p.status === "Draft") return false;
      if (!Boolean(p.isNewArrival || p.is_new_arrival)) return false;
      const key = p.id || p.slug;
      if (seenNew.has(key)) return false;
      seenNew.add(key);
      return true;
    })
    .map((p: any) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      images: Array.isArray(p.images) && p.images.length > 0 ? [p.images[0]] : [],
      thumbnail: p.thumbnail,
      image: p.image,
      categoryId: p.categoryId,
      category_id: p.category_id,
      category: p.category,
      category_name: p.category_name,
      description: typeof p.description === "string" ? p.description.slice(0, 180) : "",
      short_description: p.short_description,
      look: p.look,
      finish: p.finish,
      isNewArrival: true,
    }));

  // FeaturedCollectionsCarouselSection only needs lightweight product fields (not full specs/mappings)
  const featuredLightProducts = allProducts.map((p: any) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    images: Array.isArray(p.images) && p.images.length > 0 ? [p.images[0]] : [],
    categoryId: p.categoryId,
    category_id: p.category_id,
    category: p.category,
    is_trashed: p.is_trashed,
    isActive: p.isActive,
    is_active: p.is_active,
    status: p.status,
  }));

  return (
    <div className="relative w-full bg-[#F7F5F0] overflow-x-clip">
      {/* Background ambient glows (GPU-friendly radial gradients instead of heavy blur-3xl) */}
      <div
        className="absolute w-[600px] h-[600px] top-[15%] -left-[10%] rounded-full opacity-50 pointer-events-none"
        style={{ background: "radial-gradient(circle, #EDEAE4 0%, transparent 70%)" }}
      />
      <div
        className="absolute w-[800px] h-[800px] top-[45%] -right-[15%] rounded-full opacity-60 pointer-events-none"
        style={{ background: "radial-gradient(circle, #EDEAE4 0%, transparent 70%)" }}
      />
      <div
        className="absolute w-[600px] h-[600px] bottom-[10%] -left-[10%] rounded-full opacity-40 pointer-events-none"
        style={{ background: "radial-gradient(circle, #EDEAE4 0%, transparent 70%)" }}
      />

      {/* 1. HERO */}
      <HomeHeroSection />

      {/* 2. TRUST. EXPERIENCE. EXCELLENCE. */}
      <TrustCredibilitySection />

      {/* 3. LATEST COLLECTIONS (New Arrivals) */}
      <NewCollectionsCarouselSection initialProducts={initialNewArrivals} />

      {/* 4. FEATURED COLLECTION */}
      <FeaturedCollectionsCarouselSection
        initialCategories={publishedCategories}
        initialProducts={featuredLightProducts}
      />

      {/* 5. TILES BY SPACE */}
      <TilesBySpacesSection />

      {/* 6. WORLD OF TILES / ALL COLLECTIONS */}
      <AllCollectionsGridSection />

      {/* 7. WHY DESIGNERS CHOOSE TIMEX CERAMIC */}
      <WhyTimexSection />

      {/* 8. TILE TALK / DESIGN & EXPERT INSIGHTS */}
      <VideoGallerySection />

      {/* 9. INSPIRATION GALLERY */}
      <InspirationGallerySection />

      {/* 10. TILE TALK | DESIGN & EXPERT INSIGHTS */}
      <InspirationVideoSection />

      {/* 11. DESIGN JOURNAL */}
      <BlogJournalSection initialPosts={initialBlogs} />
    </div>
  );
}
