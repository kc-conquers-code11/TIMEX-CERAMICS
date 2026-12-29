/**
 * Shared helpers for passing selected wishlist products cleanly to Catalogue Maker
 * and preserving selected variants (size, colour, colour image, specs) across navigation/editing.
 */

import type { ProductSpecItem } from "./productSpecs";

export const WISHLIST_CATALOGUE_TRANSFER_KEY = "timex-wishlist-catalogue-transfer";
export const CATALOGUE_DRAFT_STORAGE_KEY = "timex-catalogue-draft-state";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CatalogProductRecord = Record<string, any>;

export interface WishlistCatalogueItemTransfer {
  entryKey: string;
  productId: string;
  slug?: string;
  code?: string;
  name?: string;
  collectionName?: string;
  selectedSize?: string;
  selectedColor?: string;
  selectedImage?: string;
  productUrl?: string;
  specifications?: ProductSpecItem[];
}

export interface WishlistCatalogueTransfer {
  transferId: string;
  createdAt: number;
  productIds: string[];
  items?: WishlistCatalogueItemTransfer[];
  products: CatalogProductRecord[];
}

export interface CatalogueDraftItemRef {
  entryKey: string;
  productKey: string;
  selectedSize?: string;
  selectedColor?: string;
  initialImage?: string;
  savedSpecifications?: ProductSpecItem[];
}

export interface CatalogueDraftState {
  transferId: string | null;
  selectedIds: string[];
  selectedItems?: CatalogueDraftItemRef[];
  selectedColors: Record<string, string>;
  selectedSizes?: Record<string, string>;
  catalogTitle?: string;
  clientName?: string;
  coverNote?: string;
  catalogTheme?: "minimal" | "royal" | "dark";
  showWatermark?: boolean;
  productNotes?: Record<string, string>;
}

/** Return the canonical stable identifier key for a product in Wishlist / Catalogue Maker. */
export function getCatalogProductKey(product: CatalogProductRecord | null | undefined): string {
  return String(product?.id || product?.slug || product?.code || "").trim();
}

/** Check whether a product record matches an ID, slug, or code identifier. */
export function matchesCatalogProductIdentifier(
  product: CatalogProductRecord | null | undefined,
  identifier: string
): boolean {
  if (!product || !identifier) return false;
  const target = String(identifier).trim().toLowerCase();
  if (!target) return false;
  return (
    String(product.id || "").trim().toLowerCase() === target ||
    String(product.slug || "").trim().toLowerCase() === target ||
    String(product.code || "").trim().toLowerCase() === target ||
    String(product.sku || "").trim().toLowerCase() === target
  );
}

