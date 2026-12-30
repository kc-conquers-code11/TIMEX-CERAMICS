"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { normalizeImageUrl } from "@/utils/imageUrl";
import {
  getProductAvailableColors,
  getProductAvailableSizes,
  getProductColorHex,
  getProductDefaultImage,
  mergeProductVariantMetadata,
  normalizeColorAlias,
  resolveProductCatalogImage,
  resolveProductColorFilterVariant,
} from "@/utils/productImages";
import {
  buildCatalogueProductSpecifications,
  cleanSpecValue,
  ProductSpecItem,
} from "@/utils/productSpecs";
import { resolveProductCollection } from "@/utils/productCollection";
import { ProductOriginBadges } from "@/components/product/ProductOriginBadges";
import {
  CatalogueDraftItemRef,
  getCatalogProductKey,
  matchesCatalogProductIdentifier,
  readCatalogueDraftState,
  readWishlistCatalogueTransfer,
  WishlistCatalogueItemTransfer,
  writeCatalogueDraftState,
} from "@/utils/catalogueTransfer";
import { useWishlist, WishlistVariantEntry } from "@/store/useWishlist";
import {
  Download,
  Plus,
  Trash2,
  MoveDown,
  MoveUp,
  Search,
  Check,
  Sparkles,
  Layers,
  AlertCircle,
  Eye,
  ListOrdered,
  X,
  Palette,
  Zap,
} from "lucide-react";

interface CatalogueMakerClientProps {
  initialProducts?: any[];
}

// Helper to extract a safe products array from any API response structure
function extractProductsArray(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

const FALLBACK_PRODUCT_IMAGE = "/images/collections/placeholder.webp";

const DEFAULT_CATALOG_TITLE = "Curated Architectural Tile Lookbook";
const DEFAULT_COVER_NOTE =
  "A custom-curated selection of premium ceramic and porcelain tiles, sourced from leading European and international manufacturers, showcasing distinctive designs, refined textures and exceptional finishes.";
const LEGACY_DEFAULT_COVER_NOTE =
  "A custom-curated selection of premium vitrified slabs and luxury porcelain surfaces sourced from premier European and international manufacturers.";
const CATALOGUE_WHATSAPP_URL =
  "https://api.whatsapp.com/send/?phone=919022481760&text=Hello%21+I+found+Timex+Ceramic+through+your+website+and+I%27m+interested+in+your+premium+tile+collection.+Please+share+your+latest+catalogue%2C+pricing%2C+available+sizes%2C+finishes%2C+and+help+me+choose+the+right+tiles+for+my+project.+I+would+also+like+to+know+about+product+availability+and+delivery+timelines.&type=phone_number&app_absent=0";

interface PdfLinkRect {
  url: string;
  relX: number;
  relY: number;
  relW: number;
  relH: number;
}

interface PdfLoadedImage {
  dataUrl: string;
  width: number;
  height: number;
  isFallback?: boolean;
}

const UNSUPPORTED_COLOR_FN_RE = /(?:^|[^a-zA-Z0-9_-])(oklch|oklab|lch|lab|color-mix|color|light-dark)\(/i;

const COMPUTED_COLOR_PROPS: ReadonlyArray<readonly [keyof CSSStyleDeclaration, string]> = [
  ["color", "color"],
  ["backgroundColor", "background-color"],
  ["backgroundImage", "background-image"],
  ["borderTopColor", "border-top-color"],
  ["borderRightColor", "border-right-color"],
  ["borderBottomColor", "border-bottom-color"],
  ["borderLeftColor", "border-left-color"],
  ["outlineColor", "outline-color"],
  ["textDecorationColor", "text-decoration-color"],
  ["webkitTextStrokeColor", "-webkit-text-stroke-color"],
  ["boxShadow", "box-shadow"],
  ["textShadow", "text-shadow"],
  ["caretColor", "caret-color"],
  ["accentColor", "accent-color"],
  ["fill", "fill"],
  ["stroke", "stroke"],
];

/**
 * Creates a cached CSS Color Level 4 -> rgb()/rgba() converter backed by a 1x1 2D canvas.
 * Tailwind v4 emits oklch()/oklab()/color-mix() values that html2canvas 1.4.1 cannot parse.
 */
function createCssColorConverter(): (expr: string) => string {
  const cache = new Map<string, string>();
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  return (expr: string): string => {
    const cached = cache.get(expr);
    if (cached) return cached;
    if (!ctx) return "rgba(0, 0, 0, 0)";

    const sentinel = expr.toLowerCase() === "#010203" ? "#fefefe" : "#010203";
    ctx.fillStyle = sentinel;
    ctx.fillStyle = expr;
    if (ctx.fillStyle === sentinel) {
      cache.set(expr, "rgba(0, 0, 0, 0)");
      return "rgba(0, 0, 0, 0)";
    }

    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = expr;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const resolved =
      a === 0
        ? "rgba(0, 0, 0, 0)"
        : a === 255
          ? `rgb(${r}, ${g}, ${b})`
          : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(4))})`;
    cache.set(expr, resolved);
    return resolved;
  };
}

/**
 * Replaces every unsupported CSS color function (balancing nested parentheses) with rgb()/rgba().
 */
function replaceUnsupportedColorFunctions(value: string, convertColor: (expr: string) => string): string {
  const fnPattern = /(oklch|oklab|lch|lab|color-mix|color|light-dark)\(/gi;
  let result = "";
  let cursor = 0;

  while (cursor < value.length) {
    fnPattern.lastIndex = cursor;
    const match = fnPattern.exec(value);
    if (!match) {
      result += value.slice(cursor);
      break;
    }

    const start = match.index;
    if (start > 0 && /[a-zA-Z0-9_-]/.test(value[start - 1])) {
      result += value.slice(cursor, start + match[0].length);
      cursor = start + match[0].length;
      continue;
    }

    let depth = 0;
    let end = start + match[0].length - 1;
    for (; end < value.length; end++) {
      const ch = value[end];
      if (ch === "(") depth++;
      else if (ch === ")") {
        depth--;
        if (depth === 0) {
          end++;
          break;
        }
      }
    }

    if (depth !== 0) {
      result += value.slice(cursor);
      break;
    }

    result += value.slice(cursor, start);
    result += convertColor(value.slice(start, end));
    cursor = end;
  }

  return result;
}

function sanitizeClonedSlideColors(clonedDoc: Document, clonedSlide: HTMLElement): void {
  const win = clonedDoc.defaultView;
  if (!win) return;

  const convertColor = createCssColorConverter();
  const elements: Element[] = [
    clonedDoc.documentElement,
    clonedDoc.body,
    clonedSlide,
    ...Array.from(clonedSlide.querySelectorAll("*")),
  ].filter(Boolean);

  const overrides: Array<{ el: HTMLElement | SVGElement; prop: string; value: string }> = [];

  for (const el of elements) {
    if (!el || !("style" in el)) continue;
    const styledEl = el as HTMLElement | SVGElement;
    const cs = win.getComputedStyle(styledEl);
    for (const [jsProp, cssProp] of COMPUTED_COLOR_PROPS) {
      const rawVal = cs[jsProp];
      if (typeof rawVal === "string" && rawVal && UNSUPPORTED_COLOR_FN_RE.test(rawVal)) {
        overrides.push({
          el: styledEl,
          prop: cssProp,
          value: replaceUnsupportedColorFunctions(rawVal, convertColor),
        });
      }
    }
  }

  for (const { el, prop, value } of overrides) {
    el.style.setProperty(prop, value, "important");
  }
}

async function loadImageElement(src: string, crossOrigin?: string, timeoutMs = 15000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Image load timed out after ${timeoutMs}ms: ${src}`));
    }, timeoutMs);

    const finishSuccess = async () => {
      if (settled) return;
      try {
        if (typeof img.decode === "function") {
          await img.decode().catch(() => {});
        }
      } catch {}
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new Error(`Decoded image has zero dimensions: ${src}`));
      }
    };

    const finishError = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(`Failed to load image: ${src}`));
    };

    img.onload = () => {
      void finishSuccess();
    };
    img.onerror = finishError;

    if (crossOrigin && !src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = crossOrigin;
    }

    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      void finishSuccess();
    }
  });
}

function rasterizeImageToDataUrl(img: HTMLImageElement, maxDimension = 2000): PdfLoadedImage {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const maxSide = Math.max(natW, natH);
  const scale = maxSide > maxDimension ? maxDimension / maxSide : 1;
  const outW = Math.max(1, Math.round(natW * scale));
  const outH = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to allocate 2D canvas for image rasterization.");
  }
  ctx.drawImage(img, 0, 0, outW, outH);
  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: outW,
    height: outH,
  };
}

function createUnavailablePlaceholderImage(): PdfLoadedImage {
  const size = 400;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#F7F5F0";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "#DED9D0";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.fillStyle = "#888888";
    ctx.font = "600 16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("IMAGE UNAVAILABLE", size / 2, size / 2);
  }
  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: size,
    height: size,
    isFallback: true,
  };
}

