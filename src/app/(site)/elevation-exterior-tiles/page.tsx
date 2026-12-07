import { notFound } from "next/navigation";
import { getSpaceBySlug, getProductsForSpace, generateSpaceMetadata } from "@/services/spaces";
import { Suspense } from "react";
import { SpaceTilesPage } from "@/components/space/SpaceTilesPage";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return generateSpaceMetadata("elevation-exterior-tiles");
}

export default async function ElevationExteriorTilesPage() {
  const space = await getSpaceBySlug("elevation-exterior-tiles");
  if (!space) notFound();

  const products = await getProductsForSpace(space);

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F5F0]" />}>
      <SpaceTilesPage space={space} initialProducts={products} />
    </Suspense>
  );
}
