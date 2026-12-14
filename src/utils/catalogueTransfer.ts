/**
 * Shared helpers for passing selected wishlist products cleanly to Catalogue Maker
 * and preserving selected products & colour choices across navigation/editing.
 */

export const WISHLIST_CATALOGUE_TRANSFER_KEY = "timex-wishlist-catalogue-transfer";
export const CATALOGUE_DRAFT_STORAGE_KEY = "timex-catalogue-draft-state";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CatalogProductRecord = Record<string, any>;

export interface WishlistCatalogueTransfer {
  transferId: string;
  createdAt: number;
  productIds: string[];
  products: CatalogProductRecord[];
}

export interface CatalogueDraftState {
  transferId: string | null;
  selectedIds: string[];
  selectedColors: Record<string, string>;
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
    category: p.category,
    category_name: p.category_name,
    categoryId: p.categoryId,
    category_id: p.category_id,
    collection: p.collection,
    collection_name: p.collection_name,
    collectionId: p.collectionId,
    collection_id: p.collection_id,
    size: p.size,
    thickness: p.thickness,
    finish: p.finish,
    look: p.look,
    material: p.material,
    application: p.application,
    usage: p.usage,
    edgeType: p.edgeType,
    edge_type: p.edge_type,
    color: p.color,
    availableColors: p.availableColors,
    colorImages: p.colorImages,
    color_images: p.color_images,
    colorHexes: p.colorHexes,
    color_hexes: p.color_hexes,
    combinationProductMappings: p.combinationProductMappings,
    combinationImages: p.combinationImages,
    images: p.images,
    thumbnail: p.thumbnail,
    image: p.image,
    imageUrl: p.imageUrl,
  };
}

/** Persist selected wishlist products into sessionStorage and return the target Catalogue Maker URL. */
export function buildWishlistToCatalogueUrl(products: CatalogProductRecord[]): string {
  const validProducts = (Array.isArray(products) ? products : []).filter(Boolean);
  const productIds = validProducts.map(getCatalogProductKey).filter(Boolean);
  const transferId = `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const snapshots = validProducts
    .map(toTransferProductSnapshot)
    .filter((item): item is CatalogProductRecord => item !== null);

  const payload: WishlistCatalogueTransfer = {
    transferId,
    createdAt: Date.now(),
    productIds,
    products: snapshots,
  };

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(WISHLIST_CATALOGUE_TRANSFER_KEY, JSON.stringify(payload));
    } catch {
      // Fall back to ID-only payload if product snapshots exceed storage quota
      try {
        window.sessionStorage.setItem(
          WISHLIST_CATALOGUE_TRANSFER_KEY,
          JSON.stringify({ transferId, createdAt: Date.now(), productIds, products: [] })
        );
      } catch {
        // Ignore storage errors and rely on URL query / wishlist store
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
