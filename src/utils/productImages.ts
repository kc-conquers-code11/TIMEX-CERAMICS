/**
 * Central registry of high-resolution photorealistic dummy ceramic & tile images.
 * Organized by the 19 official brand categories.
 * Each category includes distinct angles:
 * 1. Ambience (Real luxury room installation)
 * 2. Front (Direct tile face shot)
 * 3. Texture (Macro surface / glaze detail)
 * 4. Close (Angled perspective / light reflection)
 * 5. Surface (Tactile / relief finish)
 * 6. Edge (Rectified seam / profile)
 */

import { normalizeImageUrl } from "./imageUrl";
import { cleanSpecValue, isValidSpec } from "./productSpecs";
import type { SizeColorProductMapping } from "@/types/admin";

export interface CategoryImageSet {
  ambience: string;
  front: string;
  texture: string;
  close: string;
  surface: string;
  edge: string;
}

export const CATEGORY_IMAGE_REGISTRY: Record<string, CategoryImageSet> = {
  // 1. Stone Look (Italian Statuario, Calacatta Marble, Natural Quarry)
  stone: {
    ambience: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
  },

  // 2. Subway Tiles (Glazed Metro Tiles & Wall Backsplashes)
  subway: {
    ambience: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80",
  },

  // 3. Moroccan Tiles (Zellige & Handcrafted Arabesque)
  moroccan: {
    ambience: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1000&q=80",
  },

  // 4. Octagonal Tiles (Victorian Key Dot Patterns)
  octagonal: {
    ambience: "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1000&q=80",
  },

  // 5. Wooden Look (Oak, Walnut, & Teak Porcelain Planks)
  wooden: {
    ambience: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1546484475-7f7bd55792da?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
  },

  // 6. Texture / 3D (Sculpted Linear Relief & Fluted Surfaces)
  texture: {
    ambience: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
  },

  // 7. Colorful Tiles (Glazed Pigments & Jewel Tones)
  colorful: {
    ambience: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1000&q=80",
  },

  // 8. Terrazzo Pattern (Speckled Composite & Quartz Flakes)
  terrazzo: {
    ambience: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
  },

  // 9. Tropical / Floral (Botanical Murals & Palm Leaf Ceramics)
  tropical: {
    ambience: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
  },

  // 10. Metallic Finish (Oxidized Corten Steel & Titanium Patinas)
  metallic: {
    ambience: "https://images.unsplash.com/photo-1600573472550-8090b5e0745e?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
  },

  // 11. Geometric Pattern (Optical Rhombus & Diamond Arrays)
  geometric: {
    ambience: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1000&q=80",
  },

  // 12. Highlighter Tiles (Gold Veined & Luxury Accent Slabs)
  highlighter: {
    ambience: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
  },

  // 13. White / Plain (Pristine Pure White & Satin Alabaster)
  white: {
    ambience: "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
  },

  // 14. Mosaic Tiles (Glass, Stone & Tesserae Mesh)
  mosaic: {
    ambience: "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80",
  },

  // 15. Boutique Tiles (Haute Couture Luxury Ceramics)
  boutique: {
    ambience: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
  },

  // 16. French Frames (Classic Boiserie Molded Relief Panels)
  "french-frames": {
    ambience: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
  },

  // 17. Fabric Texture (Linen & Canvas Weave Ceramic)
  fabric: {
    ambience: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1546484475-7f7bd55792da?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
  },

  // 18. Brick Look (Exposed Terracotta & Clinker)
  brick: {
    ambience: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80",
  },

  // 19. Hexagon Tiles (Honeycomb Geometries)
  hexagon: {
    ambience: "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
  },

  // 20. Marble Look (Italian Statuario, Calacatta & Royal Veining)
  marble: {
    ambience: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
  },

  // 21. Modular Tiles (Interlocking Grid & Versailles Patterns)
  modular: {
    ambience: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
    front: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1000&q=80",
    texture: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1000&q=80",
    close: "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1000&q=80",
    surface: "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=1000&q=80",
    edge: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
  },
};

/**
 * Return array of 6 distinct image angles for a given category
 */
export function getCategoryDummyImages(categorySlug: string): string[] {
  const norm = (categorySlug || "stone").toLowerCase().trim();
  const set = CATEGORY_IMAGE_REGISTRY[norm] || CATEGORY_IMAGE_REGISTRY.stone;
  return [set.ambience, set.front, set.texture, set.close, set.surface, set.edge];
}

