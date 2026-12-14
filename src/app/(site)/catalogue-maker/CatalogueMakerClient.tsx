"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { normalizeImageUrl } from "@/utils/imageUrl";
import {
  getProductAvailableColors,
  getProductColorHex,
  mergeProductVariantMetadata,
  resolveProductCatalogImage,
} from "@/utils/productImages";
import { resolveProductCollection } from "@/utils/productCollection";
import {
  getCatalogProductKey,
  matchesCatalogProductIdentifier,
  readCatalogueDraftState,
  readWishlistCatalogueTransfer,
  writeCatalogueDraftState,
} from "@/utils/catalogueTransfer";
import { useWishlist } from "@/store/useWishlist";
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

// Helper to extract available real specifications for a product
function getProductSpecs(product: any): { label: string; value: string }[] {
  if (!product) return [];
  const specs: { label: string; value: string }[] = [];

  if (product.size) specs.push({ label: "Size", value: String(product.size).trim() });
  if (product.thickness) specs.push({ label: "Thickness", value: String(product.thickness).trim() });

  if (product.finish) {
    const rawF = String(product.finish).trim();
    const formattedF = rawF.toLowerCase() === "matte" ? "Matt" : rawF;
    specs.push({ label: "Finish", value: formattedF });
  }

  if (product.look) specs.push({ label: "Look / Texture", value: String(product.look).trim() });
  if (product.material) specs.push({ label: "Material", value: String(product.material).trim() });

  const app = product.application || product.usage;
  if (app) specs.push({ label: "Application", value: String(app).trim() });

  const edge = product.edgeType || product.edge_type;
  if (edge) specs.push({ label: "Edge Profile", value: String(edge).trim() });

  const cat = product.category_name || product.category;
  if (cat) specs.push({ label: "Category", value: String(cat).trim() });

  const colName = resolveProductCollection(product).name;
  if (colName) specs.push({ label: "Collection", value: colName });

  return specs;
}

