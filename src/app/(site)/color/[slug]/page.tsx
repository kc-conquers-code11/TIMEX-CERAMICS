import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { getProducts } from "@/services/product";
import { ProductListContainer } from "@/components/product/ProductListContainer";
import { getStoredColors, getColorBySlug } from "@/services/colors";
import { getSeoMetadata, buildPageMetadata, hasValidSchemaPayload } from "@/services/seo";
import { resolveTaxonomyPageServerAsync } from "@/services/taxonomyPages";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const colors = getStoredColors();
  return colors.map((c) => ({
    slug: c.slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cleanColorSlug = slug.toLowerCase().trim().replace(/-color(?:-tiles)?$/, "");
  const targetPath = `/${cleanColorSlug}-color-tiles`;
  const resolved = await resolveTaxonomyPageServerAsync(targetPath);
  if (resolved.status === "deleted") {
    return {};
  }
  const color = getColorBySlug(slug);

  const colorName = color
    ? color.name
    : (resolved.status === "found" && resolved.filterValue)
      ? resolved.filterValue
      : cleanColorSlug
          .split("-")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");

  const seo = await getSeoMetadata(targetPath, {
    title: `${colorName} Color Tiles | Premium Ceramic Collection | Timex Ceramic`,
    description: `Explore Timex Ceramic's exclusive ${colorName} tile collection. High-durability vitrified porcelain slabs and designer wall surfaces.`,
  });
  return buildPageMetadata(seo);
}

export default async function ColorCategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const cleanColorSlug = slug.toLowerCase().trim().replace(/-color(?:-tiles)?$/, "");
  if (cleanColorSlug) {
    permanentRedirect(`/${cleanColorSlug}-color-tiles`);
  }
  const resolved = await resolveTaxonomyPageServerAsync(`/color/${slug}`);
  if (resolved.status === "deleted") {
    notFound();
  }
  const color = getColorBySlug(slug);

  const colorName = color
    ? color.name
    : (resolved.status === "found" && resolved.filterValue)
      ? resolved.filterValue
      : slug
          .split("-")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");

  const [allProducts, pageSeo] = await Promise.all([
    getProducts(),
    getSeoMetadata(`/color/${slug}`, {
      title: `${colorName} Color Tiles | Premium Ceramic Collection | Timex Ceramic`,
      description: `Explore Timex Ceramic's exclusive ${colorName} tile collection. High-durability vitrified porcelain slabs and designer wall surfaces.`,
    }),
  ]);
  const hasCustomSchema = hasValidSchemaPayload(pageSeo.schemaData);
  const fallbackSchema = {
    "@context": "https://schema.org",
    "@type": pageSeo.schemaType || "CollectionPage",
    name: pageSeo.title || `${colorName} Color Tiles`,
    description: pageSeo.description,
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
          primaryFilterGroup="color"
          initialFilter={{
            key: "color",
            value: colorName,
          }}
          pageTitle={(resolved.status === "found" && resolved.pageTitle) || `${colorName} Color Tiles`}
          pageDescription={
            (resolved.status === "found" && resolved.pageDescription) ||
            `Discover Timex Ceramic's exclusive ${colorName} collection. Engineered with high-durability porcelain and imported ceramic craftsmanship for luxury spaces.`
          }
          pageEyebrow={(resolved.status === "found" && resolved.pageEyebrow) || "TILES BY COLOR"}
          pageBodyContent={resolved.status === "found" ? resolved.bodyContent : undefined}
          basePath={`/${cleanColorSlug}-color-tiles`}
        />
      </Suspense>
    </div>
  );
}
