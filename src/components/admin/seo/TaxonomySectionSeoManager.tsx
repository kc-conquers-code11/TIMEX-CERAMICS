"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Edit,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  X,
  Save,
  Globe,
  Share2,
  Code,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  AdminCheckbox,
  BulkActionBar,
  BulkActionType,
  BulkConfirmModal,
} from "../BulkActionsControls";

export type TaxonomySectionKey =
  | "tiles-from"
  | "material"
  | "finish"
  | "shape"
  | "size"
  | "uses"
  | "space"
  | "color";

export interface TaxonomySeoItem {
  id: string;
  sectionKey: TaxonomySectionKey;
  filterKey: string;
  filterValue: string;
  name: string;
  title: string;
  slug: string;
  page_path: string;
  eyebrow: string;
  page_description: string;
  body_content: string;
  hexCode?: string;
  status: "published" | "draft";
  isDefault?: boolean;
  seo_title: string;
  meta_description: string;
  focus_keyword: string;
  secondary_keywords: string[];
  canonical_url: string;
  robots_index: boolean;
  robots_follow: boolean;
  og_title: string;
  og_description: string;
  og_image: string;
  twitter_title: string;
  twitter_description: string;
  twitter_image: string;
  twitter_card: string;
  schema_type: string;
  schema_data: string;
  seo_score: number;
  updated_at?: string;
}

interface TaxonomySectionSeoManagerProps {
  sectionKey: TaxonomySectionKey;
  sectionLabel: string;
  externalSearchQuery?: string;
  refreshSignal?: number;
  createTrigger?: number;
  hideToolbarSearch?: boolean;
}

const SLUG_SUFFIX_BY_SECTION: Record<TaxonomySectionKey, string> = {
  "tiles-from": "-tiles",
  material: "-tiles",
  finish: "-finish-tiles",
  shape: "-shape-tiles",
  size: "-size-tiles",
  uses: "-tiles",
  space: "-tiles",
  color: "-color-tiles",
};

function slugifyText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function suggestSlug(name: string, sectionKey: TaxonomySectionKey): string {
  if (!name.trim()) return "";
  if (sectionKey === "size") {
    let cleaned = name.toLowerCase().trim();
    if (cleaned.includes("format")) {
      return cleaned.replace(/\s+tiles$/, "").replace(/\s+/g, "-") + "-size-tiles";
    }
    cleaned = cleaned.replace(/\s*x\s*/gi, "x").replace(/mm/gi, "");
    return `${cleaned}mm-size-tiles`;
  }
  const base = slugifyText(name);
  const suffix = SLUG_SUFFIX_BY_SECTION[sectionKey] || "";
  if (!suffix || base.endsWith(suffix)) {
    return base;
  }
  if (suffix.endsWith("-tiles")) {
    const legacySuffix = suffix.slice(0, -"-tiles".length);
    if (legacySuffix && base.endsWith(legacySuffix)) {
      return `${base}-tiles`;
    }
  }
  if (base.endsWith(suffix.replace(/^-/, ""))) {
    return `${base}-tiles`;
  }
  return `${base}${suffix}`;
}