/**
 * Get category banner image
 */
export function getCategoryBanner(categorySlug: string): string {
  const norm = (categorySlug || "stone").toLowerCase().trim();
  const set = CATEGORY_IMAGE_REGISTRY[norm] || CATEGORY_IMAGE_REGISTRY.stone;
  return set.ambience;
}

/**
 * Get category thumbnail image
 */
export function getCategoryThumbnail(categorySlug: string): string {
  const norm = (categorySlug || "stone").toLowerCase().trim();
  const set = CATEGORY_IMAGE_REGISTRY[norm] || CATEGORY_IMAGE_REGISTRY.stone;
  return set.front;
}

/**
 * Resolve any image URL. If missing, undefined, or ending with .svg, replace with high-res photo.
 */
export function resolveProductImage(
  imageUrl?: any,
  categorySlug?: string,
  index: number = 0
): string {
  if (Array.isArray(imageUrl)) {
    imageUrl = imageUrl.find((x: any) => typeof x === "string" && x.trim()) || imageUrl[0];
  }
  if (typeof imageUrl !== "string") {
    imageUrl = "";
  }

  const isSvgOrMissing =
    !imageUrl ||
    imageUrl.trim() === "" ||
    imageUrl.endsWith(".svg") ||
    imageUrl.includes("ambience.svg") ||
    imageUrl.includes("front.svg") ||
    imageUrl.includes("texture.svg") ||
    imageUrl.includes("close.svg") ||
    imageUrl.includes("surface.svg") ||
    imageUrl.includes("edge.svg");

  if (!isSvgOrMissing) {
    return imageUrl;
  }

  const categoryImages = getCategoryDummyImages(categorySlug || "stone");
  return categoryImages[index % categoryImages.length];
}

/**
 * Clean and normalize a space name or slug for robust fuzzy-key matching.
 */
function cleanSpaceKey(str?: string): string {
  if (!str || typeof str !== "string") return "";
  return str
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\s+tiles$/i, "")
    .replace(/-tiles$/i, "")
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Retrieve space-specific assigned image for a product.
 * Returns null if no custom space assignment exists, so the caller can fall back to the default product image.
 */
export function getProductSpaceImage(product: any, spaceNameOrSlug?: string): string | null {
  if (!product || !spaceNameOrSlug || typeof spaceNameOrSlug !== "string") return null;

  // Pick the FIRST source that actually has entries. An empty object
  // (e.g. spaceImages: {}) must not shadow a populated space_images_json string.
  const candidates = [product.spaceImages, product.space_images, product.space_images_json];
  let map: any = null;
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null) continue;
    let parsed = candidate;
    if (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        continue;
      }
    }
    if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
      map = parsed;
      break;
    }
  }
  if (!map || typeof map !== "object") return null;

  const targetTrimmed = spaceNameOrSlug.trim();
  if (!targetTrimmed) return null;

  // 1. Direct exact key match (case-sensitive or lowercase)
  if (typeof map[targetTrimmed] === "string" && map[targetTrimmed].trim()) {
    return map[targetTrimmed].trim();
  }
  const lowerTarget = targetTrimmed.toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (k.toLowerCase() === lowerTarget && typeof v === "string" && (v as string).trim()) {
      return (v as string).trim();
    }
  }

  const targetClean = cleanSpaceKey(targetTrimmed);
  if (!targetClean) return null;

  for (const [key, val] of Object.entries(map)) {
    if (!val || typeof val !== "string" || !val.trim()) continue;
    const kClean = cleanSpaceKey(key);
    if (kClean === targetClean) {
      return val.trim();
    }
    // Sub-match for composite spaces (e.g., Living & Dining vs Living Room)
    if (kClean && targetClean) {
      if (kClean.includes(targetClean) || targetClean.includes(kClean)) {
        return val.trim();
      }
      if (targetClean.includes("living") && kClean.includes("living")) return val.trim();
      if (targetClean.includes("bedroom") && kClean.includes("bedroom")) return val.trim();
      if (targetClean.includes("bathroom") && kClean.includes("bathroom")) return val.trim();
      if (targetClean.includes("kitchen") && kClean.includes("kitchen")) return val.trim();
      if (targetClean.includes("balcony") && (kClean.includes("balcony") || kClean.includes("terrace"))) return val.trim();
      if (targetClean.includes("outdoor") && (kClean.includes("outdoor") || kClean.includes("landscape"))) return val.trim();
      if (targetClean.includes("cafe") && (kClean.includes("cafe") || kClean.includes("restaurant"))) return val.trim();
      if (targetClean.includes("commercial") && (kClean.includes("commercial") || kClean.includes("office"))) return val.trim();
      if (targetClean.includes("elevation") && (kClean.includes("elevation") || kClean.includes("exterior"))) return val.trim();
      if (targetClean.includes("spa") && kClean.includes("spa")) return val.trim();
      if (targetClean.includes("pool") && kClean.includes("pool")) return val.trim();
    }
  }

  return null;
}

