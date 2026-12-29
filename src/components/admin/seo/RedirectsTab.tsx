"use client";

import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Edit,
  X,
  Search,
  AlertTriangle,
  ArrowRight,
  Check,
  Power,
  RefreshCw,
} from "lucide-react";

interface RedirectRule {
  id: string;
  source_url: string;
  destination_url: string;
  redirect_type: number;
  is_active: boolean;
  hit_count?: number;
  created_at?: string;
  updated_at?: string;
}

const KNOWN_INTERNAL_HOSTS = new Set([
  "timexceramic.com",
  "www.timexceramic.com",
  "localhost",
  "127.0.0.1",
]);

function clientNormalizePathForCheck(raw: string): { path: string; isExternal: boolean; error?: string } {
  const val = raw.trim();
  if (!val) return { path: "", isExternal: false, error: "URL cannot be empty." };
  if (/[\s\r\n\t]/.test(val)) {
    return { path: "", isExternal: false, error: "URLs cannot contain spaces or whitespace." };
  }
  if (/^(javascript|data|vbscript|mailto|tel|ftp):/i.test(val)) {
    return { path: "", isExternal: false, error: "Unsupported or unsafe URL scheme." };
  }
  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      const host = parsed.hostname.toLowerCase();
      if (!KNOWN_INTERNAL_HOSTS.has(host)) {
        return { path: val.toLowerCase(), isExternal: true };
      }
      let p = parsed.pathname.replace(/\/{2,}/g, "/");
      if (p.length > 1) p = p.replace(/\/+$/, "");
      return { path: `${p}${parsed.search}`.toLowerCase(), isExternal: false };
    } catch {
      return { path: "", isExternal: false, error: "Invalid HTTP/HTTPS URL format." };
    }
  }
  if (val.startsWith("//") || /^[a-z0-9+.-]+:/i.test(val)) {
    return { path: "", isExternal: false, error: "Use an internal path starting with '/' or a full 'https://' URL." };
  }
  const noHash = val.split("#")[0];
  const qIdx = noHash.indexOf("?");
  let p = qIdx >= 0 ? noHash.slice(0, qIdx) : noHash;
  const q = qIdx >= 0 ? noHash.slice(qIdx) : "";
  if (!p.startsWith("/")) p = `/${p}`;
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return { path: `${p}${q}`.toLowerCase(), isExternal: false };
}

