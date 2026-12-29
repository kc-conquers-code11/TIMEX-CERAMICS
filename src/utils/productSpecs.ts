/**
 * src/utils/productSpecs.ts
 * Single source of truth for Product Specification visibility, formatting,
 * and "Not Specified" detection across Admin and Public website.
 */

/**
 * Determines whether a specification value is empty, sentinel, or explicitly marked as "Not Specified".
 * Unspecified specifications must be completely hidden from the public product page.
 */
export function isSpecUnspecified(val: any): boolean {
  if (val === undefined || val === null) return true;
  if (Array.isArray(val)) {
    return val.length === 0 || val.every(isSpecUnspecified);
  }
  const s = String(val).trim().toLowerCase();
  
  if (s === "") return true;
  
  // Direct matches & variants
  if (
    s === "not specified" ||
    s === "notspecified" ||
    s === "not_specified" ||
    s === "not-specified"
  ) {
    return true;
  }

  if (
    s === "default" ||
    s === "default / not specified" ||
    s === "default/not specified" ||
    s === "default - not specified"
  ) {
    return true;
  }

  if (
    s.startsWith("not specified") ||
    s.startsWith("not_specified") ||
    s.startsWith("not-specified")
  ) {
    return true;
  }

  if (
    s.includes("(hide from public page)") ||
    s.includes("hide from public") ||
    s.includes("hide from public page")
  ) {
    return true;
  }
  
  // Placeholder / Sentinel values
  if (s === "custom" || s === "__custom__") return true; // Sentinel "Custom" without actual custom value
  if (
    s === "none" ||
    s === "null" ||
    s === "undefined" ||
    s === "n/a" ||
    s === "na" ||
    s === "-" ||
    s === "--"
  ) {
    return true;
  }

  return false;
}

/**
 * Determines whether a specification value is valid and should be rendered publicly.
 */
export function isValidSpec(val: any): boolean {
  return !isSpecUnspecified(val);
}

/**
 * Sanitizes a specification value for storage or presentation.
 * Returns empty string if unspecified, otherwise trimmed string.
 */
export function cleanSpecValue(val: any): string {
  if (Array.isArray(val)) {
    const valid = val.map((v) => String(v).trim()).filter((v) => !isSpecUnspecified(v));
    return valid.join(", ");
  }
  if (isSpecUnspecified(val)) return "";
  return String(val).trim();
}

import { resolveProductCollection } from "./productCollection";

export interface ProductSpecItem {
  label: string;
  value: string;
}

export interface ProductSpecOptions {
  selectedSize?: string;
  selectedColor?: string;
  collectionName?: string;
  savedSpecifications?: ProductSpecItem[];
  includeCollection?: boolean;
  includeCodeAndSku?: boolean;
  includePattern?: boolean;
}

function splitCleanList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => cleanSpecValue(item)).filter(Boolean);
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw
      .split(/[,;\n]+/)
      .map((item) => cleanSpecValue(item))
      .filter(Boolean);
  }
  return [];
}

function dedupeListString(items: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const norm = item.trim().toLowerCase();
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(item.trim());
  }
  return out.join(", ");
}

function formatSpecFieldLabel(rawKey: string): string {
  const spaced = rawKey
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!spaced) return "";
  return spaced.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function pickFirstValidSpec(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    const cleaned = cleanSpecValue(candidate);
    if (cleaned) return cleaned;
  }
  return "";
}

