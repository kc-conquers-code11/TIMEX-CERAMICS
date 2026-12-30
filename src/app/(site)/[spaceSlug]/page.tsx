import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getSpaceBySlug, getProductsForSpace, generateSpaceMetadata, getStoredSpaces } from "@/services/spaces";
import { getProducts } from "@/services/product";
import { SpaceTilesPage } from "@/components/space/SpaceTilesPage";
import { ProductListContainer } from "@/components/product/ProductListContainer";
import {
  NAVIGATION_FILTER_GROUPS,
} from "@/data/navigationFilters";
import { getCategoryByUrl } from "@/services/categories";
import { resolveTaxonomyPageServerAsync } from "@/services/taxonomyPages";
import { getSeoMetadata, buildPageMetadata, hasValidSchemaPayload } from "@/services/seo";

interface PageProps {
  params: Promise<{ spaceSlug: string }>;
}

export const dynamic = "force-dynamic";
export const dynamicParams = true;

const EXISTING_STATIC_SLUGS = new Set([
  "bathroom-tiles",
  "kitchen-tiles",
  "living-dining-room-tiles",
  "bedroom-tiles",
  "balcony-terrace-tiles",
  "elevation-exterior-tiles",
  "hotel-hospitality-tiles",
  "cafe-restaurant-tiles",
  "commercial-office-tiles",
  "spa-wellness-tiles",
  "swimming-pool-tiles",
  "outdoor-landscape-tiles",
  "living-room-tiles",
  "dining-room-tiles",
  "cafe-tiles",
  "restaurant-tiles",
  "commercial-tiles",
  "office-tiles",
  "elevation-tiles",
  "featured-wall-tiles",
  "hotel-tiles",
  "outdoor-tiles",
  "parking-tiles",
  "about",
  "applications",
  "architect-portal",
  "blog",
  "blogs",
  "calculator",
  "catalogue-maker",
  "collections",
  "compare",
  "contact",
  "dealer-portal",
  "disclaimer",
  "downloads",
  "inspiration",
  "privacy-policy",
  "product",
  "product-category",
  "products",
  "projects",
  "spaces",
  "visualiser",
  "wishlist",
]);

export async function generateStaticParams() {
  const params: { spaceSlug: string }[] = [];

  // 1. Dynamic Space Slugs
  const spaces = getStoredSpaces();
  spaces
    .filter((s) => !EXISTING_STATIC_SLUGS.has(s.slug))
    .forEach((s) => {
      params.push({ spaceSlug: s.slug });
    });

  // 2. All Filter Landing Slugs from NAVIGATION_FILTER_GROUPS
  NAVIGATION_FILTER_GROUPS.forEach((group) => {
    group.items.forEach((item) => {
      if (!EXISTING_STATIC_SLUGS.has(item.slug)) {
        params.push({ spaceSlug: item.slug });
      }
    });
  });

  return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { spaceSlug } = await params;
  if (EXISTING_STATIC_SLUGS.has(spaceSlug)) {
    return {};
  }

  // 0. Check if route matches a custom Product Category URL edited in Admin
  const customCat = getCategoryByUrl(`/${spaceSlug}`);
  if (customCat) {
    const seo = await getSeoMetadata(`/${spaceSlug}`);
    return buildPageMetadata(seo);
  }

  // Resolve taxonomy pages (checking deletions & dynamic additions)
  const taxResolved = await resolveTaxonomyPageServerAsync(`/${spaceSlug}`);
  if (taxResolved.status === "deleted") {
    return {};
  }

  // 1. Check if this slug matches a space
  const space = await getSpaceBySlug(spaceSlug);
  if (space) {
    return generateSpaceMetadata(spaceSlug);
  }

  // 2. Check if this slug matches any managed or static taxonomy/filter landing route
  if (taxResolved.status === "found") {
    const seo = await getSeoMetadata(`/${spaceSlug}`);
    return buildPageMetadata(seo);
  }

  return {};
}

import { Suspense } from "react";