function parseVariantJson<T>(candidates: unknown[], fallback: T): T {
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null) continue;
    let parsed = candidate;
    if (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        continue;
      }
    }
    if (Array.isArray(fallback)) {
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as T;
    } else if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && Object.keys(parsed).length > 0) {
      return parsed as T;
    }
  }
  return fallback;
}

export function normalizeColorAlias(c: string): string {
  const lower = String(c || "").trim().toLowerCase();
  if (lower === "colorful") return "colourful";
  if (lower === "gray") return "grey";
  if (lower === "beigh") return "beige";
  return lower;
}

function getColorAliasSearchTokens(colorName: string): string[] {
  const alias = normalizeColorAlias(colorName);
  const tokens = new Set<string>([colorName.trim().toLowerCase(), alias]);
  if (alias === "colourful") tokens.add("colorful");
  if (alias === "grey") tokens.add("gray");
  if (alias === "beige") tokens.add("beigh");
  return Array.from(tokens).filter(Boolean);
}

/**
 * Extract ordered, deduplicated image URLs from a Size + Colour combination mapping entry.
 * Supports multi-photo `images` arrays as well as legacy single-photo fields.
 */
export function extractCombinationMappingImages(mapping: unknown): string[] {
  if (!mapping || typeof mapping !== "object") return [];
  const rec = mapping as Record<string, unknown>;
  const urls: string[] = [];
  const seen = new Set<string>();

  const pushUrl = (raw: unknown) => {
    if (typeof raw !== "string") return;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    urls.push(trimmed);
  };

  if (Array.isArray(rec.images) && rec.images.length > 0) {
    rec.images.forEach(pushUrl);
  } else if (Array.isArray(rec.assignedProductImages) && rec.assignedProductImages.length > 0) {
    rec.assignedProductImages.forEach(pushUrl);
  } else {
    pushUrl(rec.image);
    pushUrl(rec.imageUrl);
    pushUrl(rec.assignedProductImage);
    pushUrl(rec.assigned_product_image);
  }

  return urls;
}

/**
 * Normalize a single Size + Colour mapping object so `images`, `image`, and `assignedProductImage`
 * stay synchronized and backward-compatible.
 */
export function normalizeCombinationMapping(mapping: unknown): SizeColorProductMapping | null {
  if (!mapping || typeof mapping !== "object") return null;
  const rec = mapping as Record<string, unknown>;
  const size = String(rec.size || "").trim();
  const color = String(rec.color || "").trim();
  if (!size || !color) return null;

  const images = extractCombinationMappingImages(rec);
  const primaryImage = images[0] || "";

  return {
    ...(rec.productId ? { productId: String(rec.productId).trim() } : {}),
    ...(rec.assignedProductId ? { assignedProductId: String(rec.assignedProductId).trim() } : {}),
    ...(rec.assignedProductSlug ? { assignedProductSlug: String(rec.assignedProductSlug).trim() } : {}),
    ...(rec.assignedProductCode ? { assignedProductCode: String(rec.assignedProductCode).trim() } : {}),
    ...(rec.assignedProductName ? { assignedProductName: String(rec.assignedProductName).trim() } : {}),
    size,
    color,
    image: primaryImage,
    images,
    assignedProductImage: primaryImage,
  };
}

/**
 * Normalize an array of Size + Colour combination mappings safely.
 */
export function normalizeCombinationMappings(rawMappings: unknown): SizeColorProductMapping[] {
  if (!Array.isArray(rawMappings)) return [];
  const normalized: SizeColorProductMapping[] = [];
  for (const item of rawMappings) {
    const entry = normalizeCombinationMapping(item);
    if (entry) normalized.push(entry);
  }
  return normalized;
}

