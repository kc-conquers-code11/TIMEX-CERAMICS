"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Layers,
  Plus,
  Search,
  ExternalLink,
  Edit3,
  Trash2,
  Image as ImageIcon,
  Check,
  AlertCircle,
  X,
  Upload,
  RefreshCw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Link2,
  Globe,
} from "lucide-react";
import { MediaManagerClient } from "../media/MediaManagerClient";

export interface CategoryFaqItem {
  id?: string;
  categoryId?: string;
  category_id?: string;
  question: string;
  answer: string;
  displayOrder?: number;
  order?: number;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryData {
  id: string;
  name: string;
  slug: string;
  description?: string;
  banner?: string;
  image?: string;
  parentId?: string | null;
  parentName?: string | null;
  url?: string;
  status?: "published" | "draft" | string;
  order?: number;
  seoTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  secondaryKeywords?: string;
  canonicalUrl?: string;
  robotsIndex?: boolean;
  robotsFollow?: boolean;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  twitterCard?: string;
  schemaType?: string;
  schemaJson?: string;
  showInNav?: boolean;
  showInExplore?: boolean;
  showInWorldOfTiles?: boolean;
  customCode?: string;
  redirectUrls?: string[];
  createdAt?: string;
  updatedAt?: string;
  productCount?: number;
  isBase?: boolean;
  faqs?: CategoryFaqItem[];
  subcategories?: string[];
  assignedProductIds?: string[];
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeCollectionUrl(raw: string, fallbackSlug: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return `/product-category/${fallbackSlug}`;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  let rel = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (rel.length > 1 && rel.endsWith("/")) rel = rel.slice(0, -1);
  return rel;
}

export function ProductCategoriesManagerClient() {
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);

  // Notification feedback
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [originalIdentifier, setOriginalIdentifier] = useState("");
  const [currentCat, setCurrentCat] = useState<CategoryData | null>(null);
  const [activeTab, setActiveTab] = useState<"general" | "media">("general");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Media picker modal
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<CategoryData | null>(null);
  const [deleting, setDeleting] = useState(false);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4500);
  };

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/taxonomies/categories?_t=${Date.now()}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.categories)) {
        setCategories(data.categories);
      } else if (Array.isArray(data)) {
        setCategories(data);
      }
    } catch (err: any) {
      console.error("Failed to load categories:", err);
      showNotification("error", "Failed to load categories: " + (err.message || "Network error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, pageSize]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return categories.filter((cat) => {
      const matchesSearch =
        !q ||
        (cat.name || "").toLowerCase().includes(q) ||
        (cat.slug || "").toLowerCase().includes(q) ||
        (cat.url || "").toLowerCase().includes(q) ||
        (cat.description || "").toLowerCase().includes(q) ||
        (cat.seoTitle || "").toLowerCase().includes(q);

      const catStatus = cat.status || "published";
      const matchesStatus = statusFilter === "all" || catStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [categories, searchQuery, statusFilter]);

  const totalFiltered = filteredCategories.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);

  const paginatedCategories = useMemo(() => {
    return filteredCategories.slice(startIndex, endIndex);
  }, [filteredCategories, startIndex, endIndex]);

  const handleCreateNew = () => {
    const newCat: CategoryData = {
      id: "",
      name: "",
      slug: "",
      url: "/product-category/",
      description: "",
      banner: "",
      image: "",
      status: "published",
      order: categories.length + 1,
      seoTitle: "",
      metaDescription: "",
      focusKeyword: "",
      secondaryKeywords: "",
      canonicalUrl: "",
      robotsIndex: true,
      robotsFollow: true,
      ogTitle: "",
      ogDescription: "",
      ogImage: "",
      twitterTitle: "",
      twitterDescription: "",
      schemaType: "CollectionPage",
      showInNav: true,
      showInWorldOfTiles: true,
    };
    setCurrentCat(newCat);
    setOriginalIdentifier("");
    setIsNewCategory(true);
    setActiveTab("general");
    setIsModalOpen(true);
  };

  const handleEdit = (cat: CategoryData) => {
    const resolvedUrl = cat.url || `/product-category/${cat.slug}`;
    setCurrentCat({
      ...cat,
      url: resolvedUrl,
      robotsIndex: cat.robotsIndex !== false,
      robotsFollow: cat.robotsFollow !== false,
      schemaType: cat.schemaType || "CollectionPage",
    });
    setOriginalIdentifier(cat.id || cat.slug);
    setIsNewCategory(false);
    setActiveTab("general");
    setIsModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const targetId = deleteTarget.id || deleteTarget.slug;
      const res = await fetch(
        `/api/v1/taxonomies/category/${encodeURIComponent(targetId)}?force=true`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification("success", `Collection "${deleteTarget.name}" deleted successfully.`);
        setDeleteTarget(null);
        await fetchCategories();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("timex-taxonomy-updated"));
        }
      } else {
        showNotification("error", data.error || data.message || "Failed to delete collection.");
      }
    } catch (err: any) {
      showNotification("error", "Failed to delete: " + (err.message || "Network error"));
    } finally {
      setDeleting(false);
    }
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentCat) return;

    setUploadingImage(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/v1/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload photo");
      }
      const uploadedUrl = data.url || data.media?.url;
      if (uploadedUrl) {
        setCurrentCat((prev) =>
          prev
            ? {
                ...prev,
                banner: uploadedUrl,
                image: uploadedUrl,
                ogImage: prev.ogImage || uploadedUrl,
              }
            : null
        );
        showNotification("success", "Collection photo uploaded. Click Save Collection to persist.");
      }
    } catch (err: any) {
      showNotification("error", err.message || "Failed to upload collection photo.");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCat || !currentCat.name.trim()) {
      showNotification("error", "Collection title is required.");
      return;
    }

    const derivedSlug = slugify(currentCat.slug || currentCat.name);
    if (!derivedSlug) {
      showNotification("error", "A valid URL slug is required.");
      return;
    }

    const cleanUrl = normalizeCollectionUrl(currentCat.url || "", derivedSlug);
    const banner = (currentCat.banner || currentCat.image || "").trim();

    const payload: Record<string, any> = {
      ...currentCat,
      name: currentCat.name.trim(),
      slug: derivedSlug,
      url: cleanUrl,
      banner,
      image: banner,
    };
    if (!isNewCategory) {
      // Preserve stored SEO fields untouched in DB when editing via Product Categories
      delete payload.seoTitle;
      delete payload.metaDescription;
      delete payload.focusKeyword;
      delete payload.secondaryKeywords;
      delete payload.canonicalUrl;
      delete payload.robotsIndex;
      delete payload.robotsFollow;
      delete payload.ogTitle;
      delete payload.ogDescription;
      delete payload.ogImage;
      delete payload.twitterTitle;
      delete payload.twitterDescription;
      delete payload.twitterImage;
      delete payload.twitterCard;
      delete payload.schemaType;
      delete payload.schemaJson;
    } else {
      payload.ogImage = (currentCat.ogImage || banner).trim();
      payload.canonicalUrl = (currentCat.canonicalUrl || cleanUrl).trim();
    }

    setSaving(true);
    try {
      const endpoint = isNewCategory
        ? "/api/v1/taxonomies/category"
        : `/api/v1/taxonomies/category/${encodeURIComponent(originalIdentifier || payload.id || payload.slug)}`;
      const method = isNewCategory ? "POST" : "PUT";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showNotification("success", `Collection "${payload.name}" saved successfully.`);
        setIsModalOpen(false);
        await fetchCategories();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("timex-taxonomy-updated"));
        }
      } else {
        showNotification("error", data.error || data.message || "Failed to save collection.");
      }
    } catch (err: any) {
      showNotification("error", "Failed to save: " + (err.message || "Network error"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto min-h-screen text-gray-200">
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#c5a880]/15 flex items-center justify-center border border-[#c5a880]/30 text-[#c5a880]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-serif font-bold text-white tracking-tight">
                Product Categories
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Manage collections, category photos, titles, links/URLs, and SEO metadata across the storefront.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchCategories}
            disabled={loading}
            className="p-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl border border-white/10 transition-colors cursor-pointer"
            title="Refresh collections"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={handleCreateNew}
            className="px-4 py-2.5 bg-[#c5a880] hover:bg-[#b0936d] text-black font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-lg shadow-[#c5a880]/20"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Collection</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 animate-in fade-in duration-200 ${
            notification.type === "success"
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
              : "bg-red-500/15 border border-red-500/30 text-red-300"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Search & Status Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#0d1424] p-3.5 rounded-2xl border border-white/10">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search collections by title, URL, slug, or SEO title..."
            className="w-full bg-[#070b14] border border-white/10 rounded-xl pl-10 pr-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
          />
        </div>

        <div className="sm:col-span-4 flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full bg-[#070b14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#c5a880] cursor-pointer"
          >
            <option value="all">All Collections ({categories.length})</option>
            <option value="published">Published ({categories.filter((c) => (c.status || "published") === "published").length})</option>
            <option value="draft">Draft / Hidden ({categories.filter((c) => c.status === "draft").length})</option>
          </select>
        </div>
      </div>

      {/* Categories Grid */}
      {loading ? (
        <div className="py-20 text-center text-gray-400 space-y-3">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#c5a880]" />
          <p className="text-xs">Loading collections...</p>
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-white/10 rounded-2xl p-8 bg-white/[0.02] space-y-3">
          <Layers className="w-10 h-10 text-gray-500 mx-auto opacity-50" />
          <p className="text-sm font-semibold text-gray-300">No collections found</p>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            Try adjusting your search or filter, or click Add New Collection to create one.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedCategories.map((cat) => {
              const imgUrl = cat.banner || cat.image || cat.ogImage || "";
              const isDraft = cat.status === "draft";
              const targetHref = cat.url || `/product-category/${cat.slug}`;

              return (
                <div
                  key={cat.id || cat.slug}
                  className="bg-[#0d1424] border border-white/10 hover:border-[#c5a880]/50 rounded-2xl overflow-hidden transition-all duration-200 flex flex-col group shadow-lg"
                >
                  {/* Banner Photo */}
                  <div className="h-36 bg-[#070b14] relative overflow-hidden border-b border-white/10">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-600 bg-gradient-to-br from-white/5 to-white/0">
                        <ImageIcon className="w-8 h-8 opacity-40" />
                      </div>
                    )}

                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border backdrop-blur-sm ${
                          isDraft
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                            : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                        }`}
                      >
                        {cat.status || "published"}
                      </span>

                      {cat.productCount !== undefined && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/65 text-gray-200 border border-white/15 backdrop-blur-sm">
                          {cat.productCount} Tiles
                        </span>
                      )}
                    </div>

                    <div className="absolute top-2.5 right-2.5">
                      <Link
                        href={targetHref}
                        target="_blank"
                        className="p-1.5 rounded-lg bg-black/65 hover:bg-[#c5a880] text-white hover:text-black transition-colors border border-white/20 backdrop-blur-sm block"
                        title={`View public page: ${targetHref}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-white group-hover:text-[#c5a880] transition-colors">
                        {cat.name}
                      </h3>
                      <div className="flex items-center gap-1 text-[11px] text-[#c5a880]/90 font-mono mt-0.5 truncate">
                        <Link2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{targetHref}</span>
                      </div>
                      {cat.description && (
                        <p className="text-xs text-gray-400 line-clamp-2 mt-2 leading-relaxed">
                          {cat.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[11px] text-gray-500">
                        <span>Order: #{cat.order || 0}</span>
                        {cat.seoTitle && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            SEO
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(cat)}
                          className="px-2.5 py-1.5 bg-white/5 hover:bg-[#c5a880] text-gray-300 hover:text-black text-xs font-semibold rounded-lg border border-white/10 transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          className="p-1.5 bg-red-500/10 hover:bg-red-500/25 text-red-400 rounded-lg border border-red-500/20 transition-colors cursor-pointer"
                          title={`Delete ${cat.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls Bar matching Admin standard */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-[#0d1424] border border-white/10 rounded-2xl text-xs text-gray-400">
            <div className="flex items-center gap-3">
              <span>
                Showing <strong className="text-white">{startIndex + 1}</strong>–
                <strong className="text-white">{endIndex}</strong> of{" "}
                <strong className="text-white">{totalFiltered}</strong> collections
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-gray-400">Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="bg-[#070b14] border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-[#c5a880] cursor-pointer"
                >
                  <option value={6}>6</option>
                  <option value={9}>9</option>
                  <option value={12}>12</option>
                  <option value={24}>24</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage <= 1}
                className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (page) => page === 1 || page === totalPages || Math.abs(page - safeCurrentPage) <= 2
                  )
                  .map((page, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && page - prev > 1;
                    return (
                      <React.Fragment key={page}>
                        {showEllipsis && <span className="px-1 text-gray-500">...</span>}
                        <button
                          type="button"
                          onClick={() => setCurrentPage(page)}
                          className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            page === safeCurrentPage
                              ? "bg-[#c5a880] text-black font-bold"
                              : "bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10"
                          }`}
                        >
                          {page}
                        </button>
                      </React.Fragment>
                    );
                  })}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* EDIT / CREATE COLLECTION MODAL */}
      {isModalOpen && currentCat && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !saving && setIsModalOpen(false)}
        >
          <div
            className="bg-[#0e1628] border border-white/15 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-[#c5a880]" />
                <h3 className="text-base font-serif font-bold text-white">
                  {isNewCategory ? "Add New Collection" : `Edit Collection: ${currentCat.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !saving && setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Section Tabs */}
            <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
              <button
                type="button"
                onClick={() => setActiveTab("general")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "general"
                    ? "bg-[#c5a880] text-black"
                    : "bg-white/5 text-gray-300 hover:text-white"
                }`}
              >
                General & Link
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("media")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "media"
                    ? "bg-[#c5a880] text-black"
                    : "bg-white/5 text-gray-300 hover:text-white"
                }`}
              >
                Collection Photo
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {activeTab === "general" && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-gray-300 block mb-1.5">
                      Collection Title <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={currentCat.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        setCurrentCat((prev) => {
                          if (!prev) return null;
                          if (isNewCategory) {
                            const nextSlug = slugify(name);
                            return {
                              ...prev,
                              name,
                              slug: nextSlug,
                              url: nextSlug ? `/product-category/${nextSlug}` : "/product-category/",
                            };
                          }
                          return { ...prev, name };
                        });
                      }}
                      className="w-full bg-[#070b14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                      placeholder="e.g. Brick, Marble, Hexagon"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1.5">
                        Collection Link / URL <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={currentCat.url || `/product-category/${currentCat.slug || ""}`}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const match = raw.match(/^\/?(?:product-category|collections)\/([^/?#]+)/i);
                          setCurrentCat((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  url: raw,
                                  slug: match && match[1] ? slugify(match[1]) : prev.slug,
                                }
                              : null
                          );
                        }}
                        className="w-full bg-[#070b14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-[#c5a880] font-mono focus:outline-none focus:border-[#c5a880]"
                        placeholder="/product-category/brick"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1.5">
                        URL Slug <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={currentCat.slug}
                        onChange={(e) => {
                          const nextSlug = slugify(e.target.value);
                          setCurrentCat((prev) => {
                            if (!prev) return null;
                            const oldDefaultUrl = `/product-category/${prev.slug}`;
                            const keepSynced =
                              !prev.url || prev.url === oldDefaultUrl || prev.url === "/product-category/";
                            return {
                              ...prev,
                              slug: nextSlug,
                              url: keepSynced ? `/product-category/${nextSlug}` : prev.url,
                            };
                          });
                        }}
                        className="w-full bg-[#070b14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-[#c5a880]"
                        placeholder="e.g. brick"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-300 block mb-1.5">Description</label>
                    <textarea
                      rows={3}
                      value={currentCat.description || ""}
                      onChange={(e) =>
                        setCurrentCat((prev) => (prev ? { ...prev, description: e.target.value } : null))
                      }
                      className="w-full bg-[#070b14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                      placeholder="Brief collection intro shown on frontend cards and category header..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1.5">Display Order</label>
                      <input
                        type="number"
                        value={currentCat.order ?? 1}
                        onChange={(e) =>
                          setCurrentCat((prev) =>
                            prev ? { ...prev, order: parseInt(e.target.value, 10) || 0 } : null
                          )
                        }
                        className="w-full bg-[#070b14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1.5">Status</label>
                      <select
                        value={currentCat.status || "published"}
                        onChange={(e) =>
                          setCurrentCat((prev) => (prev ? { ...prev, status: e.target.value } : null))
                        }
                        className="w-full bg-[#070b14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880] cursor-pointer"
                      >
                        <option value="published">Published (Live)</option>
                        <option value="draft">Draft (Hidden)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-1">
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentCat.showInNav !== false}
                        onChange={(e) =>
                          setCurrentCat((prev) => (prev ? { ...prev, showInNav: e.target.checked } : null))
                        }
                        className="rounded border-white/20 bg-[#070b14] text-[#c5a880]"
                      />
                      <span>Show in Navigation Menu</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentCat.showInWorldOfTiles !== false}
                        onChange={(e) =>
                          setCurrentCat((prev) =>
                            prev ? { ...prev, showInWorldOfTiles: e.target.checked } : null
                          )
                        }
                        className="rounded border-white/20 bg-[#070b14] text-[#c5a880]"
                      />
                      <span>Show in World of Tiles & Collections Grid</span>
                    </label>
                  </div>
                </div>
              )}

              {activeTab === "media" && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-gray-300 block mb-1.5">
                      Collection Photo URL or Upload
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={currentCat.banner || currentCat.image || ""}
                        onChange={(e) =>
                          setCurrentCat((prev) =>
                            prev ? { ...prev, banner: e.target.value, image: e.target.value } : null
                          )
                        }
                        placeholder="https://... or /uploads/..."
                        className="flex-1 min-w-[200px] bg-[#070b14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                      />

                      <label className="px-3.5 py-2.5 bg-[#c5a880]/15 hover:bg-[#c5a880] text-[#c5a880] hover:text-black border border-[#c5a880]/30 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingImage ? "Uploading..." : "Upload Photo"}</span>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleImageFileUpload}
                          disabled={uploadingImage}
                          className="hidden"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => setIsMediaPickerOpen(true)}
                        className="px-3.5 py-2.5 bg-white/10 hover:bg-white/15 text-gray-200 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Media Library</span>
                      </button>
                    </div>
                  </div>

                  {(currentCat.banner || currentCat.image) && (
                    <div className="mt-2 rounded-xl overflow-hidden border border-white/10 bg-[#070b14] h-48 relative">
                      <img
                        src={currentCat.banner || currentCat.image}
                        alt="Collection photo preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-4 border-t border-white/10 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#c5a880] hover:bg-[#b0936d] text-black font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md shadow-[#c5a880]/20 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? "Saving..." : "Save Collection"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="bg-[#0d1424] border border-white/10 p-6 rounded-2xl max-w-md w-full space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-red-400">
              <Trash2 className="w-6 h-6 shrink-0" />
              <h3 className="font-serif text-lg font-bold text-white">Delete Collection?</h3>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              Are you sure you want to delete{" "}
              <strong className="text-white">&ldquo;{deleteTarget.name}&rdquo;</strong> (
              <span className="font-mono text-[#c5a880]">
                {deleteTarget.url || `/product-category/${deleteTarget.slug}`}
              </span>
              )? It will be removed from the catalog, navigation menus, and storefront grids.
            </p>

            {(deleteTarget.productCount || 0) > 0 && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  This collection currently contains <strong>{deleteTarget.productCount}</strong> tile(s).
                  The products themselves will remain safe in the catalog.
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-lg flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleting ? "Deleting..." : "Confirm Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Media Picker Modal */}
      {isMediaPickerOpen && (
        <div className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1628] border border-white/15 rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-sm font-bold text-white">Select Collection Photo from Media Library</h3>
              <button
                type="button"
                onClick={() => setIsMediaPickerOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <MediaManagerClient
              isPickerMode={true}
              onSelectMedia={(item: any) => {
                if (item?.url && currentCat) {
                  setCurrentCat({
                    ...currentCat,
                    banner: item.url,
                    image: item.url,
                    ogImage: currentCat.ogImage || item.url,
                  });
                  setIsMediaPickerOpen(false);
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