function canonicalSpecKey(label: string): string {
  const low = String(label || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (low === "size" || low === "primary dimension" || low === "selected size" || low === "dimensions" || low === "dimension") return "size";
  if (low === "colour" || low === "color" || low === "selected colour" || low === "selected color") return "colour";
  if (low === "finish" || low === "surface finish") return "finish";
  if (low === "surface") return "surface";
  if (low === "material" || low === "body material") return "material";
  if (low === "thickness") return "thickness";
  if (low === "shape" || low === "tiles by shape" || low === "tile shape") return "shape";
  if (
    low === "application" ||
    low === "applications" ||
    low === "uses" ||
    low === "usage" ||
    low === "recommended uses" ||
    low === "recommended uses applications" ||
    low === "uses application" ||
    low === "application usage" ||
    low === "recommended application"
  ) {
    return "application";
  }
  if (low === "tiles by size" || low === "type of tile size" || low === "size category" || low === "tile size type") return "tiles by size";
  if (low === "spaces" || low === "space" || low === "spaces area" || low === "space area" || low === "tiles by space" || low === "tiles by space area") return "spaces";
  if (low === "look" || low === "look texture") return "look";
  if (low === "pattern" || low === "tile pattern") return "pattern";
  if (low === "edge" || low === "edge profile" || low === "edge type" || low === "edges" || low === "edge finish") return "edge";
  if (low === "origin" || low === "origin provenance" || low === "country of origin" || low === "provenance" || low === "made in") return "origin";
  if (low === "kg per box" || low === "kg. per box" || low === "weight" || low === "weight per box") return "kg per box";
  if (low === "pcs per box" || low === "pieces per box" || low === "packing details") return "pcs per box";
  if (low === "sft box" || low === "sft per box" || low === "sqft per box") return "sft per box";
  if (low === "code" || low === "product code" || low === "item code") return "product code";
  if (low === "sku" || low === "sku code" || low === "product sku") return "sku";
  if (low === "collection" || low === "collection name") return "collection";
  if (low === "category" || low === "category name" || low === "primary category") return "category";
  return low;
}

function extractDynamicSpecContainer(raw: unknown): ProductSpecItem[] {
  if (!raw) return [];
  let parsed = raw;
  if (typeof parsed === "string") {
    const trimmed = parsed.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  const out: ProductSpecItem[] = [];
  if (Array.isArray(parsed)) {
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const rawLabel = entry.label || entry.name || entry.key || entry.title;
      const val = cleanSpecValue(entry.value ?? entry.val);
      if (rawLabel && val) {
        out.push({ label: String(rawLabel).trim(), value: val });
      }
    }
  } else if (parsed && typeof parsed === "object") {
    for (const [k, v] of Object.entries(parsed)) {
      const val = cleanSpecValue(v);
      const label = formatSpecFieldLabel(k);
      if (label && val) {
        out.push({ label, value: val });
      }
    }
  }
  return out;
}

const CODE_AND_SKU_SPEC_KEYS = new Set(["product code", "sku"]);

function normalizeSpecDisplayLabel(label: string): string {
  const key = canonicalSpecKey(label);
  if (key === "tiles by size") return "Type of Tile Size";
  if (key === "spaces") return "Space/Area";
  return label;
}

/**
 * Dynamically collect every valid specification available for a product without inventing missing fields.
 */
export function buildCompleteProductSpecifications(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  product: Record<string, any> | null | undefined,
  options: ProductSpecOptions = {}
): ProductSpecItem[] {
  const allowCodeAndSku = Boolean(options.includeCodeAndSku);
  const allowPattern = options.includePattern !== false;

  if (!product) {
    return Array.isArray(options.savedSpecifications)
      ? options.savedSpecifications
          .filter(
            (s) =>
              s &&
              s.label &&
              isValidSpec(s.value) &&
              (allowCodeAndSku || !CODE_AND_SKU_SPEC_KEYS.has(canonicalSpecKey(s.label))) &&
              (allowPattern || canonicalSpecKey(s.label) !== "pattern")
          )
          .map((s) => ({
            label: normalizeSpecDisplayLabel(s.label),
            value: s.value,
          }))
      : [];
  }

  const specs: ProductSpecItem[] = [];
  const seenKeys = new Set<string>();

  const pushSpec = (label: string, rawVal: unknown) => {
    const val = cleanSpecValue(rawVal);
    if (!label || !val) return;
    const key = canonicalSpecKey(label);
    if (
      !key ||
      (!allowCodeAndSku && CODE_AND_SKU_SPEC_KEYS.has(key)) ||
      (!allowPattern && key === "pattern") ||
      seenKeys.has(key)
    ) {
      return;
    }
    seenKeys.add(key);
    specs.push({ label: normalizeSpecDisplayLabel(label), value: val });
  };

  // Selected / active variant fields take precedence for Size and Colour
  const activeSize = pickFirstValidSpec(options.selectedSize, product.size);
  pushSpec("Size", activeSize);

  const activeColor = pickFirstValidSpec(options.selectedColor, product.color);
  pushSpec("Colour", activeColor);

  const rawFinish = cleanSpecValue(product.finish);
  if (rawFinish) {
    pushSpec("Finish", rawFinish.toLowerCase() === "matte" ? "Matt" : rawFinish);
  }

  pushSpec("Surface", product.surface);
  pushSpec("Material", product.material);
  pushSpec("Thickness", product.thickness);

  const shapeList = dedupeListString([
    ...splitCleanList(product.tilesByShape || product.tiles_by_shape),
    ...splitCleanList(product.customShape || product.custom_shape),
    ...splitCleanList(product.shapes),
    ...splitCleanList(product.shape),
  ]);
  pushSpec("Shape", shapeList);

  pushSpec("Application", pickFirstValidSpec(product.application, product.usage));
  pushSpec("Look / Texture", product.look);
  if (allowPattern) {
    pushSpec("Pattern", pickFirstValidSpec(product.pattern, product.tilePattern, product.tile_pattern));
  }
  pushSpec("Edge Profile", pickFirstValidSpec(product.edgeType, product.edge_type));
  pushSpec("Origin", product.origin);

  const tilesBySizeVal = dedupeListString([
    ...splitCleanList(product.tilesBySize || product.tiles_by_size),
    ...splitCleanList(product.tilesBySizeList),
    ...splitCleanList(product.customTilesBySize || product.custom_tiles_by_size),
  ]);
  pushSpec("Type of Tile Size", tilesBySizeVal);

  const spacesVal = dedupeListString([
    ...splitCleanList(product.spaces),
    ...splitCleanList(product.tilesBySpace || product.tiles_by_space),
    ...splitCleanList(product.spaceArea || product.space_area),
  ]);
  pushSpec("Space/Area", spacesVal);

  pushSpec("Kg. per box", pickFirstValidSpec(product.kgPerBox, product.kg_per_box, product.weight));
  pushSpec(
    "Pcs per box",
    pickFirstValidSpec(product.pcsPerBox, product.pcs_per_box, product.packingDetails, product.packing_details)
  );
  pushSpec(
    "Sft/Box",
    pickFirstValidSpec(product.sftPerBox, product.sft_per_box, product.sqftPerBox, product.sqft_per_box)
  );
  pushSpec("Category", pickFirstValidSpec(product.category_name, product.category));

  if (options.includeCollection !== false) {
    const colName = pickFirstValidSpec(options.collectionName, resolveProductCollection(product).name);
    pushSpec("Collection", colName);
  }

  if (allowCodeAndSku) {
    pushSpec("Product Code", product.code);
    const skuVal = cleanSpecValue(product.sku);
    if (skuVal && skuVal !== cleanSpecValue(product.code)) {
      pushSpec("SKU", skuVal);
    }
  }

  // Merge any dynamic custom specification maps/arrays attached to the product record
  const dynamicContainers = [
    product.specs,
    product.specifications,
    product.customSpecs,
    product.custom_specs,
    product.technicalSpecs,
    product.technical_specs,
  ];
  for (const container of dynamicContainers) {
    for (const item of extractDynamicSpecContainer(container)) {
      pushSpec(item.label, item.value);
    }
  }

  // Merge any extra specifications persisted from Wishlist (skipping Size/Colour already set above)
  if (Array.isArray(options.savedSpecifications)) {
    for (const item of options.savedSpecifications) {
      if (item && item.label) {
        pushSpec(item.label, item.value);
      }
    }
  }

  return specs;
}

export const CATALOGUE_MAKER_SPEC_FIELDS: ReadonlyArray<{ key: string; label: string }> = [
  { key: "size", label: "Size" },
  { key: "colour", label: "Colour" },
  { key: "finish", label: "Finish" },
  { key: "material", label: "Material" },
  { key: "shape", label: "Shape" },
  { key: "application", label: "Application" },
  { key: "edge", label: "Edge Profile" },
  { key: "origin", label: "Origin" },
  { key: "tiles by size", label: "Type of Tile Size" },
  { key: "spaces", label: "Space/Area" },
  { key: "kg per box", label: "Kg. per box" },
  { key: "pcs per box", label: "Pcs per box" },
  { key: "category", label: "Category" },
  { key: "collection", label: "Collection" },
];

/**
 * Returns only the 14 approved Catalogue Maker product specifications in exact canonical order,
 * without duplicate keys or unapproved fields.
 */
export function buildCatalogueProductSpecifications(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  product: Record<string, any> | null | undefined,
  options: ProductSpecOptions = {}
): ProductSpecItem[] {
  const allSpecs = buildCompleteProductSpecifications(product, {
    ...options,
    includeCollection: true,
    includeCodeAndSku: false,
    includePattern: false,
  });

  const byCanonicalKey = new Map<string, string>();
  for (const item of allSpecs) {
    const key = canonicalSpecKey(item.label);
    const val = cleanSpecValue(item.value);
    if (!key || !val || byCanonicalKey.has(key)) continue;
    byCanonicalKey.set(key, val);
  }

  const out: ProductSpecItem[] = [];
  for (const field of CATALOGUE_MAKER_SPEC_FIELDS) {
    const val = byCanonicalKey.get(field.key);
    if (val) {
      out.push({ label: field.label, value: val });
    }
  }
  return out;
}

export * from "./productCollection";