/**
 * Build the `combinationImages` dictionary from normalized combination mappings.
 * Single-photo combinations remain a string; multi-photo combinations store string[].
 */
export function buildCombinationImagesMap(
  mappings: SizeColorProductMapping[]
): Record<string, string | string[]> {
  const map: Record<string, string | string[]> = {};
  if (!Array.isArray(mappings)) return map;

  for (const m of mappings) {
    if (!m?.size || !m?.color) continue;
    const imgs = extractCombinationMappingImages(m);
    if (imgs.length === 0) continue;
    map[`${m.size}_${m.color}`] = imgs.length === 1 ? imgs[0] : imgs;
  }

  return map;
}

function extractFirstImageUrl(val: unknown): string | null {
  if (typeof val === "string" && val.trim()) return val.trim();
  if (Array.isArray(val) && val.length > 0) {
    const first = val.find((x): x is string => typeof x === "string" && Boolean(x.trim()));
    if (first) return first.trim();
  }
  return null;
}

function normalizeSizeToken(val?: string): string {
  return String(val || "").replace(/\s+/g, "").toLowerCase().trim();
}

/**
 * Retrieve color-variant image for a product (combination mappings, colorImages, or gallery filenames).
 * Supports both single image string and array of image URLs (returns the first/primary photo).
 */
export function getProductColorImage(product: any, colorName?: string, sizeName?: string): string | null {
  if (!product || !colorName || typeof colorName !== "string") return null;

  const targetTrimmed = colorName.trim();
  if (!targetTrimmed) return null;

  const aliasTarget = normalizeColorAlias(targetTrimmed);
  const lowerTarget = targetTrimmed.toLowerCase();
  const preferredSize = normalizeSizeToken(sizeName || product.size);

  const map = parseVariantJson<Record<string, unknown>>(
    [product.colorImages, product.color_images, product.color_images_json],
    {}
  );

  const mappings = parseVariantJson<any[]>(
    [
      product.combinationProductMappings,
      product.combination_product_mappings,
      product.combination_mappings_json,
    ],
    []
  );

  const comboMap = parseVariantJson<Record<string, unknown>>(
    [product.combinationImages, product.combination_images, product.combination_images_json],
    {}
  );

  // 0. When a specific size was requested, prioritize explicit (size + colour) mappings first
  if (sizeName && preferredSize) {
    const exactMapping = mappings.find(
      (m) =>
        m &&
        m.size &&
        m.color &&
        normalizeSizeToken(m.size) === preferredSize &&
        normalizeColorAlias(String(m.color)) === aliasTarget &&
        extractCombinationMappingImages(m).length > 0
    );
    if (exactMapping) {
      const url = extractCombinationMappingImages(exactMapping)[0];
      if (url) return url;
    }

    for (const [k, val] of Object.entries(comboMap)) {
      const parts = k.split("_");
      if (parts.length < 2) continue;
      const kSize = normalizeSizeToken(parts.slice(0, -1).join("_"));
      const rawC = parts[parts.length - 1];
      const url = extractFirstImageUrl(val);
      if (url && kSize === preferredSize && normalizeColorAlias(rawC) === aliasTarget) {
        return url;
      }
    }
  }

  // 1. Exact key match in colorImages
  if (map[targetTrimmed] !== undefined) {
    const first = extractFirstImageUrl(map[targetTrimmed]);
    if (first) return first;
  }

  // 2. Case-insensitive or spelling alias match in colorImages (e.g. Colorful <-> Colourful)
  for (const [k, v] of Object.entries(map)) {
    const lowerKey = k.trim().toLowerCase();
    if (lowerKey === lowerTarget || normalizeColorAlias(k) === aliasTarget) {
      const first = extractFirstImageUrl(v);
      if (first) return first;
    }
  }

  // 3. Explicit size+colour combination mappings fallback (if not already matched above)
  const mappingHits = mappings.filter(
    (m) =>
      m &&
      m.color &&
      normalizeColorAlias(String(m.color)) === aliasTarget &&
      extractCombinationMappingImages(m).length > 0
  );
  if (mappingHits.length > 0) {
    const sizeMatch = preferredSize
      ? mappingHits.find((m) => normalizeSizeToken(m.size) === preferredSize)
      : null;
    const picked = sizeMatch || mappingHits[0];
    const url = extractCombinationMappingImages(picked)[0];
    if (url) return url;
  }

  const comboHits: Array<{ sizeKey: string; url: string }> = [];
  for (const [k, val] of Object.entries(comboMap)) {
    const parts = k.split("_");
    if (parts.length < 2) continue;
    const rawC = parts[parts.length - 1];
    const url = extractFirstImageUrl(val);
    if (url && normalizeColorAlias(rawC) === aliasTarget) {
      comboHits.push({ sizeKey: normalizeSizeToken(parts.slice(0, -1).join("_")), url });
    }
  }
  if (comboHits.length > 0) {
    const sizeMatch = preferredSize ? comboHits.find((h) => h.sizeKey === preferredSize) : null;
    return (sizeMatch || comboHits[0]).url;
  }

  // 4. Composite / qualified key in colorImages (e.g. "Beigh/ White", "White (6627)", "Green/White")
  const primarySegmentMatches: string[] = [];
  const secondarySegmentMatches: string[] = [];
  for (const [k, v] of Object.entries(map)) {
    const first = extractFirstImageUrl(v);
    if (!first) continue;
    const cleanedKey = k.replace(/\([^)]*\)/g, "").trim();
    const segments = cleanedKey.split(/[/,&]+/).map((s) => s.trim()).filter(Boolean);
    if (segments.length === 0) continue;
    if (normalizeColorAlias(segments[0]) === aliasTarget) {
      primarySegmentMatches.push(first);
    } else if (segments.some((seg) => normalizeColorAlias(seg) === aliasTarget)) {
      secondarySegmentMatches.push(first);
    }
  }
  if (primarySegmentMatches.length > 0) return primarySegmentMatches[0];
  if (secondarySegmentMatches.length > 0) return secondarySegmentMatches[0];

  // 5. Fallback: boundary-safe filename match in product.images (preferring tile face over ambience)
  if (Array.isArray(product.images) && product.images.length > 0) {
    const searchTokens = getColorAliasSearchTokens(targetTrimmed);
    const matches = product.images.filter((img: any): img is string => {
      if (typeof img !== "string" || !img.trim()) return false;
      const filename = (img.split("?")[0].split("/").pop() || img).toLowerCase();
      return searchTokens.some((tok) => {
        const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(filename);
      });
    });
    if (matches.length > 0) {
      const nonAmb = matches.find((u: string) => !isAmbienceImage(u));
      return (nonAmb || matches[0]).trim();
    }
  }

  return null;
}