async function fetchImageAsDataUrl(rawSrc: string, timeoutMs = 15000): Promise<PdfLoadedImage> {
  const normalized = normalizeImageUrl(rawSrc) || rawSrc;

  if (normalized.startsWith("data:")) {
    const img = await loadImageElement(normalized, undefined, timeoutMs);
    return {
      dataUrl: normalized,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  }

  const absoluteUrl = new URL(normalized, window.location.href);
  const isSameOrigin = absoluteUrl.origin === window.location.origin;

  // Prefer fetch -> Blob -> ObjectURL so images load cleanly without CORS tainting
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    let blobUrl: string | null = null;
    try {
      const res = await fetch(absoluteUrl.href, {
        mode: isSameOrigin ? "same-origin" : "cors",
        credentials: isSameOrigin ? "same-origin" : "omit",
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      if (!blob || blob.size === 0) {
        throw new Error("Empty image response");
      }
      blobUrl = URL.createObjectURL(blob);
      const img = await loadImageElement(blobUrl, undefined, timeoutMs);
      return rasterizeImageToDataUrl(img);
    } finally {
      window.clearTimeout(timer);
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    }
  } catch {
    // Fallback to Image() with crossOrigin="anonymous"
    const img = await loadImageElement(absoluteUrl.href, "anonymous", timeoutMs);
    return rasterizeImageToDataUrl(img);
  }
}

async function cropCoverImageDataUrl(
  loaded: PdfLoadedImage,
  boxWidth: number,
  boxHeight: number
): Promise<string> {
  const targetRatio = boxWidth / boxHeight;
  const sourceRatio = loaded.width / loaded.height;
  if (!Number.isFinite(targetRatio) || !Number.isFinite(sourceRatio) || Math.abs(targetRatio - sourceRatio) <= 0.02) {
    return loaded.dataUrl;
  }

  const img = await loadImageElement(loaded.dataUrl);
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (sourceRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  const targetOutW = Math.min(Math.round(sw), Math.max(Math.round(boxWidth * 3), 1200));
  const targetOutH = Math.max(1, Math.round(targetOutW / targetRatio));

  const canvas = document.createElement("canvas");
  canvas.width = targetOutW;
  canvas.height = targetOutH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return loaded.dataUrl;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetOutW, targetOutH);
  return canvas.toDataURL("image/png");
}

async function containImageDataUrl(
  loaded: PdfLoadedImage,
  boxWidth: number,
  boxHeight: number
): Promise<string> {
  const targetRatio = boxWidth / boxHeight;
  const sourceRatio = loaded.width / loaded.height;
  if (!Number.isFinite(targetRatio) || !Number.isFinite(sourceRatio) || Math.abs(targetRatio - sourceRatio) <= 0.02) {
    return loaded.dataUrl;
  }

  const img = await loadImageElement(loaded.dataUrl);
  const srcW = img.naturalWidth || loaded.width;
  const srcH = img.naturalHeight || loaded.height;

  const maxDim = 2000;
  let targetOutW = Math.max(Math.round(boxWidth * 3), 1200);
  let targetOutH = Math.max(1, Math.round(targetOutW / targetRatio));
  if (targetOutH > maxDim) {
    targetOutH = maxDim;
    targetOutW = Math.max(1, Math.round(targetOutH * targetRatio));
  }

  let drawW = targetOutW;
  let drawH = targetOutH;
  if (sourceRatio > targetRatio) {
    drawW = targetOutW;
    drawH = Math.max(1, Math.round(targetOutW / sourceRatio));
  } else {
    drawH = targetOutH;
    drawW = Math.max(1, Math.round(targetOutH * sourceRatio));
  }

  const dx = Math.round((targetOutW - drawW) / 2);
  const dy = Math.round((targetOutH - drawH) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = targetOutW;
  canvas.height = targetOutH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return loaded.dataUrl;

  ctx.clearRect(0, 0, targetOutW, targetOutH);
  ctx.drawImage(img, 0, 0, srcW, srcH, dx, dy, drawW, drawH);
  return canvas.toDataURL("image/png");
}

interface CatalogueSelectedEntry {
  entryKey: string;
  product: any;
  initialSize?: string;
  initialColor?: string;
  initialImage?: string;
  savedSpecifications?: ProductSpecItem[];
}

function findMatchedCatalogProduct(identifier: string, catalogPool: any[]): any | null {
  if (!identifier) return null;
  return catalogPool.find((p) => matchesCatalogProductIdentifier(p, identifier)) || null;
}

function resolveMatchedProducts(identifiers: string[], catalogPool: any[]): any[] {
  const matched: any[] = [];
  const seen = new Set<string>();

  for (const id of identifiers) {
    if (!id) continue;
    const found = findMatchedCatalogProduct(id, catalogPool);
    if (found) {
      const key = getCatalogProductKey(found);
      if (key && !seen.has(key)) {
        seen.add(key);
        matched.push(found);
      }
    }
  }
  return matched;
}

function normalizeColorValueForCompare(val?: string): string {
  return String(val || "").trim().toLowerCase();
}

function normalizeSizeValueForCompare(val?: string): string {
  return String(val || "").replace(/\s+/g, "").toLowerCase().trim();
}

function createEntryFromCatalogProduct(
  p: any,
  entryKeyOverride?: string,
  preferredColorFilter?: string
): CatalogueSelectedEntry {
  const entryKey = entryKeyOverride || getCatalogProductKey(p);
  const availSizes = getProductAvailableSizes(p);
  if (preferredColorFilter && preferredColorFilter !== "ALL") {
    const variant = resolveProductColorFilterVariant(p, preferredColorFilter);
    return {
      entryKey,
      product: p,
      initialSize: variant.size || cleanSpecValue(p?.size) || availSizes[0] || "",
      initialColor: variant.color,
      initialImage: variant.image,
    };
  }
  const defaultSize = cleanSpecValue(p?.size) || availSizes[0] || "";
  const defaultColor = cleanSpecValue(p?.color) || "";
  return {
    entryKey,
    product: p,
    initialSize: defaultSize,
    initialColor: defaultColor,
  };
}

function buildEntriesFromWishlistTransferItems(
  items: WishlistCatalogueItemTransfer[],
  lookupPool: any[]
): { entries: CatalogueSelectedEntry[]; colors: Record<string, string>; sizes: Record<string, string> } {
  const entries: CatalogueSelectedEntry[] = [];
  const colors: Record<string, string> = {};
  const sizes: Record<string, string> = {};
  const seenEntryKeys = new Set<string>();

  for (const item of items) {
    if (!item || !item.entryKey || seenEntryKeys.has(item.entryKey)) continue;
    seenEntryKeys.add(item.entryKey);
    const matched =
      findMatchedCatalogProduct(item.productId, lookupPool) ||
      (item.slug ? findMatchedCatalogProduct(item.slug, lookupPool) : null);
    const product = matched || {
      id: item.productId,
      slug: item.slug || item.productId,
      code: item.code || "",
      name: item.name || "Tile Surface",
      collection: item.collectionName || "",
      collection_name: item.collectionName || "",
      size: item.selectedSize || "",
      color: item.selectedColor || "",
      images: item.selectedImage ? [item.selectedImage] : [],
    };
    const sizeVal = cleanSpecValue(item.selectedSize || product.size || getProductAvailableSizes(product)[0]);
    const colorVal = cleanSpecValue(item.selectedColor || "");

    entries.push({
      entryKey: item.entryKey,
      product,
      initialSize: sizeVal,
      initialColor: colorVal,
      initialImage: item.selectedImage || "",
      savedSpecifications: Array.isArray(item.specifications) ? item.specifications : undefined,
    });
    colors[item.entryKey] = colorVal;
    if (sizeVal) sizes[item.entryKey] = sizeVal;
  }

  return { entries, colors, sizes };
}

function buildEntriesFromWishlistStore(
  storeEntries: WishlistVariantEntry[],
  lookupPool: any[]
): { entries: CatalogueSelectedEntry[]; colors: Record<string, string>; sizes: Record<string, string> } {
  const mapped: WishlistCatalogueItemTransfer[] = storeEntries.map((e) => ({
    entryKey: e.variantKey,
    productId: e.productId,
    slug: e.slug,
    code: e.code,
    name: e.name,
    collectionName: e.collectionName,
    selectedSize: e.selectedSize,
    selectedColor: e.selectedColor,
    selectedImage: e.selectedImage,
    productUrl: e.productUrl,
    specifications: e.specifications,
  }));
  return buildEntriesFromWishlistTransferItems(mapped, lookupPool);
}

export function CatalogueMakerClient({ initialProducts = [] }: CatalogueMakerClientProps) {
  const searchParams = useSearchParams();
  const sourceParam = searchParams.get("source");
  const transferParam = searchParams.get("transfer") || "";
  const itemsParam = searchParams.get("items") || "";
  const isFromWishlist = sourceParam === "wishlist";

  const wishlistItems = useWishlist((s) => s.items);
  const wishlistEntries = useWishlist((s) => s.entries);

  // Normalize initial products
  const safeInitial = useMemo(() => {
    const list = extractProductsArray(initialProducts);
    return list.filter(
      (p) =>
        p &&
        !p.is_trashed &&
        !p.isTrashed &&
        p.isActive !== false &&
        p.is_active !== false &&
        String(p.status || "").toLowerCase() !== "draft" &&
        String(p.status || "").toLowerCase() !== "inactive"
    );
  }, [initialProducts]);

  const [products, setProducts] = useState<any[]>(safeInitial);
  const [selectedEntries, setSelectedEntries] = useState<CatalogueSelectedEntry[]>(() => {
    if (isFromWishlist && itemsParam) {
      const ids = itemsParam
        .split(",")
        .map((id) => {
          try {
            return decodeURIComponent(id).trim();
          } catch {
            return id.trim();
          }
        })
        .filter(Boolean);
      return resolveMatchedProducts(ids, safeInitial).map((p) => createEntryFromCatalogProduct(p));
    }
    return isFromWishlist ? [] : safeInitial.slice(0, 2).map((p) => createEntryFromCatalogProduct(p));
  });
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>(() => {
    const initialMap: Record<string, string> = {};
    if (!isFromWishlist) {
      safeInitial.slice(0, 2).forEach((p) => {
        const key = getCatalogProductKey(p);
        const defSize = cleanSpecValue(p?.size) || getProductAvailableSizes(p)[0] || "";
        if (key && defSize) initialMap[key] = defSize;
      });
    }
    return initialMap;
  });

  // Track client hydration & whether user explicitly modified selections
  const [clientReady, setClientReady] = useState(false);
  const hasUserModifiedSelectionRef = useRef(false);
  const appliedTransferKeyRef = useRef<string | null>(null);
  const productsRef = useRef<any[]>(safeInitial);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedColorFilter, setSelectedColorFilter] = useState("ALL");

  // Catalogue Branding Settings
  const [catalogTitle, setCatalogTitle] = useState(DEFAULT_CATALOG_TITLE);
  const [clientName, setClientName] = useState("Prestige Residential Project");
  const [catalogTheme, setCatalogTheme] = useState<"minimal" | "royal" | "dark">("minimal");
  const [coverNote, setCoverNote] = useState(DEFAULT_COVER_NOTE);
  const [productNotes, setProductNotes] = useState<Record<string, string>>({});
  const [showWatermark, setShowWatermark] = useState(true);

  // Status & Progress State
  const [isLoading, setIsLoading] = useState(safeInitial.length === 0);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [compileProgress, setCompileProgress] = useState("");
  const [activeTab, setActiveTab] = useState<"builder" | "preview">("builder");
  const [isQuickExportOpen, setIsQuickExportOpen] = useState(false);

  // Lock body scroll and close Quick Export popup on Escape
  useEffect(() => {
    if (!isQuickExportOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !compiling) {
        setIsQuickExportOpen(false);
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isQuickExportOpen, compiling]);

  // Digital Signature Canvas
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const [sigSaved, setSigSaved] = useState(false);
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const isDrawing = useRef(false);

  // Apply wishlist transfer or saved session draft cleanly on mount / route change
  useEffect(() => {
    const draft = readCatalogueDraftState();
    const transfer = readWishlistCatalogueTransfer();
    const lookupPool = [
      ...productsRef.current,
      ...((Array.isArray(transfer?.products) ? transfer.products : []).filter(
        (tp) =>
          tp &&
          !productsRef.current.some(
            (existing) => getCatalogProductKey(existing) === getCatalogProductKey(tp)
          )
      )),
    ];

    // Ensure transfer snapshots are also available in product pool before live API finishes
    if (lookupPool.length > productsRef.current.length) {
      setProducts(lookupPool);
    }

    const restoreFromDraft = (): boolean => {
      if (!draft) return false;
      if (Array.isArray(draft.selectedItems) && draft.selectedItems.length > 0) {
        const restoredEntries: CatalogueSelectedEntry[] = [];
        for (const ref of draft.selectedItems) {
          const found = findMatchedCatalogProduct(ref.productKey, lookupPool);
          if (!found) continue;
          restoredEntries.push({
            entryKey: ref.entryKey,
            product: found,
            initialSize: ref.selectedSize,
            initialColor: ref.selectedColor,
            initialImage: ref.initialImage,
            savedSpecifications: ref.savedSpecifications,
          });
        }
        if (restoredEntries.length > 0 || draft.selectedItems.length === 0) {
          setSelectedEntries(restoredEntries);
          setSelectedColors(draft.selectedColors || {});
          setSelectedSizes(draft.selectedSizes || {});
          if (draft.catalogTitle !== undefined) setCatalogTitle(draft.catalogTitle);
          if (draft.clientName !== undefined) setClientName(draft.clientName);
          if (draft.coverNote !== undefined) {
            setCoverNote(draft.coverNote === LEGACY_DEFAULT_COVER_NOTE ? DEFAULT_COVER_NOTE : draft.coverNote);
          }
          if (draft.catalogTheme) setCatalogTheme(draft.catalogTheme);
          if (draft.showWatermark !== undefined) setShowWatermark(draft.showWatermark);
          if (draft.productNotes) setProductNotes(draft.productNotes);
          hasUserModifiedSelectionRef.current = true;
          return true;
        }
      }
      if (Array.isArray(draft.selectedIds)) {
        const restored = resolveMatchedProducts(draft.selectedIds, lookupPool).map((p) =>
          createEntryFromCatalogProduct(p)
        );
        setSelectedEntries(restored);
        setSelectedColors(draft.selectedColors || {});
        setSelectedSizes(draft.selectedSizes || {});
        if (draft.catalogTitle !== undefined) setCatalogTitle(draft.catalogTitle);
        if (draft.clientName !== undefined) setClientName(draft.clientName);
        if (draft.coverNote !== undefined) {
          setCoverNote(draft.coverNote === LEGACY_DEFAULT_COVER_NOTE ? DEFAULT_COVER_NOTE : draft.coverNote);
        }
        if (draft.catalogTheme) setCatalogTheme(draft.catalogTheme);
        if (draft.showWatermark !== undefined) setShowWatermark(draft.showWatermark);
        if (draft.productNotes) setProductNotes(draft.productNotes);
        hasUserModifiedSelectionRef.current = true;
        return true;
      }
      return false;
    };

    if (isFromWishlist) {
      const transferKey = `wl:${transferParam}:${itemsParam}`;
      if (appliedTransferKeyRef.current !== transferKey) {
        appliedTransferKeyRef.current = transferKey;

        // 1. Reloading / revisiting same active wishlist transfer preserves user's edits
        if (draft && transferParam && draft.transferId === transferParam && restoreFromDraft()) {
          setClientReady(true);
          return;
        }

        // 2. Fresh wishlist -> catalogue transfer with rich variant data
        if (
          transfer &&
          (!transferParam || transfer.transferId === transferParam) &&
          Array.isArray(transfer.items) &&
          transfer.items.length > 0
        ) {
          const built = buildEntriesFromWishlistTransferItems(transfer.items, lookupPool);
          setSelectedEntries(built.entries);
          setSelectedColors(built.colors);
          setSelectedSizes(built.sizes);
          hasUserModifiedSelectionRef.current = true;
          setClientReady(true);
          return;
        }

        // 3. Fallback to persisted Zustand wishlist variant entries (works across tabs/refreshes)
        if (Array.isArray(wishlistEntries) && wishlistEntries.length > 0) {
          const built = buildEntriesFromWishlistStore(wishlistEntries, lookupPool);
          if (built.entries.length > 0) {
            setSelectedEntries(built.entries);
            setSelectedColors(built.colors);
            setSelectedSizes(built.sizes);
            hasUserModifiedSelectionRef.current = true;
            setClientReady(true);
            return;
          }
        }

        // 4. Legacy ID fallback
        const urlIds = itemsParam
          ? itemsParam
              .split(",")
              .map((s) => {
                try {
                  return decodeURIComponent(s).trim();
                } catch {
                  return s.trim();
                }
              })
              .filter(Boolean)
          : [];
        const transferIds =
          transfer &&
          (!transferParam || transfer.transferId === transferParam) &&
          Array.isArray(transfer.productIds) &&
          transfer.productIds.length > 0
            ? transfer.productIds
            : [];

        const targetIds = transferIds.length > 0 ? transferIds : urlIds.length > 0 ? urlIds : wishlistItems;
        const matched = resolveMatchedProducts(targetIds, lookupPool).map((p) =>
          createEntryFromCatalogProduct(p)
        );
        if (matched.length > 0 || targetIds.length > 0) {
          setSelectedEntries(matched);
          setSelectedColors({});
          const nextSizes: Record<string, string> = {};
          matched.forEach((e) => {
            if (e.initialSize) nextSizes[e.entryKey] = e.initialSize;
          });
          setSelectedSizes(nextSizes);
          hasUserModifiedSelectionRef.current = true;
        }
      }
      setClientReady(true);
      return;
    }

    // Standard non-wishlist navigation: restore active editing draft if present for direct session
    if (appliedTransferKeyRef.current === null) {
      appliedTransferKeyRef.current = "standard";
      if (draft && !draft.transferId) {
        restoreFromDraft();
      }
    }
    setClientReady(true);
  }, [isFromWishlist, transferParam, itemsParam, wishlistItems, wishlistEntries]);

  // If landed on /catalogue-maker?source=wishlist with no URL param, sync when Zustand hydrates
  useEffect(() => {
    if (!clientReady || !isFromWishlist || transferParam || itemsParam) return;
    if (hasUserModifiedSelectionRef.current) return;
    if (Array.isArray(wishlistEntries) && wishlistEntries.length > 0) {
      const built = buildEntriesFromWishlistStore(wishlistEntries, productsRef.current);
      if (built.entries.length > 0) {
        setSelectedEntries(built.entries);
        setSelectedColors(built.colors);
        setSelectedSizes(built.sizes);
        hasUserModifiedSelectionRef.current = true;
      }
      return;
    }
    if (wishlistItems.length > 0) {
      const matched = resolveMatchedProducts(wishlistItems, productsRef.current).map((p) =>
        createEntryFromCatalogProduct(p)
      );
      if (matched.length > 0) {
        setSelectedEntries(matched);
        hasUserModifiedSelectionRef.current = true;
      }
    }
  }, [clientReady, isFromWishlist, transferParam, itemsParam, wishlistItems, wishlistEntries]);

  // Persist current selection, size/colour picks, and configuration in sessionStorage while editing
  useEffect(() => {
    if (!clientReady) return;
    const selectedItemsRef: CatalogueDraftItemRef[] = selectedEntries.map((entry) => ({
      entryKey: entry.entryKey,
      productKey: getCatalogProductKey(entry.product),
      selectedSize: selectedSizes[entry.entryKey] ?? entry.initialSize ?? "",
      selectedColor: selectedColors[entry.entryKey] ?? entry.initialColor ?? "",
      initialImage: entry.initialImage,
      savedSpecifications: entry.savedSpecifications,
    }));
    writeCatalogueDraftState({
      transferId: isFromWishlist ? transferParam || null : null,
      selectedIds: Array.from(new Set(selectedEntries.map((e) => getCatalogProductKey(e.product)).filter(Boolean))),
      selectedItems: selectedItemsRef,
      selectedColors,
      selectedSizes,
      catalogTitle,
      clientName,
      coverNote,
      catalogTheme,
      showWatermark,
      productNotes,
    });
  }, [
    clientReady,
    isFromWishlist,
    transferParam,
    selectedEntries,
    selectedColors,
    selectedSizes,
    catalogTitle,
    clientName,
    coverNote,
    catalogTheme,
    showWatermark,
    productNotes,
  ]);

  // Client-side fetch to ensure fresh products from production API while preserving variant metadata & user selections
  useEffect(() => {
    let isSubscribed = true;

    async function loadFreshProducts() {
      try {
        const res = await fetch(`/api/v1/products?activeOnly=true&_t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const rawList = extractProductsArray(data);

        if (isSubscribed && rawList.length > 0) {
          const mergedList = rawList
            .filter(
              (p) =>
                p &&
                !p.is_trashed &&
                !p.isTrashed &&
                p.isActive !== false &&
                p.is_active !== false &&
                String(p.status || "").toLowerCase() !== "draft" &&
                String(p.status || "").toLowerCase() !== "inactive"
            )
            .map((apiProd) => {
              const ssrProd = safeInitial.find(
                (sp) => getCatalogProductKey(sp) === getCatalogProductKey(apiProd)
              );
              return mergeProductVariantMetadata(ssrProd, apiProd);
            });

          setProducts(mergedList);
          setFetchError(null);

          setSelectedEntries((prev) => {
            if (prev.length > 0) {
              return prev.map((entry) => {
                const key = getCatalogProductKey(entry.product);
                const freshMatch = mergedList.find(
                  (m) =>
                    getCatalogProductKey(m) === key ||
                    matchesCatalogProductIdentifier(m, entry.product?.slug || key)
                );
                return freshMatch
                  ? { ...entry, product: mergeProductVariantMetadata(entry.product, freshMatch) }
                  : entry;
              });
            }
            if (!isFromWishlist && !hasUserModifiedSelectionRef.current && mergedList.length > 0) {
              return mergedList.slice(0, 2).map((p) => createEntryFromCatalogProduct(p));
            }
            return prev;
          });
        }
      } catch (err: any) {
        console.warn("Notice loading fresh products in CatalogueMakerClient:", err.message);
        if (productsRef.current.length === 0) {
          setFetchError("Unable to load live products from server. Please check your connection.");
        }
      } finally {
        if (isSubscribed) setIsLoading(false);
      }
    }

    loadFreshProducts();
    return () => {
      isSubscribed = false;
    };
  }, [safeInitial, isFromWishlist]);

  // Safe array of products guaranteed at all times
  const safeProducts = useMemo(() => (Array.isArray(products) ? products : []), [products]);

  // Extract unique categories & finishes for filters
  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    safeProducts.forEach((p) => {
      const c = p.category_name || p.category;
      if (c && typeof c === "string") set.add(c.trim());
    });
    return Array.from(set).sort();
  }, [safeProducts]);

  const colorOptions = useMemo(() => {
    const colorMap = new Map<string, string>();
    safeProducts.forEach((p) => {
      getProductAvailableColors(p).forEach((rawColor) => {
        const trimmed = rawColor.trim();
        if (!trimmed) return;
        const aliasKey = normalizeColorAlias(trimmed);
        if (!colorMap.has(aliasKey)) {
          const canonicalLabel =
            aliasKey === "colourful"
              ? "Colourful"
              : aliasKey === "grey"
              ? "Grey"
              : aliasKey === "beige"
              ? "Beige"
              : trimmed;
          colorMap.set(aliasKey, canonicalLabel);
        }
      });
    });
    return Array.from(colorMap.values()).sort((a, b) => a.localeCompare(b));
  }, [safeProducts]);

  // Filtered products list
  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return safeProducts.filter((p) => {
      // Category filter
      if (selectedCategory !== "ALL") {
        const pCat = (p.category_name || p.category || p.category_id || p.categoryId || "").toLowerCase();
        if (!pCat.includes(selectedCategory.toLowerCase())) return false;
      }

      // Colour filter
      if (selectedColorFilter !== "ALL") {
        const targetColorAlias = normalizeColorAlias(selectedColorFilter);
        const matchesColor = getProductAvailableColors(p).some(
          (c) => normalizeColorAlias(c) === targetColorAlias
        );
        if (!matchesColor) {
          return false;
        }
      }

      // Search query (name, code, SKU, collection)
      if (q) {
        const name = (p.name || "").toLowerCase();
        const code = (p.code || "").toLowerCase();
        const sku = (p.sku || "").toLowerCase();
        const col = (p.collection_name || p.collection || "").toLowerCase();
        return name.includes(q) || code.includes(q) || sku.includes(q) || col.includes(q);
      }

      return true;
    });
  }, [safeProducts, searchQuery, selectedCategory, selectedColorFilter]);

  // Toggle product from the catalog pool (adds active filter variant or removes matching product entries)
  const toggleProduct = useCallback(
    (product: any) => {
      hasUserModifiedSelectionRef.current = true;
      const prodKey = getCatalogProductKey(product);
      const matchingKeys = selectedEntries
        .filter((item) => getCatalogProductKey(item.product) === prodKey)
        .map((item) => item.entryKey);

      if (matchingKeys.length > 0) {
        setSelectedEntries((prev) => prev.filter((item) => getCatalogProductKey(item.product) !== prodKey));
        setSelectedSizes((sPrev) => {
          const next = { ...sPrev };
          matchingKeys.forEach((k) => delete next[k]);
          return next;
        });
        setSelectedColors((cPrev) => {
          const next = { ...cPrev };
          matchingKeys.forEach((k) => delete next[k]);
          return next;
        });
        return;
      }

      const activeFilterColor = selectedColorFilter !== "ALL" ? selectedColorFilter : undefined;
      const nextEntry = createEntryFromCatalogProduct(product, prodKey, activeFilterColor);
      setSelectedEntries((prev) => [...prev, nextEntry]);
      setSelectedSizes((sPrev) => {
        const next = { ...sPrev };
        if (nextEntry.initialSize) next[prodKey] = nextEntry.initialSize;
        else delete next[prodKey];
        return next;
      });
      setSelectedColors((cPrev) => {
        const next = { ...cPrev };
        if (nextEntry.initialColor) next[prodKey] = nextEntry.initialColor;
        else delete next[prodKey];
        return next;
      });
    },
    [selectedEntries, selectedColorFilter]
  );

  // Remove one specific slide/variant entry cleanly
  const removeSelectedEntry = useCallback((entryKey: string) => {
    hasUserModifiedSelectionRef.current = true;
    setSelectedEntries((prev) => prev.filter((item) => item.entryKey !== entryKey));
    setSelectedSizes((sPrev) => {
      if (sPrev[entryKey] === undefined) return sPrev;
      const next = { ...sPrev };
      delete next[entryKey];
      return next;
    });
    setSelectedColors((cPrev) => {
      if (cPrev[entryKey] === undefined) return cPrev;
      const next = { ...cPrev };
      delete next[entryKey];
      return next;
    });
  }, []);

  // Select colour variant independently for a specific entry
  const handleSelectProductColor = useCallback((entryKey: string, color: string) => {
    if (!entryKey) return;
    hasUserModifiedSelectionRef.current = true;
    setSelectedColors((prev) => ({
      ...prev,
      [entryKey]: color,
    }));
  }, []);

  // Select size variant independently for a specific entry
  const handleSelectProductSize = useCallback((entryKey: string, size: string) => {
    if (!entryKey) return;
    hasUserModifiedSelectionRef.current = true;
    setSelectedSizes((prev) => ({
      ...prev,
      [entryKey]: size,
    }));
  }, []);

  // Select all visible filtered products
  const handleSelectAllVisible = useCallback(() => {
    hasUserModifiedSelectionRef.current = true;
    const currentProductKeys = new Set(selectedEntries.map((item) => getCatalogProductKey(item.product)));
    const activeFilterColor = selectedColorFilter !== "ALL" ? selectedColorFilter : undefined;
    const newEntries = filteredProducts
      .filter((p) => !currentProductKeys.has(getCatalogProductKey(p)))
      .map((p) => createEntryFromCatalogProduct(p, undefined, activeFilterColor));

    if (newEntries.length === 0) return;

    setSelectedEntries((prev) => [...prev, ...newEntries]);
    setSelectedSizes((sPrev) => {
      const next = { ...sPrev };
      newEntries.forEach((e) => {
        if (e.initialSize) next[e.entryKey] = e.initialSize;
      });
      return next;
    });
    setSelectedColors((cPrev) => {
      const next = { ...cPrev };
      newEntries.forEach((e) => {
        if (e.initialColor) next[e.entryKey] = e.initialColor;
      });
      return next;
    });
  }, [filteredProducts, selectedEntries, selectedColorFilter]);

  // Clear all selections
  const handleClearAll = useCallback(() => {
    hasUserModifiedSelectionRef.current = true;
    setSelectedEntries([]);
    setSelectedColors({});
    setSelectedSizes({});
  }, []);

  // Move product up / down in order
  const moveProduct = useCallback(
    (index: number, direction: "up" | "down") => {
      hasUserModifiedSelectionRef.current = true;
      const newItems = [...selectedEntries];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= newItems.length) return;
      const temp = newItems[index];
      newItems[index] = newItems[targetIndex];
      newItems[targetIndex] = temp;
      setSelectedEntries(newItems);
    },
    [selectedEntries]
  );

  // Resolve active image, colour, and size cleanly for an entry
  const getEntryVariantState = useCallback(
    (entry: CatalogueSelectedEntry) => {
      const p = entry.product;
      const entryKey = entry.entryKey;
      const activeColor =
        selectedColors[entryKey] !== undefined
          ? selectedColors[entryKey]
          : cleanSpecValue(entry.initialColor || p?.color);
      const availSizes = getProductAvailableSizes(p);
      const activeSize =
        selectedSizes[entryKey] !== undefined
          ? selectedSizes[entryKey]
          : cleanSpecValue(entry.initialSize || p?.size || availSizes[0]);

      const matchesInitialCombo =
        Boolean(entry.initialImage) &&
        normalizeColorValueForCompare(activeColor) === normalizeColorValueForCompare(entry.initialColor) &&
        normalizeSizeValueForCompare(activeSize) === normalizeSizeValueForCompare(entry.initialSize);

      const resolvedByVariant = resolveProductCatalogImage(p, activeColor, activeSize);
      const imgSrc =
        matchesInitialCombo && entry.initialImage
          ? entry.initialImage
          : resolvedByVariant || getProductDefaultImage(p);

      return { activeColor, activeSize, imgSrc, availSizes };
    },
    [selectedColors, selectedSizes]
  );

  // Shared helper to render size & colour variant controls independently for each entry
  const renderProductVariantControls = useCallback(
    (entry: CatalogueSelectedEntry, compact = false) => {
      const p = entry.product;
      const entryKey = entry.entryKey;
      const { activeColor, activeSize, availSizes: baseSizes } = getEntryVariantState(entry);

      const availSizes = [...baseSizes];
      if (activeSize && !availSizes.some((s) => normalizeSizeValueForCompare(s) === normalizeSizeValueForCompare(activeSize))) {
        availSizes.unshift(activeSize);
      }

      const baseColors = getProductAvailableColors(p);
      const availColors = [...baseColors];
      if (activeColor && !availColors.some((c) => normalizeColorValueForCompare(c) === normalizeColorValueForCompare(activeColor))) {
        availColors.unshift(activeColor);
      }

      return (
        <div className="space-y-2.5">
          {/* Size Selection / Display */}
          {(availSizes.length > 0 || activeSize) && (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#333333]/80">
                  {availSizes.length > 1 ? "Select Size:" : "Selected Size:"}
                </span>
                <span className="text-[10px] font-semibold text-[#101B38]">
                  {activeSize || availSizes[0]}
                </span>
              </div>
              {availSizes.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {availSizes.map((size) => {
                    const isSizeActive =
                      normalizeSizeValueForCompare(activeSize) === normalizeSizeValueForCompare(size);
                    return (
                      <button
                        type="button"
                        key={size}
                        onClick={() => handleSelectProductSize(entryKey, size)}
                        className={`${compact ? "px-2 py-1 text-[10px]" : "px-2.5 py-1 text-[10px]"} rounded-[2px] border font-medium transition-colors cursor-pointer ${
                          isSizeActive
                            ? "bg-[#101B38] text-[#FCFBF8] border-[#101B38]"
                            : "bg-white text-[#333333] border-[#DED9D0] hover:border-[#101B38]"
                        }`}
                        aria-pressed={isSizeActive}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Colour Variant Selection */}
          {availColors.length === 0 ? (
            <p className="text-[10px] text-[#666666] italic">
              Using default product image (no colour variants available)
            </p>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#333333]/80">
                  Select Colour:
                </span>
                <span className="text-[10px] font-semibold text-[#C95745]">
                  {activeColor || "Default Image"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectProductColor(entryKey, "")}
                  className={`${compact ? "px-2 py-1 text-[10px]" : "px-2.5 py-1 text-[10px]"} rounded-[2px] border font-medium transition-colors cursor-pointer ${
                    !activeColor
                      ? "bg-[#101B38] text-[#FCFBF8] border-[#101B38]"
                      : "bg-[#FCFBF8] text-[#333333] border-[#DED9D0] hover:border-[#101B38]"
                  }`}
                  title="Use default product image"
                >
                  Default
                </button>

                {availColors.map((color) => {
                  const isColorActive = normalizeColorValueForCompare(activeColor) === normalizeColorValueForCompare(color);
                  const swatchHex = getProductColorHex(p, color);

                  return (
                    <button
                      type="button"
                      key={color}
                      onClick={() => handleSelectProductColor(entryKey, color)}
                      className={`${compact ? "px-2 py-1 text-[10px]" : "px-2.5 py-1 text-[10px]"} rounded-[2px] border font-medium transition-colors cursor-pointer inline-flex items-center space-x-1.5 ${
                        isColorActive
                          ? "bg-[#101B38] text-[#FCFBF8] border-[#101B38] ring-1 ring-[#101B38]/30"
                          : "bg-white text-[#333333] border-[#DED9D0] hover:border-[#101B38]"
                      }`}
                      title={`Select ${color} colour variant`}
                      aria-pressed={isColorActive}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: swatchHex }}
                      />
                      <span>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    },
    [getEntryVariantState, handleSelectProductColor, handleSelectProductSize]
  );

  // Digital Signature Canvas Helpers
  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX = 0;
    let clientY = 0;
    if ("touches" in e) {
      clientX = e.touches[0]?.clientX || 0;
      clientY = e.touches[0]?.clientY || 0;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    isDrawing.current = true;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.strokeStyle = "#101B38";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.stroke();
  };

  const endDrawing = () => {
    isDrawing.current = false;
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSigSaved(false);
    setSigDataUrl(null);
  };

  const saveSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    setSigDataUrl(canvas.toDataURL("image/png"));
    setSigSaved(true);
  };

  // Compile Canvas Slides to High-Resolution A4 PDF
  const handleCompilePdf = async () => {
    if (selectedEntries.length === 0) {
      alert("Please select at least one product before exporting the catalogue.");
      return;
    }

    setCompiling(true);
    setCompileProgress("Initializing PDF engine...");

    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);

      const pages = Array.from(document.querySelectorAll(".catalog-page-slide")) as HTMLElement[];
      const totalPages = pages.length;
      if (totalPages === 0) {
        throw new Error("No catalogue pages available to compile.");
      }

      setCompileProgress("Preparing fonts & product images...");
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready.catch(() => {});
      }

      // Load fallback placeholder once so individual broken images never fail the entire export
      let fallbackImage: PdfLoadedImage;
      try {
        fallbackImage = await fetchImageAsDataUrl(FALLBACK_PRODUCT_IMAGE, 10000);
        fallbackImage.isFallback = true;
      } catch {
        fallbackImage = createUnavailablePlaceholderImage();
      }

      // Collect all unique image URLs used inside the lookbook slides
      const uniqueSrcSet = new Set<string>();
      pages.forEach((slide) => {
        slide.querySelectorAll("img").forEach((img) => {
          const src = img.getAttribute("src") || img.src || "";
          if (src.trim()) uniqueSrcSet.add(src.trim());
        });
      });

      const uniqueSrcs = Array.from(uniqueSrcSet);
      const preloadedImages = new Map<string, PdfLoadedImage>();
      let loadedCount = 0;

      // Preload & rasterize images in small concurrent batches so all assets are decoded before capture
      const BATCH_SIZE = 4;
      for (let start = 0; start < uniqueSrcs.length; start += BATCH_SIZE) {
        const batch = uniqueSrcs.slice(start, start + BATCH_SIZE);
        await Promise.all(
          batch.map(async (rawSrc) => {
            try {
              const loaded = await fetchImageAsDataUrl(rawSrc, 15000);
              preloadedImages.set(rawSrc, loaded);
              const normalized = normalizeImageUrl(rawSrc);
              if (normalized) preloadedImages.set(normalized, loaded);
            } catch (imgErr) {
              console.warn(`Catalogue PDF image load fallback for "${rawSrc}":`, imgErr);
              preloadedImages.set(rawSrc, fallbackImage);
              const normalized = normalizeImageUrl(rawSrc);
              if (normalized) preloadedImages.set(normalized, fallbackImage);
            } finally {
              loadedCount++;
              setCompileProgress(`Loading product images (${loadedCount}/${uniqueSrcs.length})...`);
            }
          })
        );
      }

      const croppedCoverCache = new Map<string, string>();
      const doc = new jsPDF({
        orientation: "p",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      for (let i = 0; i < totalPages; i++) {
        setCompileProgress(`Rendering high-resolution page ${i + 1} of ${totalPages}...`);
        const page = pages[i];
        let capturedLinks: PdfLinkRect[] = [];

        const canvas = await html2canvas(page, {
          scale: 2, // 300 DPI high resolution
          useCORS: true,
          allowTaint: false,
          logging: false,
          imageTimeout: 15000,
          windowWidth: Math.max(window.innerWidth, 1440),
          scrollX: 0,
          scrollY: 0,
          onclone: async (clonedDoc, clonedSlide) => {
            const clonedWin = clonedDoc.defaultView;
            if (!clonedWin || !clonedSlide || !("style" in clonedSlide)) return;

            // Ensure slide and hidden ancestors (e.g. mobile preview tab) are visible for capture
            let ancestor: HTMLElement | null = clonedSlide;
            while (ancestor && ancestor !== clonedDoc.body) {
              const disp = clonedWin.getComputedStyle(ancestor).display;
              if (disp === "none" || ancestor.classList.contains("hidden")) {
                const useFlex = ancestor.className.includes("flex");
                ancestor.style.setProperty("display", useFlex ? "flex" : "block", "important");
              }
              ancestor = ancestor.parentElement;
            }

            // Lock standard A4 slide dimensions in the clone so exports match desktop lookbook layout
            clonedSlide.style.setProperty("width", "794px", "important");
            clonedSlide.style.setProperty("min-width", "794px", "important");
            clonedSlide.style.setProperty("max-width", "794px", "important");
            clonedSlide.style.setProperty("min-height", "1123px", "important");
            clonedSlide.style.setProperty("flex-shrink", "0", "important");
            clonedSlide.style.setProperty("margin", "0", "important");

            // Convert modern Tailwind v4 color functions (oklch/oklab/color-mix) to rgb()/rgba()
            sanitizeClonedSlideColors(clonedDoc, clonedSlide);

            // Prevent html2canvas from vertically clipping descenders on single-line .truncate elements
            clonedSlide.querySelectorAll("*").forEach((node) => {
              if (!("style" in node)) return;
              const el = node as HTMLElement;
              const cs = clonedWin.getComputedStyle(el);
              if (cs.overflow === "hidden" && cs.whiteSpace === "nowrap") {
                el.style.setProperty("padding-bottom", "4px", "important");
                el.style.setProperty("margin-bottom", "-4px", "important");
              }
            });

            // Swap every slide image to its preloaded CORS-safe data URL and preserve object-cover/object-contain framing
            const clonedImgs = Array.from(clonedSlide.querySelectorAll("img"));
            await Promise.all(
              clonedImgs.map(async (clonedImg) => {
                const attrSrc = (clonedImg.getAttribute("src") || clonedImg.src || "").trim();
                const normSrc = normalizeImageUrl(attrSrc) || attrSrc;
                const loaded = preloadedImages.get(attrSrc) || preloadedImages.get(normSrc) || fallbackImage;

                let finalDataUrl = loaded.dataUrl;
                const fit = clonedWin.getComputedStyle(clonedImg).objectFit;
                const rect = clonedImg.getBoundingClientRect();
                if (fit === "cover" && rect.width > 0 && rect.height > 0) {
                  const cacheKey = `${fit}|${attrSrc}|${Math.round(rect.width)}x${Math.round(rect.height)}`;
                  let cropped = croppedCoverCache.get(cacheKey);
                  if (!cropped) {
                    cropped = await cropCoverImageDataUrl(loaded, rect.width, rect.height);
                    croppedCoverCache.set(cacheKey, cropped);
                  }
                  finalDataUrl = cropped;
                } else if (fit === "contain" && rect.width > 0 && rect.height > 0) {
                  const cacheKey = `${fit}|${attrSrc}|${Math.round(rect.width)}x${Math.round(rect.height)}`;
                  let contained = croppedCoverCache.get(cacheKey);
                  if (!contained) {
                    contained = await containImageDataUrl(loaded, rect.width, rect.height);
                    croppedCoverCache.set(cacheKey, contained);
                  }
                  finalDataUrl = contained;
                }

                clonedImg.removeAttribute("crossOrigin");
                clonedImg.removeAttribute("crossorigin");
                clonedImg.loading = "eager";

                if (clonedImg.src !== finalDataUrl) {
                  await new Promise<void>((res) => {
                    let doneCalled = false;
                    const done = () => {
                      if (doneCalled) return;
                      doneCalled = true;
                      res();
                    };
                    clonedImg.addEventListener("load", done, { once: true });
                    clonedImg.addEventListener("error", done, { once: true });
                    clonedImg.src = finalDataUrl;
                    if (clonedImg.complete && clonedImg.naturalWidth > 0) {
                      done();
                    } else {
                      window.setTimeout(done, 3000);
                    }
                  });
                }

                if (typeof clonedImg.decode === "function") {
                  await clonedImg.decode().catch(() => {});
                }
              })
            );

            // Capture normalized clickable link hitboxes inside the locked 794px A4 clone
            const slideRect = clonedSlide.getBoundingClientRect();
            if (slideRect.width > 0 && slideRect.height > 0) {
              const linkEls = Array.from(clonedSlide.querySelectorAll("a[href]")) as HTMLAnchorElement[];
              capturedLinks = linkEls
                .map((el) => {
                  const href = (el.getAttribute("href") || "").trim();
                  if (!href || href.startsWith("#")) return null;
                  const resolvedUrl =
                    /^https?:\/\//i.test(href) || /^mailto:/i.test(href) || /^tel:/i.test(href)
                      ? href
                      : new URL(href, window.location.origin).href;
                  const r = el.getBoundingClientRect();
                  if (r.width <= 0 || r.height <= 0) return null;
                  return {
                    url: resolvedUrl,
                    relX: Math.max(0, (r.left - slideRect.left) / slideRect.width),
                    relY: Math.max(0, (r.top - slideRect.top) / slideRect.height),
                    relW: Math.min(1, r.width / slideRect.width),
                    relH: Math.min(1, r.height / slideRect.height),
                  };
                })
                .filter((x): x is PdfLinkRect => x !== null);
            }
          },
        });

        if (!canvas.width || !canvas.height) {
          throw new Error(`Slide ${i + 1} rendered with empty dimensions.`);
        }

        const imgData = canvas.toDataURL("image/jpeg", 0.95);
        const pageWidth = 210; // A4 mm
        const pageHeight = 297; // A4 mm
        const a4Ratio = pageWidth / pageHeight;
        const canvasRatio = canvas.width / canvas.height;

        let imgX = 0;
        let imgY = 0;
        let imgW = pageWidth;
        let imgH = pageHeight;

        if (i > 0) doc.addPage("a4", "p");
        if (Math.abs(canvasRatio - a4Ratio) <= 0.02) {
          doc.addImage(imgData, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
        } else if (canvasRatio < a4Ratio) {
          imgW = pageHeight * canvasRatio;
          imgX = (pageWidth - imgW) / 2;
          doc.addImage(imgData, "JPEG", imgX, 0, imgW, pageHeight, undefined, "FAST");
        } else {
          imgH = pageWidth / canvasRatio;
          doc.addImage(imgData, "JPEG", 0, 0, pageWidth, imgH, undefined, "FAST");
        }

        for (const lnk of capturedLinks) {
          doc.link(
            imgX + lnk.relX * imgW,
            imgY + lnk.relY * imgH,
            lnk.relW * imgW,
            lnk.relH * imgH,
            { url: lnk.url }
          );
        }
      }

      setCompileProgress("Finalizing & saving catalogue PDF...");
      const sanitizedName = (clientName || "Presentation").replace(/[^a-zA-Z0-9_-]/g, "_");
      doc.save(`Timex-Ceramic-Catalogue-${sanitizedName}.pdf`);
    } catch (err: any) {
      console.error("PDF Compilation Failed:", err);
      alert("Unable to compile PDF lookbook. Please ensure all product images have loaded properly.");
    } finally {
      setCompiling(false);
      setCompileProgress("");
    }
  };

  // Theme styling configurations
  const themeClasses = {
    minimal: {
      slideBg: "bg-[#FFFFFF] text-[#333333]",
      headerBorder: "border-[#E5E5E5]",
      accentText: "text-[#C95745]",
      headingText: "text-[#101B38]",
      subText: "text-[#666666]",
      specRow: "border-[#F0EDE6] text-[#333333]",
      specLabel: "text-[#101B38]",
      cardBg: "bg-[#F7F5F0]",
    },
    royal: {
      slideBg: "bg-[#FCFBF8] text-[#333333]",
      headerBorder: "border-[#DED9D0]",
      accentText: "text-[#C95745]",
      headingText: "text-[#101B38]",
      subText: "text-[#555555]",
      specRow: "border-[#EDEAE4] text-[#333333]",
      specLabel: "text-[#101B38]",
      cardBg: "bg-[#FAF8F3]",
    },
    dark: {
      slideBg: "bg-[#101B38] text-[#FCFBF8]",
      headerBorder: "border-white/15",
      accentText: "text-[#C95745]",
      headingText: "text-[#FCFBF8]",
      subText: "text-white/70",
      specRow: "border-white/10 text-white/90",
      specLabel: "text-white",
      cardBg: "bg-[#162345]",
    },
  }[catalogTheme];

  return (
    <div className="bg-[#F7F5F0] min-h-screen pt-10 pb-24 md:pt-16 md:pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8 border-b border-[#EDEAE4] pb-6">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold tracking-widest text-[#C95745] uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Architectural Lookbook Studio</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#101B38] mt-1 tracking-tight">
              Catalogue Maker
            </h1>
            <p className="text-xs sm:text-sm text-[#333333]/70 font-light mt-1 max-w-2xl">
              Curate, arrange, and export customized PDF presentation catalogues with high-resolution imagery, official specifications, and client authorization.
            </p>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            {/* View Switcher on Mobile/Tablet */}
            <div className="flex lg:hidden bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab("builder")}
                className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors ${
                  activeTab === "builder" ? "bg-[#101B38] text-white" : "text-[#333333]"
                }`}
              >
                Products &amp; Settings
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors ${
                  activeTab === "preview" ? "bg-[#101B38] text-white" : "text-[#333333]"
                }`}
              >
                PDF Preview ({selectedEntries.length + 3} Pages)
              </button>
            </div>

            <button
              type="button"
              onClick={handleCompilePdf}
              disabled={compiling || selectedEntries.length === 0}
              className="bg-[#101B38] text-[#FCFBF8] hover:bg-[#C95745] disabled:opacity-50 disabled:cursor-not-allowed px-5 sm:px-6 py-3 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center space-x-2 shadow-xs ml-auto md:ml-0"
              title={selectedEntries.length === 0 ? "Select at least 1 product to export" : "Export high-resolution PDF"}
            >
              <Download className="w-4 h-4" />
              <span>{compiling ? (compileProgress || "Generating...") : `Export PDF (${selectedEntries.length + 3} Pages)`}</span>
            </button>
          </div>
        </div>

        {/* Global Error Banner */}
        {fetchError && (
          <div className="mb-6 p-4 rounded-[2px] bg-red-50 border border-red-200 text-red-800 flex items-center space-x-3 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* Progress Modal Overlay during PDF export */}
        {compiling && (
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#FCFBF8] rounded-[2px] p-6 max-w-sm w-full border border-[#EDEAE4] text-center space-y-4 shadow-2xl animate-fade-in">
              <div className="w-12 h-12 border-3 border-[#C95745] border-t-transparent rounded-full animate-spin mx-auto" />
              <div>
                <h3 className="font-serif text-lg font-bold text-[#101B38]">Building PDF Catalogue</h3>
                <p className="text-xs text-[#333333]/80 mt-1 font-sans">{compileProgress}</p>
              </div>
              <span className="text-[10px] text-[#666666] block">Please keep this browser tab open</span>
            </div>
          </div>
        )}

        {/* Main Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================= */}
          {/* LEFT COLUMN: Controls, Product Pool, and Selected Queue   */}
          {/* ========================================================= */}
          <div className={`lg:col-span-5 space-y-6 ${activeTab === "preview" ? "hidden lg:block" : "block"}`}>

            {/* 1. Selected Products, Colour Variants & Order */}
            <div className="bg-[#FCFBF8] rounded-[2px] p-5 border border-[#EDEAE4] shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-[#EDEAE4] pb-3">
                <div className="flex items-center space-x-2">
                  <ListOrdered className="w-4 h-4 text-[#C95745]" />
                  <h3 className="font-serif text-sm font-bold text-[#101B38] uppercase tracking-wider">
                    Selected Products &amp; Variants ({selectedEntries.length})
                  </h3>
                </div>
                {isFromWishlist && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C95745] bg-[#C95745]/10 px-2 py-0.5 rounded-[2px]">
                    From Wishlist
                  </span>
                )}
              </div>

              {selectedEntries.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#777777]">
                  No products selected. Click any tile in the catalogue pool below to add it.
                </div>
              ) : (
                <div className="max-h-[480px] overflow-y-auto pr-1 space-y-3">
                  {selectedEntries.map((entry, idx) => {
                    const p = entry.product;
                    const entryKey = entry.entryKey;
                    const { activeColor, activeSize, imgSrc } = getEntryVariantState(entry);
                    const collectionName = resolveProductCollection(p).name;

                    return (
                      <div
                        key={entryKey}
                        className="p-3 rounded-[2px] bg-white border border-[#EDEAE4] text-xs hover:border-[#101B38]/40 transition-colors space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-3 min-w-0">
                            <span className="text-[10px] font-mono text-[#999999] w-4 text-center shrink-0">
                              {idx + 1}
                            </span>
                            <div className="w-11 h-11 rounded-[2px] border border-[#EDEAE4] shrink-0 bg-[#F7F5F0] flex items-center justify-center p-0.5 overflow-hidden">
                              <img
                                src={imgSrc}
                                alt={activeColor ? `${p.name} - ${activeColor}` : p.name}
                                crossOrigin="anonymous"
                                className="w-full h-full object-contain object-center"
                              />
                            </div>
                            <div className="min-w-0">
                              <span className="text-[9px] font-semibold uppercase tracking-widest text-[#C95745] block truncate">
                                {collectionName}
                              </span>
                              <span className="font-serif font-bold text-sm text-[#101B38] block truncate">
                                {p.name}
                              </span>
                              {(activeSize || activeColor) && (
                                <span className="text-[10px] text-[#555555] block truncate">
                                  {[activeSize, activeColor].filter(Boolean).join(" • ")}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Controls */}
                          <div className="flex items-center space-x-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveProduct(idx, "up")}
                              disabled={idx === 0}
                              className="p-1 text-[#666666] hover:text-[#101B38] disabled:opacity-20 cursor-pointer"
                              title="Move slide up"
                            >
                              <MoveUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveProduct(idx, "down")}
                              disabled={idx === selectedEntries.length - 1}
                              className="p-1 text-[#666666] hover:text-[#101B38] disabled:opacity-20 cursor-pointer"
                              title="Move slide down"
                            >
                              <MoveDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSelectedEntry(entryKey)}
                              className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                              title="Remove from catalogue"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="border-t border-[#F0EDE6] pt-2">
                          {renderProductVariantControls(entry, false)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedEntries.length > 0 && (
                <div className="pt-2 border-t border-[#EDEAE4] flex lg:hidden items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("preview")}
                    className="text-[11px] font-semibold uppercase tracking-wider text-[#101B38] hover:text-[#C95745] underline cursor-pointer"
                  >
                    View Live Preview
                  </button>
                </div>
              )}
            </div>

            {/* 2. Catalogue Branding & Client Details */}
            <div className="bg-[#FCFBF8] rounded-[2px] p-5 border border-[#EDEAE4] shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#EDEAE4] pb-3">
                <div className="flex items-center space-x-2">
                  <Palette className="w-4 h-4 text-[#C95745]" />
                  <h3 className="font-serif text-sm font-bold text-[#101B38] uppercase tracking-wider">
                    Catalogue Configuration
                  </h3>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C95745]">
                  {selectedEntries.length} Selected
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[#101B38] font-semibold block mb-1">Catalogue Title</label>
                  <input
                    type="text"
                    value={catalogTitle}
                    onChange={(e) => setCatalogTitle(e.target.value)}
                    placeholder="e.g. Luxury Porcelain Lookbook"
                    className="w-full bg-white border border-[#DED9D0] rounded-[2px] px-3 py-2 outline-none focus:border-[#101B38] text-[#101B38]"
                  />
                </div>

                <div>
                  <label className="text-[#101B38] font-semibold block mb-1">Client / Project Reference</label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Oberoi Penthouse / Villa Project"
                    className="w-full bg-white border border-[#DED9D0] rounded-[2px] px-3 py-2 outline-none focus:border-[#101B38] text-[#101B38]"
                  />
                </div>

                <div>
                  <label className="text-[#101B38] font-semibold block mb-1">Cover Summary Note</label>
                  <textarea
                    rows={2}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="Add project brief or introduction..."
                    className="w-full bg-white border border-[#DED9D0] rounded-[2px] px-3 py-2 outline-none focus:border-[#101B38] text-[#101B38] resize-none leading-relaxed"
                  />
                </div>
              </div>
            </div>

            {/* 3. Product Search & Selection Pool */}
            <div className="bg-[#FCFBF8] rounded-[2px] p-5 border border-[#EDEAE4] shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#EDEAE4] pb-3">
                <div className="flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-[#C95745]" />
                  <h3 className="font-serif text-sm font-bold text-[#101B38] uppercase tracking-wider">
                    Select Products ({filteredProducts.length} of {safeProducts.length})
                  </h3>
                </div>

                {/* Bulk Controls */}
                <div className="flex items-center space-x-2 text-xs">
                  <button
                    type="button"
                    onClick={handleSelectAllVisible}
                    disabled={filteredProducts.length === 0}
                    className="text-[11px] font-semibold text-[#101B38] hover:text-[#C95745] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    Select All
                  </button>
                  <span className="text-[#DED9D0]">|</span>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    disabled={selectedEntries.length === 0}
                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Search & Filters */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by product name or collection..."
                    className="w-full pl-8 pr-3 py-2 bg-white border border-[#DED9D0] rounded-[2px] text-xs outline-none focus:border-[#101B38] text-[#101B38]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="bg-white border border-[#DED9D0] rounded-[2px] px-2 py-1.5 text-[11px] outline-none text-[#333333]"
                  >
                    <option value="ALL">All Categories</option>
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by colour"
                    value={selectedColorFilter}
                    onChange={(e) => setSelectedColorFilter(e.target.value)}
                    className="bg-white border border-[#DED9D0] rounded-[2px] px-2 py-1.5 text-[11px] outline-none text-[#333333]"
                  >
                    <option value="ALL">All Colours</option>
                    {colorOptions.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Product Grid Pool */}
              <div className="max-h-[380px] overflow-y-auto pr-1 space-y-2">
                {isLoading ? (
                  <div className="py-12 text-center text-xs text-[#666666]">Loading tile catalogue...</div>
                ) : filteredProducts.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#666666]">
                    No matching products found. Try adjusting your search query or filters.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5">
                    {filteredProducts.map((p) => {
                      const prodKey = getCatalogProductKey(p);
                      const matchingEntry = selectedEntries.find(
                        (item) => getCatalogProductKey(item.product) === prodKey
                      );
                      const isSelected = Boolean(matchingEntry);
                      const imgSrc =
                        selectedColorFilter !== "ALL"
                          ? resolveProductColorFilterVariant(p, selectedColorFilter).image
                          : matchingEntry
                          ? getEntryVariantState(matchingEntry).imgSrc
                          : resolveProductCatalogImage(p);

                      return (
                        <div
                          key={prodKey}
                          onClick={() => toggleProduct(p)}
                          className={`group relative p-2.5 rounded-[2px] border text-left cursor-pointer transition-all duration-150 flex flex-col justify-between ${
                            isSelected
                              ? "bg-white border-[#C95745] shadow-xs ring-1 ring-[#C95745]"
                              : "bg-white border-[#EDEAE4] hover:border-[#101B38]"
                          }`}
                        >
                          <div>
                            <div className="relative w-full aspect-square bg-[#F7F5F0] rounded-[2px] overflow-hidden mb-2 flex items-center justify-center p-2">
                              <img
                                src={imgSrc}
                                alt={p.name}
                                crossOrigin="anonymous"
                                className="w-full h-full object-contain object-center"
                              />
                              <div
                                className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                  isSelected ? "bg-[#C95745] text-white" : "bg-black/40 text-white"
                                }`}
                              >
                                {isSelected ? <Check className="w-3 h-3 stroke-3" /> : <Plus className="w-3 h-3" />}
                              </div>
                            </div>

                            <span className="text-[11px] font-serif font-bold text-[#101B38] block truncate leading-tight">
                              {p.name}
                            </span>
                          </div>

                          <div className="mt-2 pt-1.5 border-t border-[#F0EDE6] flex items-center justify-between text-[9px] text-[#777777]">
                            <span className="truncate">{p.size || "Standard"}</span>
                            <span className="font-medium text-[#C95745] uppercase">{p.finish ? p.finish.split(",")[0] : ""}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* RIGHT COLUMN: Live Interactive A4 Lookbook Preview Canvas */}
          {/* ========================================================= */}
          <div className={`lg:col-span-7 space-y-8 flex flex-col items-center ${activeTab === "builder" ? "hidden lg:flex" : "flex"}`}>
            
            {/* Top Bar Preview Status */}
            <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] p-3 text-xs">
              <div className="flex items-center space-x-2">
                <Eye className="w-4 h-4 text-[#C95745]" />
                <span className="font-serif font-bold text-[#101B38] uppercase tracking-wider">
                  Live A4 Lookbook Sheets ({selectedEntries.length + 3} Total Pages)
                </span>
              </div>
              <span className="text-[10px] text-[#666666] ml-auto">Standard 210mm × 297mm PDF</span>
            </div>

            {/* -------------------------------------------------------- */}
            {/* SHEET 1: COVER PAGE                                      */}
            {/* -------------------------------------------------------- */}
            <div
              className={`catalog-page-slide w-full max-w-[794px] min-h-[1123px] rounded-[2px] border shadow-md p-10 sm:p-16 md:p-20 flex flex-col justify-between relative overflow-hidden select-none transition-colors ${
                themeClasses.slideBg
              } ${themeClasses.headerBorder}`}
            >
              {/* Header Bar */}
              <div className={`flex justify-between items-center border-b pb-6 ${themeClasses.headerBorder}`}>
                <div className="flex items-center space-x-3">
                  <img
                    src="/timex-logo.png"
                    alt="Timex Ceramic"
                    crossOrigin="anonymous"
                    className="h-10 w-auto object-contain"
                  />
                  <div>
                    <span className="font-serif text-lg font-bold tracking-wider uppercase block leading-none">
                      TIMEX CERAMIC
                    </span>
                    <span className="text-[9px] tracking-[0.25em] text-[#C95745] uppercase font-sans font-semibold">
                      Architectural Surfaces
                    </span>
                  </div>
                </div>

                <span className="text-[9px] tracking-[0.25em] uppercase font-semibold text-[#C95745] font-sans">
                  Private Lookbook
                </span>
              </div>

              {/* Title Block */}
              <div className="my-auto space-y-6">
                <span className="text-xs font-semibold tracking-[0.25em] text-[#C95745] uppercase block font-sans">
                  Exclusive Surface Presentation
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight">
                  {catalogTitle || DEFAULT_CATALOG_TITLE}
                </h2>
                <div className="w-20 h-1 bg-[#C95745]" />
                <p className={`text-sm sm:text-base font-light leading-relaxed max-w-xl ${themeClasses.subText}`}>
                  {coverNote || DEFAULT_COVER_NOTE}
                </p>
              </div>

              {/* Cover Footer Details */}
              <div className={`border-t pt-8 flex justify-between items-end text-xs font-light ${themeClasses.headerBorder}`}>
                <div>
                  <p className={`font-semibold uppercase tracking-wider text-[10px] ${themeClasses.accentText}`}>Prepared Exclusively For</p>
                  <p className="mt-1 font-serif text-base sm:text-lg font-bold">{clientName || "Valued Client"}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px]">{new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
                  <p className="mt-1 text-[11px] font-semibold tracking-wider">Timex Ceramic Studio, Mumbai</p>
                </div>
              </div>
            </div>

            {/* -------------------------------------------------------- */}
            {/* SHEET 2: TABLE OF CONTENTS INDEX                         */}
            {/* -------------------------------------------------------- */}
            <div
              className={`catalog-page-slide w-full max-w-[794px] min-h-[1123px] rounded-[2px] border shadow-md p-10 sm:p-16 md:p-20 flex flex-col justify-between relative overflow-hidden select-none transition-colors ${
                themeClasses.slideBg
              } ${themeClasses.headerBorder}`}
            >
              <div className={`flex justify-between items-center border-b pb-6 ${themeClasses.headerBorder}`}>
                <div className="flex items-center space-x-2">
                  <img src="/timex-logo.png" alt="Timex Logo" crossOrigin="anonymous" className="h-7 w-auto object-contain" />
                  <span className="font-serif text-sm font-bold tracking-wider uppercase">TIMEX CERAMIC</span>
                </div>
                <span className="text-[9px] tracking-[0.2em] uppercase font-semibold text-[#C95745]">Index</span>
              </div>

              <div className="my-auto space-y-8">
                <div>
                  <span className="text-[10px] font-semibold tracking-[0.2em] text-[#C95745] uppercase block font-sans">
                    Catalogue Structure
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold mt-1">Table of Contents</h3>
                </div>

                <div className="space-y-3 text-xs sm:text-sm font-light max-w-xl">
                  <div className={`flex justify-between border-b pb-2 ${themeClasses.specRow}`}>
                    <span className="font-semibold">1. Title &amp; Presentation Overview</span>
                    <span className="font-mono text-xs">Page 1</span>
                  </div>
                  <div className={`flex justify-between border-b pb-2 ${themeClasses.specRow}`}>
                    <span className="font-semibold">2. Table of Contents &amp; Index</span>
                    <span className="font-mono text-xs">Page 2</span>
                  </div>
                  {selectedEntries.map((entry, index) => {
                    const p = entry.product;
                    const entryKey = entry.entryKey;
                    const { activeColor, activeSize } = getEntryVariantState(entry);
                    const variantMeta = [activeSize, activeColor].filter(Boolean).join(" • ");
                    return (
                      <div key={entryKey} className={`flex justify-between border-b pb-2 ${themeClasses.specRow}`}>
                        <span className="font-semibold truncate mr-4">
                          {index + 3}. {p.name}
                          {variantMeta ? ` — ${variantMeta}` : ""}
                        </span>
                        <span className="font-mono text-xs shrink-0">Page {index + 3}</span>
                      </div>
                    );
                  })}
                  <div className={`flex justify-between border-b pb-2 ${themeClasses.specRow}`}>
                    <span className="font-semibold">
                      {selectedEntries.length + 3}. Quality Endorsement &amp; Sign-off
                    </span>
                    <span className="font-mono text-xs">Page {selectedEntries.length + 3}</span>
                  </div>
                </div>
              </div>

              <div className={`flex justify-between items-center text-[10px] border-t pt-4 ${themeClasses.headerBorder} ${themeClasses.subText}`}>
                <span>Timex Ceramic Premium Imported Tile Portfolio</span>
                <span>Page 2</span>
              </div>
            </div>

            {/* -------------------------------------------------------- */}
            {/* SHEET 3+: INDIVIDUAL PRODUCT SPECIFICATION PAGES         */}
            {/* -------------------------------------------------------- */}
            {selectedEntries.map((entry, index) => {
              const p = entry.product;
              const entryKey = entry.entryKey;
              const { activeColor, activeSize, imgSrc } = getEntryVariantState(entry);
              const collectionName = resolveProductCollection(p).name;
              const specs = buildCatalogueProductSpecifications(p, {
                selectedSize: activeSize,
                selectedColor: activeColor,
                collectionName,
                savedSpecifications: entry.savedSpecifications,
              });
              const activeSwatchHex = activeColor ? getProductColorHex(p, activeColor) : "";

              return (
                <div key={entryKey} className="w-full max-w-[794px] space-y-2.5">
                  {/* Interactive Quick Variant Switcher above Preview Slide (excluded from PDF capture) */}
                  <div className="bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] px-4 py-2.5 shadow-2xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-serif font-bold text-[#101B38]">
                        Slide {index + 3}: {p.name}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-[#C95745] font-semibold">
                        {collectionName}
                      </span>
                    </div>
                    {renderProductVariantControls(entry, true)}
                  </div>

                  <div
                    className={`catalog-page-slide w-full max-w-[794px] min-h-[1123px] rounded-[2px] border shadow-md p-10 sm:p-14 md:p-16 flex flex-col justify-between relative overflow-hidden select-none transition-colors ${
                      themeClasses.slideBg
                    } ${themeClasses.headerBorder}`}
                  >
                    {/* Top Bar */}
                    <div className={`flex justify-between items-center border-b pb-4 ${themeClasses.headerBorder}`}>
                      <div className="flex items-center space-x-2">
                        <img src="/timex-logo.png" alt="Timex" crossOrigin="anonymous" className="h-6 w-auto object-contain" />
                        <span className="font-serif text-xs font-bold tracking-wide uppercase truncate max-w-[280px]">
                          {catalogTitle || "Timex Ceramic"}
                        </span>
                      </div>
                      <span className="text-[9px] font-mono tracking-widest uppercase font-semibold text-[#C95745]">
                        Slide {index + 3} of {selectedEntries.length + 3}
                      </span>
                    </div>

                    {/* Main Product Layout: Image Top/Left, Specs Right */}
                    <div className="my-auto space-y-8">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                        {/* Product Visual */}
                        <div className="md:col-span-6 space-y-3">
                          <div className="relative aspect-square w-full rounded-[2px] overflow-hidden bg-[#F7F5F0] border border-[#EDEAE4] shadow-xs flex items-center justify-center p-2.5 sm:p-3">
                            <img
                              src={imgSrc}
                              alt={activeColor ? `${p.name} (${activeColor})` : p.name}
                              crossOrigin="anonymous"
                              className="w-full h-full object-contain object-center"
                            />
                            <ProductOriginBadges product={p} size="md" usePlainImg />
                          </div>
                        </div>

                        {/* Specifications Block */}
                        <div className="md:col-span-6 space-y-4">
                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C95745] block font-sans">
                              {collectionName}
                            </span>
                            <h3 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                              {p.name}
                            </h3>
                            {(activeSize || activeColor) && (
                              <div className="flex flex-wrap items-center gap-2 mt-2">
                                {activeSize && (
                                  <div
                                    className={`inline-flex items-center px-2.5 py-1 rounded-[2px] border text-[11px] font-medium ${
                                      catalogTheme === "dark"
                                        ? "bg-[#162345] border-[#3B4C73] text-[#FCFBF8]"
                                        : "bg-[#FAF8F3] border-[#DED9D0] text-[#101B38]"
                                    }`}
                                  >
                                    <span>
                                      Size: <strong className="font-semibold">{activeSize}</strong>
                                    </span>
                                  </div>
                                )}
                                {activeColor && (
                                  <div
                                    className={`inline-flex items-center space-x-2 px-2.5 py-1 rounded-[2px] border text-[11px] font-medium ${
                                      catalogTheme === "dark"
                                        ? "bg-[#162345] border-[#3B4C73] text-[#FCFBF8]"
                                        : "bg-[#FAF8F3] border-[#DED9D0] text-[#101B38]"
                                    }`}
                                  >
                                    <span
                                      className="w-3 h-3 rounded-full border border-[#BBBBBB] shrink-0"
                                      style={{ backgroundColor: activeSwatchHex }}
                                    />
                                    <span>
                                      Colour: <strong className="font-semibold">{activeColor}</strong>
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Complete Dynamic Specifications Table */}
                          {specs.length > 0 && (
                            <div className="space-y-1 text-[11px] font-light leading-snug">
                              {specs.map((s) => (
                                <div key={s.label} className={`flex justify-between items-start gap-3 border-b pb-1 ${themeClasses.specRow}`}>
                                  <span className={`font-semibold shrink-0 ${themeClasses.specLabel}`}>{s.label}:</span>
                                  <span className="font-medium text-right break-words">{s.value}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Architect / Project Notes Input */}
                          <div className="pt-2">
                            <label className="text-[10px] uppercase font-bold tracking-wider text-[#C95745] block mb-1">
                              Architect / Project Specification Notes:
                            </label>
                            <textarea
                              rows={3}
                              placeholder="Add notes for this product (e.g. Master bathroom accent wall, 2mm spacer recommended)..."
                              value={productNotes[entryKey] || ""}
                              onChange={(e) => setProductNotes({ ...productNotes, [entryKey]: e.target.value })}
                              className="w-full bg-[#FFFFFF] border border-[#DED9D0] rounded-[2px] p-2 text-xs outline-none focus:border-[#101B38] text-[#101B38] resize-none font-sans"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Sheet Footer */}
                    <div className={`flex items-center justify-between border-t pt-4 text-[10px] ${themeClasses.headerBorder} ${themeClasses.subText}`}>
                      {showWatermark ? (
                        <span className="tracking-[0.2em] uppercase font-semibold text-[#C95745]">
                          TIMEX CERAMIC • FOR CLIENT PRESENTATION ONLY
                        </span>
                      ) : (
                        <span>Timex Ceramic Architectural Portfolio</span>
                      )}

                      <div className="flex items-center space-x-4">
                        <button
                          type="button"
                          onClick={() => removeSelectedEntry(entryKey)}
                          className="text-red-500 hover:text-red-700 flex items-center space-x-1 cursor-pointer"
                          title="Remove slide"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove Slide</span>
                        </button>
                        <span className="font-mono">Page {index + 3}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* -------------------------------------------------------- */}
            {/* SHEET LAST: SIGN-OFF & BRAND AUTHORIZATION               */}
            {/* -------------------------------------------------------- */}
            <div
              className={`catalog-page-slide w-full max-w-[794px] min-h-[1123px] rounded-[2px] border shadow-md p-10 sm:p-16 md:p-20 flex flex-col justify-between relative overflow-hidden select-none transition-colors ${
                themeClasses.slideBg
              } ${themeClasses.headerBorder}`}
            >
              <div className={`flex justify-between items-center border-b pb-6 ${themeClasses.headerBorder}`}>
                <div className="flex items-center space-x-2">
                  <img src="/timex-logo.png" alt="Timex Logo" crossOrigin="anonymous" className="h-8 w-auto object-contain" />
                  <span className="font-serif text-sm font-bold tracking-wider uppercase">TIMEX CERAMIC</span>
                </div>
                <span className="text-[9px] tracking-[0.2em] uppercase font-semibold text-[#C95745]">Sign-off</span>
              </div>

              <div className="my-auto space-y-10">
                <div className="space-y-3">
                  <span className="text-[10px] font-semibold tracking-[0.2em] text-[#C95745] uppercase block font-sans">
                    Official Endorsement
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold">Project Authorization &amp; Warranty</h3>
                  <p className={`text-xs sm:text-sm font-light leading-relaxed max-w-lg ${themeClasses.subText}`}>
                    All tile products and collections featured in this lookbook are curated and supplied by Timex Ceramic. Natural variations in shade, texture, finish and calibre are inherent to ceramic and porcelain manufacturing. Customers are advised to verify product details, batch numbers and quantities, and conduct a dry layout inspection before installation. Product warranties, where applicable, are subject to the respective manufacturer&apos;s terms and conditions.
                  </p>
                </div>

                {/* Digital Signature Box */}
                <div className="space-y-3 max-w-md">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C95745] block">
                    Architect / Client Approval Signature:
                  </span>

                  {sigSaved && sigDataUrl ? (
                    <div className="border border-dashed border-[#C95745] rounded-[2px] p-4 bg-white/50 h-32 flex items-center justify-center relative">
                      <img src={sigDataUrl} alt="Signature" className="max-h-full object-contain" />
                      <button
                        type="button"
                        onClick={clearSignature}
                        className="absolute bottom-2 right-2 text-[10px] font-bold uppercase tracking-wider text-[#C95745] underline cursor-pointer"
                      >
                        Re-sign
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <canvas
                        ref={sigCanvasRef}
                        width={440}
                        height={120}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={endDrawing}
                        onMouseLeave={endDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={endDrawing}
                        className="border border-[#DED9D0] rounded-[2px] bg-white w-full cursor-crosshair touch-none h-[120px]"
                      />
                      <div className="flex space-x-2 text-[11px]">
                        <button
                          type="button"
                          onClick={saveSignature}
                          className="bg-[#101B38] text-white hover:bg-[#C95745] px-4 py-1.5 rounded-[2px] font-medium transition-colors cursor-pointer"
                        >
                          Lock Signature
                        </button>
                        <button
                          type="button"
                          onClick={clearSignature}
                          className="bg-neutral-200 text-[#333333] hover:bg-neutral-300 px-4 py-1.5 rounded-[2px] transition-colors cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Corporate Address & Support */}
                <div className={`border-t pt-6 grid grid-cols-2 gap-4 text-xs font-light ${themeClasses.headerBorder}`}>
                  <div>
                    <p className={`font-semibold ${themeClasses.headingText}`}>Headquarters</p>
                    <p className={`text-[11px] mt-0.5 ${themeClasses.subText}`}>402, Pratik Avenue, Nehru Road, Vile Parle (E), Mumbai - 400057</p>
                  </div>
                  <div>
                    <p className={`font-semibold ${themeClasses.headingText}`}>Direct Contact</p>
                    <p className={`text-[11px] mt-0.5 ${themeClasses.subText}`}>Phone: +91 22 2612 2960 | info@timexceramic.com</p>
                    <p className={`text-[11px] mt-1 ${themeClasses.subText}`}>
                      <a
                        href={CATALOGUE_WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-pdf-link="true"
                        className={`inline-flex items-center hover:text-[#C95745] transition-colors ${themeClasses.subText}`}
                      >
                        <span className={`font-semibold ${themeClasses.headingText}`}>WhatsApp:</span>
                        <span className="ml-1 font-medium text-[#C95745] underline underline-offset-2">+91 90224 81760</span>
                      </a>
                    </p>
                  </div>
                </div>
              </div>

              <div className={`flex justify-between items-center text-[10px] border-t pt-4 ${themeClasses.headerBorder} ${themeClasses.subText}`}>
                <span>Timex Ceramic Architectural Network</span>
                <span>Page {selectedEntries.length + 3}</span>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Floating Quick Export Button (Catalogue Maker page only) */}
      <button
        type="button"
        onClick={() => setIsQuickExportOpen(true)}
        disabled={compiling}
        aria-haspopup="dialog"
        aria-expanded={isQuickExportOpen}
        aria-label="Open Quick Export popup"
        title="Open Quick Export"
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-4 md:bottom-6 md:right-6 z-40 inline-flex items-center gap-2 bg-[#C95745] hover:bg-[#101B38] disabled:opacity-50 disabled:cursor-not-allowed text-[#FCFBF8] border border-[#FCFBF8]/20 px-4 py-3 sm:px-5 sm:py-3.5 min-h-[44px] rounded-[2px] font-sans text-xs font-semibold uppercase tracking-wider shadow-[0_10px_28px_-6px_rgba(16,27,56,0.35)] transition-all duration-200 cursor-pointer touch-manipulation select-none"
      >
        <Zap className="w-4 h-4 shrink-0" />
        <span>{compiling ? "Exporting..." : "Quick Export"}</span>
      </button>

      {/* Quick Export Modal (Catalogue Maker page only) */}
      {clientReady &&
        isQuickExportOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-export-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !compiling) {
                setIsQuickExportOpen(false);
              }
            }}
            className="fixed inset-0 z-[9990] flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in"
          >
            <div className="relative w-full max-w-lg bg-[#FCFBF8] text-[#333333] rounded-[2px] border border-[#EDEAE4] shadow-2xl overflow-hidden max-h-[calc(100dvh-1.5rem)] sm:max-h-[min(90dvh,720px)] flex flex-col my-auto">
              {/* Modal Header */}
              <div className="shrink-0 flex items-start justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-[#EDEAE4] bg-[#F7F5F0]">
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#C95745] block">
                    Architectural Lookbook
                  </span>
                  <h2
                    id="quick-export-modal-title"
                    className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] leading-tight mt-0.5"
                  >
                    Quick Export
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQuickExportOpen(false)}
                  disabled={compiling}
                  aria-label="Close Quick Export popup"
                  title="Close"
                  className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[2px] border border-[#DED9D0] bg-white text-[#101B38] hover:text-[#C95745] hover:border-[#C95745] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 sm:px-6 sm:py-5 space-y-4">
                <p className="text-xs text-[#555555] leading-relaxed">
                  Review your lookbook export summary and generate a high-resolution A4 PDF directly on this page.
                </p>

                {/* Export Summary */}
                <div className="bg-white border border-[#EDEAE4] rounded-[2px] p-3.5 sm:p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between items-start gap-3 border-b border-[#F0EDE6] pb-2">
                    <span className="font-semibold text-[#101B38] shrink-0">Catalogue Title:</span>
                    <span className="text-right font-medium text-[#333333] min-w-0 break-words">
                      {catalogTitle || DEFAULT_CATALOG_TITLE}
                    </span>
                  </div>
                  <div className="flex justify-between items-start gap-3 border-b border-[#F0EDE6] pb-2">
                    <span className="font-semibold text-[#101B38] shrink-0">Project:</span>
                    <span className="text-right font-medium text-[#333333] min-w-0 break-words">
                      {clientName || "Valued Client"}
                    </span>
                  </div>
                  <div className="flex justify-between items-start gap-3 border-b border-[#F0EDE6] pb-2">
                    <span className="font-semibold text-[#101B38] shrink-0">PDF Format:</span>
                    <span className="text-right font-medium text-[#333333]">
                      Standard A4 (210mm × 297mm)
                    </span>
                  </div>
                  <div className="flex justify-between items-start gap-3">
                    <span className="font-semibold text-[#101B38] shrink-0">Total Pages:</span>
                    <span className="text-right font-semibold text-[#C95745]">
                      {selectedEntries.length + 3} Pages ({selectedEntries.length}{" "}
                      {selectedEntries.length === 1 ? "Product" : "Products"})
                    </span>
                  </div>
                </div>

                {/* Selected Products Summary */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#101B38]">
                      Included Products ({selectedEntries.length})
                    </span>
                  </div>

                  {selectedEntries.length === 0 ? (
                    <div className="p-3 rounded-[2px] bg-[#FAF8F3] border border-[#DED9D0] text-xs text-[#666666]">
                      Please select at least one product before exporting the catalogue.
                    </div>
                  ) : (
                    <div className="max-h-44 overflow-y-auto overflow-x-hidden pr-1 space-y-2">
                      {selectedEntries.map((entry, idx) => {
                        const p = entry.product;
                        const { activeColor, activeSize, imgSrc } = getEntryVariantState(entry);
                        const variantText = [activeSize, activeColor].filter(Boolean).join(" • ");
                        return (
                          <div
                            key={entry.entryKey}
                            className="flex items-center gap-2.5 p-2 rounded-[2px] bg-white border border-[#EDEAE4] min-w-0"
                          >
                            <span className="text-[10px] font-mono text-[#888888] w-4 text-center shrink-0">
                              {idx + 1}
                            </span>
                            <div className="w-9 h-9 rounded-[2px] border border-[#EDEAE4] shrink-0 bg-[#F7F5F0] flex items-center justify-center p-0.5 overflow-hidden">
                              <img
                                src={imgSrc}
                                alt={activeColor ? `${p.name} - ${activeColor}` : p.name}
                                className="w-full h-full object-contain object-center"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-serif text-xs font-bold text-[#101B38] truncate">
                                {p.name}
                              </p>
                              <p className="text-[10px] text-[#666666] truncate">
                                {variantText || resolveProductCollection(p).name}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="shrink-0 px-4 py-3.5 sm:px-6 sm:py-4 border-t border-[#EDEAE4] bg-[#F7F5F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsQuickExportOpen(false)}
                  disabled={compiling}
                  className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-[2px] border border-[#DED9D0] bg-white hover:border-[#101B38] text-[#333333] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickExportOpen(false);
                    void handleCompilePdf();
                  }}
                  disabled={compiling || selectedEntries.length === 0}
                  className="w-full sm:w-auto bg-[#C95745] hover:bg-[#101B38] disabled:opacity-50 disabled:cursor-not-allowed text-[#FCFBF8] px-5 py-2.5 min-h-[44px] rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer inline-flex items-center justify-center space-x-2 shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {compiling
                      ? compileProgress || "Generating..."
                      : `Export PDF (${selectedEntries.length + 3} Pages)`}
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
