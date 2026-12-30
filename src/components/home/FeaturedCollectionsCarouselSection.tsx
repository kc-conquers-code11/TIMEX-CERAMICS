"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/animations/Reveal";
import { STANDARD_PRODUCT_CATEGORIES, CategoryItem } from "@/services/categories";
import { ProductOriginBadges } from "@/components/product/ProductOriginBadges";
import { CollectionHoverOverlay, CollectionSpecs, resolveCollectionSpecs } from "./CollectionHoverOverlay";

interface ProductLike {
  id?: string;
  slug?: string;
  name?: string;
  size?: string;
  availableSizes?: string[];
  kgPerBox?: string | number;
  kg_per_box?: string | number;
  weight?: string | number;
  pcsPerBox?: string | number;
  pcs_per_box?: string | number;
  packingDetails?: string | number;
  specs?: CollectionSpecs;
  description?: string;
  short_description?: string;
  category_name?: string;
  category?: string;
  finish?: string;
  isNewArrival?: boolean;
  is_new_arrival?: boolean;
  showTileOfSpainBadge?: boolean;
  show_tile_of_spain_badge?: boolean;
  showMadeInItalyBadge?: boolean;
  show_made_in_italy_badge?: boolean;
}

/**
 * Resolves showcase tag flags from Admin Panel product fields (supports camelCase and snake_case).
 */
function resolveShowcaseFlags(prod?: ProductLike) {
  return {
    isNewArrival: Boolean(prod?.isNewArrival || prod?.is_new_arrival),
    showTileOfSpainBadge: Boolean(
      prod?.showTileOfSpainBadge || prod?.show_tile_of_spain_badge
    ),
    showMadeInItalyBadge: Boolean(
      prod?.showMadeInItalyBadge || prod?.show_made_in_italy_badge
    ),
  };
}

function findFeaturedProduct(
  products: ProductLike[],
  slug: string,
  id: string,
  name: string
): ProductLike | undefined {
  const targetSlug = slug.toLowerCase();
  const targetName = name.toLowerCase();
  return products.find(
    (p) =>
      String(p.slug || "").trim().toLowerCase() === targetSlug ||
      p.id === id ||
      String(p.name || "").trim().toLowerCase() === targetName
  );
}

function buildFeaturedProductCard(
  prod: ProductLike | undefined,
  defaults: {
    id: string;
    slug: string;
    name: string;
    size: string;
    kgPerBox: string;
    pcsPerBox: string;
    category: string;
    finish: string;
    image: string;
    tagline?: string;
  }
): FeaturedCard {
  const rawFinish = prod?.finish?.trim();
  const finish =
    rawFinish && rawFinish.toLowerCase() === "matte"
      ? "Matt"
      : rawFinish || defaults.finish;
  const fallbackSummary = [
    prod?.category_name || prod?.category || defaults.category,
    finish,
  ]
    .filter(Boolean)
    .join(" • ");

  const slug = prod?.slug || defaults.slug;

  return {
    id: prod?.id || defaults.id,
    slug,
    name: prod?.name || defaults.name,
    size:
      prod?.size ||
      (Array.isArray(prod?.availableSizes) && prod.availableSizes.length > 0
        ? prod.availableSizes[0]
        : defaults.size),
    kgPerBox: prod?.kgPerBox || prod?.kg_per_box || prod?.weight || defaults.kgPerBox,
    pcsPerBox:
      prod?.pcsPerBox || prod?.pcs_per_box || prod?.packingDetails || defaults.pcsPerBox,
    specs: prod?.specs,
    tagline:
      defaults.tagline ||
      prod?.description?.split("\n")[0]?.trim() ||
      prod?.short_description?.trim() ||
      fallbackSummary,
    description:
      defaults.tagline ||
      prod?.description ||
      prod?.short_description ||
      fallbackSummary,
    image: defaults.image,
    link: `/product/${slug}`,
    ...resolveShowcaseFlags(prod),
  };
}