/**
 * Retrieve all color-variant images for a product (colorImages keyed by variant color name).
 * Returns array of image URLs (whether configured as a single string or an array).
 */
export function getProductColorImages(product: any, colorName?: string): string[] {
  if (!product || !colorName || typeof colorName !== "string") return [];

  const map = parseVariantJson<Record<string, unknown>>(
    [product.colorImages, product.color_images, product.color_images_json],
    {}
  );
  if (!map || typeof map !== "object") return [];

  const targetTrimmed = colorName.trim();
  if (!targetTrimmed) return [];

  const extractList = (val: any): string[] => {
    if (Array.isArray(val)) {
      return val
        .filter((x: any): x is string => typeof x === "string" && Boolean(x.trim()))
        .map((x) => x.trim());
    }
    if (typeof val === "string" && val.trim()) {
      return [val.trim()];
    }
    return [];
  };

  if (map[targetTrimmed] !== undefined) {
    const list = extractList(map[targetTrimmed]);
    if (list.length > 0) return list;
  }
  const aliasTarget = normalizeColorAlias(targetTrimmed);
  for (const [k, v] of Object.entries(map)) {
    if (k.toLowerCase() === targetTrimmed.toLowerCase() || normalizeColorAlias(k) === aliasTarget) {
      const list = extractList(v);
      if (list.length > 0) return list;
    }
  }

  return [];
}

/**
 * Extract the ordered list of available sizes for a product from saved product records.
 */
export function getProductAvailableSizes(product: any): string[] {
  if (!product) return [];

  const seen = new Set<string>();
  const sizes: string[] = [];

  const addSize = (raw: unknown) => {
    const str = String(raw || "").trim();
    if (!str || !isValidSpec(str)) return;
    const norm = normalizeSizeToken(str);
    if (seen.has(norm)) return;
    seen.add(norm);
    sizes.push(str);
  };

  const availCandidates = parseVariantJson<unknown[]>(
    [product.availableSizes, product.available_sizes, product.available_sizes_json],
    []
  );
  if (Array.isArray(availCandidates)) {
    availCandidates.forEach(addSize);
  }

  if (product.size) {
    addSize(product.size);
  }

  return sizes;
}

