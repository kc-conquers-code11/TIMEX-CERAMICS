"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Trash2,
  ShoppingBag,
  FileText,
} from "lucide-react";
import { useWishlist } from "@/store/useWishlist";
import { MOCK_PRODUCTS } from "@/data/products";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { getProductDefaultImage, mergeProductVariantMetadata } from "@/utils/productImages";
import { resolveProductCollection } from "@/utils/productCollection";
import { buildWishlistToCatalogueUrl } from "@/utils/catalogueTransfer";

interface WishlistClientProps {
  initialProducts?: any[];
}

export function WishlistClient({ initialProducts = [] }: WishlistClientProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  const safeInitial = useMemo(() => {
    const source = Array.isArray(initialProducts) && initialProducts.length > 0
      ? initialProducts
      : MOCK_PRODUCTS;
    return source.filter(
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

  const [allProducts, setAllProducts] = useState<any[]>(safeInitial);
  const wishlist = useWishlist();

  useEffect(() => {
    let isCancelled = false;
    queueMicrotask(() => {
      if (!isCancelled) setMounted(true);
    });

    fetch("/api/v1/products?activeOnly=true&_t=" + Date.now())
      .then((res) => res.json())
      .then((data) => {
        if (!isCancelled && data.products && Array.isArray(data.products)) {
          const activeProducts = data.products
            .filter(
              (p: any) =>
                !p.is_trashed &&
                p.isActive !== false &&
                p.is_active !== false &&
                String(p.status || "").toLowerCase() !== "draft" &&
                String(p.status || "").toLowerCase() !== "inactive"
            )
            .map((apiProd: any) => {
              const ssrProd = safeInitial.find(
                (sp) =>
                  (sp.id && sp.id === apiProd.id) ||
                  (sp.slug && sp.slug === apiProd.slug)
              );
              return mergeProductVariantMetadata(ssrProd, apiProd);
            });
          setAllProducts(activeProducts);
        }
      })
      .catch((err) => {
        console.warn("Failed to fetch live products for wishlist, using initial catalog:", err);
      });

    return () => {
      isCancelled = true;
    };
  }, [safeInitial]);

  // Fetch any missing individual products if not present in allProducts
  useEffect(() => {
    if (!mounted || wishlist.items.length === 0) return;
    const missingIds = wishlist.items.filter(
      (id) =>
        !allProducts.some(
          (p) =>
            p.id === id ||
            p.slug === id ||
            (p.code && p.code.toLowerCase() === String(id).toLowerCase())
        )
    );
    if (missingIds.length === 0) return;

    missingIds.forEach((missingId) => {
      fetch(`/api/v1/products/${encodeURIComponent(missingId)}?activeOnly=true&_t=` + Date.now())
        .then((res) => res.json())
        .then((data) => {
          const prod = data?.product;
          if (
            data.success &&
            prod &&
            !prod.is_trashed &&
            prod.isActive !== false &&
            prod.is_active !== false &&
            String(prod.status || "").toLowerCase() !== "draft" &&
            String(prod.status || "").toLowerCase() !== "inactive"
          ) {
            setAllProducts((prev) => {
              if (prev.some((p) => p.id === prod.id || p.slug === prod.slug)) {
                return prev;
              }
              return [...prev, prod];
            });
          }
        })
        .catch(() => {});
    });
  }, [mounted, wishlist.items, allProducts]);

  // Compute matched saved products without duplicates
  const savedProducts = useMemo(() => {
    if (!mounted) return [];
    const results: any[] = [];
    const seen = new Set<string>();

    for (const savedId of wishlist.items) {
      if (!savedId) continue;
      const prod = allProducts.find(
        (p) =>
          p.id === savedId ||
          p.slug === savedId ||
          (p.code && p.code.toLowerCase() === savedId.toLowerCase())
      );
      if (prod) {
        const key = prod.id || prod.slug;
        if (!seen.has(key)) {
          seen.add(key);
          results.push(prod);
        }
      }
    }
    return results;
  }, [wishlist.items, allProducts, mounted]);

  const handleCreateCatalogue = () => {
    if (savedProducts.length === 0) return;
    const targetUrl = buildWishlistToCatalogueUrl(savedProducts);
    router.push(targetUrl);
  };

  return (
    <div className="py-16 pb-24 min-h-screen bg-[#F7F5F0] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 relative z-10">
        {/* Breadcrumbs */}
        <nav className="text-[10px] text-[#333333]/60 font-medium tracking-[0.25em] uppercase flex items-center space-x-2 mb-8">
          <Link href="/" className="hover:text-[#C95745] transition-colors duration-300">Home</Link>
          <span>/</span>
          <span className="text-[#C95745]">Saved Wishlist</span>
        </nav>

        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#EDEAE4] pb-8 mb-12 gap-6">
          <div className="space-y-3">
            <span className="text-[10px] tracking-[0.3em] text-[#C95745] font-semibold uppercase block">
              Personal Collection
            </span>
            <h1 className="font-serif text-3xl md:text-5xl font-bold text-[#101B38] leading-tight tracking-tight">
              Saved Wishlist
            </h1>
            <p className="text-xs md:text-sm text-[#333333]/70 font-light max-w-xl leading-relaxed">
              Review and manage your selected vitrified slabs and designer tile series, or create a custom PDF catalogue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {savedProducts.length > 0 && (
              <Button
                type="button"
                onClick={handleCreateCatalogue}
                variant="gold"
                size="sm"
                className="text-[11px] tracking-wider uppercase font-semibold rounded-[2px]"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Create Catalogue</span>
              </Button>
            )}

            <Link href="/products">
              <Button variant="outline" size="sm" className="text-[11px] tracking-wider uppercase font-medium flex items-center space-x-2 border-[#333333] text-[#101B38] hover:bg-[#101B38] hover:text-[#FCFBF8] rounded-[2px]">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Continue Shopping</span>
              </Button>
            </Link>

            {savedProducts.length > 0 && (
              <button
                type="button"
                onClick={() => wishlist.clearWishlist()}
                className="text-[11px] font-medium text-[#333333]/60 hover:text-[#C95745] uppercase tracking-wider underline transition-colors cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {savedProducts.length === 0 ? (
          <div className="py-24 text-center space-y-6 bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] p-12 shadow-xs max-w-2xl mx-auto">
            <div className="w-16 h-16 bg-[#EDEAE4] text-[#C95745] rounded-[2px] flex items-center justify-center mx-auto">
              <Heart className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="font-serif text-2xl font-bold text-[#101B38]">Your Wishlist is Empty</h2>
              <p className="text-xs text-[#333333]/70 font-light max-w-md mx-auto leading-relaxed">
                You haven&apos;t saved any tile collections or vitrified slabs yet. Explore our curated series to bookmark your favorite designs.
              </p>
            </div>
            <div className="pt-4">
              <Link href="/products">
                <Button className="text-xs font-medium tracking-wider uppercase px-8 py-3.5 rounded-[2px] bg-[#101B38] hover:bg-[#C95745] text-[#FCFBF8] transition-colors">
                  Explore Collections &rarr;
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          /* Grid List of Saved Products */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {savedProducts.map((prod) => {
              const collectionInfo = resolveProductCollection(prod);
              const collectionName = collectionInfo.name;
              const displayImage = getProductDefaultImage(prod);
              const productHref = `/product/${prod.slug}`;

              return (
                <Card
                  key={prod.id || prod.slug}
                  className="bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] overflow-hidden shadow-xs hover:border-[#101B38]/30 transition-all duration-300 flex flex-col group h-full"
                >
                  {/* Thumbnail Image Header */}
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#EDEAE4] border-b border-[#EDEAE4]">
                    <Link href={productHref} className="block w-full h-full">
                      <img
                        src={displayImage}
                        alt={prod.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                    </Link>

                    <button
                      type="button"
                      onClick={() => wishlist.removeItem(prod.id, prod.slug)}
                      className="absolute top-3 right-3 z-10 p-2 rounded-[2px] bg-[#FCFBF8]/90 border border-[#EDEAE4] text-[#333333]/60 hover:text-[#C95745] cursor-pointer transition-colors"
                      title="Remove from Wishlist"
                      aria-label="Remove from Wishlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Body Content */}
                  <div className="p-6 flex-grow flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <span className="text-[10px] text-[#333333]/60 font-medium block uppercase tracking-widest">
                        {collectionName}
                      </span>
                      <Link href={productHref} className="block">
                        <h3 className="font-serif text-xl font-bold text-[#101B38] group-hover:text-[#C95745] transition-colors duration-300 leading-snug">
                          {prod.name}
                        </h3>
                      </Link>
                    </div>

                    {/* Details Link */}
                    <div className="border-t border-[#EDEAE4] pt-4 mt-2">
                      <Link href={productHref} className="block w-full">
                        <Button size="sm" className="w-full py-2.5 text-[10px] tracking-wider uppercase font-medium text-center bg-[#101B38] text-[#FCFBF8] hover:bg-[#C95745] rounded-[2px]">
                          Details
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