interface FeaturedCard {
  id: string;
  slug?: string;
  name: string;
  tagline: string;
  description: string;
  image: string;
  link: string;
  size?: string;
  kgPerBox?: string | number;
  pcsPerBox?: string | number;
  specs?: any;
  isNewArrival?: boolean;
  showTileOfSpainBadge?: boolean;
  showMadeInItalyBadge?: boolean;
}

const DEFAULT_CATEGORY_TAGLINES: Record<string, string> = {
  brick: "Urban textures for timeless charm.",
  "lumina-series": "Refined Details. Radiant Spaces.",
  "elegance-series": "Heritage Meets Modern Design.",
  glamour: "Patterns That Make a Statement.",
  "vestige-series": "Where marble begins to soften.",
  marble: "Luxury that never goes out of style.",
  hexagon: "Geometric beauty in every detail.",
  modular: "Sleek. Versatile. Effortlessly modern.",
  stone: "Raw textures. Grounded elegance.",
  subway: "Classic lines for contemporary spaces.",
  moroccan: "Bold patterns. Timeless soul.",
  octagonal: "Vintage shapes. Modern appeal.",
  wooden: "The warmth of wood. The ease of tile.",
  texture: "Feel the surface. See the depth.",
  colorful: "Add life. Add personality.",
  terrazzo: "Retro vibes. Modern twist.",
  tropical: "Inspired by nature. Made for calm.",
  metallic: "Shine subtly. Stand out effortlessly.",
  highlighter: "Make a statement. Every single time.",
  mosaic: "Tiny tiles. Big impact.",
  boutique: "Unique designs for unique spaces.",
  "french-frames": "Timeless patterns. Effortless grace.",
  fabric: "Soft strokes. Strong presence.",
};

function FeaturedCollectionCard({
  card,
  priority = false,
  allProducts = [],
}: {
  card: FeaturedCard;
  priority?: boolean;
  allProducts?: any[];
}) {
  const [touchActive, setTouchActive] = useState(false);
  const cardRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!touchActive) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setTouchActive(false);
      }
    };
    document.addEventListener("click", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("click", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [touchActive]);

  const handleCardClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // On touch devices (or screens without hover capability), reveal specs on first tap
    if (typeof window !== "undefined" && window.matchMedia("(hover: none)").matches && !touchActive) {
      e.preventDefault();
      setTouchActive(true);
    }
  };

  const specs = resolveCollectionSpecs(card, allProducts);
  const description = card.tagline || card.description || "";

  return (
    <Link
      ref={cardRef}
      href={card.link}
      onClick={handleCardClick}
      className="group flex flex-col bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] overflow-hidden hover:border-[#101B38]/30 hover:shadow-lg transition-all duration-300 h-full relative"
    >
      {/* 1. Large Top Image Area */}
      <div className="relative w-full aspect-[4/5] min-h-[260px] sm:min-h-[290px] lg:min-h-[310px] bg-[#EDEAE4]/40 overflow-hidden">
        <Image
          src={card.image}
          alt={card.name}
          fill
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
        />

        {/* Visible NEW Tag Badge */}
        {Boolean(card.isNewArrival) && (
          <div className="absolute top-3 left-3 z-10 pointer-events-none">
            <span className="text-[9px] font-bold tracking-widest text-[#101b38] bg-[#FFFFFF] px-2.5 py-0.5 rounded-[2px] uppercase font-sans">
              NEW
            </span>
          </div>
        )}

        {/* Origin Badges (Tile of Spain / Made in Italy) */}
        <ProductOriginBadges product={card} size="md" />

        {/* Dark Blurred Image Overlay on Hover */}
        <CollectionHoverOverlay
          name={card.name}
          description={description}
          specs={specs}
          touchActive={touchActive}
        />
      </div>
    </Link>
  );
}