/**
 * Extract the ordered list of available colour variants for a product from saved product records.
 */
export function getProductAvailableColors(product: any): string[] {
  if (!product) return [];

  const seen = new Set<string>();
  const colors: string[] = [];

  const addColor = (raw: unknown) => {
    const str = String(raw || "").trim();
    if (!str || !isValidSpec(str)) return;
    const alias = normalizeColorAlias(str);
    if (seen.has(alias)) return;
    seen.add(alias);
    colors.push(str);
  };

  const availCandidates = parseVariantJson<unknown[]>(
    [product.availableColors, product.available_colors, product.available_colors_json],
    []
  );
  if (Array.isArray(availCandidates)) {
    availCandidates.forEach(addColor);
  }

  if (colors.length === 0 && product.color) {
    addColor(product.color);
  }

  return colors;
}

/**
 * Resolve swatch hex colour for a colour variant name from product.colorHexes or semantic defaults.
 */
export function getProductColorHex(product: any, colorName: string): string {
  const trimmed = String(colorName || "").trim();
  if (!trimmed) return "#9ca3af";

  const hexMap = parseVariantJson<Record<string, string>>(
    [product?.colorHexes, product?.color_hexes, product?.color_hexes_json],
    {}
  );

  if (hexMap[trimmed]) return hexMap[trimmed];
  const aliasTarget = normalizeColorAlias(trimmed);
  for (const [k, hex] of Object.entries(hexMap)) {
    if (
      (k.trim().toLowerCase() === trimmed.toLowerCase() || normalizeColorAlias(k) === aliasTarget) &&
      typeof hex === "string" &&
      hex.trim()
    ) {
      return hex.trim();
    }
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes("white")) return "#ffffff";
  if (lower.includes("green") || lower.includes("emerald")) return "#059669";
  if (lower.includes("blue") || lower.includes("navy")) return "#2563eb";
  if (lower.includes("black")) return "#18181b";
  if (lower.includes("wenge")) return "#3e2723";
  if (lower.includes("brown")) return "#78350f";
  if (lower.includes("cotto") || lower.includes("terracotta")) return "#c26d4d";
  if (lower.includes("beige") || lower.includes("cream") || lower.includes("ivory")) return "#d4c4b5";
  if (lower.includes("gold") || lower.includes("bronze")) return "#b88e4f";
  if (lower.includes("copper")) return "#b87333";
  if (lower.includes("red") || lower.includes("burgundy")) return "#b83b3b";
  if (lower.includes("yellow") || lower.includes("mustard")) return "#f4d06f";
  if (lower.includes("grey") || lower.includes("gray")) return "#8a8d8f";
  if (lower.includes("silver")) return "#c0c0c0";
  if (lower.includes("pink") || lower.includes("rose")) return "#f472b6";
  if (lower.includes("orange")) return "#ea580c";
  if (lower.includes("colour") || lower.includes("color")) return "#e07a5f";
  return "#9ca3af";
}

/**
 * Resolve the default product hero image from product images/thumbnails with normalization.
 */
export function getProductDefaultImage(product: any): string {
  if (!product) return resolveProductImage("", "stone", 0);

  let rawPrimary = "";
  if (Array.isArray(product.images) && product.images.length > 0) {
    rawPrimary = product.images.find((x: unknown) => typeof x === "string" && Boolean(x.trim())) || "";
  }
  if (!rawPrimary && product.images_json) {
    const parsed = parseVariantJson<string[]>([product.images_json], []);
    rawPrimary = parsed.find((x) => typeof x === "string" && Boolean(x.trim())) || "";
  }
  if (!rawPrimary && typeof product.thumbnail === "string" && product.thumbnail.trim()) {
    rawPrimary = product.thumbnail.trim();
  }
  if (!rawPrimary && typeof product.image === "string" && product.image.trim()) {
    rawPrimary = product.image.trim();
  }
  if (!rawPrimary && typeof product.imageUrl === "string" && product.imageUrl.trim()) {
    rawPrimary = product.imageUrl.trim();
  }

  const resolved = resolveProductImage(rawPrimary, product.categoryId || product.category_id, 0);
  return normalizeImageUrl(resolved) || resolved;
}

/**
 * Resolve the product image to render in Wishlist / Catalogue Maker & preview/PDF export for selected colour & size.
 * Falls back to size image or default product image when no colour variant image exists.
 */