export function RedirectsTab() {
  const [redirects, setRedirects] = useState<RedirectRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "301" | "302">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RedirectRule | null>(null);
  const [modalErrorMsg, setModalErrorMsg] = useState<string | null>(null);
  const [pageErrorMsg, setPageErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Form fields
  const [sourceUrl, setSourceUrl] = useState("");
  const [destUrl, setDestUrl] = useState("");
  const [redirType, setRedirType] = useState<number>(301);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const showSuccess = (msg: string) => {
    setPageErrorMsg(null);
    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadRedirectsData = async (showSpinner: boolean) => {
    if (showSpinner) {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/v1/seo/redirects?_t=" + Date.now(), {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.redirects)) {
        setRedirects(data.redirects);
        setPageErrorMsg(null);
      } else {
        setPageErrorMsg(data.error || "Failed to load redirect rules.");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to connect to redirect service.";
      setPageErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/v1/seo/redirects?_t=" + Date.now(), {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.success && Array.isArray(data.redirects)) {
          setRedirects(data.redirects);
          setPageErrorMsg(null);
        } else {
          setPageErrorMsg(data.error || "Failed to load redirect rules.");
        }
      } catch (err: unknown) {
        if (!active) return;
        const message = err instanceof Error ? err.message : "Failed to connect to redirect service.";
        setPageErrorMsg(message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const openNewModal = () => {
    setEditingItem(null);
    setSourceUrl("");
    setDestUrl("");
    setRedirType(301);
    setIsActive(true);
    setModalErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: RedirectRule) => {
    setEditingItem(item);
    setSourceUrl(item.source_url);
    setDestUrl(item.destination_url);
    setRedirType(item.redirect_type === 302 ? 302 : 301);
    setIsActive(item.is_active !== undefined ? Boolean(item.is_active) : true);
    setModalErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalErrorMsg(null);

    const srcCheck = clientNormalizePathForCheck(sourceUrl);
    if (srcCheck.error) {
      setModalErrorMsg(srcCheck.error);
      return;
    }
    if (srcCheck.isExternal) {
      setModalErrorMsg("Source URL must be a path on this website (e.g. /old-page), not an external website.");
      return;
    }
    const srcPathOnly = srcCheck.path.split("?")[0];
    if (srcPathOnly === "/") {
      setModalErrorMsg("Homepage '/' cannot be used as a Source URL.");
      return;
    }
    if (
      srcPathOnly === "/admin" ||
      srcPathOnly.startsWith("/admin/") ||
      srcPathOnly === "/api" ||
      srcPathOnly.startsWith("/api/") ||
      srcPathOnly === "/v1" ||
      srcPathOnly.startsWith("/v1/") ||
      srcPathOnly.startsWith("/_next/")
    ) {
      setModalErrorMsg(`Protected route "${srcPathOnly}" cannot be redirected.`);
      return;
    }

    const dstCheck = clientNormalizePathForCheck(destUrl);
    if (dstCheck.error) {
      setModalErrorMsg(dstCheck.error);
      return;
    }
    if (!dstCheck.isExternal && dstCheck.path === srcCheck.path) {
      setModalErrorMsg("Self-redirect rejected: Source URL and Destination URL resolve to the same page.");
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingItem
        ? `/api/v1/seo/redirects/${encodeURIComponent(editingItem.id)}`
        : "/api/v1/seo/redirects";
      const method = editingItem ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingItem?.id,
          source_url: sourceUrl.trim(),
          destination_url: destUrl.trim(),
          redirect_type: redirType,
          is_active: isActive,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setModalErrorMsg(data.error || "Failed to save redirect.");
      } else {
        setIsModalOpen(false);
        await loadRedirectsData(false);
        showSuccess(
          editingItem
            ? `Redirect "${data.redirect?.source_url || sourceUrl}" updated successfully.`
            : `Redirect "${data.redirect?.source_url || sourceUrl}" created successfully.`
        );
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Network error while saving redirect.";
      setModalErrorMsg(message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: RedirectRule) => {
    const nextState = !item.is_active;
    setBusyId(item.id);
    setPageErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/seo/redirects/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextState }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPageErrorMsg(data.error || "Failed to update redirect status.");
      } else {
        setRedirects((prev) =>
          prev.map((r) => (r.id === item.id ? { ...r, is_active: nextState } : r))
        );
        showSuccess(
          `Redirect "${item.source_url}" ${nextState ? "activated" : "deactivated"}.`
        );
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to toggle redirect status.";
      setPageErrorMsg(message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, src: string) => {
    if (!confirm(`Delete redirect for "${src}"?`)) return;
    setBusyId(id);
    setPageErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/seo/redirects/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPageErrorMsg(data.error || "Failed to delete redirect.");
      } else {
        await loadRedirectsData(false);
        showSuccess(`Redirect "${src}" deleted successfully.`);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Network error deleting redirect.";
      setPageErrorMsg(message);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = redirects.filter((r) => {
    const matchesSearch =
      !search.trim() ||
      r.source_url?.toLowerCase().includes(search.trim().toLowerCase()) ||
      r.destination_url?.toLowerCase().includes(search.trim().toLowerCase());
    const matchesType =
      typeFilter === "all" || String(r.redirect_type || 301) === typeFilter;
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" ? Boolean(r.is_active) : !r.is_active);
    return matchesSearch && matchesType && matchesStatus;
  });

  const activeCount = redirects.filter((r) => r.is_active).length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold text-white tracking-wide">
            301 / 302 Redirect Manager
          </h2>
          <p className="text-xs text-gray-400">
            Enforce permanent (301) and temporary (302) HTTP redirects executed on the server.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadRedirectsData(true)}
            title="Refresh Redirects"
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 text-xs font-semibold transition-all cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={openNewModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#c5a880] to-[#b09166] text-black font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#c5a880]/20 hover:brightness-110 transition-all cursor-pointer w-fit"
          >
            <Plus className="w-4 h-4" /> Add Redirect
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {pageErrorMsg && (
        <div className="p-3.5 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-400 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{pageErrorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setPageErrorMsg(null)}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search, Filters & Count */}
      <div className="p-4 bg-[#111827] border border-white/10 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <span className="text-xs font-semibold text-gray-300">
          Active Redirect Rules ({activeCount} of {redirects.length})
          {filtered.length !== redirects.length ? ` • Showing ${filtered.length}` : ""}
        </span>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            aria-label="Filter by redirect type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | "301" | "302")}
            className="px-3 py-2 bg-[#090d16] border border-white/10 rounded-xl text-xs text-gray-200 focus:outline-none focus:border-[#c5a880]"
          >
            <option value="all">All Types</option>
            <option value="301">301 Permanent</option>
            <option value="302">302 Temporary</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
            className="px-3 py-2 bg-[#090d16] border border-white/10 rounded-xl text-xs text-gray-200 focus:outline-none focus:border-[#c5a880]"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search source or destination URL..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#090d16] border border-white/10 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
            />
          </div>
        </div>
      </div>

      {/* Redirects Table (Desktop) & Cards (Mobile) */}
      {loading ? (
        <div className="p-16 text-center text-gray-400 font-mono text-xs animate-pulse">
          Loading redirects...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-gray-400 bg-[#111827] border border-white/10 rounded-2xl">
          {redirects.length === 0
            ? 'No redirects configured yet. Click "Add Redirect" above.'
            : "No redirects match the current search or filters."}
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block bg-[#111827] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-wider text-gray-400">
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Source URL</th>
                    <th className="py-3.5 px-4">Destination Target</th>
                    <th className="py-3.5 px-4 text-center">Hits</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs text-gray-200">
                  {filtered.map((r) => {
                    const isRowBusy = busyId === r.id;
                    return (
                      <tr key={r.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              r.redirect_type === 301
                                ? "bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30"
                                : "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                            }`}
                          >
                            {r.redirect_type} {r.redirect_type === 301 ? "Permanent" : "Temporary"}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-mono font-semibold text-white break-all">
                          {r.source_url}
                        </td>

                        <td className="py-3.5 px-4 font-mono text-gray-300">
                          <div className="flex items-center gap-1.5 break-all">
                            <ArrowRight className="w-3.5 h-3.5 text-[#c5a880] shrink-0" />
                            <span>{r.destination_url}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-center font-mono text-gray-400">
                          {r.hit_count || 0}
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => handleToggleActive(r)}
                            title={r.is_active ? "Click to deactivate redirect" : "Click to activate redirect"}
                            className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full transition-all cursor-pointer disabled:opacity-50 ${
                              r.is_active
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25"
                                : "bg-gray-500/15 text-gray-400 border border-white/10 hover:bg-white/10 hover:text-gray-200"
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{r.is_active ? "Active" : "Inactive"}</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => openEditModal(r)}
                              title="Edit redirect"
                              aria-label={`Edit redirect ${r.source_url}`}
                              className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-all cursor-pointer disabled:opacity-50"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleDelete(r.id, r.source_url)}
                              title="Delete redirect"
                              aria-label={`Delete redirect ${r.source_url}`}
                              className="p-1.5 text-gray-400 hover:text-rose-400 rounded-lg hover:bg-white/5 transition-all cursor-pointer disabled:opacity-50"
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
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-3">
            {filtered.map((r) => {
              const isRowBusy = busyId === r.id;
              return (
                <div
                  key={r.id}
                  className="p-4 bg-[#111827] border border-white/10 rounded-2xl space-y-3 shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        r.redirect_type === 301
                          ? "bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30"
                          : "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                      }`}
                    >
                      {r.redirect_type} {r.redirect_type === 301 ? "Permanent" : "Temporary"}
                    </span>

                    <button
                      type="button"
                      disabled={isRowBusy}
                      onClick={() => handleToggleActive(r)}
                      className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full transition-all cursor-pointer disabled:opacity-50 ${
                        r.is_active
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : "bg-gray-500/15 text-gray-400 border border-white/10"
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      <span>{r.is_active ? "Active" : "Inactive"}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 text-xs font-mono">
                    <div className="text-white font-semibold break-all">{r.source_url}</div>
                    <div className="flex items-center gap-1.5 text-gray-300 break-all">
                      <ArrowRight className="w-3.5 h-3.5 text-[#c5a880] shrink-0" />
                      <span>{r.destination_url}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-gray-400">
                    <span className="font-mono">{r.hit_count || 0} hits</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => openEditModal(r)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 text-gray-200 hover:bg-white/10 flex items-center gap-1 text-xs cursor-pointer"
                      >
                        <Edit className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => handleDelete(r.id, r.source_url)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 flex items-center gap-1 text-xs cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#111827] border border-white/10 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-lg font-serif font-bold text-white">
                {editingItem ? "Edit Redirect Rule" : "Create Redirect Rule"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalErrorMsg && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{modalErrorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-200">
                  Source URL (Old URL to redirect from)
                </label>
                <input
                  type="text"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="e.g. /old-statuario or /catalogue.pdf"
                  className="w-full bg-[#090d16] border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#c5a880]"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-200">
                  Destination URL (Target URL)
                </label>
                <input
                  type="text"
                  value={destUrl}
                  onChange={(e) => setDestUrl(e.target.value)}
                  placeholder="e.g. /product/zelij or https://www.timexceramic.com/contact"
                  className="w-full bg-[#090d16] border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#c5a880]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-200">Redirect Type</label>
                  <select
                    value={redirType}
                    onChange={(e) => setRedirType(parseInt(e.target.value, 10))}
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                  >
                    <option value={301}>301 – Permanent Redirect</option>
                    <option value={302}>302 – Temporary Redirect</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-200">Status</label>
                  <select
                    value={isActive ? "active" : "inactive"}
                    onChange={(e) => setIsActive(e.target.value === "active")}
                    className="w-full bg-[#090d16] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-gray-300 text-xs font-semibold hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#c5a880] to-[#b09166] text-black font-bold text-xs uppercase tracking-wider hover:brightness-110 cursor-pointer disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingItem ? "Update Redirect" : "Save Redirect"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