/** Build a lightweight product snapshot safe for sessionStorage transfer without bloat. */
export function toTransferProductSnapshot(p: CatalogProductRecord | null | undefined): CatalogProductRecord | null {
  if (!p) return null;
  return {
    id: p.id,
    slug: p.slug,
    code: p.code,
    sku: p.sku,
    name: p.name,
    description: p.description,
    category: p.category,
    category_name: p.category_name,
    categoryId: p.categoryId,
    category_id: p.category_id,
    collection: p.collection,
    collection_name: p.collection_name,
    collectionId: p.collectionId,
    collection_id: p.collection_id,
    size: p.size,
    availableSizes: p.availableSizes,
    available_sizes: p.available_sizes,
    available_sizes_json: p.available_sizes_json,
    tilesBySize: p.tilesBySize,
    tiles_by_size: p.tiles_by_size,
    tilesBySizeList: p.tilesBySizeList,
    customTilesBySize: p.customTilesBySize,
    custom_tiles_by_size: p.custom_tiles_by_size,
    thickness: p.thickness,
    finish: p.finish,
    look: p.look,
    surface: p.surface,
    material: p.material,
    origin: p.origin,
    pattern: p.pattern,
    tilePattern: p.tilePattern,
    application: p.application,
    usage: p.usage,
    edgeType: p.edgeType,
    edge_type: p.edge_type,
    shape: p.shape,
    shapes: p.shapes,
    tilesByShape: p.tilesByShape,
    tiles_by_shape: p.tiles_by_shape,
    customShape: p.customShape,
    custom_shape: p.custom_shape,
    spaces: p.spaces,
    tilesBySpace: p.tilesBySpace,
    tiles_by_space: p.tiles_by_space,
    spaceArea: p.spaceArea,
    space_area: p.space_area,
    kgPerBox: p.kgPerBox,
    kg_per_box: p.kg_per_box,
    weight: p.weight,
    pcsPerBox: p.pcsPerBox,
    pcs_per_box: p.pcs_per_box,
    packingDetails: p.packingDetails,
    sftPerBox: p.sftPerBox,
    sft_per_box: p.sft_per_box,
    sqftPerBox: p.sqftPerBox,
    specs: p.specs,
    specifications: p.specifications,
    customSpecs: p.customSpecs,
    custom_specs: p.custom_specs,
    color: p.color,
    availableColors: p.availableColors,
    available_colors: p.available_colors,
    available_colors_json: p.available_colors_json,
    colorImages: p.colorImages,
    color_images: p.color_images,
    color_images_json: p.color_images_json,
    colorHexes: p.colorHexes,
    color_hexes: p.color_hexes,
    sizeImages: p.sizeImages,
    size_images: p.size_images,
    combinationProductMappings: p.combinationProductMappings,
    combination_product_mappings: p.combination_product_mappings,
    combinationImages: p.combinationImages,
    combination_images: p.combination_images,
    images: p.images,
    thumbnail: p.thumbnail,
    image: p.image,
    imageUrl: p.imageUrl,
    showTileOfSpainBadge: p.showTileOfSpainBadge,
    show_tile_of_spain_badge: p.show_tile_of_spain_badge,
    showMadeInItalyBadge: p.showMadeInItalyBadge,
    show_made_in_italy_badge: p.show_made_in_italy_badge,
  };
}

/** Persist selected wishlist products & variants into sessionStorage and return the target Catalogue Maker URL. */
export function buildWishlistToCatalogueUrl(
  products: CatalogProductRecord[],
  transferItems?: WishlistCatalogueItemTransfer[]
): string {
  const validProducts = (Array.isArray(products) ? products : []).filter(Boolean);
  const productIds = Array.from(new Set(validProducts.map(getCatalogProductKey).filter(Boolean)));
  const transferId = `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const seenSnapKeys = new Set<string>();
  const snapshots: CatalogProductRecord[] = [];
  for (const prod of validProducts) {
    const key = getCatalogProductKey(prod);
    if (!key || seenSnapKeys.has(key)) continue;
    seenSnapKeys.add(key);
    const snap = toTransferProductSnapshot(prod);
    if (snap) snapshots.push(snap);
  }

  const items = Array.isArray(transferItems) ? transferItems.filter((it) => it && it.productId) : undefined;

  const payload: WishlistCatalogueTransfer = {
    transferId,
    createdAt: Date.now(),
    productIds,
    items,
    products: snapshots,
  };

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(WISHLIST_CATALOGUE_TRANSFER_KEY, JSON.stringify(payload));
    } catch {
      // Fall back to lightweight variant items without large image arrays if quota exceeded
      try {
        window.sessionStorage.setItem(
          WISHLIST_CATALOGUE_TRANSFER_KEY,
          JSON.stringify({ transferId, createdAt: Date.now(), productIds, items, products: [] })
        );
      } catch {
        // Ignore storage errors and rely on URL query / persistent wishlist store
      }
    }
  }

  const params = new URLSearchParams();
  params.set("source", "wishlist");
  params.set("transfer", transferId);
  const joinedIds = productIds.join(",");
  if (joinedIds && encodeURIComponent(joinedIds).length <= 1200) {
    params.set("items", joinedIds);
  }

  return `/catalogue-maker?${params.toString()}`;
}

export function readWishlistCatalogueTransfer(): WishlistCatalogueTransfer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WISHLIST_CATALOGUE_TRANSFER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as WishlistCatalogueTransfer;
  } catch {
    return null;
  }
}

export function readCatalogueDraftState(): CatalogueDraftState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CATALOGUE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as CatalogueDraftState;
  } catch {
    return null;
  }
}

export function writeCatalogueDraftState(state: CatalogueDraftState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(CATALOGUE_DRAFT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