export function resolveProductCatalogImage(product: any, selectedColor?: string, selectedSize?: string): string {
  if (!product) return resolveProductImage("", "stone", 0);
  if (selectedColor && isValidSpec(selectedColor)) {
    const variantImg = getProductColorImage(product, selectedColor, selectedSize);
    if (variantImg) {
      const resolved = resolveProductImage(variantImg, product.categoryId || product.category_id, 0);
      return normalizeImageUrl(resolved) || resolved;
    }
  }
  if (selectedSize && isValidSpec(selectedSize)) {
    const sizeMap = parseVariantJson<Record<string, unknown>>(
      [product.sizeImages, product.size_images, product.size_images_json],
      {}
    );
    const targetNorm = normalizeSizeToken(selectedSize);
    for (const [k, val] of Object.entries(sizeMap)) {
      if (normalizeSizeToken(k) === targetNorm) {
        const first = extractFirstImageUrl(val);
        if (first) {
          const resolved = resolveProductImage(first, product.categoryId || product.category_id, 0);
          return normalizeImageUrl(resolved) || resolved;
        }
      }
    }
  }
  return getProductDefaultImage(product);
}

export interface ResolvedColorFilterVariant {
  color: string;
  size: string;
  image: string;
}

/**
 * Resolve canonical colour, matching size (prioritizing Size + Colour Combination Product Mapping),
 * and exact variant image when filtering products by a selected colour in Catalogue Maker.
 */
export function resolveProductColorFilterVariant(
  product: any,
  filterColor: string
): ResolvedColorFilterVariant {
  const availColors = getProductAvailableColors(product);
  const availSizes = getProductAvailableSizes(product);
  const trimmedFilter = String(filterColor || "").trim();
  const aliasTarget = normalizeColorAlias(trimmedFilter);

  const canonicalColor =
    availColors.find((c) => normalizeColorAlias(c) === aliasTarget) ||
    cleanSpecValue(trimmedFilter);
  const defaultSize = cleanSpecValue(product?.size) || availSizes[0] || "";

  if (!product || !canonicalColor || !isValidSpec(canonicalColor)) {
    return {
      color: canonicalColor,
      size: defaultSize,
      image: getProductDefaultImage(product),
    };
  }

  const mappings = parseVariantJson<any[]>(
    [
      product.combinationProductMappings,
      product.combination_product_mappings,
      product.combination_mappings_json,
    ],
    []
  );

  const comboMap = parseVariantJson<Record<string, unknown>>(
    [product.combinationImages, product.combination_images, product.combination_images_json],
    {}
  );

  const matchColorCandidate = (rawCandidate: string, exactOnly: boolean): boolean => {
    const cleanCand = String(rawCandidate || "").trim();
    if (!cleanCand) return false;
    if (normalizeColorAlias(cleanCand) === aliasTarget) return true;
    if (exactOnly) return false;
    const base = cleanCand.replace(/\([^)]*\)/g, "").trim();
    if (!base) return false;
    if (normalizeColorAlias(base) === aliasTarget) return true;
    const segments = base.split(/[/,&]+/).map((s) => s.trim()).filter(Boolean);
    return segments.length > 0 && normalizeColorAlias(segments[0]) === aliasTarget;
  };

  const resolveMappedSize = (rawSize: string): string => {
    const norm = normalizeSizeToken(rawSize);
    return availSizes.find((s) => normalizeSizeToken(s) === norm) || cleanSpecValue(rawSize) || defaultSize;
  };

  const preferredSizeToken = normalizeSizeToken(defaultSize);

  // 1. Prioritize explicit Size + Colour combination mappings (prefer defaultSize, else any mapped size for that colour)
  for (const exactOnly of [true, false]) {
    const matchingRows = mappings.filter(
      (m) =>
        m &&
        m.size &&
        m.color &&
        matchColorCandidate(String(m.color), exactOnly) &&
        extractCombinationMappingImages(m).length > 0
    );
    if (matchingRows.length > 0) {
      const preferredRow = preferredSizeToken
        ? matchingRows.find((m) => normalizeSizeToken(m.size) === preferredSizeToken)
        : null;
      const picked = preferredRow || matchingRows[0];
      const url = extractCombinationMappingImages(picked)[0];
      if (url) {
        const resolved = resolveProductImage(url, product.categoryId || product.category_id, 0);
        return {
          color: canonicalColor,
          size: resolveMappedSize(String(picked.size)),
          image: normalizeImageUrl(resolved) || resolved,
        };
      }
    }

    const matchingDict: Array<{ size: string; url: string }> = [];
    for (const [k, val] of Object.entries(comboMap)) {
      const parts = k.split("_");
      if (parts.length < 2) continue;
      const kSize = parts.slice(0, -1).join("_");
      const rawC = parts[parts.length - 1];
      const url = extractFirstImageUrl(val);
      if (url && matchColorCandidate(rawC, exactOnly)) {
        matchingDict.push({ size: kSize, url });
      }
    }
    if (matchingDict.length > 0) {
      const preferredEntry = preferredSizeToken
        ? matchingDict.find((e) => normalizeSizeToken(e.size) === preferredSizeToken)
        : null;
      const picked = preferredEntry || matchingDict[0];
      const resolved = resolveProductImage(picked.url, product.categoryId || product.category_id, 0);
      return {
        color: canonicalColor,
        size: resolveMappedSize(picked.size),
        image: normalizeImageUrl(resolved) || resolved,
      };
    }
  }

  // 2. Fallback to existing colour-aware catalog image resolver
  return {
    color: canonicalColor,
    size: defaultSize,
    image: resolveProductCatalogImage(product, canonicalColor, defaultSize),
  };
}