function resolveMatchedProducts(identifiers: string[], catalogPool: any[]): any[] {
  const matched: any[] = [];
  const seen = new Set<string>();

  for (const id of identifiers) {
    if (!id) continue;
    const found = catalogPool.find((p) => matchesCatalogProductIdentifier(p, id));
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

export function CatalogueMakerClient({ initialProducts = [] }: CatalogueMakerClientProps) {
  const searchParams = useSearchParams();
  const sourceParam = searchParams.get("source");
  const transferParam = searchParams.get("transfer") || "";
  const itemsParam = searchParams.get("items") || "";
  const isFromWishlist = sourceParam === "wishlist";

  const wishlistItems = useWishlist((s) => s.items);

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
  const [selectedProducts, setSelectedProducts] = useState<any[]>(() => {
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
      return resolveMatchedProducts(ids, safeInitial);
    }
    return isFromWishlist ? [] : safeInitial.slice(0, 2);
  });
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});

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
  const [selectedFinish, setSelectedFinish] = useState("ALL");

  // Catalogue Branding Settings
  const [catalogTitle, setCatalogTitle] = useState("Curated Architectural Tile Lookbook");
  const [clientName, setClientName] = useState("Prestige Residential Project");
  const [catalogTheme, setCatalogTheme] = useState<"minimal" | "royal" | "dark">("minimal");
  const [coverNote, setCoverNote] = useState(
    "A custom-curated selection of premium vitrified slabs and luxury porcelain surfaces sourced from premier European and international manufacturers."
  );
  const [productNotes, setProductNotes] = useState<Record<string, string>>({});
  const [showWatermark, setShowWatermark] = useState(true);

  // Status & Progress State
  const [isLoading, setIsLoading] = useState(safeInitial.length === 0);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [compileProgress, setCompileProgress] = useState("");
  const [activeTab, setActiveTab] = useState<"builder" | "preview">("builder");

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

    if (isFromWishlist) {
      const transferKey = `wl:${transferParam}:${itemsParam}`;
      if (appliedTransferKeyRef.current !== transferKey) {
        appliedTransferKeyRef.current = transferKey;

        // Reloading / revisiting same active wishlist transfer preserves user's colour choices & edits
        if (draft && transferParam && draft.transferId === transferParam) {
          const restored = resolveMatchedProducts(draft.selectedIds || [], lookupPool);
          if (restored.length > 0 || (draft.selectedIds || []).length === 0) {
            setSelectedProducts(restored);
            setSelectedColors(draft.selectedColors || {});
            if (draft.catalogTitle !== undefined) setCatalogTitle(draft.catalogTitle);
            if (draft.clientName !== undefined) setClientName(draft.clientName);
            if (draft.coverNote !== undefined) setCoverNote(draft.coverNote);
            if (draft.catalogTheme) setCatalogTheme(draft.catalogTheme);
            if (draft.showWatermark !== undefined) setShowWatermark(draft.showWatermark);
            if (draft.productNotes) setProductNotes(draft.productNotes);
            hasUserModifiedSelectionRef.current = true;
            setClientReady(true);
            return;
          }
        }

        // Fresh wishlist -> catalogue transfer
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
        const matched = resolveMatchedProducts(targetIds, lookupPool);
        if (matched.length > 0 || targetIds.length > 0) {
          setSelectedProducts(matched);
          setSelectedColors({});
          hasUserModifiedSelectionRef.current = true;
        }
      }
      setClientReady(true);
      return;
    }

    // Standard non-wishlist navigation: restore active editing draft if present for direct session
    if (appliedTransferKeyRef.current === null) {
      appliedTransferKeyRef.current = "standard";
      if (draft && !draft.transferId && Array.isArray(draft.selectedIds)) {
        const restored = resolveMatchedProducts(draft.selectedIds, lookupPool);
        setSelectedProducts(restored);
        setSelectedColors(draft.selectedColors || {});
        if (draft.catalogTitle !== undefined) setCatalogTitle(draft.catalogTitle);
        if (draft.clientName !== undefined) setClientName(draft.clientName);
        if (draft.coverNote !== undefined) setCoverNote(draft.coverNote);
        if (draft.catalogTheme) setCatalogTheme(draft.catalogTheme);
        if (draft.showWatermark !== undefined) setShowWatermark(draft.showWatermark);
        if (draft.productNotes) setProductNotes(draft.productNotes);
        hasUserModifiedSelectionRef.current = true;
      }
    }
    setClientReady(true);
  }, [isFromWishlist, transferParam, itemsParam, wishlistItems]);

  // If landed on /catalogue-maker?source=wishlist with no transfer/items URL param, sync when Zustand hydrates
  useEffect(() => {
    if (!clientReady || !isFromWishlist || transferParam || itemsParam) return;
    if (hasUserModifiedSelectionRef.current || wishlistItems.length === 0) return;
    const matched = resolveMatchedProducts(wishlistItems, productsRef.current);
    if (matched.length > 0) {
      setSelectedProducts(matched);
      hasUserModifiedSelectionRef.current = true;
    }
  }, [clientReady, isFromWishlist, transferParam, itemsParam, wishlistItems]);

  // Persist current selection, colour picks, and catalogue configuration in sessionStorage while editing
  useEffect(() => {
    if (!clientReady) return;
    writeCatalogueDraftState({
      transferId: isFromWishlist ? transferParam || null : null,
      selectedIds: selectedProducts.map(getCatalogProductKey).filter(Boolean),
      selectedColors,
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
    selectedProducts,
    selectedColors,
    catalogTitle,
    clientName,
    coverNote,
    catalogTheme,
    showWatermark,
    productNotes,
  ]);

  // Client-side fetch to ensure fresh products from production API while preserving variant metadata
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

          const mergedByKey = new Map<string, any>();
          mergedList.forEach((p) => {
            const k = getCatalogProductKey(p);
            if (k) mergedByKey.set(k, p);
          });

          setSelectedProducts((prev) => {
            if (prev.length > 0) {
              return prev.map((sp) => mergedByKey.get(getCatalogProductKey(sp)) || sp);
            }
            if (!isFromWishlist && !hasUserModifiedSelectionRef.current && mergedList.length > 0) {
              return mergedList.slice(0, 2);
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

  const finishOptions = useMemo(() => {
    const set = new Set<string>();
    safeProducts.forEach((p) => {
      if (p.finish && typeof p.finish === "string") {
        const f = p.finish.trim().toLowerCase() === "matte" ? "Matt" : p.finish.trim();
        set.add(f);
      }
    });
    return Array.from(set).sort();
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

      // Finish filter
      if (selectedFinish !== "ALL") {
        const pFinish = (p.finish || "").toLowerCase();
        const targetFinish = selectedFinish.toLowerCase();
        if (!pFinish.includes(targetFinish) && !(targetFinish === "matt" && pFinish.includes("matte"))) {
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
  }, [safeProducts, searchQuery, selectedCategory, selectedFinish]);

  // Selection toggle
  const toggleProduct = useCallback((product: any) => {
    hasUserModifiedSelectionRef.current = true;
    const key = getCatalogProductKey(product);
    setSelectedProducts((prev) => {
      const exists = prev.some((item) => getCatalogProductKey(item) === key);
      if (exists) {
        return prev.filter((item) => getCatalogProductKey(item) !== key);
      }
      return [...prev, product];
    });
  }, []);

  // Select colour variant independently for a specific product
  const handleSelectProductColor = useCallback((product: any, color: string) => {
    const key = getCatalogProductKey(product);
    if (!key) return;
    hasUserModifiedSelectionRef.current = true;
    setSelectedColors((prev) => ({
      ...prev,
      [key]: color,
    }));
  }, []);

  // Select all visible filtered products
  const handleSelectAllVisible = useCallback(() => {
    hasUserModifiedSelectionRef.current = true;
    setSelectedProducts((prev) => {
      const currentKeys = new Set(prev.map(getCatalogProductKey));
      const newItems = filteredProducts.filter((p) => !currentKeys.has(getCatalogProductKey(p)));
      return [...prev, ...newItems];
    });
  }, [filteredProducts]);

  // Clear all selections
  const handleClearAll = useCallback(() => {
    hasUserModifiedSelectionRef.current = true;
    setSelectedProducts([]);
    setSelectedColors({});
  }, []);

  // Move product up / down in order
  const moveProduct = useCallback(
    (index: number, direction: "up" | "down") => {
      hasUserModifiedSelectionRef.current = true;
      const newItems = [...selectedProducts];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= newItems.length) return;
      const temp = newItems[index];
      newItems[index] = newItems[targetIndex];
      newItems[targetIndex] = temp;
      setSelectedProducts(newItems);
    },
    [selectedProducts]
  );

  // Shared helper to render available colour selector swatches for any product
  const renderProductColorSelector = useCallback(
    (product: any, compact = false) => {
      const availColors = getProductAvailableColors(product);
      if (availColors.length === 0) {
        return (
          <p className="text-[10px] text-[#666666] italic">
            Using default product image (no colour variants available)
          </p>
        );
      }

      const prodKey = getCatalogProductKey(product);
      const activeColor = selectedColors[prodKey] || "";

      return (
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
              onClick={() => handleSelectProductColor(product, "")}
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
              const isColorActive = activeColor.toLowerCase() === color.toLowerCase();
              const swatchHex = getProductColorHex(product, color);

              return (
                <button
                  type="button"
                  key={color}
                  onClick={() => handleSelectProductColor(product, color)}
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
      );
    },
    [selectedColors, handleSelectProductColor]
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
    if (selectedProducts.length === 0) {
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

            // Swap every slide image to its preloaded CORS-safe data URL and preserve object-cover framing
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
                  const cacheKey = `${attrSrc}|${Math.round(rect.width)}x${Math.round(rect.height)}`;
                  let cropped = croppedCoverCache.get(cacheKey);
                  if (!cropped) {
                    cropped = await cropCoverImageDataUrl(loaded, rect.width, rect.height);
                    croppedCoverCache.set(cacheKey, cropped);
                  }
                  finalDataUrl = cropped;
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

        if (i > 0) doc.addPage("a4", "p");
        if (Math.abs(canvasRatio - a4Ratio) <= 0.02) {
          doc.addImage(imgData, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
        } else if (canvasRatio < a4Ratio) {
          const renderWidth = pageHeight * canvasRatio;
          const offsetX = (pageWidth - renderWidth) / 2;
          doc.addImage(imgData, "JPEG", offsetX, 0, renderWidth, pageHeight, undefined, "FAST");
        } else {
          const renderHeight = pageWidth / canvasRatio;
          doc.addImage(imgData, "JPEG", 0, 0, pageWidth, renderHeight, undefined, "FAST");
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
    <div className="bg-[#F7F5F0] min-h-screen py-10 md:py-16">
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
                PDF Preview ({selectedProducts.length + 3} Pages)
              </button>
            </div>

            <button
              type="button"
              onClick={handleCompilePdf}
              disabled={compiling || selectedProducts.length === 0}
              className="bg-[#C95745] text-[#FCFBF8] hover:bg-[#101B38] disabled:opacity-50 disabled:cursor-not-allowed px-4 sm:px-5 py-3 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center space-x-2 shadow-xs"
              title={selectedProducts.length === 0 ? "Select at least 1 product to export" : "Quick Export current catalogue preview to PDF"}
            >
              <Zap className="w-4 h-4" />
              <span>{compiling ? (compileProgress || "Generating...") : "Quick Export"}</span>
            </button>

            <button
              type="button"
              onClick={handleCompilePdf}
              disabled={compiling || selectedProducts.length === 0}
              className="bg-[#101B38] text-[#FCFBF8] hover:bg-[#C95745] disabled:opacity-50 disabled:cursor-not-allowed px-5 sm:px-6 py-3 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center space-x-2 shadow-xs ml-auto md:ml-0"
              title={selectedProducts.length === 0 ? "Select at least 1 product to export" : "Export high-resolution PDF"}
            >
              <Download className="w-4 h-4" />
              <span>{compiling ? (compileProgress || "Generating...") : `Export PDF (${selectedProducts.length + 3} Pages)`}</span>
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
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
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
                    Selected Products &amp; Colours ({selectedProducts.length})
                  </h3>
                </div>
                {isFromWishlist && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C95745] bg-[#C95745]/10 px-2 py-0.5 rounded-[2px]">
                    From Wishlist
                  </span>
                )}
              </div>

              {selectedProducts.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#777777]">
                  No products selected. Click any tile in the catalogue pool below to add it.
                </div>
              ) : (
                <div className="max-h-[460px] overflow-y-auto pr-1 space-y-3">
                  {selectedProducts.map((p, idx) => {
                    const prodKey = getCatalogProductKey(p);
                    const activeColor = selectedColors[prodKey] || "";
                    const thumbSrc = resolveProductCatalogImage(p, activeColor);
                    const collectionName = resolveProductCollection(p).name;

                    return (
                      <div
                        key={prodKey}
                        className="p-3 rounded-[2px] bg-white border border-[#EDEAE4] text-xs hover:border-[#101B38]/40 transition-colors space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-3 min-w-0">
                            <span className="text-[10px] font-mono text-[#999999] w-4 text-center shrink-0">
                              {idx + 1}
                            </span>
                            <img
                              src={thumbSrc}
                              alt={activeColor ? `${p.name} - ${activeColor}` : p.name}
                              crossOrigin="anonymous"
                              className="w-11 h-11 object-cover rounded-[2px] border border-[#EDEAE4] shrink-0 bg-[#F7F5F0]"
                            />
                            <div className="min-w-0">
                              <span className="text-[9px] font-semibold uppercase tracking-widest text-[#C95745] block truncate">
                                {collectionName}
                              </span>
                              <span className="font-serif font-bold text-sm text-[#101B38] block truncate">
                                {p.name}
                              </span>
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
                              disabled={idx === selectedProducts.length - 1}
                              className="p-1 text-[#666666] hover:text-[#101B38] disabled:opacity-20 cursor-pointer"
                              title="Move slide down"
                            >
                              <MoveDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleProduct(p)}
                              className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                              title="Remove from catalogue"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="border-t border-[#F0EDE6] pt-2">
                          {renderProductColorSelector(p, false)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedProducts.length > 0 && (
                <div className="pt-2 border-t border-[#EDEAE4] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("preview")}
                    className="lg:hidden text-[11px] font-semibold uppercase tracking-wider text-[#101B38] hover:text-[#C95745] underline cursor-pointer"
                  >
                    View Live Preview
                  </button>
                  <button
                    type="button"
                    onClick={handleCompilePdf}
                    disabled={compiling || selectedProducts.length === 0}
                    className="ml-auto bg-[#C95745] hover:bg-[#101B38] disabled:opacity-50 text-[#FCFBF8] px-4 py-2 rounded-[2px] text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer inline-flex items-center space-x-1.5"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{compiling ? "Exporting..." : "Quick Export"}</span>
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
                  {selectedProducts.length} Selected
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

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[#101B38] font-semibold block mb-1">Visual Theme</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(["minimal", "royal", "dark"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setCatalogTheme(t)}
                          className={`py-1.5 text-[10px] uppercase font-semibold tracking-wider rounded-[2px] border transition-colors cursor-pointer ${
                            catalogTheme === t
                              ? "bg-[#101B38] text-white border-[#101B38]"
                              : "bg-white text-[#333333] border-[#EDEAE4] hover:border-[#101B38]"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[#101B38] font-semibold block mb-1">Watermark</label>
                    <label className="flex items-center space-x-2 bg-white border border-[#DED9D0] rounded-[2px] px-2.5 py-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showWatermark}
                        onChange={(e) => setShowWatermark(e.target.checked)}
                        className="accent-[#C95745]"
                      />
                      <span className="text-[11px] text-[#333333]">Brand Stamp</span>
                    </label>
                  </div>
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
                    disabled={selectedProducts.length === 0}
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
                    value={selectedFinish}
                    onChange={(e) => setSelectedFinish(e.target.value)}
                    className="bg-white border border-[#DED9D0] rounded-[2px] px-2 py-1.5 text-[11px] outline-none text-[#333333]"
                  >
                    <option value="ALL">All Finishes</option>
                    {finishOptions.map((f) => (
                      <option key={f} value={f}>
                        {f}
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
                      const isSelected = selectedProducts.some((item) => getCatalogProductKey(item) === prodKey);
                      const imgSrc = resolveProductCatalogImage(
                        p,
                        isSelected ? selectedColors[prodKey] : undefined
                      );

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
                            <div className="relative w-full aspect-square bg-[#F7F5F0] rounded-[2px] overflow-hidden mb-2">
                              <img
                                src={imgSrc}
                                alt={p.name}
                                crossOrigin="anonymous"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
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
                  Live A4 Lookbook Sheets ({selectedProducts.length + 3} Total Pages)
                </span>
              </div>
              <div className="flex items-center space-x-3 ml-auto">
                <span className="text-[10px] text-[#666666] hidden sm:inline">Standard 210mm × 297mm PDF</span>
                <button
                  type="button"
                  onClick={handleCompilePdf}
                  disabled={compiling || selectedProducts.length === 0}
                  className="bg-[#C95745] hover:bg-[#101B38] disabled:opacity-50 disabled:cursor-not-allowed text-[#FCFBF8] px-3.5 py-1.5 rounded-[2px] text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer inline-flex items-center space-x-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{compiling ? "Exporting..." : "Quick Export"}</span>
                </button>
              </div>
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
                  {catalogTitle || "Timex Ceramic Curated Portfolio"}
                </h2>
                <div className="w-20 h-1 bg-[#C95745]" />
                <p className={`text-sm sm:text-base font-light leading-relaxed max-w-xl ${themeClasses.subText}`}>
                  {coverNote}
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
                  {selectedProducts.map((p, index) => {
                    const prodKey = getCatalogProductKey(p);
                    const activeColor = selectedColors[prodKey] || "";
                    return (
                      <div key={prodKey} className={`flex justify-between border-b pb-2 ${themeClasses.specRow}`}>
                        <span className="font-semibold truncate mr-4">
                          {index + 3}. {p.name}
                          {activeColor ? ` — ${activeColor}` : ""}
                        </span>
                        <span className="font-mono text-xs shrink-0">Page {index + 3}</span>
                      </div>
                    );
                  })}
                  <div className={`flex justify-between border-b pb-2 ${themeClasses.specRow}`}>
                    <span className="font-semibold">
                      {selectedProducts.length + 3}. Quality Endorsement &amp; Sign-off
                    </span>
                    <span className="font-mono text-xs">Page {selectedProducts.length + 3}</span>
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
            {selectedProducts.map((p, index) => {
              const prodKey = getCatalogProductKey(p);
              const activeColor = selectedColors[prodKey] || "";
              const imgSrc = resolveProductCatalogImage(p, activeColor);
              const specs = getProductSpecs(p);
              const collectionName = resolveProductCollection(p).name;
              const activeSwatchHex = activeColor ? getProductColorHex(p, activeColor) : "";

              return (
                <div key={prodKey} className="w-full max-w-[794px] space-y-2.5">
                  {/* Interactive Quick Colour Switcher above Preview Slide (excluded from PDF capture) */}
                  <div className="bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] px-4 py-2.5 shadow-2xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-serif font-bold text-[#101B38]">
                        Slide {index + 3}: {p.name}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-[#C95745] font-semibold">
                        {collectionName}
                      </span>
                    </div>
                    {renderProductColorSelector(p, true)}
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
                        Slide {index + 3} of {selectedProducts.length + 3}
                      </span>
                    </div>

                    {/* Main Product Layout: Image Top/Left, Specs Right */}
                    <div className="my-auto space-y-8">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                        {/* Product Visual */}
                        <div className="md:col-span-6 space-y-3">
                          <div className="relative aspect-square w-full rounded-[2px] overflow-hidden bg-[#F5F5F5] border border-[#EDEAE4] shadow-xs">
                            <img
                              src={imgSrc}
                              alt={activeColor ? `${p.name} (${activeColor})` : p.name}
                              crossOrigin="anonymous"
                              className="w-full h-full object-cover"
                            />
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
                            {activeColor && (
                              <div
                                className={`inline-flex items-center space-x-2 mt-2 px-2.5 py-1 rounded-[2px] border text-[11px] font-medium ${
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

                          {/* Specs Table */}
                          <div className="space-y-1.5 text-xs font-light">
                            {specs.map((s) => (
                              <div key={s.label} className={`flex justify-between border-b pb-1.5 ${themeClasses.specRow}`}>
                                <span className={`font-semibold ${themeClasses.specLabel}`}>{s.label}:</span>
                                <span className="font-medium text-right ml-4">{s.value}</span>
                              </div>
                            ))}
                          </div>

                          {/* Architect / Project Notes Input */}
                          <div className="pt-2">
                            <label className="text-[10px] uppercase font-bold tracking-wider text-[#C95745] block mb-1">
                              Architect / Project Specification Notes:
                            </label>
                            <textarea
                              rows={3}
                              placeholder="Add notes for this product (e.g. Master bathroom accent wall, 2mm spacer recommended)..."
                              value={productNotes[prodKey] || ""}
                              onChange={(e) => setProductNotes({ ...productNotes, [prodKey]: e.target.value })}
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
                          TIMEX CERAMIC PRO • FOR CLIENT PRESENTATION ONLY
                        </span>
                      ) : (
                        <span>Timex Ceramic Architectural Portfolio</span>
                      )}

                      <div className="flex items-center space-x-4">
                        <button
                          type="button"
                          onClick={() => toggleProduct(p)}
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
                    All vitrified slabs, porcelain surfaces, and designer tiles featured in this lookbook are authorized specifications supplied by Timex Ceramic. Natural shade and calibre variations are inherent to fired ceramics. Please verify batch numbers and dry-lay tiles prior to installation.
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
                    <p className="font-semibold text-[#101B38]">Headquarters</p>
                    <p className="text-[11px] mt-0.5 text-[#555555]">402, Pratik Avenue, Nehru Road, Vile Parle (E), Mumbai - 400057</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#101B38]">Direct Contact</p>
                    <p className="text-[11px] mt-0.5 text-[#555555]">Phone: +91 22 2612 2960 | info@timexceramic.com</p>
                  </div>
                </div>
              </div>

              <div className={`flex justify-between items-center text-[10px] border-t pt-4 ${themeClasses.headerBorder} ${themeClasses.subText}`}>
                <span>Timex Ceramic Architectural Network</span>
                <span>Page {selectedProducts.length + 3}</span>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
