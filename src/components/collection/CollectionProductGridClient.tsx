"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Grid, List, Heart } from "lucide-react";
import { useWishlist } from "@/store/useWishlist";
import { resolveProductImage } from "@/utils/productImages";
import { ProductCard } from "@/components/product/ProductCard";
import { matchesProductCategory } from "@/utils/productCategories";

interface CollectionProductGridClientProps {
  initialProducts: any[];
  collectionSlug: string;
  collectionId: string;
  collectionName: string;
}

function filterCategoryProducts(
  all: any[],
  collectionSlug: string,
  collectionId: string,
  collectionName: string
): any[] {
  const seen = new Set<string>();
  return all.filter((p: any) => {
    if (!p) return false;
    if (
      p.is_trashed ||
      p.isTrashed ||
      p.isActive === false ||
      p.is_active === false ||
      p.status === "Inactive" ||
      p.status === "Draft"
    ) {
      return false;
    }

    const isMatch =
      matchesProductCategory(p, collectionSlug) ||
      matchesProductCategory(p, collectionId) ||
      matchesProductCategory(p, collectionName);

    if (!isMatch) return false;

    const key = String(p.id || p.slug || "").trim();
    if (key) {
      if (seen.has(key)) return false;
      seen.add(key);
    }
    return true;
  });
}

export function LiveCategoryCount({
  initialCount,
  collectionSlug,
  collectionId,
  collectionName,
}: {
  initialCount: number;
  collectionSlug: string;
  collectionId: string;
  collectionName: string;
}) {
  const [count, setCount] = useState<number>(initialCount);

  useEffect(() => {
    const syncCount = () => {
      fetch("/api/v1/products?_t=" + Date.now())
        .then((res) => res.json())
        .then((data) => {
          const all = Array.isArray(data.products) ? data.products : Array.isArray(data) ? data : [];
          if (all.length > 0) {
            setCount(filterCategoryProducts(all, collectionSlug, collectionId, collectionName).length);
          }
        })
        .catch(() => {});
    };
    syncCount();
    window.addEventListener("product-updated", syncCount);
    return () => window.removeEventListener("product-updated", syncCount);
  }, [collectionSlug, collectionId, collectionName]);

  return (
    <span className="block font-serif text-2xl font-bold text-[#C95745]">
      {count}
    </span>
  );
}