export default async function DynamicSpaceOrFilterPage({ params }: PageProps) {
  const { spaceSlug } = await params;
  if (EXISTING_STATIC_SLUGS.has(spaceSlug)) {
    notFound();
  }

  // 0. Custom Product Category URL (e.g. edited URL in Product Categories Admin)
  const customCat = getCategoryByUrl(`/${spaceSlug}`);
  if (customCat && customCat.status !== "draft") {
    const [allProducts, pageSeo] = await Promise.all([
      getProducts(),
      getSeoMetadata(`/${spaceSlug}`),
    ]);
    const hasCustomSchema = hasValidSchemaPayload(pageSeo.schemaData);
    const fallbackSchema = {
      "@context": "https://schema.org",
      "@type": pageSeo.schemaType || "CollectionPage",
      name: pageSeo.title || `${customCat.name} Tiles`,
      description: pageSeo.description || customCat.description,
      url: pageSeo.canonicalUrl,
    };
    return (
      <div className="bg-[#F7F5F0] min-h-screen">
        {!hasCustomSchema && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(fallbackSchema) }}
          />
        )}
        <Suspense fallback={<div className="min-h-screen bg-[#F7F5F0]" />}>
          <ProductListContainer
            initialProducts={allProducts}
            primaryFilterGroup="category"
            initialFilter={{
              key: "category",
              value: customCat.slug,
            }}
            pageTitle={`${customCat.name} Tiles`}
            pageDescription={customCat.description || `Explore ${customCat.name} curated architectural surfaces.`}
            pageEyebrow="CURATED COLLECTION"
            basePath={`/${spaceSlug}`}
          />
        </Suspense>
      </div>
    );
  }

  // Resolve taxonomy/filter route + deletion guard
  const taxResolved = await resolveTaxonomyPageServerAsync(`/${spaceSlug}`);
  if (taxResolved.status === "deleted") {
    notFound();
  }

  // 1. Check Space Route (e.g. featured-wall-tiles or dynamic spaces)
  const space = await getSpaceBySlug(spaceSlug);
  if (space) {
    const products = await getProductsForSpace(space);
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#F7F5F0]" />}>
        <SpaceTilesPage
          space={space}
          initialProducts={products}
          pageTitleOverride={taxResolved.status === "found" ? taxResolved.pageTitle : undefined}
          pageDescriptionOverride={taxResolved.status === "found" ? taxResolved.pageDescription : undefined}
          pageEyebrowOverride={taxResolved.status === "found" ? taxResolved.pageEyebrow : undefined}
          bodyContent={taxResolved.status === "found" ? taxResolved.bodyContent : undefined}
        />
      </Suspense>
    );
  }

  // 2. Check Filter / Taxonomy Page (Tiles From, Material, Finish, Shape, Size, Uses, Color)
  if (taxResolved.status === "found" && taxResolved.sectionKey !== "space") {
    const [allProducts, pageSeo] = await Promise.all([
      getProducts(),
      getSeoMetadata(`/${spaceSlug}`),
    ]);
    const hasCustomSchema = hasValidSchemaPayload(pageSeo.schemaData);
    const fallbackSchema = {
      "@context": "https://schema.org",
      "@type": pageSeo.schemaType || "CollectionPage",
      name: pageSeo.title || taxResolved.pageTitle || spaceSlug,
      description: pageSeo.description || taxResolved.pageDescription,
      url: pageSeo.canonicalUrl,
    };
    return (
      <div className="bg-[#F7F5F0] min-h-screen">
        {!hasCustomSchema && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(fallbackSchema) }}
          />
        )}
        <Suspense fallback={<div className="min-h-screen bg-[#F7F5F0]" />}>
          <ProductListContainer
            initialProducts={allProducts}
            primaryFilterGroup={taxResolved.primaryGroupId || taxResolved.filterKey || "category"}
            initialFilter={{
              key: taxResolved.filterKey || "category",
              value: taxResolved.filterValue || "",
            }}
            pageTitle={taxResolved.pageTitle}
            pageDescription={taxResolved.pageDescription}
            pageEyebrow={taxResolved.pageEyebrow}
            pageBodyContent={taxResolved.bodyContent}
            basePath={`/${spaceSlug}`}
          />
        </Suspense>
      </div>
    );
  }

  // If neither space nor filter, return 404
  notFound();
}