export function TaxonomySectionSeoManager({
  sectionKey,
  sectionLabel,
  externalSearchQuery = "",
  refreshSignal = 0,
  createTrigger = 0,
}: TaxonomySectionSeoManagerProps) {
  const [items, setItems] = useState<TaxonomySeoItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Selection & Bulk delete
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<BulkActionType>("");
  const [confirmState, setConfirmState] = useState<{
    mode: "bulk" | "single";
    ids: string[];
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Slide-over Drawer Editor state (matches existing Page SEO Manager drawer design)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isNewItem, setIsNewItem] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [originalRefs, setOriginalRefs] = useState<{ id: string; slug: string; path: string }>({
    id: "",
    slug: "",
    path: "",
  });
  const [formData, setFormData] = useState<Record<string, any>>({});

  // Banner alert
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const showAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4500);
  };

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/seo/taxonomy-sections/${sectionKey}?_t=${Date.now()}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.items)) {
        setItems(data.items);
      } else {
        setItems([]);
      }
    } catch (err: any) {
      showAlert("error", `Failed to load ${sectionLabel} SEO items: ${err.message || "Network error"}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedIds([]);
    setBulkAction("");
    setCurrentPage(1);
    setIsDrawerOpen(false);
    loadItems();
  }, [sectionKey]);

  useEffect(() => {
    if (refreshSignal > 0) {
      loadItems();
    }
  }, [refreshSignal]);

  useEffect(() => {
    if (createTrigger > 0) {
      openCreateDrawer();
    }
  }, [createTrigger]);

  useEffect(() => {
    setCurrentPage(1);
  }, [externalSearchQuery, pageSize]);

  const filteredItems = useMemo(() => {
    const q = externalSearchQuery.toLowerCase().trim();
    return items.filter((item) => {
      if (!q) return true;
      return (
        (item.name || "").toLowerCase().includes(q) ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.slug || "").toLowerCase().includes(q) ||
        (item.page_path || "").toLowerCase().includes(q) ||
        (item.seo_title || "").toLowerCase().includes(q) ||
        (item.focus_keyword || "").toLowerCase().includes(q)
      );
    });
  }, [items, externalSearchQuery]);

  const totalFiltered = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);

  const paginatedItems = useMemo(() => {
    return filteredItems.slice(startIndex, endIndex);
  }, [filteredItems, startIndex, endIndex]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleIds = useMemo(() => paginatedItems.map((i) => i.id), [paginatedItems]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
  const someVisibleSelected = !allVisibleSelected && visibleIds.some((id) => selectedSet.has(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openCreateDrawer = () => {
    setIsNewItem(true);
    setSaveSuccess(false);
    setOriginalRefs({ id: "", slug: "", path: "" });
    setFormData({
      name: "",
      title: "",
      slug: "",
      page_path: "",
      eyebrow: "",
      filterValue: "",
      page_description: "",
      body_content: "",
      hexCode: "#C95745",
      status: "published",
      seo_title: "",
      meta_description: "",
      focus_keyword: "",
      secondary_keywords: "",
      canonical_url: "",
      robots_index: true,
      robots_follow: true,
      og_title: "",
      og_description: "",
      og_image: "https://www.timexceramic.com/images/og-image.jpg",
      twitter_title: "",
      twitter_description: "",
      twitter_image: "https://www.timexceramic.com/images/og-image.jpg",
      twitter_card: "summary_large_image",
      schema_type: "CollectionPage",
      schema_data: "",
    });
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (item: TaxonomySeoItem) => {
    setIsNewItem(false);
    setSaveSuccess(false);
    setOriginalRefs({ id: item.id, slug: item.slug, path: item.page_path });
    setFormData({
      ...item,
      secondary_keywords: Array.isArray(item.secondary_keywords)
        ? item.secondary_keywords.join(", ")
        : item.secondary_keywords || "",
      og_title: item.og_title || item.seo_title || item.title || item.name || "",
      og_description: item.og_description || item.meta_description || "",
      og_image: item.og_image || "",
      twitter_title: item.twitter_title || item.og_title || item.seo_title || item.title || item.name || "",
      twitter_description: item.twitter_description || item.og_description || item.meta_description || "",
      twitter_image: item.twitter_image || item.og_image || "",
      twitter_card: item.twitter_card || "summary_large_image",
      schema_type: item.schema_type || "CollectionPage",
      schema_data: item.schema_data || "",
      robots_index: item.robots_index !== false,
      robots_follow: item.robots_follow !== false,
    });
    setIsDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!String(formData.name || formData.title || "").trim()) {
      showAlert("error", "Page / item name is required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        originalId: originalRefs.id || undefined,
        originalSlug: originalRefs.slug || undefined,
        originalPath: originalRefs.path || undefined,
        secondary_keywords: String(formData.secondary_keywords || "")
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean),
      };

      const res = await fetch(`/api/v1/seo/taxonomy-sections/${sectionKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save item");
      }

      setSaveSuccess(true);
      showAlert(
        "success",
        isNewItem
          ? `Added "${formData.name || formData.title}" to ${sectionLabel} SEO.`
          : `Saved SEO metadata for "${formData.name || formData.title}".`
      );
      if (data.item) {
        setOriginalRefs({
          id: data.item.id || "",
          slug: data.item.slug || "",
          path: data.item.page_path || "",
        });
        setIsNewItem(false);
      }
      await loadItems();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("timex-taxonomy-updated"));
      }
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      showAlert("error", err.message || "Failed to save SEO changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmState || confirmState.ids.length === 0) return;
    setDeleting(true);
    try {
      let res: Response;
      if (confirmState.mode === "single" && confirmState.ids.length === 1) {
        res = await fetch(
          `/api/v1/seo/taxonomy-sections/${sectionKey}/${encodeURIComponent(confirmState.ids[0])}`,
          { method: "DELETE" }
        );
      } else {
        res = await fetch(`/api/v1/seo/taxonomy-sections/${sectionKey}/bulk-delete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: confirmState.ids }),
        });
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Delete failed");
      }

      const delCount = data.deletedCount || confirmState.ids.length;
      setSelectedIds((prev) => prev.filter((id) => !confirmState.ids.includes(id)));
      setConfirmState(null);
      setBulkAction("");
      showAlert("success", `Deleted ${delCount} ${sectionLabel} page(s).`);
      await loadItems();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("timex-taxonomy-updated"));
      }
    } catch (err: any) {
      showAlert("error", err.message || "Failed to delete selected item(s).");
    } finally {
      setDeleting(false);
    }
  };

  const titleLen = String(formData.seo_title || "").length;
  const descLen = String(formData.meta_description || "").length;

  return (
    <div className="space-y-4">
      {/* Feedback Alert */}
      {alert && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 ${
            alert.type === "success"
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
              : "bg-red-500/15 border border-red-500/30 text-red-300"
          }`}
        >
          {alert.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{alert.message}</span>
        </div>
      )}

      {/* Multi-Select & Bulk Delete Action Bar + Add Button */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <BulkActionBar
          className="flex-1"
          selectedCount={selectedIds.length}
          supportsDraft={false}
          selectAll={{
            checked: allVisibleSelected,
            indeterminate: someVisibleSelected,
            onChange: toggleSelectAllVisible,
            label: "Select All",
          }}
          action={bulkAction}
          onActionChange={setBulkAction}
          onApply={() => {
            if (bulkAction === "delete" && selectedIds.length > 0) {
              setConfirmState({
                mode: "bulk",
                ids: selectedIds,
                label: `${sectionLabel} page(s)`,
              });
            }
          }}
          onClearSelection={() => setSelectedIds([])}
          disabled={deleting}
        />

        <div className="flex items-center gap-2 shrink-0">
          {selectedIds.length > 0 && (
            <button
              type="button"
              disabled={deleting}
              onClick={() =>
                setConfirmState({
                  mode: "bulk",
                  ids: selectedIds,
                  label: `${sectionLabel} page(s)`,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Bulk Delete ({selectedIds.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateDrawer}
            className="px-4 py-2.5 rounded-xl bg-[#c5a880] hover:bg-[#b09166] text-black text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg shadow-[#c5a880]/20"
          >
            <Plus className="w-4 h-4" />
            <span>Add {sectionLabel}</span>
          </button>
        </div>
      </div>

      {/* Items Table (matches Page SEO Manager Table) */}
      {loading ? (
        <div className="p-16 text-center text-gray-400 font-mono text-xs animate-pulse">
          Loading {sectionLabel} SEO Targets...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 text-center text-gray-400 bg-[#111827] border border-white/10 rounded-2xl">
          No {sectionLabel} items match your search.
        </div>
      ) : (
        <div className="bg-[#111827] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-wider text-gray-400">
                  <th className="pl-4 pr-2 py-3.5 w-10">
                    <AdminCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      ariaLabel={`Select all visible ${sectionLabel} items`}
                    />
                  </th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Public URL & Source Title</th>
                  <th className="py-3.5 px-4">Configured SEO Title</th>
                  <th className="py-3.5 px-4">Focus Keyword</th>
                  <th className="py-3.5 px-4 text-center">Score</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs text-gray-200">
                {paginatedItems.map((item) => {
                  const isSelected = selectedSet.has(item.id);
                  const score = item.seo_score || 70;
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-white/[0.02] transition-colors ${isSelected ? "bg-[#c5a880]/5" : ""}`}
                    >
                      <td className="pl-4 pr-2 py-3">
                        <AdminCheckbox
                          checked={isSelected}
                          onChange={() => toggleSelectOne(item.id)}
                          ariaLabel={`Select ${item.name}`}
                        />
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/20">
                          {sectionLabel}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 font-semibold text-white truncate max-w-xs">
                          {sectionKey === "color" && item.hexCode && (
                            <span
                              className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                              style={{ backgroundColor: item.hexCode }}
                            />
                          )}
                          <span className="truncate">{item.title || item.name}</span>
                        </div>
                        <a
                          href={item.page_path}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[11px] text-gray-400 hover:text-[#c5a880] flex items-center gap-1 w-fit"
                        >
                          {item.page_path} <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </td>

                      <td className="py-3 px-4 max-w-sm">
                        <div className="truncate font-medium text-gray-200">{item.seo_title || "—"}</div>
                        <div className="text-[10px] text-gray-400 truncate">
                          {item.meta_description || "Missing description"}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {item.focus_keyword ? (
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/5 text-[#c5a880] font-semibold border border-white/5">
                            {item.focus_keyword}
                          </span>
                        ) : (
                          <span className="text-[10px] text-gray-500 italic">Not set</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg border ${
                            score >= 85
                              ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/10"
                              : score >= 70
                              ? "text-[#c5a880] border-[#c5a880]/20 bg-[#c5a880]/10"
                              : "text-rose-400 border-rose-500/20 bg-rose-500/10"
                          }`}
                        >
                          {score}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(item)}
                            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-[#c5a880] text-gray-300 hover:text-black font-semibold text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Edit SEO</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                mode: "single",
                                ids: [item.id],
                                label: `${sectionLabel} page "${item.name}"`,
                              })
                            }
                            className="p-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/25 text-red-400 border border-red-500/20 transition-colors cursor-pointer"
                            title={`Delete ${item.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalFiltered > 15 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 bg-[#090d16] border-t border-white/10 text-xs text-gray-400">
              <div className="flex items-center gap-3">
                <span>
                  Showing <strong className="text-white">{startIndex + 1}</strong>–
                  <strong className="text-white">{endIndex}</strong> of{" "}
                  <strong className="text-white">{totalFiltered}</strong>
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="bg-[#111827] border border-white/10 rounded-lg px-2 py-1 text-xs text-white cursor-pointer"
                >
                  <option value={15}>15 / page</option>
                  <option value={30}>30 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage <= 1}
                  className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs text-gray-300 font-mono">
                  {safeCurrentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage >= totalPages}
                  className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SLIDE-OVER EDIT / CREATE SEO DRAWER (Identical layout & full Basic / Social / Schema fields as Page SEO Manager) */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end"
          onClick={() => !saving && setIsDrawerOpen(false)}
        >
          <div
            className="w-full max-w-3xl bg-[#0b0f19] border-l border-white/10 h-full overflow-y-auto p-6 space-y-6 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[#c5a880]/15 text-[#c5a880]">
                  {sectionLabel}
                </span>
                <h3 className="text-xl font-serif font-bold text-white mt-1">
                  {isNewItem ? `Add ${sectionLabel} SEO Page` : formData.title || formData.name}
                </h3>
                <p className="font-mono text-xs text-gray-400">{formData.page_path || "/slug"}</p>
              </div>
              <button
                type="button"
                onClick={() => !saving && setIsDrawerOpen(false)}
                className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {saveSuccess && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs flex items-center gap-2">
                <Check className="w-4 h-4" />
                SEO metadata saved successfully. Live public website & initial HTML updated!
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-6 flex-1">
              {/* 1. Live Google Search Preview */}
              <div className="p-4 bg-[#111827] border border-white/10 rounded-2xl space-y-2">
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-gray-400 flex items-center gap-1.5">
                  <Globe className="w-3 h-3 text-[#c5a880]" />
                  Google SERP Snippet Preview
                </span>
                <div className="p-4 bg-white rounded-xl text-black font-sans space-y-1 select-none">
                  <div className="flex items-center gap-1.5 text-xs text-gray-700">
                    <span className="font-semibold text-gray-900">timexceramic.com</span>
                    <span>› {(formData.page_path || "/").replace(/^\//, "")}</span>
                  </div>
                  <h4 className="text-base text-[#1a0dab] hover:underline font-medium leading-snug cursor-pointer line-clamp-1">
                    {formData.seo_title || `${formData.title || formData.name || "Tile Page"} | Timex Ceramic`}
                  </h4>
                  <p className="text-xs text-[#4d5156] line-clamp-2 leading-relaxed">
                    {formData.meta_description ||
                      formData.page_description ||
                      "Add an informative description to summarize this page in search results."}
                  </p>
                </div>
              </div>

              {/* 2. Page Details & URL Slug */}
              <div className="p-4 bg-[#111827] border border-white/10 rounded-2xl space-y-4">
                <span className="text-xs font-bold text-gray-200 block">Page Identity & URL Slug</span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-300">
                      Item / Filter Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name || ""}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setFormData((prev) => {
                          if (isNewItem) {
                            const nextSlug = suggestSlug(nextName, sectionKey);
                            return {
                              ...prev,
                              name: nextName,
                              title: prev.title || nextName,
                              filterValue: nextName,
                              slug: nextSlug,
                              page_path: nextSlug ? `/${nextSlug}` : "",
                              canonical_url: nextSlug ? `https://www.timexceramic.com/${nextSlug}` : "",
                              seo_title: nextName ? `${nextName} | Timex Ceramic` : "",
                            };
                          }
                          return { ...prev, name: nextName };
                        });
                      }}
                      placeholder={`e.g. ${sectionLabel === "Finish" ? "Satin Finish" : "Sample Surface"}`}
                      className="w-full bg-[#090d16] border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-300">Page Heading (H1)</label>
                    <input
                      type="text"
                      value={formData.title || ""}
                      onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="Frontend heading title"
                      className="w-full bg-[#090d16] border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-300">
                      URL Slug <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.slug || ""}
                      onChange={(e) => {
                        const nextSlug = slugifyText(e.target.value);
                        setFormData((prev) => ({
                          ...prev,
                          slug: nextSlug,
                          page_path: nextSlug ? `/${nextSlug}` : "",
                        }));
                      }}
                      placeholder="e.g. satin-finish-tiles"
                      className="w-full bg-[#090d16] border border-white/10 rounded-xl px-4 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-300">Public Page Path</label>
                    <input
                      type="text"
                      value={formData.page_path || ""}
                      onChange={(e) => setFormData((prev) => ({ ...prev, page_path: e.target.value }))}
                      placeholder="/satin-finish-tiles"
                      className="w-full bg-[#090d16] border border-white/10 rounded-xl px-4 py-2 text-xs font-mono text-[#c5a880] focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-300">Hero Intro Description</label>
                    <textarea
                      rows={2}
                      value={formData.page_description || ""}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, page_description: e.target.value }))
                      }
                      placeholder="Intro description displayed on this category page..."
                      className="w-full bg-[#090d16] border border-white/10 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-300">Page Editorial Content</label>
                    <textarea
                      rows={2}
                      value={formData.body_content || ""}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, body_content: e.target.value }))
                      }
                      placeholder="Optional extended architectural copy for the page..."
                      className="w-full bg-[#090d16] border border-white/10 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Basic SEO Fields */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-gray-200">SEO Title</label>
                    <span
                      className={`font-mono text-[11px] ${
                        titleLen >= 35 && titleLen <= 65
                          ? "text-emerald-400"
                          : titleLen > 65
                          ? "text-rose-400"
                          : "text-amber-400"
                      }`}
                    >
                      {titleLen} / 60 recommended
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.seo_title || ""}
                    onChange={(e) => setFormData({ ...formData, seo_title: e.target.value })}
                    placeholder={`e.g. ${formData.name || sectionLabel} Tiles | Timex Ceramic`}
                    className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-gray-200">Meta Description</label>
                    <span
                      className={`font-mono text-[11px] ${
                        descLen >= 120 && descLen <= 165
                          ? "text-emerald-400"
                          : descLen > 165
                          ? "text-rose-400"
                          : "text-amber-400"
                      }`}
                    >
                      {descLen} / 160 recommended
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={formData.meta_description || ""}
                    onChange={(e) => setFormData({ ...formData, meta_description: e.target.value })}
                    placeholder="Summarize surface features, durability, and collection benefits..."
                    className="w-full bg-[#111827] border border-white/10 rounded-xl p-3 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-200">Focus Keyword</label>
                    <input
                      type="text"
                      value={formData.focus_keyword || ""}
                      onChange={(e) => setFormData({ ...formData, focus_keyword: e.target.value })}
                      placeholder="e.g. vitrified porcelain slabs"
                      className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-200">Secondary Keywords (comma-separated)</label>
                    <input
                      type="text"
                      value={formData.secondary_keywords || ""}
                      onChange={(e) => setFormData({ ...formData, secondary_keywords: e.target.value })}
                      placeholder="e.g. luxury tiles, italian slabs"
                      className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-200">Canonical URL</label>
                  <input
                    type="text"
                    value={formData.canonical_url || ""}
                    onChange={(e) => setFormData({ ...formData, canonical_url: e.target.value })}
                    placeholder={`https://www.timexceramic.com${formData.page_path || "/"}`}
                    className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
                  />
                </div>

                {/* Meta Robots */}
                <div className="p-4 bg-[#111827] border border-white/10 rounded-2xl space-y-3">
                  <span className="text-xs font-bold text-gray-200">Search Crawler Indexing Directives (Meta Robots)</span>
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.robots_index !== false}
                        onChange={(e) => setFormData({ ...formData, robots_index: e.target.checked })}
                        className="accent-[#c5a880] w-4 h-4 rounded"
                      />
                      <span>Allow Indexing (robots index)</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.robots_follow !== false}
                        onChange={(e) => setFormData({ ...formData, robots_follow: e.target.checked })}
                        className="accent-[#c5a880] w-4 h-4 rounded"
                      />
                      <span>Follow Links (robots follow)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* 4a. Facebook / Open Graph Meta */}
              <div className="p-4 bg-[#111827] border border-white/10 rounded-2xl space-y-3">
                <span className="text-xs font-bold text-gray-200 flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-[#c5a880]" />
                  Facebook (Open Graph)
                </span>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={formData.og_title || ""}
                    onChange={(e) => setFormData({ ...formData, og_title: e.target.value })}
                    placeholder="Facebook / Open Graph Title (defaults to SEO title)"
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500"
                  />
                  <textarea
                    rows={2}
                    value={formData.og_description || ""}
                    onChange={(e) => setFormData({ ...formData, og_description: e.target.value })}
                    placeholder="Facebook / Open Graph Description"
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500"
                  />
                  <input
                    type="text"
                    value={formData.og_image || ""}
                    onChange={(e) => setFormData({ ...formData, og_image: e.target.value })}
                    placeholder="Facebook / Open Graph Image URL (1200x630)"
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500"
                  />
                </div>
              </div>

              {/* 4b. Twitter / X Card Meta */}
              <div className="p-4 bg-[#111827] border border-white/10 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-200 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-[#c5a880]" />
                    Twitter / X Card
                  </span>
                  <select
                    value={formData.twitter_card || "summary_large_image"}
                    onChange={(e) => setFormData({ ...formData, twitter_card: e.target.value })}
                    className="bg-[#090d16] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white cursor-pointer"
                  >
                    <option value="summary_large_image">Summary Large Image</option>
                    <option value="summary">Summary</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={formData.twitter_title || ""}
                    onChange={(e) => setFormData({ ...formData, twitter_title: e.target.value })}
                    placeholder="Twitter / X Card Title"
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500"
                  />
                  <textarea
                    rows={2}
                    value={formData.twitter_description || ""}
                    onChange={(e) => setFormData({ ...formData, twitter_description: e.target.value })}
                    placeholder="Twitter / X Card Description"
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500"
                  />
                  <input
                    type="text"
                    value={formData.twitter_image || ""}
                    onChange={(e) => setFormData({ ...formData, twitter_image: e.target.value })}
                    placeholder="Twitter / X Card Image URL (1200x675)"
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500"
                  />
                </div>
              </div>

              {/* 5. Structured Schema (JSON-LD) */}
              <div className="p-4 bg-[#111827] border border-white/10 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-200 flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-[#c5a880]" />
                    Structured Schema (JSON-LD)
                  </span>
                  <select
                    value={formData.schema_type || "CollectionPage"}
                    onChange={(e) => setFormData({ ...formData, schema_type: e.target.value })}
                    className="bg-[#090d16] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white cursor-pointer"
                  >
                    <option value="CollectionPage">CollectionPage</option>
                    <option value="Product">Product</option>
                    <option value="Article">Article</option>
                    <option value="LocalBusiness">LocalBusiness</option>
                    <option value="Organization">Organization</option>
                    <option value="FAQPage">FAQPage</option>
                    <option value="BreadcrumbList">BreadcrumbList</option>
                    <option value="ItemList">ItemList</option>
                    <option value="WebPage">WebPage</option>
                  </select>
                </div>
                <textarea
                  rows={4}
                  value={formData.schema_data || ""}
                  onChange={(e) => setFormData({ ...formData, schema_data: e.target.value })}
                  placeholder="Paste or edit custom JSON-LD schema (leave blank for automatic schema)..."
                  className="w-full bg-[#090d16] border border-white/10 rounded-xl p-3 font-mono text-[11px] text-gray-300 placeholder-gray-600 focus:outline-none focus:border-[#c5a880]"
                />
              </div>

              {/* Drawer Action Bar */}
              <div className="sticky bottom-0 pt-4 bg-[#0b0f19] border-t border-white/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsDrawerOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 text-gray-300 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#c5a880] to-[#b09166] text-black font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#c5a880]/20 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? "Saving..." : isNewItem ? `Save ${sectionLabel} SEO` : "Save SEO Target"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Single & Bulk Delete */}
      <BulkConfirmModal
        isOpen={Boolean(confirmState)}
        mode="delete"
        entityLabel={confirmState?.label || `${sectionLabel} page(s)`}
        count={confirmState?.ids.length || 0}
        loading={deleting}
        note={`Selected ${sectionLabel} SEO record(s) will be removed permanently after confirmation.`}
        onCancel={() => !deleting && setConfirmState(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