export function CollectionProductGridClient({
  initialProducts,
  collectionSlug,
  collectionId,
  collectionName,
}: CollectionProductGridClientProps) {
  const [products, setProducts] = useState<any[]>(initialProducts);
  const [sortBy, setSortBy] = useState<"all" | "new" | "alphabetic">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const wishlist = useWishlist();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync with initialProducts when prop changes
  useEffect(() => {
    if (Array.isArray(initialProducts)) {
      setProducts(initialProducts);
    }
  }, [initialProducts]);

  // Derived sorted / filtered products based on active sort
  const displayProducts = useMemo(() => {
    const list = [...products];
    if (sortBy === "alphabetic") {
      return list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }
    if (sortBy === "new") {
      return list.filter((p) => p.isNewArrival || p.is_new_arrival);
    }
    return list;
  }, [products, sortBy]);

  // Live Database Rehydration: ensures products added or edited in /admin reflect immediately
  useEffect(() => {
    fetch("/api/v1/products?_t=" + Date.now())
      .then((res) => res.json())
      .then((data) => {
        const all = Array.isArray(data.products) ? data.products : (Array.isArray(data) ? data : []);
        if (all.length > 0) {
          // Always sync, including empty results, so removals/deactivations reflect
          setProducts(filterCategoryProducts(all, collectionSlug, collectionId, collectionName));
        }
      })
      .catch(() => {});
  }, [collectionSlug, collectionId, collectionName]);

  return (
    <section className="max-w-7xl mx-auto px-6 py-16 sm:py-24">
      {/* Products Heading & Filter Trigger */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-6 border-b border-[#EDEAE4] gap-4">
        <div>
          <span className="text-xs md:text-sm text-[#333333]/70 font-medium block mb-1">
            Showing all {products.length} results
          </span>
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#101B38]">
            {collectionName} Series
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Quick Sort Bar: All | New Arrivals | Alphabetic */}
          <div className="inline-flex items-center rounded border border-[#EDEAE4] bg-white p-1 shadow-xs">
            <button
              onClick={() => setSortBy("all")}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                sortBy === "all"
                  ? "bg-[#101B38] text-[#FCFBF8]"
                  : "text-[#333333] hover:text-[#101B38]"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setSortBy("new")}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                sortBy === "new"
                  ? "bg-[#101B38] text-[#FCFBF8]"
                  : "text-[#333333] hover:text-[#101B38]"
              }`}
            >
              New Arrivals
            </button>
            <button
              onClick={() => setSortBy("alphabetic")}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                sortBy === "alphabetic"
                  ? "bg-[#101B38] text-[#FCFBF8]"
                  : "text-[#333333] hover:text-[#101B38]"
              }`}
            >
              Alphabetic
            </button>
          </div>

          <div className="flex items-center border border-[#EDEAE4] rounded-[2px] overflow-hidden bg-[#FCFBF8]">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-2 transition-colors cursor-pointer ${
                viewMode === "grid" ? "bg-[#EDEAE4] text-[#101B38]" : "text-gray-400 hover:text-[#101B38]"
              }`}
              title="Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`p-2 transition-colors cursor-pointer ${
                viewMode === "list" ? "bg-[#EDEAE4] text-[#101B38]" : "text-gray-400 hover:text-[#101B38]"
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === "list" ? (
        <div className="space-y-4">
          {displayProducts.map((prod) => {
            const inWishlist = mounted ? wishlist.hasItem(prod.id, prod.slug) : false;
            const collLabel =
              prod.collection ||
              prod.collection_name ||
              (prod.category || prod.category_name ? `${prod.category || prod.category_name} Collection` : `${collectionName} Collection`);
            return (
              <div
                key={prod.id || prod.slug}
                className="bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] overflow-hidden shadow-xs hover:border-[#101B38]/30 p-5 flex flex-col md:flex-row gap-6 transition-all duration-300 group"
              >
                <div className="relative w-full md:w-56 h-48 overflow-hidden rounded-[2px] bg-[#EDEAE4] flex-shrink-0">
                  <Link href={`/product/${prod.slug}`} className="block w-full h-full">
                    <img
                      src={resolveProductImage(prod.images?.[0] || prod.thumbnail, prod.categoryId || prod.category_id, 0)}
                      alt={prod.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </Link>
                  {Boolean(prod.isNewArrival || prod.is_new_arrival) && (
                    <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
                      <span className="text-[9px] font-semibold tracking-wider text-[#FCFBF8] bg-[#C95745] px-2.5 py-0.5 rounded-[2px] uppercase">
                        NEW
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex-grow flex flex-col justify-between py-1">
                  <div className="space-y-2">
                    <Link href={`/product/${prod.slug}`} className="block">
                      <h3 className="font-serif text-2xl font-bold text-[#101B38] group-hover:text-[#C95745] transition-colors">
                        {prod.name}
                      </h3>
                    </Link>
                    <p className="text-xs font-medium text-[#333333]/70 tracking-wider uppercase">
                      {collLabel.endsWith("Collection") ? collLabel : `${collLabel} Collection`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#EDEAE4] pt-4 mt-4">
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => (inWishlist ? wishlist.removeItem(prod.id, prod.slug) : wishlist.addItem(prod.id))}
                        className={`p-2.5 rounded-[2px] border transition-all cursor-pointer ${
                          inWishlist
                            ? "bg-red-50 border-red-200 text-[#C95745]"
                            : "border-[#333333]/20 text-[#333333]/60 hover:text-[#101B38] hover:border-[#101B38]"
                        }`}
                        title={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
                      >
                        <Heart className={`w-4 h-4 ${inWishlist ? "fill-[#C95745] text-[#C95745]" : ""}`} />
                      </button>
                      <Link
                        href={`/product/${prod.slug}`}
                        className="bg-[#101B38] text-[#FCFBF8] text-xs font-medium tracking-wider uppercase px-5 py-2.5 rounded-[2px] hover:bg-[#C95745] transition-colors"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${displayProducts.length <= 2 ? "md:grid-cols-2 max-w-4xl mx-auto" : "md:grid-cols-2 lg:grid-cols-3"} gap-6 md:gap-8`}>
          {displayProducts.map((prod) => (
            <ProductCard key={prod.id || prod.slug} product={prod} />
          ))}
        </div>
      )}
    </section>
  );
}