/**
 * Merge a freshly fetched API product with an SSR/fallback record without losing colour/size variant keys.
 */
export function mergeProductVariantMetadata(baseProd: any, freshProd: any): any {
  if (!baseProd) return freshProd;
  if (!freshProd) return baseProd;

  const baseColorMap = parseVariantJson<Record<string, unknown>>(
    [baseProd.colorImages, baseProd.color_images, baseProd.color_images_json],
    {}
  );
  const freshColorMap = parseVariantJson<Record<string, unknown>>(
    [freshProd.colorImages, freshProd.color_images, freshProd.color_images_json],
    {}
  );
  const mergedColorMap = { ...baseColorMap, ...freshColorMap };

  const baseSizeMap = parseVariantJson<Record<string, unknown>>(
    [baseProd.sizeImages, baseProd.size_images, baseProd.size_images_json],
    {}
  );
  const freshSizeMap = parseVariantJson<Record<string, unknown>>(
    [freshProd.sizeImages, freshProd.size_images, freshProd.size_images_json],
    {}
  );
  const mergedSizeMap = { ...baseSizeMap, ...freshSizeMap };

  const baseHexMap = parseVariantJson<Record<string, string>>(
    [baseProd.colorHexes, baseProd.color_hexes, baseProd.color_hexes_json],
    {}
  );
  const freshHexMap = parseVariantJson<Record<string, string>>(
    [freshProd.colorHexes, freshProd.color_hexes, freshProd.color_hexes_json],
    {}
  );

  const availColors =
    Array.isArray(freshProd.availableColors) && freshProd.availableColors.length > 0
      ? freshProd.availableColors
      : baseProd.availableColors;

  const availSizes =
    Array.isArray(freshProd.availableSizes) && freshProd.availableSizes.length > 0
      ? freshProd.availableSizes
      : baseProd.availableSizes;

  return {
    ...baseProd,
    ...freshProd,
    availableColors: availColors,
    availableSizes: availSizes,
    colorImages: mergedColorMap,
    color_images: mergedColorMap,
    sizeImages: mergedSizeMap,
    size_images: mergedSizeMap,
    colorHexes: { ...baseHexMap, ...freshHexMap },
    combinationProductMappings:
      Array.isArray(freshProd.combinationProductMappings) && freshProd.combinationProductMappings.length > 0
        ? freshProd.combinationProductMappings
        : baseProd.combinationProductMappings || [],
    combinationImages:
      freshProd.combinationImages && Object.keys(freshProd.combinationImages).length > 0
        ? freshProd.combinationImages
        : baseProd.combinationImages || {},
  };
}

/**
 * Determine whether a product image is a full-bleed room/ambience shot
 * (should use object-cover) vs a tile/cutout photo (should use object-contain
 * so rectangular or portrait tiles are never cropped).
 */
export function isAmbienceImage(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const filename = (url.split("/").pop() || url).toLowerCase();
  return /ambience|(^|[-_.\s])amb([-_.\s\d]|$)/.test(filename);
}
