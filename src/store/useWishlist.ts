"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { normalizeColorAlias } from "@/utils/productImages";

export interface WishlistSpecItem {
  label: string;
  value: string;
}

export interface WishlistVariantEntry {
  variantKey: string;
  productId: string;
  slug?: string;
  code?: string;
  name: string;
  collectionName: string;
  selectedSize: string;
  selectedColor: string;
  selectedImage: string;
  productUrl: string;
  specifications: WishlistSpecItem[];
  savedAt: number;
}

export type AddWishlistVariantInput = Omit<WishlistVariantEntry, "variantKey" | "savedAt">;

export function normalizeWishlistSizeToken(val?: string | null): string {
  return String(val || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

export function normalizeWishlistColorToken(val?: string | null): string {
  return normalizeColorAlias(String(val || "").trim());
}

export function buildWishlistVariantKey(
  productIdOrSlug: string,
  size?: string | null,
  color?: string | null
): string {
  const prod = String(productIdOrSlug || "").trim();
  const s = normalizeWishlistSizeToken(size) || "default";
  const c = normalizeWishlistColorToken(color) || "default";
  return `${prod}::${s}::${c}`;
}

export function buildWishlistProductUrl(
  slugOrId: string,
  size?: string | null,
  color?: string | null
): string {
  const base = `/product/${slugOrId}`;
  const params = new URLSearchParams();
  const trimmedSize = String(size || "").trim();
  const trimmedColor = String(color || "").trim();
  if (trimmedSize) params.set("size", trimmedSize);
  if (trimmedColor) params.set("color", trimmedColor);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

function matchesEntryProduct(entry: WishlistVariantEntry, id?: string, slug?: string): boolean {
  const normId = String(id || "").trim().toLowerCase();
  const normSlug = String(slug || "").trim().toLowerCase();
  const entryPid = String(entry.productId || "").trim().toLowerCase();
  const entrySlug = String(entry.slug || "").trim().toLowerCase();
  const entryCode = String(entry.code || "").trim().toLowerCase();

  return Boolean(
    (normId && (entryPid === normId || entrySlug === normId || entryCode === normId)) ||
      (normSlug && (entrySlug === normSlug || entryPid === normSlug || entryCode === normSlug))
  );
}

interface WishlistState {
  items: string[]; // Array of variant keys / legacy product IDs (keeps Header badge & legacy callers synced)
  entries: WishlistVariantEntry[]; // Persistent rich variant records
  addItem: (id: string) => void;
  addVariant: (input: AddWishlistVariantInput) => WishlistVariantEntry;
  removeItem: (id: string, slug?: string) => void;
  removeVariant: (variantKey: string) => void;
  clearWishlist: () => void;
  hasItem: (id: string, slug?: string, size?: string, color?: string) => boolean;
  hasVariant: (id: string, slug?: string, size?: string, color?: string) => boolean;
  toggleItem?: (id: string, slug?: string) => void;
}

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      entries: [],

      addItem: (id) => {
        if (!id) return;
        const currentItems = get().items || [];
        const currentEntries = get().entries || [];
        if (currentItems.includes(id) || currentEntries.some((e) => matchesEntryProduct(e, id))) {
          return;
        }
        set({ items: [...currentItems, id] });
      },

      addVariant: (input) => {
        const primaryProdId = String(input.productId || input.slug || "").trim();
        const variantKey = buildWishlistVariantKey(
          primaryProdId,
          input.selectedSize,
          input.selectedColor
        );
        const normSize = normalizeWishlistSizeToken(input.selectedSize);
        const normColor = normalizeWishlistColorToken(input.selectedColor);

        const currentEntries = Array.isArray(get().entries) ? get().entries : [];
        const currentItems = Array.isArray(get().items) ? get().items : [];

        const newEntry: WishlistVariantEntry = {
          ...input,
          variantKey,
          productId: primaryProdId,
          savedAt: Date.now(),
        };

        const existingIdx = currentEntries.findIndex(
          (e) =>
            e.variantKey === variantKey ||
            (matchesEntryProduct(e, input.productId, input.slug) &&
              normalizeWishlistSizeToken(e.selectedSize) === normSize &&
              normalizeWishlistColorToken(e.selectedColor) === normColor)
        );

        let nextEntries: WishlistVariantEntry[];
        if (existingIdx !== -1) {
          nextEntries = [...currentEntries];
          nextEntries[existingIdx] = {
            ...newEntry,
            variantKey: currentEntries[existingIdx].variantKey,
          };
        } else {
          nextEntries = [...currentEntries, newEntry];
        }

        // Remove any bare un-varianted legacy identifiers for this product now covered by explicit variants
        const legacyTokens = new Set(
          [input.productId, input.slug, input.code]
            .map((v) => String(v || "").trim().toLowerCase())
            .filter(Boolean)
        );
        const filteredLegacy = currentItems.filter((item) => {
          const low = String(item || "").trim().toLowerCase();
          if (nextEntries.some((e) => e.variantKey === item)) return false;
          return !legacyTokens.has(low);
        });
        const nextItems = [...filteredLegacy, ...nextEntries.map((e) => e.variantKey)];

        set({
          entries: nextEntries,
          items: nextItems,
        });

        return existingIdx !== -1 ? nextEntries[existingIdx] : newEntry;
      },

      removeVariant: (variantKey) => {
        if (!variantKey) return;
        const currentEntries = Array.isArray(get().entries) ? get().entries : [];
        const currentItems = Array.isArray(get().items) ? get().items : [];
        set({
          entries: currentEntries.filter((e) => e.variantKey !== variantKey),
          items: currentItems.filter((item) => item !== variantKey),
        });
      },

      removeItem: (id, slug) => {
        if (!id && !slug) return;
        const currentEntries = Array.isArray(get().entries) ? get().entries : [];
        const currentItems = Array.isArray(get().items) ? get().items : [];
        const removedKeys = new Set<string>();
        const nextEntries = currentEntries.filter((e) => {
          const isMatch = matchesEntryProduct(e, id, slug) || e.variantKey === id;
          if (isMatch) removedKeys.add(e.variantKey);
          return !isMatch;
        });

        set({
          entries: nextEntries,
          items: currentItems.filter(
            (item) => item !== id && (!slug || item !== slug) && !removedKeys.has(item)
          ),
        });
      },

      clearWishlist: () => set({ items: [], entries: [] }),

      hasVariant: (id, slug, size, color) => {
        if (!id && !slug) return false;
        const currentEntries = Array.isArray(get().entries) ? get().entries : [];
        const normSize = normalizeWishlistSizeToken(size);
        const normColor = normalizeWishlistColorToken(color);
        return currentEntries.some(
          (e) =>
            matchesEntryProduct(e, id, slug) &&
            normalizeWishlistSizeToken(e.selectedSize) === normSize &&
            normalizeWishlistColorToken(e.selectedColor) === normColor
        );
      },

      hasItem: (id, slug, size, color) => {
        if (!id && !slug) return false;
        if (size !== undefined || color !== undefined) {
          return get().hasVariant(id, slug, size, color);
        }
        const currentItems = Array.isArray(get().items) ? get().items : [];
        const currentEntries = Array.isArray(get().entries) ? get().entries : [];
        return (
          (id ? currentItems.includes(id) : false) ||
          (slug ? currentItems.includes(slug) : false) ||
          currentEntries.some((e) => matchesEntryProduct(e, id, slug))
        );
      },

      toggleItem: (id, slug) => {
        const has = get().hasItem(id, slug);
        if (has) {
          get().removeItem(id, slug);
        } else {
          get().addItem(id);
        }
      },
    }),
    {
      name: "timex-wishlist-store",
    }
  )
);
