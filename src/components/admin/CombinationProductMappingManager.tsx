"use client";

import React, { useState, useMemo } from "react";
import {
  GitMerge,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Box,
  Image as ImageIcon,
  ImageOff,
  X,
  Check,
  Camera,
} from "lucide-react";
import { SizeColorProductMapping, ProductItem } from "@/types/admin";
import { getAdminThumbnailUrl } from "@/utils/adminThumbnails";
import {
  extractCombinationMappingImages,
  normalizeCombinationMappings,
} from "@/utils/productImages";
import { MediaManagerClient } from "./media/MediaManagerClient";

interface CombinationProductMappingManagerProps {
  availableSizes: string[];
  availableColors: string[];
  mappings: SizeColorProductMapping[];
  onChange: (mappings: SizeColorProductMapping[]) => void;
  currentProduct?: Partial<ProductItem>;
}

export function CombinationProductMappingManager({
  availableSizes = [],
  availableColors = [],
  mappings = [],
  onChange,
  currentProduct,
}: CombinationProductMappingManagerProps) {
  // New mapping input states
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Photo Picker Modal state
  // targetType "new": picking photos for the new combination form
  // targetType "row": picking photos for an existing saved mapping at rowIndex
  const [photoPickerTarget, setPhotoPickerTarget] = useState<{
    targetType: "new" | "row";
    rowIndex?: number;
    size?: string;
    color?: string;
    selectedImages: string[];
  } | null>(null);

  // Full Media Library picker modal state
  const [mediaLibraryOpen, setMediaLibraryOpen] = useState(false);

  // Track failed image URLs to fall back gracefully to placeholder
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const handleImageError = (url: string) => {
    if (!url) return;
    setFailedImages((prev) => ({ ...prev, [url]: true }));
  };

  const showFeedback = (msg: string, isError = false) => {
    if (isError) {
      setErrorMessage(msg);
      setTimeout(() => setErrorMessage(null), 4500);
    } else {
      setSuccessMessage(msg);
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  // Helper to extract clean filename from an image path
  const getImageFilename = (url?: string): string => {
    if (!url) return "";
    try {
      const clean = url.split("?")[0];
      return clean.split("/").pop() || url;
    } catch {
      return url;
    }
  };

  // Existing gallery images of the current parent product
  const rawGalleryImages = currentProduct?.images;
  const productGalleryImages = useMemo(() => {
    if (!rawGalleryImages || !Array.isArray(rawGalleryImages)) return [];
    return rawGalleryImages.filter((img) => typeof img === "string" && img.trim().length > 0);
  }, [rawGalleryImages]);

  // Open multi-photo picker for an existing row (preserving already-selected photos)
  const openPhotoPickerForRow = (rowIndex: number) => {
    const row = mappings[rowIndex];
    if (!row) return;
    setPhotoPickerTarget({
      targetType: "row",
      rowIndex,
      size: row.size,
      color: row.color,
      selectedImages: extractCombinationMappingImages(row),
    });
  };

  // Open multi-photo picker for the "Add New Combination" form
  const openPhotoPickerForNew = () => {
    setPhotoPickerTarget({
      targetType: "new",
      size: selectedSize,
      color: selectedColor,
      selectedImages: [...selectedImages],
    });
  };

  // Toggle an image inside the active photo picker without removing previous selections
  const handleTogglePickerImage = (imageUrl: string) => {
    const trimmed = String(imageUrl || "").trim();
    if (!trimmed || !photoPickerTarget) return;
    setPhotoPickerTarget((prev) => {
      if (!prev) return null;
      const alreadySelected = prev.selectedImages.includes(trimmed);
      return {
        ...prev,
        selectedImages: alreadySelected
          ? prev.selectedImages.filter((u) => u !== trimmed)
          : [...prev.selectedImages, trimmed],
      };
    });
  };

  // Remove a specific image from the active picker's draft list
  const handleRemovePickerImageAt = (removeIdx: number) => {
    setPhotoPickerTarget((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        selectedImages: prev.selectedImages.filter((_, i) => i !== removeIdx),
      };
    });
  };

  // Commit all selected photos from picker modal into the target combination row or new form
  const handleApplySelectedImages = () => {
    if (!photoPickerTarget) return;

    const cleaned: string[] = [];
    const seen = new Set<string>();
    for (const rawUrl of photoPickerTarget.selectedImages) {
      const trimmed = String(rawUrl || "").trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      cleaned.push(trimmed);
    }

    if (photoPickerTarget.targetType === "new") {
      setSelectedImages(cleaned);
      showFeedback(
        cleaned.length > 0
          ? `Selected ${cleaned.length} photo${cleaned.length === 1 ? "" : "s"} for the new combination.`
          : "Cleared selected photos."
      );
    } else if (photoPickerTarget.targetType === "row" && photoPickerTarget.rowIndex !== undefined) {
      const idx = photoPickerTarget.rowIndex;
      const next = [...mappings];
      if (next[idx]) {
        const primary = cleaned[0] || "";
        next[idx] = {
          ...next[idx],
          images: cleaned,
          image: primary,
          assignedProductImage: primary,
        };
        onChange(normalizeCombinationMappings(next));
        showFeedback(
          cleaned.length > 0
            ? `Saved ${cleaned.length} photo${cleaned.length === 1 ? "" : "s"} for ${next[idx].size} + ${next[idx].color}`
            : `Removed all photos from ${next[idx].size} + ${next[idx].color}`
        );
      }
    }

    setPhotoPickerTarget(null);
    setMediaLibraryOpen(false);
  };

  // Add a new mapping
  const handleAddMapping = () => {
    setErrorMessage(null);
    if (!selectedSize.trim()) {
      showFeedback("Please select a Size for the combination.", true);
      return;
    }
    if (!selectedColor.trim()) {
      showFeedback("Please select a Colour for the combination.", true);
      return;
    }
    const cleanSelected = selectedImages.map((u) => u.trim()).filter(Boolean);
    if (cleanSelected.length === 0) {
      showFeedback("Please select at least one Product Photo for this combination.", true);
      return;
    }

    const normSize = selectedSize.trim();
    const normColor = selectedColor.trim();

    // Prevent duplicate mapping for the same (size, color)
    const exists = mappings.some(
      (m) =>
        m.size.replace(/\s+/g, "").toLowerCase() === normSize.replace(/\s+/g, "").toLowerCase() &&
        m.color.trim().toLowerCase() === normColor.toLowerCase()
    );

    if (exists) {
      showFeedback(
        `A mapping for Size "${normSize}" + Colour "${normColor}" already exists. Add or edit its photos in the table below or remove it first.`,
        true
      );
      return;
    }

    const newMapping: SizeColorProductMapping = {
      productId: currentProduct?.id || "",
      size: normSize,
      color: normColor,
      image: cleanSelected[0] || "",
      images: cleanSelected,
      assignedProductImage: cleanSelected[0] || "",
    };

    const next = normalizeCombinationMappings([...mappings, newMapping]);
    onChange(next);
    showFeedback(
      `Mapping saved: ${normSize} + ${normColor} (${cleanSelected.length} photo${cleanSelected.length === 1 ? "" : "s"})`
    );

    // Reset inputs
    setSelectedSize("");
    setSelectedColor("");
    setSelectedImages([]);
  };

  // Remove a single photo from an existing combination row
  const handleRemoveRowImage = (rowIndex: number, imageIndex: number) => {
    const next = [...mappings];
    const row = next[rowIndex];
    if (!row) return;
    const existingImages = extractCombinationMappingImages(row);
    const updatedImages = existingImages.filter((_, i) => i !== imageIndex);
    const primary = updatedImages[0] || "";
    next[rowIndex] = {
      ...row,
      images: updatedImages,
      image: primary,
      assignedProductImage: primary,
    };
    onChange(normalizeCombinationMappings(next));
    showFeedback(
      updatedImages.length > 0
        ? `Photo removed from ${row.size} + ${row.color} (${updatedImages.length} remaining)`
        : `All photos removed from ${row.size} + ${row.color}`
    );
  };

  // Remove an entire mapping row
  const handleRemoveMapping = (index: number) => {
    const next = mappings.filter((_, idx) => idx !== index);
    onChange(next);
  };

  // Auto-generate all pairwise combinations (availableSizes × availableColors)
  const handleAutoGenerate = () => {
    if (availableSizes.length === 0 || availableColors.length === 0) {
      showFeedback("Please configure at least one Size and one Colour above before generating combinations.", true);
      return;
    }

    let addedCount = 0;
    const next = [...mappings];

    availableSizes.forEach((size) => {
      availableColors.forEach((color) => {
        const normSize = size.trim();
        const normColor = color.trim();
        const exists = next.some(
          (m) =>
            m.size.replace(/\s+/g, "").toLowerCase() === normSize.replace(/\s+/g, "").toLowerCase() &&
            m.color.trim().toLowerCase() === normColor.toLowerCase()
        );
        if (!exists) {
          next.push({
            productId: currentProduct?.id || "",
            size: normSize,
            color: normColor,
            image: "",
            images: [],
            assignedProductImage: "",
          });
          addedCount++;
        }
      });
    });

    if (addedCount > 0) {
      onChange(next);
      showFeedback(`Generated ${addedCount} new combination(s). Click "Select Photo" on each row to assign an image.`);
    } else {
      showFeedback("All possible Size + Colour combinations are already configured.");
    }
  };

  // Clear all mappings
  const handleClearAll = () => {
    if (mappings.length === 0) return;
    if (window.confirm("Are you sure you want to remove all combination photo mappings?")) {
      onChange([]);
      showFeedback("All combination mappings cleared.");
    }
  };

  return (
    <div className="bg-[#0f172a]/70 border border-white/10 rounded-2xl p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitMerge className="w-4 h-4 text-[#c5a880]" />
            <h4 className="text-sm font-bold text-white tracking-wide">
              Size + Colour Combination Product Mapping
            </h4>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#c5a880]/15 text-[#c5a880] font-semibold border border-[#c5a880]/30">
              {mappings.length} Configured
            </span>
          </div>
          <p className="text-[11px] text-gray-400 max-w-2xl leading-relaxed">
            Assign the exact product photo to display whenever a visitor selects a combination of{" "}
            <strong className="text-gray-200">Available Size</strong> and{" "}
            <strong className="text-gray-200">Available Colour</strong> on this product page.
          </p>
        </div>

        {/* Quick Helper Actions */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={handleAutoGenerate}
            disabled={availableSizes.length === 0 || availableColors.length === 0}
            className="px-3 py-1.5 bg-[#c5a880]/10 hover:bg-[#c5a880] text-[#c5a880] hover:text-black text-xs font-semibold rounded-xl border border-[#c5a880]/30 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Automatically populate all possible combinations of sizes and colours"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto-Generate Combinations</span>
          </button>

          {mappings.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold rounded-xl border border-red-500/20 transition-all cursor-pointer"
              title="Clear all configured mappings"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {errorMessage && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400 flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-400 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Existing Mappings List */}
      <div className="space-y-2">
        {mappings.length === 0 ? (
          <div className="text-center py-6 px-4 border border-dashed border-white/10 rounded-xl bg-white/[0.02]">
            <Box className="w-8 h-8 text-gray-500 mx-auto mb-2 opacity-50" />
            <p className="text-xs text-gray-400 font-medium">No combination photo mappings configured yet.</p>
            <p className="text-[11px] text-gray-500 mt-1 max-w-md mx-auto">
              Add a mapping below or click &quot;Auto-Generate Combinations&quot; to assign photos to your sizes and colours.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/10 rounded-xl bg-[#0c1220]/60">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-gray-400 font-semibold text-[11px]">
                  <th className="py-2.5 px-3 min-w-[76px]">Photo</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Colour</th>
                  <th className="py-2.5 px-3">Assigned Image Details</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {mappings.map((mapping, idx) => {
                  const isSizeValid = availableSizes.some(
                    (s) => s.replace(/\s+/g, "").toLowerCase() === mapping.size.replace(/\s+/g, "").toLowerCase()
                  );
                  const isColorValid = availableColors.some(
                    (c) => c.trim().toLowerCase() === mapping.color.trim().toLowerCase()
                  );
                  const rowImages = extractCombinationMappingImages(mapping);
                  const primaryFilename = getImageFilename(rowImages[0]);

                  return (
                    <tr
                      key={`${mapping.size}_${mapping.color}_${idx}`}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      {/* Photo Thumbnails */}
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-[60px] max-w-[230px]">
                          {rowImages.length > 0 ? (
                            rowImages.map((imgUrl, imgIdx) => {
                              const thumbUrl = getAdminThumbnailUrl(imgUrl, 140);
                              const isImgFailed = !!failedImages[thumbUrl];

                              return (
                                <div
                                  key={`${imgUrl}-${imgIdx}`}
                                  onClick={() => openPhotoPickerForRow(idx)}
                                  className="w-12 h-12 rounded-lg overflow-hidden bg-black/40 border border-white/15 hover:border-[#c5a880] relative shrink-0 shadow-sm flex items-center justify-center group/thumb cursor-pointer transition-all"
                                  title={`${getImageFilename(imgUrl)} (click to add or manage photos)`}
                                >
                                  {!isImgFailed ? (
                                    <img
                                      src={thumbUrl}
                                      alt={`${mapping.size} ${mapping.color} #${imgIdx + 1}`}
                                      loading="lazy"
                                      decoding="async"
                                      onError={() => handleImageError(thumbUrl)}
                                      className="w-full h-full object-cover transition-transform group-hover/thumb:scale-105"
                                    />
                                  ) : (
                                    <ImageOff className="w-4 h-4 text-gray-500" />
                                  )}
                                  <span
                                    className={`absolute top-0.5 left-0.5 px-1 py-0.2 rounded text-[8px] font-mono font-bold leading-tight ${
                                      imgIdx === 0
                                        ? "bg-[#c5a880] text-black"
                                        : "bg-black/80 text-white"
                                    }`}
                                  >
                                    {imgIdx === 0 ? "★1" : `#${imgIdx + 1}`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveRowImage(idx, imgIdx);
                                    }}
                                    className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/80 hover:bg-red-600 text-gray-300 hover:text-white transition-colors cursor-pointer"
                                    title={`Remove photo #${imgIdx + 1}`}
                                    aria-label={`Remove photo ${getImageFilename(imgUrl)} from ${mapping.size} ${mapping.color}`}
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              );
                            })
                          ) : (
                            <button
                              type="button"
                              onClick={() => openPhotoPickerForRow(idx)}
                              className="w-14 h-14 rounded-lg border border-dashed border-amber-400/50 bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 flex flex-col items-center justify-center cursor-pointer transition-all"
                              title="Click to select photos for this combination"
                            >
                              <ImageIcon className="w-5 h-5 opacity-80" />
                              <span className="text-[9px] font-bold mt-0.5">Select Photo</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Size */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-white px-2 py-0.5 rounded bg-white/5 border border-white/10 text-xs">
                            {mapping.size}
                          </span>
                          {!isSizeValid && (
                            <span
                              className="text-[10px] text-amber-400 bg-amber-400/10 px-1.5 py-0.2 rounded border border-amber-400/20"
                              title="This size is not in current Available Sizes"
                            >
                              Unlisted
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Colour */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-gray-200 font-medium">{mapping.color}</span>
                          {!isColorValid && (
                            <span
                              className="text-[10px] text-amber-400 bg-amber-400/10 px-1.5 py-0.2 rounded border border-amber-400/20"
                              title="This colour is not in current Available Colours"
                            >
                              Unlisted
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Image Details & Photo Selector */}
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {rowImages.length > 0 ? (
                            <>
                              <div
                                className="space-y-0.5 min-w-0 max-w-xs"
                                title={rowImages.map((u) => getImageFilename(u)).join(", ")}
                              >
                                <span className="text-xs text-white font-medium truncate block font-mono">
                                  {rowImages.length === 1
                                    ? primaryFilename
                                    : `${primaryFilename} (+${rowImages.length - 1} more)`}
                                </span>
                                <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-medium">
                                  <Check className="w-3 h-3" />
                                  <span>
                                    {rowImages.length === 1
                                      ? "1 photo linked to combination"
                                      : `${rowImages.length} photos linked to combination`}
                                  </span>
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => openPhotoPickerForRow(idx)}
                                className="px-2.5 py-1 bg-[#c5a880] hover:bg-[#b0936d] text-black text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1 shadow-sm"
                                title="Select or add more photos for this combination"
                              >
                                <Camera className="w-3 h-3" />
                                <span>+ Select Photo</span>
                              </button>
                            </>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-amber-400 font-medium">
                                ⚠️ No photo assigned yet
                              </span>
                              <button
                                type="button"
                                onClick={() => openPhotoPickerForRow(idx)}
                                className="px-2.5 py-1 bg-[#c5a880] hover:bg-[#b0936d] text-black text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-sm"
                              >
                                <Camera className="w-3 h-3" />
                                <span>Select Photo</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Remove Button */}
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveMapping(idx)}
                          className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                          title="Remove this combination mapping"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add New Combination Form */}
      <div className="pt-3 border-t border-white/10 space-y-3">
        <label className="text-[11px] font-bold uppercase tracking-wider text-gray-300 block">
          Add New Combination Mapping
        </label>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          {/* Size Select */}
          <div className="sm:col-span-3 space-y-1">
            <span className="text-[10px] text-gray-400 font-medium block">1. Select Size</span>
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full bg-[#111827] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#c5a880] cursor-pointer"
            >
              <option value="">-- Choose Size --</option>
              {availableSizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Colour Select */}
          <div className="sm:col-span-3 space-y-1">
            <span className="text-[10px] text-gray-400 font-medium block">2. Select Colour</span>
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="w-full bg-[#111827] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#c5a880] cursor-pointer"
            >
              <option value="">-- Choose Colour --</option>
              {availableColors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Select Product Photos Button & Preview */}
          <div className="sm:col-span-4 space-y-1">
            <span className="text-[10px] text-gray-400 font-medium block">3. Select Product Photos</span>
            <div className="flex items-center gap-2">
              {selectedImages.length > 0 ? (
                <div className="flex flex-col gap-2 w-full p-2 bg-[#111827] border border-white/15 rounded-xl">
                  {/* Multi-Thumbnail Preview Strip */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedImages.map((imgUrl, sIdx) => (
                      <div
                        key={`${imgUrl}-${sIdx}`}
                        className="w-10 h-10 rounded-lg overflow-hidden bg-black/50 border border-white/15 shrink-0 relative flex items-center justify-center"
                        title={getImageFilename(imgUrl)}
                      >
                        <img
                          src={getAdminThumbnailUrl(imgUrl, 120)}
                          alt={`Selected ${sIdx + 1}`}
                          className="w-full h-full object-cover"
                          onError={() => handleImageError(getAdminThumbnailUrl(imgUrl, 120))}
                        />
                        <span
                          className={`absolute top-0.5 left-0.5 px-1 rounded text-[8px] font-mono font-bold ${
                            sIdx === 0 ? "bg-[#c5a880] text-black" : "bg-black/80 text-white"
                          }`}
                        >
                          {sIdx === 0 ? "★1" : `#${sIdx + 1}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedImages((prev) => prev.filter((_, i) => i !== sIdx))}
                          className="absolute top-0.5 right-0.5 p-0.5 bg-black/80 hover:bg-red-600 text-gray-300 hover:text-white rounded cursor-pointer"
                          title={`Remove photo #${sIdx + 1}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Summary + Add more trigger */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                    <span className="text-[11px] text-emerald-400 font-medium">
                      {selectedImages.length} photo{selectedImages.length === 1 ? "" : "s"} selected
                    </span>
                    <button
                      type="button"
                      onClick={openPhotoPickerForNew}
                      className="text-[11px] text-[#c5a880] hover:underline cursor-pointer font-semibold"
                    >
                      + Select Photo
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openPhotoPickerForNew}
                  className="w-full bg-[#111827] hover:bg-white/5 border border-white/15 hover:border-[#c5a880] rounded-xl px-3 py-2 text-xs text-gray-200 hover:text-[#c5a880] transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4 text-[#c5a880]" />
                  <span>Select Photo</span>
                </button>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={handleAddMapping}
              className="w-full bg-[#c5a880] hover:bg-[#b09166] text-black font-extrabold text-xs uppercase tracking-wider py-2.5 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-[#c5a880]/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {availableSizes.length === 0 || availableColors.length === 0 ? (
          <p className="text-[11px] text-amber-400/90 pt-1 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Note: Configure at least one Size and Colour in the sections above to add mappings.</span>
          </p>
        ) : null}
      </div>

      {/* PHOTO SELECTION MODAL */}
      {photoPickerTarget && (
        <div className="fixed inset-0 z-[115] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1628] border border-white/15 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div>
                <span className="text-[10px] font-bold text-[#c5a880] uppercase tracking-wider block">
                  Multi-Photo Selection
                </span>
                <h3 className="font-serif text-lg font-bold text-white">
                  {photoPickerTarget.size || photoPickerTarget.color
                    ? `Assign Photos: ${photoPickerTarget.size || "Any Size"} + ${photoPickerTarget.color || "Any Colour"}`
                    : "Select Combination Photos"}
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  Select 2 or more photos from the product gallery or media library. Previously selected photos stay preserved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoPickerTarget(null)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Close photo selection modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-5 pr-1">
              {/* Currently Selected Photos Strip */}
              <div className="space-y-2 p-3 bg-[#070b14] rounded-xl border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-200">
                    Selected Photos ({photoPickerTarget.selectedImages.length})
                  </span>
                  {photoPickerTarget.selectedImages.length > 0 && (
                    <span className="text-[11px] font-semibold text-[#c5a880]">
                      First photo (★1) is primary
                    </span>
                  )}
                </div>

                {photoPickerTarget.selectedImages.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-1">
                    No photos selected yet. Click images below or browse the Media Library.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {photoPickerTarget.selectedImages.map((imgUrl, sIdx) => (
                      <div
                        key={`${imgUrl}-${sIdx}`}
                        className="relative w-14 h-14 rounded-xl overflow-hidden bg-black/50 border border-[#c5a880]/50 shrink-0"
                        title={getImageFilename(imgUrl)}
                      >
                        <img
                          src={getAdminThumbnailUrl(imgUrl, 140)}
                          alt={`Selected ${sIdx + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            if (e.currentTarget.src !== imgUrl) {
                              e.currentTarget.src = imgUrl;
                            }
                          }}
                        />
                        <span
                          className={`absolute top-0.5 left-0.5 px-1 py-0.2 rounded text-[8px] font-mono font-bold ${
                            sIdx === 0 ? "bg-[#c5a880] text-black" : "bg-black/80 text-white"
                          }`}
                        >
                          {sIdx === 0 ? "★1" : `#${sIdx + 1}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePickerImageAt(sIdx)}
                          className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/80 hover:bg-red-600 text-gray-300 hover:text-white transition-colors cursor-pointer"
                          title={`Remove photo #${sIdx + 1}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Gallery Images Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-gray-300 block">
                    Choose from Product Gallery ({productGalleryImages.length} images)
                  </label>
                  <span className="text-[11px] font-bold text-[#c5a880]">
                    Click photos to add or remove
                  </span>
                </div>

                {productGalleryImages.length === 0 ? (
                  <div className="p-4 bg-[#070b14] rounded-xl border border-white/5 text-center text-xs text-gray-400">
                    <ImageOff className="w-6 h-6 text-gray-500 mx-auto mb-1.5 opacity-50" />
                    <p>No photos added to this product yet.</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Click &quot;Browse Full Media Library&quot; below to select multiple photos from your uploaded media.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5 max-h-56 overflow-y-auto p-2.5 bg-[#070b14] rounded-xl border border-white/5">
                    {productGalleryImages.map((imgUrl, i) => {
                      const selectedIdx = photoPickerTarget.selectedImages.indexOf(imgUrl);
                      const isSelected = selectedIdx !== -1;
                      const thumb = getAdminThumbnailUrl(imgUrl, 160);

                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleTogglePickerImage(imgUrl)}
                          className={`relative aspect-square rounded-xl overflow-hidden border transition-all cursor-pointer group ${
                            isSelected
                              ? "border-[#c5a880] ring-2 ring-[#c5a880] shadow-md shadow-[#c5a880]/30 scale-[1.02]"
                              : "border-white/10 hover:border-[#c5a880] hover:scale-105"
                          }`}
                          title={getImageFilename(imgUrl)}
                        >
                          <img
                            src={thumb}
                            alt={`Gallery ${i + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              if (e.currentTarget.src !== imgUrl) {
                                e.currentTarget.src = imgUrl;
                              }
                            }}
                          />
                          <div
                            className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${
                              isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                            }`}
                          >
                            <Check
                              className={`w-5 h-5 ${
                                isSelected ? "text-[#c5a880] stroke-[3]" : "text-white"
                              }`}
                            />
                          </div>
                          {isSelected && (
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/85 text-[9px] font-mono font-bold text-[#c5a880] border border-[#c5a880]/40">
                              {selectedIdx === 0 ? "★1" : `#${selectedIdx + 1}`}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer with Media Library & Confirm Buttons */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMediaLibraryOpen(true)}
                className="inline-flex items-center space-x-2 px-4 py-2 bg-white/10 hover:bg-white/15 text-[#c5a880] border border-[#c5a880]/40 text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-sm"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Browse Full Media Library</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPhotoPickerTarget(null)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplySelectedImages}
                  className="px-4 py-2 bg-[#c5a880] hover:bg-[#b0936d] text-black text-xs font-extrabold rounded-xl cursor-pointer shadow-md shadow-[#c5a880]/20"
                >
                  {`Done (${photoPickerTarget.selectedImages.length} Selected)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULL MEDIA LIBRARY PICKER MODAL */}
      {mediaLibraryOpen && photoPickerTarget && (
        <div className="fixed inset-0 z-[125] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1628] border border-white/15 rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#c5a880]" />
                <div>
                  <h3 className="font-serif text-lg font-bold text-white">
                    Select Multiple Photos from Media Library
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    Click multiple images to assign them to{" "}
                    <strong className="text-gray-200">
                      {photoPickerTarget.size || "Any Size"} + {photoPickerTarget.color || "Any Colour"}
                    </strong>
                    . Existing selections remain preserved.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMediaLibraryOpen(false)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Close media library picker"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <MediaManagerClient
                isPickerMode
                multiSelect
                selectedUrls={photoPickerTarget.selectedImages}
                onSelectMedia={(media) => {
                  if (media && media.url) {
                    handleTogglePickerImage(media.url);
                  }
                }}
              />
            </div>

            {/* Bottom Multi-Select Summary & Apply Bar */}
            <div className="p-3.5 border-t border-white/10 bg-[#090d16] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto max-w-full py-0.5">
                <span className="text-xs font-bold text-[#c5a880] shrink-0">
                  {photoPickerTarget.selectedImages.length} photo{photoPickerTarget.selectedImages.length === 1 ? "" : "s"} selected:
                </span>
                {photoPickerTarget.selectedImages.map((u, idx) => (
                  <div
                    key={`${u}-${idx}`}
                    className="relative w-10 h-10 rounded-lg overflow-hidden border border-[#c5a880]/60 shrink-0 bg-black/50"
                    title={getImageFilename(u)}
                  >
                    <img
                      src={getAdminThumbnailUrl(u, 100)}
                      alt={`Picked ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePickerImageAt(idx)}
                      className="absolute top-0 right-0 p-0.5 bg-black/80 hover:bg-red-600 text-white rounded-bl cursor-pointer"
                      title={`Remove ${getImageFilename(u)}`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={() => setMediaLibraryOpen(false)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleApplySelectedImages}
                  className="px-4 py-2 bg-[#c5a880] hover:bg-[#b0936d] text-black text-xs font-extrabold rounded-xl cursor-pointer shadow-md shadow-[#c5a880]/20"
                >
                  {`Apply ${photoPickerTarget.selectedImages.length} Photo${photoPickerTarget.selectedImages.length === 1 ? "" : "s"}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