interface FeaturedCollectionsCarouselSectionProps {
  initialCategories?: CategoryItem[];
  initialProducts?: any[];
}

export function FeaturedCollectionsCarouselSection({
  initialCategories = [],
  initialProducts = [],
}: FeaturedCollectionsCarouselSectionProps) {
  const [categories, setCategories] = useState<CategoryItem[]>(() => {
    if (initialCategories && initialCategories.length > 0) return initialCategories;
    return STANDARD_PRODUCT_CATEGORIES;
  });
  const [products, setProducts] = useState<any[]>(initialProducts);

  useEffect(() => {
    let isMounted = true;
    async function loadLiveCategories() {
      try {
        const res = await fetch(`/api/v1/taxonomies/categories?status=published&_t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.categories) && data.categories.length > 0 && isMounted) {
            const published = data.categories.filter((c: any) => c.status !== "draft");
            setCategories(published);
          }
        }
      } catch (e) {
        console.warn("Failed to rehydrate live categories:", e);
      }
    }

    async function loadLiveProducts() {
      try {
        const res = await fetch(`/api/v1/products?activeOnly=true&_t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data?.products)
            ? data.products
            : Array.isArray(data)
            ? data
            : [];
          if (isMounted) {
            setProducts(
              list.filter(
                (p: any) =>
                  !p.is_trashed &&
                  p.isActive !== false &&
                  p.is_active !== false &&
                  String(p.status || "").toLowerCase() !== "draft" &&
                  String(p.status || "").toLowerCase() !== "inactive"
              )
            );
          }
        }
      } catch (e) {
        console.warn("Failed to rehydrate live products for categories:", e);
      }
    }

    loadLiveCategories();
    loadLiveProducts();

    const handleTaxonomyUpdate = () => loadLiveCategories();
    const handleProductUpdate = () => loadLiveProducts();

    window.addEventListener("timex-taxonomy-updated", handleTaxonomyUpdate);
    window.addEventListener("product-updated", handleProductUpdate);
    window.addEventListener("storage", handleProductUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener("timex-taxonomy-updated", handleTaxonomyUpdate);
      window.removeEventListener("product-updated", handleProductUpdate);
      window.removeEventListener("storage", handleProductUpdate);
    };
  }, [initialProducts.length]);

  // Featured collection cards: Lumina Series, Elegance Series, Glamour
  const luminaProd = products.find(
    (p) =>
      p.slug === "lumina-series" ||
      p.id === "prod-1792413081668-ee740e" ||
      String(p.name || "").toLowerCase() === "lumina series"
  );

  const luminaCard: FeaturedCard = {
    id: luminaProd?.id || "prod-1792413081668-ee740e",
    slug: "lumina-series",
    name: luminaProd?.name || "Lumina Series",
    size:
      luminaProd?.size ||
      (Array.isArray(luminaProd?.availableSizes) ? luminaProd.availableSizes[0] : "60mm x 246mm"),
    kgPerBox: luminaProd?.kgPerBox || luminaProd?.kg_per_box || "7/8",
    pcsPerBox: luminaProd?.pcsPerBox || luminaProd?.pcs_per_box || "34/30",
    specs: luminaProd?.specs,
    tagline:
      DEFAULT_CATEGORY_TAGLINES["lumina-series"] ||
      luminaProd?.description?.split("\n")[0]?.trim() ||
      "Refined Details. Radiant Spaces.",
    description: luminaProd?.description || "Refined Details. Radiant Spaces.",
    image: "/uploads/products/LUMINA-RICHEN-RIVIA-RICHEN_result.webp",
    link: "/product/lumina-series",
    ...resolveShowcaseFlags(luminaProd),
  };

  const eleganceProd = findFeaturedProduct(
    products,
    "elegance-series",
    "prod-1791625849716-f76c5c",
    "Elegance Series"
  );

  const eleganceCard = buildFeaturedProductCard(eleganceProd, {
    id: "prod-1791625849716-f76c5c",
    slug: "elegance-series",
    name: "Elegance Series",
    size: "200mm x 200mm",
    kgPerBox: "19",
    pcsPerBox: "25",
    category: "Moroccan Tiles",
    finish: "Matt",
    image: "/uploads/products/Elegance-Deco-Brown-AMB.webp",
    tagline: DEFAULT_CATEGORY_TAGLINES["elegance-series"],
  });

  const glamourProd = findFeaturedProduct(
    products,
    "glamour",
    "prod-1796800310501-4c6985",
    "Glamour"
  );

  const glamourCard = buildFeaturedProductCard(glamourProd, {
    id: "prod-1796800310501-4c6985",
    slug: "glamour",
    name: "Glamour",
    size: "200mm X 200mm",
    kgPerBox: "19",
    pcsPerBox: "25",
    category: "Moroccan",
    finish: "Matt",
    image: "https://www.timexceramic.com/uploads/products/Glamour-Green-AMB-200x200.webp",
    tagline: DEFAULT_CATEGORY_TAGLINES.glamour,
  });

  const hasCatalogData = products.length > 0;
  const featuredCards: FeaturedCard[] = [
    !hasCatalogData || luminaProd ? luminaCard : null,
    !hasCatalogData || eleganceProd ? eleganceCard : null,
    !hasCatalogData || glamourProd ? glamourCard : null,
  ].filter((c): c is FeaturedCard => Boolean(c));

  return (
    <section className="py-20 md:py-24 lg:py-28 relative z-10 bg-[#EDEAE4] border-t border-[#E2DED6] overflow-hidden">
      <div className="max-w-[1440px] mx-auto px-6 md:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 xl:gap-12 items-center">
          {/* LEFT: Editorial Content Block (~30-32%) */}
          <div className="lg:col-span-4 xl:col-span-4 flex flex-col justify-center">
            <Reveal direction="up">
              {/* Eyebrow with subtle horizontal divider line */}
              <div className="flex items-center gap-3 mb-4 sm:mb-5">
                <span className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#C95745] font-sans">
                  FEATURED COLLECTION
                </span>
                <div className="h-[1px] w-12 sm:w-16 bg-[#333333]/25" />
              </div>
            </Reveal>

            {/* Editorial Heading */}
            <Reveal direction="up" delay={0.1}>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[40px] xl:text-[46px] font-normal text-[#101B38] tracking-tight leading-[1.15] mb-5 sm:mb-6">
                Artistry in Every Detail. <br className="hidden sm:inline" />
                Sourced for Distinction.
              </h2>
            </Reveal>

            {/* Editorial Description */}
            <Reveal direction="up" delay={0.15}>
              <p className="font-sans text-xs sm:text-sm text-[#333333]/75 font-normal leading-relaxed mb-6 sm:mb-8 max-w-md">
                Discover handcrafted and premium-grade tile collections
                designed to bring depth, character, and luxury to modern
                interiors.
              </p>
            </Reveal>

            {/* CTA Button directly below description */}
            <Reveal direction="up" delay={0.2}>
              <div>
                <Link
                  href="/collections?filter=featured"
                  className="group text-xs font-semibold text-[#101B38] hover:text-[#C95745] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors font-sans pb-2 border-b border-[#D8D3C8] hover:border-[#C95745]"
                >
                  <span>EXPLORE ALL COLLECTIONS</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-300" />
                </Link>
              </div>
            </Reveal>
          </div>

          {/* RIGHT: 3 Featured Collection Cards (~68-70%) */}
          <div className="lg:col-span-8 xl:col-span-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 xl:gap-6 items-stretch">
              {featuredCards.map((card, idx) => (
                <Reveal
                  key={card.id}
                  direction="up"
                  delay={idx * 0.1}
                  className="h-full"
                >
                  <FeaturedCollectionCard
                    card={card}
                    priority={idx === 0}
                    allProducts={products}
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
