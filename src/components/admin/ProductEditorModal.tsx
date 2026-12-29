"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Plus,
  AlertCircle,
  Tag,
  Search,
  Layers,
  Image as ImageIcon,
  Loader2,
  Upload,
  FileText,
  RotateCcw,
  UploadCloud,
  Star,
  RotateCw,
  Maximize2,
  AlertTriangle,
  Check,
  Palette,
  ChevronDown,
  Video,
  Play,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { ProductItem, SizeColorProductMapping } from "@/types/admin";
import { ColorItem } from "@/types/colors";
import { fetchColors } from "@/services/colors";
import { isSpecUnspecified } from "@/utils/productSpecs";
import {
  normalizeCombinationMappings,
  buildCombinationImagesMap,
  getProductSpaceImage,
} from "@/utils/productImages";
import { getAdminThumbnailUrl } from "@/utils/adminThumbnails";
import { extractYouTubeVideoId, getYouTubeThumbnailUrl } from "@/utils/youtube";
import { TilesByShapeField } from "./TilesByShapeField";
import { TilesBySizeField } from "./TilesBySizeField";
import { CombinationProductMappingManager } from "./CombinationProductMappingManager";
import { MediaManagerClient } from "./media/MediaManagerClient";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  url?: string;
  parentId?: string | null;
  parentName?: string | null;
}

interface CollectionOption {
  id: string;
  name: string;
  slug: string;
}

const DEFAULT_COLLECTIONS: CollectionOption[] = [
  { id: "coll-brick", name: "Brick Collection", slug: "brick" },
  { id: "coll-stone", name: "Stone Collection", slug: "stone" },
  { id: "coll-wooden", name: "Wooden Collection", slug: "wooden" },
  { id: "coll-tropical", name: "Tropical Collection", slug: "tropical" },
  { id: "coll-mosaic", name: "Mosaic Collection", slug: "mosaic" },
  { id: "coll-marble", name: "Marble Collection", slug: "marble" },
  { id: "coll-subway", name: "Subway Collection", slug: "subway" },
  { id: "coll-texture", name: "Texture Collection", slug: "texture" },
  { id: "coll-metallic", name: "Metallic Collection", slug: "metallic" },
  { id: "coll-boutique", name: "Boutique Collection", slug: "boutique" },
  { id: "coll-hexagon", name: "Hexagon Collection", slug: "hexagon" },
  { id: "coll-moroccan", name: "Moroccan Collection", slug: "moroccan" },
  { id: "coll-colorful", name: "Colorful Collection", slug: "colorful" },
  { id: "coll-highlighter", name: "Highlighter Collection", slug: "highlighter" },
  { id: "coll-french-frames", name: "French Frames Collection", slug: "french-frames" },
  { id: "coll-modular", name: "Modular Collection", slug: "modular" },
  { id: "coll-octagonal", name: "Octagonal Collection", slug: "octagonal" },
  { id: "coll-terrazzo", name: "Terrazzo Collection", slug: "terrazzo" },
  { id: "coll-white", name: "White Collection", slug: "white" },
  { id: "coll-fabric", name: "Fabric Collection", slug: "fabric" },
  { id: "coll-geometric", name: "Geometric Collection", slug: "geometric" },
];

const DEFAULT_CATEGORIES: CategoryOption[] = [
  { id: "brick", name: "Brick Look", slug: "brick" },
  { id: "stone", name: "Stone Look", slug: "stone" },
  { id: "wooden", name: "Wooden Look", slug: "wooden" },
  { id: "tropical", name: "Tropical / Floral", slug: "tropical" },
  { id: "mosaic", name: "Mosaic Tiles", slug: "mosaic" },
  { id: "marble", name: "Marble Look", slug: "marble" },
  { id: "subway", name: "Subway Tiles", slug: "subway" },
  { id: "texture", name: "Texture / 3D", slug: "texture" },
  { id: "metallic", name: "Metallic Finish", slug: "metallic" },
  { id: "boutique", name: "Boutique Tiles", slug: "boutique" },
  { id: "hexagon", name: "Hexagon Tiles", slug: "hexagon" },
  { id: "moroccan", name: "Moroccan Tiles", slug: "moroccan" },
  { id: "colorful", name: "Colorful Tiles", slug: "colorful" },
  { id: "highlighter", name: "Highlighter Tiles", slug: "highlighter" },
  { id: "french-frames", name: "French Frames", slug: "french-frames" },
  { id: "modular", name: "Modular Tiles", slug: "modular" },
  { id: "octagonal", name: "Octagonal Tiles", slug: "octagonal" },
  { id: "terrazzo", name: "Terrazzo Pattern", slug: "terrazzo" },
  { id: "white", name: "White / Plain", slug: "white" },
  { id: "fabric", name: "Fabric Texture", slug: "fabric" },
  { id: "geometric", name: "Geometric Pattern", slug: "geometric" },
];

const DEFAULT_SUBCATEGORIES_BY_CATEGORY: Record<string, string[]> = {
  brick: ["Rustic Brick", "Glossy Brick", "Subway Brick", "Antique Brick", "Exposed Brick", "Handmade Brick"],
  stone: ["Slate Look", "Travertine", "Limestone", "Sandstone", "Quartzite", "River Pebble", "Cleft Stone"],
  wooden: ["Oak Wood", "Teak Wood", "Walnut Wood", "Chevron Planks", "Rustic Hardwood", "Weathered Timber"],
  marble: ["Calacatta", "Statuario", "Carrara", "Black Marquina", "Onyx", "Travertino Marble", "Gold Vein"],
  subway: ["Beveled Subway", "Flat Subway", "Crackle Glaze Subway", "Gloss Subway", "Matte Subway", "Fluted Subway"],
  mosaic: ["Glass Mosaic", "Hexagonal Mosaic", "Penny Round Mosaic", "Herringbone Mosaic", "Stone Mosaic", "Metallic Mosaic"],
  hexagon: ["Mini Hexagon", "Large Hexagon", "Geometric Hexagon", "3D Hexagon", "Patterned Hexagon"],
  moroccan: ["Encaustic Star", "Floral Arabesque", "Zellige", "Mediterranean Patchwork", "Geometric Moroccan"],
  modular: ["French Pattern", "4-Format Modular", "Versailles Pattern", "Border Framing", "Roman Modular"],
  terrazzo: ["Micro-Terrazzo", "Venetian Chunky Aggregate", "Pastel Terrazzo", "Monochrome Terrazzo", "Polished Terrazzo"],
  tropical: ["Botanical Leaves", "Palm Fronds", "Exotic Floral", "Jungle Green", "Paradise Bloom"],
  metallic: ["Brushed Gold", "Oxidized Rust", "Copper Glaze", "Titanium Steel", "Gunmetal Metallic"],
  texture: ["Fluted Lines", "Wave Relief", "Chiseled Carving", "Ribbed Texture", "Geometric Embossed"],
  colorful: ["Emerald Green", "Cobalt Blue", "Terracotta Clay", "Mustard Yellow", "Pastel Pink", "Sage Green"],
  highlighter: ["Gold Leaf Accents", "Decorative Feature Strips", "Luxury Highlighter Slabs", "Lustre Motifs"],
  white: ["Pure Super White", "Silk Off-White", "Chalk Matte", "Warm Ivory", "Frost Polished"],
  "french-frames": ["Classic French Moulding", "Ornate Frame", "Geometric Border", "Panel Dado"],
  octagonal: ["Victorian Octagon with Dot", "Classic Octagonal", "Beveled Octagon"],
  fabric: ["Linen Weave", "Tweed Texture", "Silk Canvas", "Burlap Relief"],
  geometric: ["Chevron", "Diamonds", "Cube 3D", "Abstract Lines", "Harlequin"],
  boutique: ["Art Deco", "Handcrafted Cotto", "Bespoke Atelier", "Designer Boutique"],
};

const FINISH_OPTIONS = [
  "Matt",
  "Glossy",
  "High Gloss",
  "Shiny",
  "Rustic",
  "Textured",
  "3D",
  "Metallic",
  "Polished",
  "Satin",
  "Carving",
  "Sugar / Granula",
  "Lappato",
  "Bookmatch / Gloss",
];

const MATERIAL_OPTIONS = [
  "Vitrified Porcelain",
  "Glazed Vitrified (GVT)",
  "Full Body Vitrified",
  "Porcelain",
  "Ceramic Tiles",
  "Double Charge",
  "Sintered Stone",
];

const ORIGIN_OPTIONS = [
  "Made in India",
  "Imported",
  "Italian Design",
  "Spanish Collection",
];

const SFT_PER_BOX_OPTIONS = [
  "9.69",
  "10.76",
  "12.00",
  "12.50",
  "14.53",
  "15.50",
  "16.00",
  "19.38",
  "21.53",
  "31.00",
];

const SIZE_PRESETS = [
  "150mm X 450mm",
  "400mm X 600mm",
  "600x1200 mm",
  "800x1600 mm",
  "1200x2400 mm",
  "600x600 mm",
  "300x600 mm",
  "1200x1200 mm",
];

const USAGE_PRESETS = [
  "Wall & Floor",
  "Wall Only",
  "Floor Only",
  "Indoor Living",
  "Outdoor & Patio",
  "Commercial Heavy Duty",
  "Bathroom & Wet Areas",
  "Kitchen Backsplash",
  "Exterior Facade",
];

const DEFAULT_SPACES = [
  "Bathroom Tiles",
  "Kitchen Tiles",
  "Living & Dining Room Tiles",
  "Bedroom Tiles",
  "Balcony & Terrace Tiles",
  "Elevation & Exterior Tiles",
  "Hotel & Hospitality Tiles",
  "Café & Restaurant Tiles",
  "Commercial & Office Tiles",
  "Spa & Wellness Tiles",
  "Swimming Pool Tiles",
  "Outdoor & Landscape Tiles",
];

const PRESET_IMAGES = [
  {
    label: "Harlem Blue Ambience",
    url: "https://www.timexceramic.com/wp-content/uploads/2025/08/timex-ceramic-harlem-series-blue-wall-and-floor-tiles-shiny-finish-tiles-ambience.jpg",
  },
  {
    label: "Harlem White Tile",
    url: "https://www.timexceramic.com/wp-content/uploads/2025/08/timex-ceramic-harlem-series-white-wall-and-floor-tiles-shiny-finish-tiles-150mm-450mm-size.jpg",
  },
  {
    label: "Harlem Green Tile",
    url: "https://www.timexceramic.com/wp-content/uploads/2025/08/timex-ceramic-harlem-series-green-wall-and-floor-tiles-shiny-finish-tiles-150mm-450mm-size.jpg",
  },
  {
    label: "Harlem Blue Tile",
    url: "https://www.timexceramic.com/wp-content/uploads/2025/08/timex-ceramic-harlem-series-blue-wall-and-floor-tiles-shiny-finish-tiles-150mm-450mm-size.jpg",
  },
  {
    label: "Luxury Calacatta Slab",
    url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Modern Grey Stone",
    url: "https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Honed Quartz Surface",
    url: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=80",
  },
];

function slugifyText(text: string): string {
  return text
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[\s\W-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getDefaultColorHex(colorName: string): string {
  const lower = colorName.toLowerCase();
  if (lower.includes("white")) return "#ffffff";
  if (lower.includes("black")) return "#18181b";
  if (lower.includes("grey") || lower.includes("gray")) return "#71717a";
  if (lower.includes("beige") || lower.includes("cream")) return "#fef3c7";
  if (lower.includes("brown")) return "#78350f";
  if (lower.includes("blue") || lower.includes("navy")) return "#2563eb";
  if (lower.includes("green") || lower.includes("emerald")) return "#059669";
  if (lower.includes("gold") || lower.includes("yellow")) return "#eab308";
  if (lower.includes("terracotta") || lower.includes("red")) return "#dc2626";
  if (lower.includes("ivory")) return "#fffff0";
  return "#94a3b8";
}

function toBoolean(val: unknown, fallback = false): boolean {
  if (val === undefined || val === null) return fallback;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val === 1;
  if (typeof val === "string") {
    const s = val.trim().toLowerCase();
    if (s === "true" || s === "1" || s === "yes" || s === "on") return true;
    if (s === "false" || s === "0" || s === "no" || s === "off" || s === "") return false;
  }
  return Boolean(val);
}

interface SpecSelectFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder?: string;
  helpText?: string;
  isNumeric?: boolean;
}

function SpecSelectField({
  label,
  value,
  onChange,
  options,
  placeholder = "Select or specify...",
  helpText,
  isNumeric = false,
}: SpecSelectFieldProps) {
  const trimmed = (value || "").trim();
  const unspecified = isSpecUnspecified(value);
  const inOptions = options.includes(trimmed);

  const [mode, setMode] = useState<string>(() => {
    if (unspecified) return "";
    if (inOptions) return trimmed;
    if (trimmed.toLowerCase() === "matte" && options.includes("Matt")) return "Matt";
    if (trimmed.toLowerCase() === "ceramic wall tile" && options.includes("Ceramic Tiles")) {
      return "Ceramic Tiles";
    }
    return "__CUSTOM__";
  });
  const [customVal, setCustomVal] = useState<string>(() => {
    const isNormalizedAlias =
      (trimmed.toLowerCase() === "matte" && options.includes("Matt")) ||
      (trimmed.toLowerCase() === "ceramic wall tile" && options.includes("Ceramic Tiles"));
    if (isNormalizedAlias || unspecified || inOptions) {
      return "";
    }
    return trimmed;
  });
  const [validationError, setValidationError] = useState<string>("");

  useEffect(() => {
    if (isSpecUnspecified(value)) {
      setMode("");
      setCustomVal("");
      setValidationError("");
    } else {
      const nextTrimmed = (value || "").trim();
      if (options.includes(nextTrimmed)) {
        setMode(nextTrimmed);
        setCustomVal("");
        setValidationError("");
      } else if (nextTrimmed.toLowerCase() === "matte" && options.includes("Matt")) {
        setMode("Matt");
        setCustomVal("");
        setValidationError("");
        onChange("Matt");
      } else if (
        nextTrimmed.toLowerCase() === "ceramic wall tile" &&
        options.includes("Ceramic Tiles")
      ) {
        setMode("Ceramic Tiles");
        setCustomVal("");
        setValidationError("");
        onChange("Ceramic Tiles");
      } else {
        setMode("__CUSTOM__");
        setCustomVal(nextTrimmed);
        setValidationError("");
      }
    }
  }, [value, options]);

  const handleCustomInput = (raw: string) => {
    if (isNumeric) {
      if (raw.includes("-")) {
        setValidationError("Negative values are not allowed.");
        return;
      }
      setValidationError("");
      let cleaned = raw.replace(/[^0-9.]/g, "");
      const parts = cleaned.split(".");
      if (parts.length > 2) {
        cleaned = parts[0] + "." + parts.slice(1).join("");
      }
      setCustomVal(cleaned);
      onChange(cleaned);
    } else {
      setCustomVal(raw);
      onChange(raw);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-bold text-gray-200">{label}</label>
      <select
        value={mode}
        onChange={(e) => {
          const next = e.target.value;
          setMode(next);
          setValidationError("");
          if (next === "") {
            onChange("");
          } else if (next === "__CUSTOM__") {
            onChange(customVal);
          } else {
            onChange(next);
          }
        }}
        className="w-full bg-[#111827] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880] transition-colors"
      >
        <option value="">Not Specified (Hide from public page)</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
        <option value="__CUSTOM__">Custom (Specify below)</option>
      </select>

      {mode === "__CUSTOM__" && (
        <div className="animate-in fade-in duration-200 pt-1 space-y-1">
          <label className="block text-[11px] font-semibold text-[#c5a880]">
            {label.includes("Space") ? "Custom Space / Area" : `Custom ${label}`}
          </label>
          <input
            type="text"
            inputMode={isNumeric ? "decimal" : undefined}
            value={customVal}
            onChange={(e) => handleCustomInput(e.target.value)}
            placeholder={
              isNumeric
                ? "e.g. 12.50"
                : label.includes("Space")
                ? "e.g. Luxury Villa, Penthouse, etc."
                : placeholder || `Type custom ${label.toLowerCase()}...`
            }
            className="w-full bg-[#0c1220] border border-[#c5a880]/50 rounded-xl px-3.5 py-2 text-xs text-white font-medium focus:outline-none focus:ring-1 focus:ring-[#c5a880] placeholder-gray-500"
          />
          {validationError && <p className="text-[10px] text-red-400">{validationError}</p>}
        </div>
      )}

      {helpText && <p className="text-[10px] text-gray-400">{helpText}</p>}
    </div>
  );
}

interface ColorMultiSelectFieldProps {
  selectedColors: string[];
  onChange: (colors: string[]) => void;
  colorHexes?: Record<string, string>;
  onHexesChange?: (hexes: Record<string, string>) => void;
}

function ColorMultiSelectField({
  selectedColors,
  onChange,
  colorHexes,
  onHexesChange,
}: ColorMultiSelectFieldProps) {
  const [colorsList, setColorsList] = useState<ColorItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetchColors({ activeOnly: true })
      .then((res) => {
        if (active && Array.isArray(res)) {
          setColorsList(res);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filteredColors = colorsList.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.slug.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleColor = (name: string, hex?: string) => {
    let next: string[];
    if (selectedColors.some((c) => c.toLowerCase() === name.toLowerCase())) {
      next = selectedColors.filter((c) => c.toLowerCase() !== name.toLowerCase());
    } else {
      next = [...selectedColors, name];
      if (hex && onHexesChange) {
        onHexesChange({ ...(colorHexes || {}), [name]: hex });
      }
    }
    onChange(next);
  };

  return (
    <div className="p-4 bg-[#0d1424] border border-white/10 rounded-2xl space-y-3" ref={wrapperRef}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#c5a880]" />
          <label className="text-xs font-bold text-gray-200">Color (Multi-Select)</label>
        </div>
        <span className="text-[11px] text-gray-400 font-mono">
          {selectedColors.length} Color{selectedColors.length === 1 ? "" : "s"} Selected
        </span>
      </div>
      <p className="text-[11px] text-gray-400">
        Assign one or more colors to this product. Products will appear on all corresponding BY COLOR pages on the frontend.
      </p>

      <div className="flex flex-wrap gap-2 min-h-[38px] p-2 bg-[#111827] border border-white/10 rounded-xl items-center">
        {selectedColors.length === 0 ? (
          <span className="text-xs text-gray-500 italic px-1">
            No colors assigned yet. Use the searchable selector below to assign colors.
          </span>
        ) : (
          selectedColors.map((colName) => {
            const matched = colorsList.find((c) => c.name.toLowerCase() === colName.toLowerCase());
            const hex = colorHexes?.[colName] || matched?.hex || getDefaultColorHex(colName);
            return (
              <span
                key={colName}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#1e293b] border border-white/15 text-white shadow-sm"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: hex }}
                />
                <span>{colName}</span>
                <button
                  type="button"
                  onClick={() => {
                    onChange(selectedColors.filter((c) => c.toLowerCase() !== colName.toLowerCase()));
                  }}
                  className="text-gray-400 hover:text-red-400 transition-colors p-0.5 rounded cursor-pointer"
                  title={`Remove ${colName}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            );
          })
        )}
      </div>

      <div className="relative">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setDropdownOpen(true);
            }}
            onFocus={() => setDropdownOpen(true)}
            placeholder="Search and select colors (e.g. Beige, Ivory, Terracotta)..."
            className="w-full bg-[#111827] border border-white/10 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
          />
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-1 cursor-pointer"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

        {dropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1.5 max-h-56 overflow-y-auto bg-[#0d1424] border border-white/15 rounded-xl shadow-2xl z-30 p-1.5 space-y-1">
            {filteredColors.length === 0 ? (
              <div className="px-3 py-3 text-xs text-gray-400 text-center">No matching colors found.</div>
            ) : (
              filteredColors.map((col) => {
                const isSelected = selectedColors.some((c) => c.toLowerCase() === col.name.toLowerCase());
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => toggleColor(col.name, col.hex)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                      isSelected
                        ? "bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30 font-bold"
                        : "hover:bg-white/5 text-gray-200"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span>{col.name}</span>
                      <span className="text-[10px] text-gray-500 font-mono uppercase">{col.hex}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#c5a880]" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface ProductVideoSectionProps {
  form: any;
  setForm: React.Dispatch<React.SetStateAction<any>>;
}

function ProductVideoSection({ form, setForm }: ProductVideoSectionProps) {
  const videoEnabled = Boolean(form.videoEnabled || form.video_enabled);
  const videoUrl = form.videoUrl || form.video_url || "";
  const videoId = extractYouTubeVideoId(videoUrl);
  const rawPos = form.videoPosition !== undefined ? form.videoPosition : form.video_position;
  const videoPosition = Math.max(1, parseInt(String(rawPos), 10) || 1);
  const hasUrl = Boolean(videoUrl.trim());
  const hasValidVideo = Boolean(videoId);

  return (
    <div className="bg-[#111827] border border-white/10 rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-[#c5a880]" />
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Product Video</h4>
          </div>
          <p className="text-[11px] text-gray-400 mt-0.5">
            Embed a YouTube video in the product gallery alongside high-resolution images.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs font-bold text-gray-300">Enable Product Video:</span>
          <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setForm((f: any) => ({ ...f, videoEnabled: true, video_enabled: true }))}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                videoEnabled
                  ? "bg-[#c5a880] text-black shadow-md font-extrabold"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              ON
            </button>
            <button
              type="button"
              onClick={() => setForm((f: any) => ({ ...f, videoEnabled: false, video_enabled: false }))}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                !videoEnabled
                  ? "bg-white/15 text-gray-200 border border-white/20 font-extrabold"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              OFF
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
        <div className="md:col-span-8 space-y-1.5">
          <label className="block text-xs font-bold text-gray-200">YouTube Video URL</label>
          <input
            type="text"
            value={videoUrl}
            onChange={(e) => {
              const val = e.target.value;
              setForm((f: any) => ({ ...f, videoUrl: val, video_url: val }));
            }}
            placeholder="e.g. https://www.youtube.com/watch?v=VIDEO_ID or https://youtu.be/VIDEO_ID"
            className="w-full bg-[#0d131f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
          />
          {hasUrl ? (
            hasValidVideo ? (
              <p className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Valid YouTube Video (ID:{" "}
                  <code className="font-mono bg-emerald-950/40 px-1 py-0.5 rounded">{videoId}</code>)
                </span>
              </p>
            ) : (
              <p className="text-[11px] text-amber-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Invalid YouTube URL. Please enter a valid YouTube video link (watch?v=, youtu.be, shorts, embed).
                </span>
              </p>
            )
          ) : (
            <p className="text-[11px] text-gray-400">
              Paste standard YouTube links, Shorts, or youtu.be shortlinks. Saving will not fail if disabled or empty.
            </p>
          )}
        </div>

        <div className="md:col-span-4 space-y-1.5">
          <label className="block text-xs font-bold text-gray-200">Gallery Position</label>
          <input
            type="number"
            min={1}
            step={1}
            value={videoPosition}
            onChange={(e) => {
              const pos = Math.max(1, parseInt(e.target.value, 10) || 1);
              setForm((f: any) => ({ ...f, videoPosition: pos, video_position: pos }));
            }}
            className="w-full bg-[#0d131f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
          />
          <p className="text-[11px] text-gray-400">
            1 = first, 3 = third. If position exceeds gallery length, video is placed at the end.
          </p>
        </div>
      </div>

      {hasValidVideo && videoId && (
        <div className="p-3 bg-[#0d131f] border border-white/10 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-24 h-16 rounded-lg overflow-hidden border border-white/10 bg-black shrink-0">
              <img
                src={getYouTubeThumbnailUrl(videoId)}
                alt="YouTube thumbnail preview"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <div className="w-6 h-6 rounded-full bg-red-600 flex items-center justify-center shadow-md">
                  <Play className="w-3 h-3 text-white fill-white ml-0.5" />
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-white">YouTube Preview Ready</span>
                <span
                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md ${
                    videoEnabled
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      : "bg-gray-500/20 text-gray-400 border border-gray-500/30"
                  }`}
                >
                  {videoEnabled ? "Enabled (Live)" : "Disabled (Off)"}
                </span>
                <span className="text-[10px] text-[#c5a880] font-mono bg-[#c5a880]/10 px-2 py-0.5 rounded-md border border-[#c5a880]/20">
                  Position {videoPosition}
                </span>
              </div>
              <p className="text-[11px] text-gray-400 truncate mt-1">{videoUrl}</p>
            </div>
          </div>

          <a
            href={`https://www.youtube.com/watch?v=${videoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-[#c5a880] hover:underline flex items-center gap-1 shrink-0 self-end sm:self-center"
          >
            <span>Watch on YouTube</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
}

interface ProductEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingProduct: ProductItem | null;
  onSave: (productData: Partial<ProductItem>) => Promise<ProductItem | void>;
  saving?: boolean;
}

export function ProductEditorModal({
  isOpen,
  onClose,
  editingProduct,
  onSave,
  saving = false,
}: ProductEditorModalProps) {
  const [activeTab, setActiveTab] = useState<string>("general");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newSizeInput, setNewSizeInput] = useState("");
  const [newColorInput, setNewColorInput] = useState("");

  const [showMediaModal, setShowMediaModal] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<{ type: string; key?: string } | null>(null);
  const [galleryPickerTarget, setGalleryPickerTarget] = useState<{ type: string; key: string } | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [rotatingIdx, setRotatingIdx] = useState<number | null>(null);

  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState("");
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveErrorText, setSaveErrorText] = useState("");

  const [cataloguesList, setCataloguesList] = useState<any[]>([]);
  const [uploadingCatalogue, setUploadingCatalogue] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const [form, setForm] = useState<any>({
    name: "",
    slug: "",
    categoryId: "brick",
    category: "Brick Look",
    collectionId: "brick",
    collection: "Brick Look",
    description: "",
    size: "",
    availableSizes: [],
    sizeImages: {},
    thickness: "9 mm",
    finish: "Shiny",
    material: "Vitrified Porcelain",
    origin: "Imported",
    color: "",
    availableColors: [],
    colorImages: {},
    spaceImages: {},
    combinationImages: {},
    usage: "Wall & Floor",
    application: "Wall & Floor",
    tilePattern: "Straight",
    pattern: "Straight",
    edgeType: "Rectified / Seamless",
    shape: "",
    shapes: [],
    tilesByShape: "",
    tiles_by_shape: "",
    customShape: "",
    custom_shape: "",
    tilesBySize: "",
    tiles_by_size: "",
    tilesBySizeList: [],
    customTilesBySize: "",
    custom_tiles_by_size: "",
    tilesBySpace: "",
    catalogueUrl: "",
    catalogueName: "",
    catalogueMediaId: "",
    videoUrl: "",
    video_url: "",
    videoPosition: 1,
    video_position: 1,
    videoEnabled: false,
    video_enabled: false,
    kgPerBox: "21",
    pcsPerBox: "16",
    images: [],
    isActive: true,
    isNewArrival: true,
    is_new_arrival: true,
    showTileOfSpainBadge: false,
    show_tile_of_spain_badge: false,
    showMadeInItalyBadge: false,
    show_made_in_italy_badge: false,
    status: "Active",
    metaTitle: "",
    metaDescription: "",
    keywords: "",
  });

  const initialFormSnapshotRef = useRef<string>("");

  const [categories, setCategories] = useState<CategoryOption[]>(DEFAULT_CATEGORIES);
  const [collections, setCollections] = useState<CollectionOption[]>(DEFAULT_COLLECTIONS);
  const [spacesOptions, setSpacesOptions] = useState<string[]>(DEFAULT_SPACES);
  const [secondaryCategories, setSecondaryCategories] = useState<string[]>([]);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [subcategoriesByCategory, setSubcategoriesByCategory] = useState<Record<string, string[]>>(
    DEFAULT_SUBCATEGORIES_BY_CATEGORY
  );
  const [secondaryCatSearch, setSecondaryCatSearch] = useState("");
  const [selectedSpaces, setSelectedSpaces] = useState<string[]>([]);

  const [showAddCollection, setShowAddCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [addingCollection, setAddingCollection] = useState(false);

  const [showAddSpace, setShowAddSpace] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState("");
  const [addingSpace, setAddingSpace] = useState(false);

  const loadTaxonomies = async () => {
    try {
      const res = await fetch("/api/v1/taxonomies");
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
        if (Array.isArray(data.collections) && data.collections.length > 0) {
          setCollections(data.collections);
        }
        if (Array.isArray(data.spaces) && data.spaces.length > 0) {
          setSpacesOptions(data.spaces);
        }
        if (data.subcategoriesByCategory && typeof data.subcategoriesByCategory === "object") {
          setSubcategoriesByCategory((prev) => ({ ...prev, ...data.subcategoriesByCategory }));
        }
      }
    } catch (err) {
      console.warn("Failed to fetch taxonomies:", err);
    }
  };

  const loadCatalogues = async () => {
    try {
      const res = await fetch("/api/v1/catalogues");
      const data = await res.json();
      if (data.success && Array.isArray(data.catalogues)) {
        setCataloguesList(data.catalogues);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadCatalogues();
      loadTaxonomies();
    }
  }, [isOpen]);

  const handleAddCollection = async () => {
    if (!newCollectionName.trim()) return;
    setAddingCollection(true);
    try {
      const res = await fetch("/api/v1/taxonomies/collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCollectionName.trim() }),
      });
      const data = await res.json();
      if (data.success && data.collection) {
        setCollections((prev) =>
          prev.find(
            (c) =>
              c.id === data.collection.id ||
              c.name.toLowerCase() === data.collection.name.toLowerCase()
          )
            ? prev
            : [...prev, data.collection]
        );
        setForm((prev: any) => ({
          ...prev,
          collectionId: data.collection.id,
          collection: data.collection.name,
        }));
        setNewCollectionName("");
        setShowAddCollection(false);
      } else {
        alert(data.error || "Failed to create collection");
      }
    } catch (err: any) {
      alert("Error creating collection: " + err.message);
    } finally {
      setAddingCollection(false);
    }
  };

  const handleAddSpace = async () => {
    if (!newSpaceName.trim()) return;
    setAddingSpace(true);
    try {
      const res = await fetch("/api/v1/taxonomies/space", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSpaceName.trim() }),
      });
      const data = await res.json();
      if (data.success && data.space) {
        const createdSpace = data.space;
        setSpacesOptions((prev) => (prev.includes(createdSpace) ? prev : [...prev, createdSpace]));
        setSelectedSpaces((prev) => {
          if (prev.includes(createdSpace)) return prev;
          const next = [...prev, createdSpace];
          const joined = next.join(", ");
          setForm((f: any) => ({
            ...f,
            tilesBySpace: joined,
            tiles_by_space: joined,
            spaceArea: joined,
            spaces: next,
          }));
          return next;
        });
        setNewSpaceName("");
        setShowAddSpace(false);
      } else {
        alert(data.error || "Failed to create space");
      }
    } catch (err: any) {
      alert("Error creating space: " + err.message);
    } finally {
      setAddingSpace(false);
    }
  };

  const toggleSpace = (spaceName: string) => {
    setSelectedSpaces((prev) => {
      const next = prev.includes(spaceName)
        ? prev.filter((s) => s !== spaceName)
        : [...prev, spaceName];
      const joined = next.join(", ");
      setForm((f: any) => ({
        ...f,
        tilesBySpace: joined,
        tiles_by_space: joined,
        spaceArea: joined,
        spaces: next,
      }));
      return next;
    });
  };

  const toggleSecondaryCategory = (catId: string) => {
    const targetNorm = String(catId).toLowerCase().trim().replace(/^cat-/, "");
    setSecondaryCategories((prev) => {
      const exists = prev.some(
        (c) => String(c).toLowerCase().trim().replace(/^cat-/, "") === targetNorm
      );
      const next = exists
        ? prev.filter((c) => String(c).toLowerCase().trim().replace(/^cat-/, "") !== targetNorm)
        : [...prev, catId];
      setForm((f: any) => ({
        ...f,
        secondaryCategories: next,
        secondary_categories: next,
        secondary_categories_json: JSON.stringify(next),
      }));
      return next;
    });
  };

  const toggleSubcategory = (subName: string) => {
    setSubcategories((prev) => {
      const next = prev.includes(subName)
        ? prev.filter((s) => s !== subName)
        : [...prev, subName];
      setForm((f: any) => ({ ...f, subcategories: next }));
      return next;
    });
  };

  const handleUploadCataloguePdf = async (file?: File | null) => {
    if (!file) return;
    setUploadingCatalogue(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/v1/catalogues/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (data.success && data.catalogue) {
        setCataloguesList((prev) => [
          data.catalogue,
          ...prev.filter((c) => c.url !== data.catalogue.url),
        ]);
        setForm((f: any) => ({
          ...f,
          catalogueUrl: data.catalogue.url,
          catalogue_url: data.catalogue.url,
          catalogue: data.catalogue.url,
          productPdf: data.catalogue.url,
          catalogueName: data.catalogue.name,
        }));
      }
    } catch (err) {
      alert("Failed to upload catalogue: " + err);
    } finally {
      setUploadingCatalogue(false);
    }
  };

  useEffect(() => {
    if (editingProduct) {
      const matchedCat =
        categories.find(
          (c) =>
            c.id === editingProduct.categoryId ||
            c.slug === editingProduct.category_id ||
            c.id === editingProduct.category_id
        ) ||
        DEFAULT_CATEGORIES.find(
          (c) =>
            c.id === editingProduct.categoryId ||
            c.slug === editingProduct.category_id ||
            c.id === editingProduct.category_id
        );

      const catName = matchedCat
        ? matchedCat.name
        : editingProduct.category || editingProduct.category_name || "Stone Look";
      const catId = matchedCat
        ? matchedCat.id
        : editingProduct.categoryId || editingProduct.category_id || "stone";

      const rawCollName = editingProduct.collection || editingProduct.collection_name || "";
      const rawCollId = editingProduct.collectionId || editingProduct.collection_id || "";
      const matchedColl = collections.find(
        (c) =>
          c.id === rawCollId ||
          c.slug === rawCollId ||
          c.name.toLowerCase() === rawCollName.toLowerCase()
      );
      const collName = matchedColl
        ? matchedColl.name
        : rawCollName || `${catName.replace(/\s+(look|series|collection)$/i, "")} Collection`;
      const collId = matchedColl ? matchedColl.id : rawCollId || `coll-${catId}`;

      let rawSec: string[] = [];
      if (Array.isArray(editingProduct.secondaryCategories)) {
        rawSec = editingProduct.secondaryCategories;
      } else if (Array.isArray(editingProduct.secondary_categories)) {
        rawSec = editingProduct.secondary_categories;
      } else if (editingProduct.secondary_categories_json) {
        try {
          rawSec = JSON.parse(editingProduct.secondary_categories_json);
        } catch {
          rawSec = [];
        }
      }
      const secCats = rawSec.filter((c) => {
        const cleanC = String(c).toLowerCase().trim().replace(/^cat-/, "");
        const cleanCatId = String(catId).toLowerCase().trim().replace(/^cat-/, "");
        const cleanCatName = String(catName).toLowerCase().trim();
        return cleanC !== cleanCatId && cleanC !== cleanCatName;
      });
      setSecondaryCategories(secCats);

      const subCats = Array.isArray(editingProduct.subcategories)
        ? editingProduct.subcategories
            .map((s: any) => (typeof s === "string" ? s : s?.name || s?.slug || ""))
            .filter(Boolean)
        : [];
      setSubcategories(subCats);

      const spacesArr = Array.isArray(editingProduct.spaces)
        ? editingProduct.spaces
            .map((s) => String(s).trim())
            .filter((s) => Boolean(s) && !isSpecUnspecified(s))
        : editingProduct.tilesBySpace || editingProduct.tiles_by_space || editingProduct.spaceArea
        ? String(
            editingProduct.tilesBySpace ||
              editingProduct.tiles_by_space ||
              editingProduct.spaceArea
          )
            .split(",")
            .map((s) => s.trim())
            .filter((s) => Boolean(s) && !isSpecUnspecified(s))
        : [];
      setSelectedSpaces(spacesArr);

      const isActive =
        editingProduct.is_active !== false &&
        editingProduct.isActive !== false &&
        editingProduct.status !== "Inactive";

      const availSizes = Array.isArray(editingProduct.availableSizes)
        ? editingProduct.availableSizes
        : editingProduct.size && !isSpecUnspecified(editingProduct.size)
        ? [editingProduct.size]
        : [];

      const availColors = Array.isArray(editingProduct.availableColors)
        ? editingProduct.availableColors
        : editingProduct.color && !isSpecUnspecified(editingProduct.color)
        ? [editingProduct.color]
        : [];

      let resolvedSpaceImages: Record<string, string> = {};
      for (const candidate of [
        editingProduct.spaceImages,
        editingProduct.space_images,
        editingProduct.space_images_json,
      ]) {
        if (candidate === undefined || candidate === null) continue;
        let parsed: any = candidate;
        if (typeof parsed === "string") {
          try {
            parsed = JSON.parse(parsed);
          } catch {
            continue;
          }
        }
        if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
          resolvedSpaceImages = { ...parsed };
          break;
        }
      }

      const rawMappings = Array.isArray(editingProduct.combinationProductMappings)
        ? editingProduct.combinationProductMappings
        : Array.isArray(editingProduct.combination_product_mappings)
        ? editingProduct.combination_product_mappings
        : [];
      const normMappings = normalizeCombinationMappings(rawMappings);
      const rawCombo =
        editingProduct.combinationImages && typeof editingProduct.combinationImages === "object"
          ? editingProduct.combinationImages
          : {};
      const resolvedComboImages =
        normMappings.length > 0
          ? { ...rawCombo, ...buildCombinationImagesMap(normMappings) }
          : rawCombo;

      const resolvedForm = {
        id: editingProduct.id,
        name: editingProduct.name || "",
        slug: editingProduct.slug || "",
        categoryId: catId,
        category: catName,
        collectionId: collId,
        collection: collName,
        secondaryCategories: secCats,
        secondary_categories: secCats,
        subcategories: subCats,
        spaces: spacesArr,
        description: editingProduct.description || "",
        size: isSpecUnspecified(editingProduct.size)
          ? availSizes[0] || ""
          : editingProduct.size || "",
        availableSizes: availSizes,
        sizeImages: editingProduct.sizeImages || {},
        thickness: isSpecUnspecified(editingProduct.thickness)
          ? ""
          : editingProduct.thickness || "",
        finish: isSpecUnspecified(editingProduct.finish)
          ? ""
          : editingProduct.finish?.trim().toLowerCase() === "matte"
          ? "Matt"
          : editingProduct.finish || "",
        material: isSpecUnspecified(editingProduct.material)
          ? ""
          : editingProduct.material?.trim().toLowerCase() === "ceramic wall tile"
          ? "Ceramic Tiles"
          : editingProduct.material || "",
        origin: isSpecUnspecified(editingProduct.origin)
          ? ""
          : editingProduct.origin || "",
        color: isSpecUnspecified(editingProduct.color)
          ? availColors[0] || ""
          : editingProduct.color || "",
        availableColors: availColors,
        colorImages: editingProduct.colorImages || {},
        spaceImages: resolvedSpaceImages,
        space_images: resolvedSpaceImages,
        space_images_json: JSON.stringify(resolvedSpaceImages),
        colorHexes: editingProduct.colorHexes || editingProduct.color_hexes || {},
        color_hexes: editingProduct.colorHexes || editingProduct.color_hexes || {},
        combinationImages: resolvedComboImages,
        combinationProductMappings: normMappings,
        combination_product_mappings: normMappings,
        usage: isSpecUnspecified(editingProduct.usage || editingProduct.application)
          ? ""
          : editingProduct.usage || editingProduct.application || "",
        application: isSpecUnspecified(editingProduct.application || editingProduct.usage)
          ? ""
          : editingProduct.application || editingProduct.usage || "",
        tilePattern: isSpecUnspecified(editingProduct.tilePattern || editingProduct.pattern)
          ? ""
          : editingProduct.tilePattern || editingProduct.pattern || "",
        pattern: isSpecUnspecified(editingProduct.tilePattern || editingProduct.pattern)
          ? ""
          : editingProduct.tilePattern || editingProduct.pattern || "",
        edgeType: isSpecUnspecified(editingProduct.edgeType || editingProduct.edge_type)
          ? ""
          : editingProduct.edgeType || editingProduct.edge_type || "",
        shape:
          editingProduct.tilesByShape ||
          editingProduct.shape ||
          (Array.isArray(editingProduct.shapes) ? editingProduct.shapes.join(", ") : ""),
        shapes: Array.isArray(editingProduct.shapes)
          ? editingProduct.shapes
          : editingProduct.shape || editingProduct.tilesByShape
          ? String(editingProduct.shape || editingProduct.tilesByShape)
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        tilesByShape: editingProduct.tilesByShape || editingProduct.shape || "",
        tiles_by_shape: editingProduct.tiles_by_shape || editingProduct.shape || "",
        customShape: editingProduct.customShape || editingProduct.custom_shape || "",
        custom_shape: editingProduct.customShape || editingProduct.custom_shape || "",
        tilesBySize:
          editingProduct.tilesBySize ||
          editingProduct.tiles_by_size ||
          (Array.isArray(editingProduct.tilesBySizeList)
            ? editingProduct.tilesBySizeList.join(", ")
            : ""),
        tiles_by_size: editingProduct.tiles_by_size || editingProduct.tilesBySize || "",
        tilesBySizeList: Array.isArray(editingProduct.tilesBySizeList)
          ? editingProduct.tilesBySizeList
          : editingProduct.tilesBySize || editingProduct.tiles_by_size
          ? String(editingProduct.tilesBySize || editingProduct.tiles_by_size)
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        customTilesBySize:
          editingProduct.customTilesBySize || editingProduct.custom_tiles_by_size || "",
        custom_tiles_by_size:
          editingProduct.customTilesBySize || editingProduct.custom_tiles_by_size || "",
        tilesBySpace: spacesArr.join(", "),
        tiles_by_space: spacesArr.join(", "),
        spaceArea: spacesArr.join(", "),
        catalogueUrl:
          editingProduct.catalogueUrl ||
          editingProduct.catalogue_url ||
          editingProduct.catalogue ||
          editingProduct.productPdf ||
          "",
        catalogueName:
          editingProduct.catalogueName || editingProduct.catalogue_name || "",
        catalogueMediaId: editingProduct.catalogueMediaId || "",
        videoUrl: editingProduct.videoUrl || editingProduct.video_url || "",
        video_url: editingProduct.videoUrl || editingProduct.video_url || "",
        videoPosition:
          editingProduct.videoPosition !== undefined
            ? Number(editingProduct.videoPosition)
            : editingProduct.video_position !== undefined
            ? Number(editingProduct.video_position)
            : 1,
        video_position:
          editingProduct.videoPosition !== undefined
            ? Number(editingProduct.videoPosition)
            : editingProduct.video_position !== undefined
            ? Number(editingProduct.video_position)
            : 1,
        videoEnabled: Boolean(
          editingProduct.videoEnabled !== undefined
            ? editingProduct.videoEnabled
            : editingProduct.video_enabled
        ),
        video_enabled: Boolean(
          editingProduct.videoEnabled !== undefined
            ? editingProduct.videoEnabled
            : editingProduct.video_enabled
        ),
        kgPerBox: isSpecUnspecified(editingProduct.kgPerBox || editingProduct.weight)
          ? ""
          : String(editingProduct.kgPerBox || editingProduct.weight || ""),
        pcsPerBox: isSpecUnspecified(editingProduct.pcsPerBox || editingProduct.packingDetails)
          ? ""
          : String(editingProduct.pcsPerBox || editingProduct.packingDetails || ""),
        sftPerBox: isSpecUnspecified(
          editingProduct.sftPerBox || editingProduct.sft_per_box || editingProduct.sqftPerBox
        )
          ? ""
          : String(
              editingProduct.sftPerBox ||
                editingProduct.sft_per_box ||
                editingProduct.sqftPerBox ||
                ""
            ),
        sft_per_box: isSpecUnspecified(
          editingProduct.sftPerBox || editingProduct.sft_per_box || editingProduct.sqftPerBox
        )
          ? ""
          : String(
              editingProduct.sftPerBox ||
                editingProduct.sft_per_box ||
                editingProduct.sqftPerBox ||
                ""
            ),
        images: Array.isArray(editingProduct.images) ? [...editingProduct.images] : [],
        isActive,
        status: isActive ? "Active" : "Inactive",
        isNewArrival: toBoolean(
          editingProduct.isNewArrival ?? editingProduct.is_new_arrival,
          false
        ),
        is_new_arrival: toBoolean(
          editingProduct.isNewArrival ?? editingProduct.is_new_arrival,
          false
        ),
        showTileOfSpainBadge: toBoolean(
          editingProduct.showTileOfSpainBadge ?? editingProduct.show_tile_of_spain_badge,
          false
        ),
        show_tile_of_spain_badge: toBoolean(
          editingProduct.showTileOfSpainBadge ?? editingProduct.show_tile_of_spain_badge,
          false
        ),
        showMadeInItalyBadge: toBoolean(
          editingProduct.showMadeInItalyBadge ?? editingProduct.show_made_in_italy_badge,
          false
        ),
        show_made_in_italy_badge: toBoolean(
          editingProduct.showMadeInItalyBadge ?? editingProduct.show_made_in_italy_badge,
          false
        ),
        metaTitle: editingProduct.metaTitle || editingProduct.meta_title || "",
        metaDescription:
          editingProduct.metaDescription || editingProduct.meta_description || "",
        keywords: editingProduct.keywords || "",
      };

      setForm(resolvedForm);
      initialFormSnapshotRef.current = JSON.stringify(resolvedForm);
    } else {
      setSecondaryCategories([]);
      setSelectedSpaces(["Living Room Tiles", "Kitchen Tiles"]);
      const defaultForm = {
        name: "",
        slug: "",
        categoryId: "brick",
        category: "Brick Look",
        collectionId: "coll-brick",
        collection: "Brick Collection",
        secondaryCategories: [],
        secondary_categories: [],
        spaces: ["Living Room Tiles", "Kitchen Tiles"],
        tilesBySpace: "Living Room Tiles, Kitchen Tiles",
        tiles_by_space: "Living Room Tiles, Kitchen Tiles",
        spaceArea: "Living Room Tiles, Kitchen Tiles",
        description: "",
        size: "",
        availableSizes: [],
        thickness: "9 mm",
        finish: "Shiny",
        material: "Vitrified Porcelain",
        origin: "Imported",
        color: "",
        availableColors: [],
        colorImages: {},
        spaceImages: {},
        combinationImages: {},
        combinationProductMappings: [],
        combination_product_mappings: [],
        usage: "Wall & Floor",
        application: "Wall & Floor",
        tilePattern: "Straight Grid",
        pattern: "Straight Grid",
        edgeType: "Rectified / Seamless",
        shape: "",
        shapes: [],
        tilesByShape: "",
        tiles_by_shape: "",
        customShape: "",
        custom_shape: "",
        tilesBySize: "",
        tiles_by_size: "",
        tilesBySizeList: [],
        customTilesBySize: "",
        custom_tiles_by_size: "",
        catalogueUrl: "",
        catalogueName: "",
        videoUrl: "",
        video_url: "",
        videoPosition: 1,
        video_position: 1,
        videoEnabled: false,
        video_enabled: false,
        kgPerBox: "21",
        pcsPerBox: "16",
        sftPerBox: "12.50",
        sft_per_box: "12.50",
        images: [
          "https://www.timexceramic.com/wp-content/uploads/2025/08/timex-ceramic-harlem-series-blue-wall-and-floor-tiles-shiny-finish-tiles-ambience.jpg",
        ],
        isActive: true,
        status: "Active",
        isNewArrival: true,
        is_new_arrival: true,
        showTileOfSpainBadge: false,
        show_tile_of_spain_badge: false,
        showMadeInItalyBadge: false,
        show_made_in_italy_badge: false,
        metaTitle: "",
        metaDescription: "",
        keywords: "",
      };
      setForm(defaultForm);
      initialFormSnapshotRef.current = JSON.stringify(defaultForm);
    }

    setActiveTab("general");
    setNewImageUrl("");
    setNewSizeInput("");
    setNewColorInput("");
    setSaveState("idle");
    setSaveErrorText("");
    setShowDiscardConfirm(false);
  }, [editingProduct, isOpen]);

  if (!isOpen) return null;

  const handleRequestClose = () => {
    if (
      initialFormSnapshotRef.current &&
      JSON.stringify(form) !== initialFormSnapshotRef.current &&
      saveState !== "saved"
    ) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const addImageUrlToGallery = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    if ((form.images || []).includes(trimmed)) return;
    setForm((prev: any) => ({ ...prev, images: [...(prev.images || []), trimmed] }));
    setNewImageUrl("");
  };

  const reorderImage = (fromIdx: number, toIdx: number) => {
    setForm((prev: any) => {
      const list = [...(prev.images || [])];
      if (toIdx < 0 || toIdx >= list.length) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, images: list };
    });
  };

  const rotateImageAtIndex = async (idx: number) => {
    const imgUrl = form.images?.[idx];
    if (!imgUrl || rotatingIdx !== null) return;
    setRotatingIdx(idx);
    try {
      const imgEl = new window.Image();
      imgEl.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        imgEl.onload = () => resolve();
        imgEl.onerror = () => reject(new Error("Could not load image for rotation."));
        imgEl.src = imgUrl.startsWith("http")
          ? imgUrl
          : `${imgUrl}${imgUrl.includes("?") ? "&" : "?"}_r=${Date.now()}`;
      });

      const canvas = document.createElement("canvas");
      canvas.width = imgEl.naturalHeight || imgEl.height;
      canvas.height = imgEl.naturalWidth || imgEl.width;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(imgEl, -imgEl.naturalWidth / 2, -imgEl.naturalHeight / 2);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/webp", 0.92)
      );
      if (!blob) throw new Error("Failed to encode rotated image.");

      const baseName = (imgUrl.split("/").pop() || "tile").replace(/\.[^.]+$/, "");
      const file = new File([blob], `${baseName}-rot.webp`, { type: "image/webp" });
      const fd = new FormData();
      fd.append("files", file);
      fd.append("uploadedBy", "admin");

      const res = await fetch("/api/v1/media/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      const uploadedUrl =
        (data.success && Array.isArray(data.urls) && data.urls[0]) ||
        (data.success && data.media?.url) ||
        null;
      if (!uploadedUrl) throw new Error("Upload failed after rotation.");

      setForm((prev: any) => {
        const nextImages = [...(prev.images || [])];
        nextImages[idx] = uploadedUrl;

        const nextColorImages: Record<string, any> = { ...(prev.colorImages || {}) };
        Object.entries(nextColorImages).forEach(([k, v]) => {
          if (typeof v === "string" && v === imgUrl) {
            nextColorImages[k] = uploadedUrl;
          } else if (Array.isArray(v)) {
            nextColorImages[k] = v.map((item) => (item === imgUrl ? uploadedUrl : item));
          }
        });

        const nextSizeImages: Record<string, string> = { ...(prev.sizeImages || {}) };
        Object.entries(nextSizeImages).forEach(([k, v]) => {
          if (v === imgUrl) nextSizeImages[k] = uploadedUrl;
        });

        const nextSpaceImages: Record<string, string> = { ...(prev.spaceImages || {}) };
        Object.entries(nextSpaceImages).forEach(([k, v]) => {
          if (v === imgUrl) nextSpaceImages[k] = uploadedUrl;
        });

        return {
          ...prev,
          images: nextImages,
          colorImages: nextColorImages,
          sizeImages: nextSizeImages,
          spaceImages: nextSpaceImages,
        };
      });
    } catch (err: any) {
      alert(err?.message || "Failed to rotate image.");
    } finally {
      setRotatingIdx(null);
    }
  };

  const handleBatchImageUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const total = files.length;
    setUploadingImages(true);
    setUploadStatusText(`Uploading 1 of ${total}...`);

    let completed = 0;
    const uploadedUrls: string[] = [];
    const failedNames: string[] = [];

    const uploadSingle = async (file: File): Promise<string | null> => {
      const attempt = async () => {
        const fd = new FormData();
        fd.append("files", file);
        fd.append("uploadedBy", "admin");
        const res = await fetch("/api/v1/media/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.urls) && data.urls.length > 0) {
          return data.urls[0];
        }
        if (data.success && data.media?.url) {
          return data.media.url;
        }
        return null;
      };

      try {
        const first = await attempt();
        if (first) return first;
      } catch {
        // retry once
      }

      try {
        await new Promise((r) => setTimeout(r, 400));
        return await attempt();
      } catch {
        return null;
      }
    };

    let nextIdx = 0;
    const worker = async () => {
      while (nextIdx < total) {
        const file = files[nextIdx++];
        setUploadStatusText(`Uploading ${completed + 1} of ${total}...`);
        const url = await uploadSingle(file);
        completed++;
        if (url) {
          uploadedUrls.push(url);
          setForm((prev: any) => ({ ...prev, images: [...(prev.images || []), url] }));
        } else {
          failedNames.push(file.name);
        }
        setUploadStatusText(`Uploading ${Math.min(completed + 1, total)} of ${total}...`);
      }
    };

    const workers: Promise<void>[] = [];
    const concurrency = Math.min(2, total);
    for (let i = 0; i < concurrency; i++) {
      workers.push(worker());
    }

    try {
      await Promise.all(workers);
      if (failedNames.length === 0) {
        setUploadStatusText(`Successfully uploaded all ${uploadedUrls.length} images!`);
      } else if (uploadedUrls.length > 0) {
        setUploadStatusText(
          `Uploaded ${uploadedUrls.length} of ${total} images (${failedNames.length} failed).`
        );
      } else {
        setUploadStatusText("Failed to upload images. Please check your files.");
      }
      setTimeout(() => setUploadStatusText(""), 4000);
    } catch (err: any) {
      setUploadStatusText(`Error: ${err.message}`);
      setTimeout(() => setUploadStatusText(""), 4000);
    } finally {
      setUploadingImages(false);
    }
  };

  const handleAddSize = () => {
    const trimmed = newSizeInput.trim();
    if (!trimmed) return;
    if (!(form.availableSizes || []).includes(trimmed)) {
      setForm((prev: any) => ({
        ...prev,
        availableSizes: [...(prev.availableSizes || []), trimmed],
        size: prev.size || trimmed,
      }));
    }
    setNewSizeInput("");
  };

  const handleAddColor = () => {
    const trimmed = newColorInput.trim();
    if (!trimmed) return;
    if (!(form.availableColors || []).includes(trimmed)) {
      setForm((prev: any) => ({
        ...prev,
        availableColors: [...(prev.availableColors || []), trimmed],
        color: prev.color || trimmed,
      }));
    }
    setNewColorInput("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.name.trim()) {
      setActiveTab("general");
      alert("Product Name is required.");
      return;
    }

    const cleanColors = (form.availableColors || [])
      .map((c: any) => String(c).trim())
      .filter(Boolean);
    const cleanSizes = (form.availableSizes || [])
      .map((s: any) => String(s).trim())
      .filter(Boolean);

    const cleanColorImages: Record<string, string | string[]> = {};
    if (form.colorImages && typeof form.colorImages === "object") {
      cleanColors.forEach((c: string) => {
        const val = form.colorImages[c];
        if (Array.isArray(val)) {
          const validList = val.filter((u: any) => typeof u === "string" && Boolean(u.trim()));
          if (validList.length > 0) cleanColorImages[c] = validList;
        } else if (typeof val === "string" && val.trim()) {
          cleanColorImages[c] = val.trim();
        }
      });
    }

    const cleanColorHexes: Record<string, string> = {};
    const rawHexes = form.colorHexes || form.color_hexes;
    if (rawHexes && typeof rawHexes === "object") {
      cleanColors.forEach((c: string) => {
        if (rawHexes[c]) cleanColorHexes[c] = rawHexes[c];
      });
    }

    const cleanSizeImages: Record<string, string> = {};
    if (form.sizeImages && typeof form.sizeImages === "object") {
      cleanSizes.forEach((s: string) => {
        if (form.sizeImages[s]) cleanSizeImages[s] = form.sizeImages[s];
      });
    }

    const cleanSpaceImages: Record<string, string> = {};
    const rawSpaceImages = form.spaceImages || form.space_images || {};
    if (rawSpaceImages && typeof rawSpaceImages === "object") {
      Object.entries(rawSpaceImages).forEach(([k, v]) => {
        if (typeof k === "string" && k.trim() && typeof v === "string" && v.trim()) {
          const trimmedK = k.trim();
          const trimmedV = v.trim();
          cleanSpaceImages[trimmedK] = trimmedV;
          const slugK = slugifyText(trimmedK);
          if (slugK && !cleanSpaceImages[slugK]) {
            cleanSpaceImages[slugK] = trimmedV;
          }
        }
      });
    }

    const normMappings = normalizeCombinationMappings(form.combinationProductMappings || []);
    const payload: Partial<ProductItem> = {
      ...form,
      availableColors: cleanColors,
      availableSizes: cleanSizes,
      colorImages: cleanColorImages,
      colorHexes: cleanColorHexes,
      color_hexes: cleanColorHexes,
      sizeImages: cleanSizeImages,
      spaceImages: cleanSpaceImages,
      space_images: cleanSpaceImages,
      space_images_json: JSON.stringify(cleanSpaceImages),
      combinationImages:
        normMappings.length > 0
          ? buildCombinationImagesMap(normMappings)
          : form.combinationImages || {},
      combinationProductMappings: normMappings,
      combination_product_mappings: normMappings,
      secondaryCategories,
      secondary_categories: secondaryCategories,
      secondary_categories_json: JSON.stringify(secondaryCategories),
      subcategories,
      subcategories_json: JSON.stringify(subcategories),
      spaces: selectedSpaces,
      tilesBySpace: selectedSpaces.join(", "),
      tiles_by_space: selectedSpaces.join(", "),
      spaceArea: selectedSpaces.join(", "),
      tilesBySize: form.tilesBySize || form.tiles_by_size || "",
      tiles_by_size: form.tiles_by_size || form.tilesBySize || "",
      tilesBySizeList: form.tilesBySizeList || [],
      customTilesBySize: form.customTilesBySize || form.custom_tiles_by_size || "",
      custom_tiles_by_size: form.custom_tiles_by_size || form.customTilesBySize || "",
      isNewArrival: toBoolean(form.isNewArrival ?? form.is_new_arrival, false),
      is_new_arrival: toBoolean(form.isNewArrival ?? form.is_new_arrival, false),
      showTileOfSpainBadge: toBoolean(
        form.showTileOfSpainBadge ?? form.show_tile_of_spain_badge,
        false
      ),
      show_tile_of_spain_badge: toBoolean(
        form.showTileOfSpainBadge ?? form.show_tile_of_spain_badge,
        false
      ),
      showMadeInItalyBadge: toBoolean(
        form.showMadeInItalyBadge ?? form.show_made_in_italy_badge,
        false
      ),
      show_made_in_italy_badge: toBoolean(
        form.showMadeInItalyBadge ?? form.show_made_in_italy_badge,
        false
      ),
    };

    setSaveState("saving");
    setSaveErrorText("");
    try {
      await onSave(payload);
      setSaveState("saved");
      initialFormSnapshotRef.current = JSON.stringify(payload);
      setTimeout(() => {
        onClose();
        setSaveState("idle");
      }, 1200);
    } catch (err: any) {
      setSaveState("error");
      setSaveErrorText(err.message || "Failed to save product.");
    }
  };

  const primCatSlug = (form.categoryId || "brick").toLowerCase().replace(/^cat-/, "");
  const primCatObj = categories.find(
    (c) => c.id === form.categoryId || c.slug === primCatSlug
  );
  const primCatName = primCatObj ? primCatObj.name : "Primary Category";
  const primSubOptions =
    subcategoriesByCategory[primCatSlug] ||
    DEFAULT_SUBCATEGORIES_BY_CATEGORY[primCatSlug] ||
    [];

  const isPickerColorMode = galleryPickerTarget?.type === "color";
  const pickedColorUrls: string[] = (() => {
    if (!isPickerColorMode || !galleryPickerTarget) return [];
    const val = form.colorImages?.[galleryPickerTarget.key];
    if (!val) return [];
    if (Array.isArray(val)) {
      return val.filter((u: any) => typeof u === "string" && Boolean(u.trim()));
    }
    return typeof val === "string" && val.trim() ? [val.trim()] : [];
  })();

  return createPortal(
    <div className="dark-scrollbars fixed inset-0 z-[9999] backdrop-blur-lg flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden">
      <div className="bg-[#0b101d] border border-white/10 rounded-2xl sm:rounded-3xl max-w-4xl w-full h-full max-h-full flex flex-col shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="shrink-0 p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#0e1628]/95 z-20">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] tracking-widest text-[#c5a880] font-extrabold uppercase">
                {editingProduct ? "Content Management System" : "Product Catalog"}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  form.isActive
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                    : "bg-gray-500/20 text-gray-400"
                }`}
              >
                {form.isActive ? "Live Public" : "Draft / Hidden"}
              </span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 truncate max-w-lg">
              {editingProduct
                ? `Edit: ${form.name || "Untitled Surface"}`
                : "Create New Tile Surface"}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 flex items-center gap-1 px-4 py-2 bg-[#090d16] border-b border-white/5 overflow-x-auto scrollbar-none z-10">
          {[
            { id: "general", label: "General & Classification" },
            { id: "specs", label: "Technical Specifications" },
            {
              id: "sizes-colors",
              label: `Sizes & Colours (${(form.availableSizes?.length || 0) + (form.availableColors?.length || 0)})`,
            },
            { id: "description", label: "Description & Uses" },
            {
              id: "images",
              label: `Image Gallery & Video (${(form.images?.length || 0) + (form.videoEnabled && form.videoUrl ? 1 : 0)})`,
            },
            { id: "seo", label: "SEO & Search" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#c5a880] text-black font-extrabold shadow-sm"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main Form */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {saveState === "error" && saveErrorText && (
            <div className="shrink-0 mx-6 mt-3 p-3 bg-red-950/60 border border-red-500/30 rounded-2xl flex items-center gap-3 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span className="flex-1">{saveErrorText}</span>
              <button
                type="button"
                onClick={() => setSaveState("idle")}
                className="text-red-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* TAB 1: GENERAL & CLASSIFICATION */}
            {activeTab === "general" && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-200 mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev: any) => {
                          const nextSlug =
                            editingProduct &&
                            prev.slug &&
                            prev.slug !== slugifyText(prev.name || "")
                              ? prev.slug
                              : slugifyText(val);
                          const nextMetaTitle =
                            prev.metaTitle !== `${prev.name || ""} | Timex Ceramic` &&
                            prev.metaTitle
                              ? prev.metaTitle
                              : `${val} | Timex Ceramic`;
                          return {
                            ...prev,
                            name: val,
                            slug: nextSlug,
                            metaTitle: nextMetaTitle,
                          };
                        });
                      }}
                      placeholder="e.g. Harlem Brick Series"
                      className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-gray-200">URL Slug *</label>
                      <button
                        type="button"
                        onClick={() => {
                          if (form.name) {
                            setForm((prev: any) => ({
                              ...prev,
                              slug: slugifyText(prev.name || ""),
                            }));
                          }
                        }}
                        className="text-[10px] text-[#c5a880] hover:underline cursor-pointer"
                      >
                        Generate from Name
                      </button>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs font-mono select-none">
                        /product/
                      </span>
                      <input
                        type="text"
                        required
                        value={form.slug}
                        onChange={(e) =>
                          setForm({ ...form, slug: slugifyText(e.target.value) })
                        }
                        placeholder="harlem-series"
                        className="w-full bg-[#111827] border border-white/10 rounded-xl pl-20 pr-4 py-2.5 text-xs text-[#c5a880] font-mono focus:outline-none focus:border-[#c5a880]"
                      />
                    </div>
                  </div>
                </div>

                {/* Categories & Collection Classification */}
                <div className="bg-[#111827] border border-white/10 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#c5a880]" />
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                        Categories & Collection Classification
                      </h4>
                    </div>
                    <span className="text-[11px] text-gray-400">
                      Primary + Secondary Categories & Collection
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-gray-200">
                          Primary Category *
                        </label>
                      </div>
                      <select
                        value={form.categoryId}
                        onChange={(e) => {
                          const selectedId = e.target.value;
                          const matched = categories.find((c) => c.id === selectedId);
                          const catLabel = matched ? matched.name : "Stone Look";
                          setForm({ ...form, categoryId: selectedId, category: catLabel });
                          setSecondaryCategories((prev) =>
                            prev.filter((id) => id !== selectedId)
                          );
                        }}
                        className="w-full bg-[#0d131f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                      >
                        <optgroup label="Main Categories">
                          {categories
                            .filter((c) => !c.parentId)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.url || `/product-category/${c.slug}`})
                              </option>
                            ))}
                        </optgroup>
                        {categories.some((c) => Boolean(c.parentId)) && (
                          <optgroup label="Subcategories">
                            {categories
                              .filter((c) => Boolean(c.parentId))
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  ↳ {c.name} (under {c.parentName || c.parentId})
                                </option>
                              ))}
                          </optgroup>
                        )}
                      </select>
                      {form.categoryId && (
                        <div className="text-[10px] text-gray-400 mt-1 font-mono flex items-center justify-between">
                          <span>
                            Canonical URL:{" "}
                            <span className="text-[#c5a880]">
                              /product-category/
                              {categories.find((c) => c.id === form.categoryId)?.slug ||
                                form.categoryId.replace(/^cat-/, "")}
                              /
                            </span>
                          </span>
                          <span className="text-[9px] text-emerald-400 font-sans font-semibold">
                            Determines Breadcrumbs
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-gray-200">
                          Collection Name *
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowAddCollection(!showAddCollection)}
                          className="text-[11px] font-semibold text-[#c5a880] hover:text-[#d4be9c] flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{showAddCollection ? "Close" : "+ Add New Collection"}</span>
                        </button>
                      </div>

                      {showAddCollection && (
                        <div className="mb-2 p-2.5 bg-[#0b101b] border border-[#c5a880]/30 rounded-xl space-y-2">
                          <div className="text-[11px] text-gray-300 font-medium">
                            Create New Collection:
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={newCollectionName}
                              onChange={(e) => setNewCollectionName(e.target.value)}
                              placeholder="e.g. Minimalist Stone"
                              className="flex-1 bg-[#111827] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                            />
                            <button
                              type="button"
                              disabled={addingCollection || !newCollectionName.trim()}
                              onClick={handleAddCollection}
                              className="px-3 py-1.5 bg-[#c5a880] text-black font-bold text-xs rounded-lg hover:bg-[#d4be9c] disabled:opacity-50 cursor-pointer"
                            >
                              {addingCollection ? "Adding..." : "Add"}
                            </button>
                          </div>
                        </div>
                      )}

                      <select
                        value={form.collectionId || ""}
                        onChange={(e) => {
                          const selectedId = e.target.value;
                          const matched = collections.find((c) => c.id === selectedId);
                          const collName = matched ? matched.name : selectedId;
                          setForm({ ...form, collectionId: selectedId, collection: collName });
                        }}
                        className="w-full bg-[#0d131f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                      >
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Additional Categories */}
                  <div className="pt-3 border-t border-white/5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-bold text-gray-200">
                            Additional Categories (Multi-Select)
                          </label>
                          {secondaryCategories.length > 0 && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#c5a880]/20 text-[#c5a880] border border-[#c5a880]/30">
                              {secondaryCategories.length} Additional Categories
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Product will appear on each assigned category page and filter. Primary category is automatically excluded.
                        </p>
                      </div>
                      {secondaryCategories.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSecondaryCategories([])}
                          className="text-[10px] text-red-400 hover:text-red-300 font-semibold transition-colors cursor-pointer self-start sm:self-auto"
                        >
                          Clear Additional Categories
                        </button>
                      )}
                    </div>

                    {secondaryCategories.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 p-2 bg-[#090d16] border border-white/5 rounded-xl">
                        {secondaryCategories.map((catId) => {
                          const norm = String(catId)
                            .toLowerCase()
                            .trim()
                            .replace(/^cat-/, "");
                          const matched = categories.find(
                            (c) =>
                              c.id.toLowerCase() === norm ||
                              c.slug.toLowerCase() === norm ||
                              c.name.toLowerCase() === norm ||
                              c.id.toLowerCase() === String(catId).toLowerCase()
                          );
                          const label = matched ? matched.name : catId;
                          return (
                            <span
                              key={catId}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30 transition-all hover:bg-[#c5a880]/25"
                            >
                              <span>{label}</span>
                              <button
                                type="button"
                                onClick={() => toggleSecondaryCategory(catId)}
                                className="text-gray-400 hover:text-white rounded-full p-0.5 hover:bg-black/30 transition-colors cursor-pointer"
                                title={`Remove ${label}`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <div className="space-y-2 bg-[#0d131f] border border-white/10 rounded-xl p-3">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={secondaryCatSearch}
                          onChange={(e) => setSecondaryCatSearch(e.target.value)}
                          placeholder="Search additional categories by name or keyword..."
                          className="w-full bg-[#111827] border border-white/10 rounded-lg pl-9 pr-8 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
                        />
                        {secondaryCatSearch && (
                          <button
                            type="button"
                            onClick={() => setSecondaryCatSearch("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-0.5"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="max-h-48 overflow-y-auto divide-y divide-white/5 rounded-lg border border-white/5 bg-[#090d16] p-1">
                        {categories
                          .filter(
                            (c) => c.id !== form.categoryId && c.slug !== form.categoryId
                          )
                          .filter(
                            (c) =>
                              !secondaryCatSearch.trim() ||
                              c.name.toLowerCase().includes(secondaryCatSearch.toLowerCase()) ||
                              c.slug.toLowerCase().includes(secondaryCatSearch.toLowerCase())
                          )
                          .map((cat) => {
                            const isChecked = secondaryCategories.some((sc) => {
                              const cleanSc = String(sc)
                                .toLowerCase()
                                .trim()
                                .replace(/^cat-/, "");
                              const cleanId = String(cat.id)
                                .toLowerCase()
                                .trim()
                                .replace(/^cat-/, "");
                              const cleanSlug = String(cat.slug).toLowerCase().trim();
                              const cleanName = String(cat.name).toLowerCase().trim();
                              return (
                                cleanSc === cleanId ||
                                cleanSc === cleanSlug ||
                                cleanSc === cleanName
                              );
                            });

                            return (
                              <label
                                key={cat.id}
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors select-none ${
                                  isChecked
                                    ? "bg-[#c5a880]/10 text-white"
                                    : "hover:bg-white/5 text-gray-300"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleSecondaryCategory(cat.id)}
                                  className="w-4 h-4 rounded border-gray-600 text-[#c5a880] focus:ring-[#c5a880] bg-[#111827] cursor-pointer"
                                />
                                <div className="flex-1 flex items-center justify-between min-w-0">
                                  <span
                                    className={`text-xs ${
                                      isChecked ? "text-[#c5a880] font-bold" : "text-gray-200"
                                    }`}
                                  >
                                    {cat.name}
                                  </span>
                                  <span className="text-[10px] text-gray-500 font-mono hidden sm:inline truncate ml-2">
                                    /product-category/{cat.slug}/
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                  </div>

                  {/* Subcategories Assignment */}
                  <div className="pt-3 border-t border-white/5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-bold text-gray-200">
                            Subcategories Assignment
                          </label>
                          {subcategories.length > 0 && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              {subcategories.length} Subcategories Assigned
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Assign structured subcategories under the relevant primary and additional categories.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        {subcategories.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSubcategories([])}
                            className="text-[10px] text-red-400 hover:text-red-300 font-semibold transition-colors cursor-pointer ml-1"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {subcategories.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 p-2 bg-[#090d16] border border-white/5 rounded-xl">
                        {subcategories.map((sub) => (
                          <span
                            key={sub}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          >
                            <Tag className="w-2.5 h-2.5" />
                            <span>{sub}</span>
                            <button
                              type="button"
                              onClick={() => toggleSubcategory(sub)}
                              className="text-gray-400 hover:text-white rounded-full p-0.5 hover:bg-black/30 transition-colors cursor-pointer"
                              title={`Remove ${sub}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <div
                        key={`prim-${primCatSlug}`}
                        className="p-3 bg-[#0d131f] border border-white/10 rounded-xl space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-[#c5a880] text-black uppercase tracking-wider">
                              Primary Category
                            </span>
                            <span className="text-xs font-bold text-white">{primCatName}</span>
                          </div>
                          <span className="text-[10px] text-gray-400">
                            {primSubOptions.filter((s) => subcategories.includes(s)).length} of{" "}
                            {primSubOptions.length} selected
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {primSubOptions.map((sub) => {
                            const active = subcategories.includes(sub);
                            return (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => toggleSubcategory(sub)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                                  active
                                    ? "bg-emerald-500 text-black font-extrabold shadow-xs"
                                    : "bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white border border-white/5"
                                }`}
                              >
                                {active ? (
                                  <Check className="w-3 h-3 stroke-[3]" />
                                ) : (
                                  <Plus className="w-3 h-3 text-gray-500" />
                                )}
                                <span>{sub}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {secondaryCategories.map((secCatId) => {
                        const secSlug = secCatId.toLowerCase().replace(/^cat-/, "");
                        const matched = categories.find(
                          (c) => c.id === secCatId || c.slug === secSlug
                        );
                        const secName = matched ? matched.name : secCatId;
                        const secSubOptions =
                          subcategoriesByCategory[secSlug] ||
                          DEFAULT_SUBCATEGORIES_BY_CATEGORY[secSlug] ||
                          [];

                        return (
                          <div
                            key={`sec-${secSlug}`}
                            className="p-3 bg-[#0d131f] border border-white/10 rounded-xl space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase tracking-wider">
                                  Additional Category
                                </span>
                                <span className="text-xs font-bold text-white">{secName}</span>
                              </div>
                              <span className="text-[10px] text-gray-400">
                                {secSubOptions.filter((s) => subcategories.includes(s)).length} of{" "}
                                {secSubOptions.length} selected
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {secSubOptions.map((sub) => {
                                const active = subcategories.includes(sub);
                                return (
                                  <button
                                    key={sub}
                                    type="button"
                                    onClick={() => toggleSubcategory(sub)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                                      active
                                        ? "bg-emerald-500 text-black font-extrabold shadow-xs"
                                        : "bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white border border-white/5"
                                    }`}
                                  >
                                    {active ? (
                                      <Check className="w-3 h-3 stroke-[3]" />
                                    ) : (
                                      <Plus className="w-3 h-3 text-gray-500" />
                                    )}
                                    <span>{sub}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Tiles by Space / Area */}
                <div className="bg-[#111827] border border-white/10 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-gray-200">
                          Tiles by Space / Area (Select 2 or more)
                        </label>
                        {selectedSpaces.length > 0 && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            {selectedSpaces.length} Spaces Selected
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Assign spaces where this tile can be applied. Selected spaces link automatically to space filter pages and highlight on the product page.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedSpaces.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSpaces([]);
                            setForm((f: any) => ({
                              ...f,
                              tilesBySpace: "",
                              tiles_by_space: "",
                              spaceArea: "",
                              spaces: [],
                            }));
                          }}
                          className="text-[11px] text-gray-400 hover:text-red-400 cursor-pointer transition-colors"
                        >
                          Clear All
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAddSpace(!showAddSpace)}
                        className="text-[11px] font-semibold text-[#c5a880] hover:text-[#d4be9c] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{showAddSpace ? "Close" : "+ Add New Space"}</span>
                      </button>
                    </div>
                  </div>

                  {showAddSpace && (
                    <div className="p-3 bg-[#0b101b] border border-[#c5a880]/30 rounded-xl space-y-2">
                      <div className="text-[11px] text-gray-300 font-medium">
                        Create New Space / Area:
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newSpaceName}
                          onChange={(e) => setNewSpaceName(e.target.value)}
                          placeholder="e.g. Master Balcony Tiles"
                          className="flex-1 bg-[#111827] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                        />
                        <button
                          type="button"
                          disabled={addingSpace || !newSpaceName.trim()}
                          onClick={handleAddSpace}
                          className="px-3 py-1.5 bg-[#c5a880] text-black font-bold text-xs rounded-lg hover:bg-[#d4be9c] disabled:opacity-50 cursor-pointer"
                        >
                          {addingSpace ? "Adding..." : "Add Space"}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedSpaces.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedSpaces.map((sp) => (
                        <span
                          key={sp}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        >
                          <Check className="w-3 h-3 stroke-[2.5]" />
                          <span>{sp}</span>
                          <button
                            type="button"
                            onClick={() => toggleSpace(sp)}
                            className="text-emerald-400/70 hover:text-red-400 cursor-pointer ml-1"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-gray-500 italic">
                      No space assigned. The space specification will be hidden from the public product page.
                    </div>
                  )}

                  <div className="pt-2">
                    <div className="text-[11px] font-semibold text-gray-400 mb-2">
                      Click to add or remove spaces:
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-2.5 rounded-xl bg-[#0d131f] border border-white/5">
                      {spacesOptions.map((sp) => {
                        const active = selectedSpaces.includes(sp);
                        return (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => toggleSpace(sp)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                              active
                                ? "bg-emerald-600 text-white font-bold shadow-xs border border-emerald-500"
                                : "bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white border border-white/5"
                            }`}
                          >
                            {active && <Check className="w-3 h-3 stroke-[2.5]" />}
                            <span>{sp}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Catalogue / Brochure (PDF) */}
                <div className="bg-[#111827] border border-white/10 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label className="block text-xs font-bold text-gray-200">
                        Catalogue / Brochure (PDF)
                      </label>
                      <p className="text-[11px] text-gray-400">
                        Select or upload a PDF catalogue. If &quot;No Catalogue&quot; is selected, the Download button is hidden on the website.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMediaTarget({ type: "catalogue" })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#c5a880]/15 hover:bg-[#c5a880]/25 text-[#c5a880] border border-[#c5a880]/30 rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Select from Media</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0">
                        {uploadingCatalogue ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>{uploadingCatalogue ? "Uploading..." : "+ Upload PDF"}</span>
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          className="hidden"
                          disabled={uploadingCatalogue}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadCataloguePdf(f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <select
                        value={form.catalogueUrl || ""}
                        onChange={(e) => {
                          const url = e.target.value;
                          const matched = cataloguesList.find((c) => c.url === url);
                          setForm((f: any) => ({
                            ...f,
                            catalogueUrl: url,
                            catalogue_url: url,
                            catalogue: url,
                            productPdf: url,
                            catalogueMediaId: matched ? matched.id : "",
                            catalogueName: matched ? matched.name : "",
                          }));
                        }}
                        className="w-full bg-[#0d131f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                      >
                        <option value="">No Catalogue (Hidden on public page)</option>
                        {cataloguesList.map((c) => (
                          <option key={c.id || c.url} value={c.url}>
                            {c.name} {c.sizeFormatted ? `(${c.sizeFormatted})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    {form.catalogueUrl ? (
                      <div className="flex items-center justify-between px-3 py-2 bg-[#0d131f] border border-[#c5a880]/30 rounded-xl text-xs">
                        <div className="flex items-center gap-2 truncate text-gray-300">
                          <FileText className="w-4 h-4 text-[#c5a880] shrink-0" />
                          <span className="truncate">
                            {form.catalogueName || form.catalogueUrl.split("/").pop()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          <a
                            href={form.catalogueUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#c5a880] hover:underline text-[11px]"
                          >
                            Preview
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((f: any) => ({
                                ...f,
                                catalogueUrl: "",
                                catalogue_url: "",
                                catalogue: "",
                                productPdf: "",
                                catalogueName: "",
                                catalogueMediaId: "",
                              }))
                            }
                            className="text-gray-400 hover:text-red-400 text-[11px] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-gray-500 italic flex items-center px-1">
                        No PDF attached. The public page will not show any catalogue download button.
                      </div>
                    )}
                  </div>
                </div>

                {/* Product Video Section */}
                <ProductVideoSection form={form} setForm={setForm} />

                {/* Publishing Status */}
                <div>
                  <label className="block text-xs font-bold text-gray-200 mb-1">
                    Publishing Status *
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, isActive: true, status: "Active" })}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        form.isActive
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                          : "bg-[#111827] border-white/10 text-gray-400 hover:text-white"
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        {form.isActive && <Check className="w-3.5 h-3.5" />}
                        <span>Active (Live on Website)</span>
                      </div>
                      <div className="text-[10px] text-gray-400 mt-1">
                        Visible across catalogue, search, and collection pages.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setForm({ ...form, isActive: false, status: "Inactive" })}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        !form.isActive
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                          : "bg-[#111827] border-white/10 text-gray-400 hover:text-white"
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        {!form.isActive && <Check className="w-3.5 h-3.5" />}
                        <span>Inactive (Draft / Hidden)</span>
                      </div>
                      <div className="text-[10px] text-gray-400 mt-1">
                        Hidden from public website; preserved safely in database.
                      </div>
                    </button>
                  </div>
                </div>

                {/* Product Showcase Tag */}
                <div className="bg-[#111827] border border-white/10 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-200">
                        Product Showcase Tag
                      </label>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Configure automated showcase tag. Products marked New Arrival automatically appear in the homepage Latest Collections section.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {Boolean(form.isNewArrival || form.is_new_arrival) && (
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-md bg-[#C95745]/20 text-[#C95745] border border-[#C95745]/30 shadow-xs">
                          ✨ NEW ACTIVE
                        </span>
                      )}
                      {Boolean(form.showTileOfSpainBadge || form.show_tile_of_spain_badge) && (
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-md bg-red-600/20 text-red-400 border border-red-500/30 shadow-xs flex items-center gap-1">
                          TILE OF SPAIN
                        </span>
                      )}
                      {Boolean(form.showMadeInItalyBadge || form.show_made_in_italy_badge) && (
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-md bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 shadow-xs flex items-center gap-1">
                          MADE IN ITALY
                        </span>
                      )}
                      {!Boolean(form.isNewArrival || form.is_new_arrival) &&
                        !Boolean(form.showTileOfSpainBadge || form.show_tile_of_spain_badge) &&
                        !Boolean(form.showMadeInItalyBadge || form.show_made_in_italy_badge) && (
                          <span className="text-[10px] text-gray-400 italic bg-white/5 px-2.5 py-1 rounded-md border border-white/5">
                            No active tag (Regular Product)
                          </span>
                        )}
                    </div>
                  </div>

                  <div className="pt-1">
                    <div
                      className={`p-4 rounded-xl border transition-all ${
                        form.isNewArrival || form.is_new_arrival
                          ? "bg-[#C95745]/10 border-[#C95745]/40 text-white shadow-xs"
                          : "bg-[#0c1220] border-white/10 text-gray-400"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-bold ${
                                form.isNewArrival || form.is_new_arrival
                                  ? "text-[#C95745]"
                                  : "text-gray-300"
                              }`}
                            >
                              New Arrival
                            </span>
                            {form.isNewArrival || form.is_new_arrival ? (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#C95745] text-white">
                                NEW ACTIVE
                              </span>
                            ) : (
                              <span className="text-[9px] text-gray-500 font-medium">OFF</span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-400 leading-snug">
                            When ON, displays the NEW badge on product cards across the website and automatically includes this product in the homepage Latest Collections section.
                          </p>
                        </div>

                        <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-white/10 shrink-0 mt-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((f: any) => ({
                                ...f,
                                isNewArrival: true,
                                is_new_arrival: true,
                              }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                              form.isNewArrival || form.is_new_arrival
                                ? "bg-[#C95745] text-white shadow-md font-extrabold"
                                : "text-gray-400 hover:text-white"
                            }`}
                          >
                            ON
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((f: any) => ({
                                ...f,
                                isNewArrival: false,
                                is_new_arrival: false,
                              }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                              !(form.isNewArrival || form.is_new_arrival)
                                ? "bg-white/15 text-gray-200 border border-white/20 font-extrabold"
                                : "text-gray-400 hover:text-white"
                            }`}
                          >
                            OFF
                          </button>
                        </div>
                      </div>
                    </div>

                    {[
                      {
                        camelKey: "showTileOfSpainBadge" as const,
                        snakeKey: "show_tile_of_spain_badge" as const,
                        title: "Show Tile of Spain Badge",
                        description:
                          "When enabled, displays the official Tile of Spain logo at the bottom-left corner of this product's images on cards and detail page.",
                        imgSrc: "/images/tile-of-spain.png",
                        imgAlt: "Tile of Spain Preview",
                        activeCardClass: "bg-red-950/20 border-red-500/40 text-white shadow-xs",
                        activeTitleClass: "text-red-400",
                        activePillClass: "bg-red-600 text-white",
                        enableBtnClass: "bg-red-600 text-white shadow-md font-extrabold",
                      },
                      {
                        camelKey: "showMadeInItalyBadge" as const,
                        snakeKey: "show_made_in_italy_badge" as const,
                        title: "Made in Italy",
                        description:
                          "When enabled, displays the Made in Italy logo at the bottom-left corner of this product's images on cards and detail page.",
                        imgSrc: "/images/made-in-italy.png",
                        imgAlt: "Made in Italy Preview",
                        activeCardClass: "bg-emerald-950/20 border-emerald-500/40 text-white shadow-xs",
                        activeTitleClass: "text-emerald-400",
                        activePillClass: "bg-emerald-600 text-white",
                        enableBtnClass: "bg-emerald-600 text-white shadow-md font-extrabold",
                      },
                    ].map((badgeCfg) => {
                      const isEnabled = Boolean(form[badgeCfg.camelKey] || form[badgeCfg.snakeKey]);
                      return (
                        <div
                          key={badgeCfg.camelKey}
                          className={`p-4 rounded-xl border transition-all mt-3 ${
                            isEnabled
                              ? badgeCfg.activeCardClass
                              : "bg-[#0c1220] border-white/10 text-gray-400"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-xs font-bold ${
                                    isEnabled ? badgeCfg.activeTitleClass : "text-gray-300"
                                  }`}
                                >
                                  {badgeCfg.title}
                                </span>
                                {isEnabled ? (
                                  <span
                                    className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${badgeCfg.activePillClass}`}
                                  >
                                    ENABLED
                                  </span>
                                ) : (
                                  <span className="text-[9px] text-gray-500 font-medium">DISABLED</span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-400 leading-snug">
                                {badgeCfg.description}
                              </p>
                              {isEnabled && (
                                <div className="pt-2 flex items-center gap-2">
                                  <span className="text-[10px] text-gray-400">Badge Preview:</span>
                                  <div className="p-1.5 bg-black/50 rounded-md border border-white/10 inline-flex items-center">
                                    <img
                                      src={badgeCfg.imgSrc}
                                      alt={badgeCfg.imgAlt}
                                      className="w-16 h-auto aspect-[2/1] object-contain"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-white/10 shrink-0 mt-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((f: any) => ({
                                    ...f,
                                    [badgeCfg.camelKey]: true,
                                    [badgeCfg.snakeKey]: true,
                                  }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                  isEnabled
                                    ? badgeCfg.enableBtnClass
                                    : "text-gray-400 hover:text-white"
                                }`}
                              >
                                Enable
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((f: any) => ({
                                    ...f,
                                    [badgeCfg.camelKey]: false,
                                    [badgeCfg.snakeKey]: false,
                                  }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                  !isEnabled
                                    ? "bg-white/15 text-gray-200 border border-white/20 font-extrabold"
                                    : "text-gray-400 hover:text-white"
                                }`}
                              >
                                Disable
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: TECHNICAL SPECIFICATIONS */}
            {activeTab === "specs" && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-200 mb-1">
                      Primary Dimension / Size
                    </label>
                    <input
                      type="text"
                      value={form.size || ""}
                      onChange={(e) => setForm({ ...form, size: e.target.value })}
                      placeholder="e.g. 150mm X 450mm or 400mm X 600mm"
                      className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-200 mb-1">
                      Thickness
                    </label>
                    <input
                      type="text"
                      value={form.thickness || ""}
                      onChange={(e) => setForm({ ...form, thickness: e.target.value })}
                      placeholder="e.g. 9 mm or 15 mm"
                      className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                </div>

                <TilesBySizeField
                  value={form.tilesBySize || form.tiles_by_size || ""}
                  sizes={form.tilesBySizeList || []}
                  customSize={form.customTilesBySize || form.custom_tiles_by_size || ""}
                  onChange={(payload) => setForm((prev: any) => ({ ...prev, ...payload }))}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SpecSelectField
                    label="Surface Finish"
                    value={form.finish || ""}
                    onChange={(val) => setForm({ ...form, finish: val })}
                    options={FINISH_OPTIONS}
                    helpText="Select standard finish or choose Custom."
                  />
                  <SpecSelectField
                    label="Body Material"
                    value={form.material || ""}
                    onChange={(val) => setForm({ ...form, material: val })}
                    options={MATERIAL_OPTIONS}
                    helpText="Select porcelain/vitrified type or choose Custom."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SpecSelectField
                    label="Origin / Provenance"
                    value={form.origin || ""}
                    onChange={(val) => setForm({ ...form, origin: val })}
                    options={ORIGIN_OPTIONS}
                    helpText="Select origin standard or choose Custom."
                  />
                  <SpecSelectField
                    label="Sft/Box"
                    value={form.sftPerBox || form.sft_per_box || ""}
                    onChange={(val) => setForm({ ...form, sftPerBox: val, sft_per_box: val })}
                    options={SFT_PER_BOX_OPTIONS}
                    placeholder="Select or enter sq. ft. per box..."
                    helpText="Square feet covered per box (e.g. 12.50). Positive numeric value only."
                    isNumeric
                  />
                </div>

                <TilesByShapeField
                  value={form.shape || form.tilesByShape || ""}
                  shapes={form.shapes || []}
                  customShape={form.customShape || form.custom_shape || ""}
                  onChange={(payload) => setForm((prev: any) => ({ ...prev, ...payload }))}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                  <div>
                    <label className="block text-xs font-bold text-gray-200 mb-1">
                      Kg. per Box
                    </label>
                    <input
                      type="text"
                      value={form.kgPerBox || ""}
                      onChange={(e) =>
                        setForm({ ...form, kgPerBox: e.target.value, weight: e.target.value })
                      }
                      placeholder="e.g. 21 or 28"
                      className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-200 mb-1">
                      Pcs per Box
                    </label>
                    <input
                      type="text"
                      value={form.pcsPerBox || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          pcsPerBox: e.target.value,
                          packingDetails: e.target.value,
                        })
                      }
                      placeholder="e.g. 16 or 5"
                      className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                  </div>
                </div>

                <ColorMultiSelectField
                  selectedColors={form.availableColors || []}
                  colorHexes={form.colorHexes || form.color_hexes || {}}
                  onChange={(cols) => {
                    setForm((prev: any) => ({
                      ...prev,
                      availableColors: cols,
                      color: cols[0] || "",
                    }));
                  }}
                  onHexesChange={(hexes) => {
                    setForm((prev: any) => ({
                      ...prev,
                      colorHexes: hexes,
                      color_hexes: hexes,
                    }));
                  }}
                />
              </div>
            )}

            {/* TAB 3: SIZES & COLOURS */}
            {activeTab === "sizes-colors" && (
              <div className="space-y-6 animate-in fade-in duration-200">
                {/* Available Sizes */}
                <div className="space-y-3 p-4 bg-[#0d1424] border border-white/10 rounded-2xl">
                  <div>
                    <label className="text-xs font-bold text-gray-200 block">
                      Available Sizes ({form.availableSizes?.length || 0})
                    </label>
                    <p className="text-[11px] text-gray-400">
                      Each size can optionally have its own specific image visual assigned. If unassigned, it smoothly defaults to the product gallery cover.
                    </p>
                  </div>

                  <div className="space-y-2 pt-1">
                    {(form.availableSizes || []).length === 0 ? (
                      <p className="text-xs text-gray-500 italic py-2">
                        No sizes configured yet. Add a size below.
                      </p>
                    ) : (
                      (form.availableSizes || []).map((sz: string, idx: number) => {
                        const assignedImg = form.sizeImages?.[sz];
                        return (
                          <div
                            key={`${sz}-${idx}`}
                            className="flex items-center justify-between p-2.5 bg-[#111827] border border-white/10 rounded-xl hover:border-white/20 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-black/40 border border-white/10 shrink-0">
                                {assignedImg ? (
                                  <img
                                    src={getAdminThumbnailUrl(assignedImg, 120)}
                                    alt={sz}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      if (e.currentTarget.src !== assignedImg) {
                                        e.currentTarget.src = assignedImg;
                                      }
                                    }}
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-gray-500">
                                    <ImageIcon className="w-4 h-4" />
                                  </div>
                                )}
                              </div>
                              <div>
                                <span className="text-xs font-mono font-bold text-white block">
                                  {sz}
                                </span>
                                <span className="text-[10px] text-gray-400">
                                  {assignedImg ? (
                                    <span className="text-emerald-400">Custom Image Assigned</span>
                                  ) : (
                                    "Default gallery cover"
                                  )}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setGalleryPickerTarget({ type: "size", key: sz })}
                                className="px-2.5 py-1 bg-white/5 hover:bg-[#c5a880] hover:text-black text-gray-300 text-xs font-medium rounded-lg border border-white/10 transition-colors cursor-pointer"
                              >
                                {assignedImg ? "Change Image" : "Assign Image"}
                              </button>
                              {assignedImg && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setForm((prev: any) => {
                                      const next = { ...(prev.sizeImages || {}) };
                                      delete next[sz];
                                      return { ...prev, sizeImages: next };
                                    });
                                  }}
                                  className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                                  title="Reset to default gallery image"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setForm((prev: any) => {
                                    const removed = prev.availableSizes?.[idx];
                                    const nextSizes = (prev.availableSizes || []).filter(
                                      (_: any, i: number) => i !== idx
                                    );
                                    const nextSizeImages = { ...(prev.sizeImages || {}) };
                                    if (removed) delete nextSizeImages[removed];
                                    return {
                                      ...prev,
                                      availableSizes: nextSizes,
                                      size:
                                        nextSizes.length > 0
                                          ? prev.size === removed
                                            ? nextSizes[0]
                                            : prev.size
                                          : "",
                                      sizeImages: nextSizeImages,
                                    };
                                  });
                                }}
                                className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                                title={`Remove size ${sz}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <input
                      type="text"
                      value={newSizeInput}
                      onChange={(e) => setNewSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSize();
                        }
                      }}
                      placeholder="Enter size (e.g. 800x1600 mm or 400mm X 600mm)..."
                      className="flex-1 bg-[#111827] border border-white/10 rounded-xl px-4 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#c5a880]"
                    />
                    <button
                      type="button"
                      onClick={handleAddSize}
                      className="px-4 py-2 bg-[#c5a880] hover:bg-[#b09166] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-[#c5a880]/20"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Size</span>
                    </button>
                  </div>

                  <div className="pt-2">
                    <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">
                      Quick Add Presets:
                    </span>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {SIZE_PRESETS.filter((p) => !(form.availableSizes || []).includes(p)).map(
                        (preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setForm((prev: any) => ({
                                ...prev,
                                availableSizes: [...(prev.availableSizes || []), preset],
                                size: prev.size || preset,
                              }));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-[11px] font-mono border border-white/5 transition-colors cursor-pointer"
                          >
                            + {preset}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* Available Colours */}
                <div className="space-y-3 p-4 bg-[#0d1424] border border-white/10 rounded-2xl">
                  <div>
                    <label className="text-xs font-bold text-gray-200 block">
                      Available Colours ({form.availableColors?.length || 0})
                    </label>
                    <p className="text-[11px] text-gray-400">
                      Each colour can optionally have its own specific image visual assigned. Clicking a colour swatch on the public product page will display this image.
                    </p>
                  </div>

                  <div className="space-y-3 pt-1">
                    {(form.availableColors || []).length === 0 ? (
                      <p className="text-xs text-gray-500 italic py-2">
                        No colours configured yet. Add a colour below.
                      </p>
                    ) : (
                      (form.availableColors || []).map((colName: string, idx: number) => {
                        const rawVal = form.colorImages?.[colName];
                        const colorUrls: string[] = rawVal
                          ? Array.isArray(rawVal)
                            ? rawVal.filter((u: any) => typeof u === "string" && Boolean(u.trim()))
                            : typeof rawVal === "string" && rawVal.trim()
                            ? [rawVal.trim()]
                            : []
                          : [];
                        const primaryUrl = colorUrls[0] || null;
                        const hex =
                          form.colorHexes?.[colName] ||
                          form.color_hexes?.[colName] ||
                          getDefaultColorHex(colName);

                        return (
                          <div
                            key={`${colName}-${idx}`}
                            className="flex flex-col p-4 bg-[#111827] border border-white/10 rounded-2xl gap-3.5 hover:border-white/20 transition-all"
                          >
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-black/40 border border-white/10 shrink-0">
                                  {primaryUrl ? (
                                    <img
                                      src={getAdminThumbnailUrl(primaryUrl, 120)}
                                      alt={colName}
                                      loading="lazy"
                                      decoding="async"
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        if (e.currentTarget.src !== primaryUrl) {
                                          e.currentTarget.src = primaryUrl;
                                        }
                                      }}
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-500">
                                      <ImageIcon className="w-5 h-5" />
                                    </div>
                                  )}
                                </div>

                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-white">{colName}</span>
                                    <div className="flex items-center gap-1.5 bg-black/50 px-2 py-0.5 rounded-lg border border-white/10 shrink-0">
                                      <input
                                        type="color"
                                        value={hex.startsWith("#") ? hex : "#ffffff"}
                                        onChange={(e) => {
                                          const nextHex = e.target.value;
                                          setForm((prev: any) => ({
                                            ...prev,
                                            colorHexes: {
                                              ...(prev.colorHexes || {}),
                                              [colName]: nextHex,
                                            },
                                            color_hexes: {
                                              ...(prev.color_hexes || {}),
                                              [colName]: nextHex,
                                            },
                                          }));
                                        }}
                                        className="w-4 h-4 rounded-full cursor-pointer bg-transparent border-0 p-0 shadow-xs shrink-0"
                                        title={`Click to pick hex color for ${colName} circle swatch`}
                                      />
                                      <input
                                        type="text"
                                        value={hex}
                                        onChange={(e) => {
                                          const nextHex = e.target.value;
                                          setForm((prev: any) => ({
                                            ...prev,
                                            colorHexes: {
                                              ...(prev.colorHexes || {}),
                                              [colName]: nextHex,
                                            },
                                            color_hexes: {
                                              ...(prev.color_hexes || {}),
                                              [colName]: nextHex,
                                            },
                                          }));
                                        }}
                                        className="w-16 bg-transparent border-0 text-[10px] font-mono text-gray-200 font-bold uppercase focus:outline-none focus:bg-white/10 rounded px-1"
                                        placeholder="#ffffff"
                                        title="Type or edit HEX color code (e.g. #ffffff, #b88e4f)"
                                      />
                                    </div>
                                  </div>

                                  <div className="mt-1 flex items-center gap-2">
                                    {colorUrls.length === 0 ? (
                                      <span className="text-[10px] text-gray-500">
                                        No specific photo assigned
                                      </span>
                                    ) : colorUrls.length === 1 ? (
                                      <span className="text-[10px] text-emerald-400 font-medium inline-flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                                        1 photo assigned (Primary)
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 inline-flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                                        {colorUrls.length} photos assigned (1st is primary)
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                                <select
                                  value=""
                                  onChange={(e) => {
                                    const url = e.target.value;
                                    if (!url) return;
                                    setForm((prev: any) => {
                                      const existing = prev.colorImages?.[colName];
                                      const list = Array.isArray(existing)
                                        ? [...existing]
                                        : typeof existing === "string" && existing
                                        ? [existing]
                                        : [];
                                      if (list.includes(url)) return prev;
                                      return {
                                        ...prev,
                                        colorImages: {
                                          ...(prev.colorImages || {}),
                                          [colName]: [...list, url],
                                        },
                                      };
                                    });
                                  }}
                                  className="bg-[#0c1220] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-[#c5a880] cursor-pointer"
                                >
                                  <option value="">+ Add Gallery Photo...</option>
                                  {(form.images || []).map((img: string, imgIdx: number) => (
                                    <option
                                      key={img}
                                      value={img}
                                      disabled={colorUrls.includes(img)}
                                    >
                                      Photo {imgIdx + 1} {colorUrls.includes(img) ? "(Added)" : ""}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setGalleryPickerTarget({ type: "color", key: colName })
                                  }
                                  className="px-3 py-1.5 bg-[#c5a880]/15 hover:bg-[#c5a880] hover:text-black text-[#c5a880] text-xs font-semibold rounded-xl border border-[#c5a880]/30 transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>
                                    {colorUrls.length > 0 ? "Select Photos" : "Assign Photos"}
                                  </span>
                                </button>

                                {colorUrls.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setForm((prev: any) => {
                                        const next = { ...(prev.colorImages || {}) };
                                        delete next[colName];
                                        return { ...prev, colorImages: next };
                                      });
                                    }}
                                    className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-white/5 rounded-xl transition-colors cursor-pointer"
                                    title={`Remove all photos for ${colName}`}
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setForm((prev: any) => {
                                      const removed = prev.availableColors?.[idx];
                                      const nextColors = (prev.availableColors || []).filter(
                                        (_: any, i: number) => i !== idx
                                      );
                                      const nextColorImages = { ...(prev.colorImages || {}) };
                                      const nextHexes = { ...(prev.colorHexes || {}) };
                                      const nextHexesSnake = { ...(prev.color_hexes || {}) };
                                      if (removed) {
                                        delete nextColorImages[removed];
                                        delete nextHexes[removed];
                                        delete nextHexesSnake[removed];
                                      }
                                      return {
                                        ...prev,
                                        availableColors: nextColors,
                                        color:
                                          nextColors.length > 0
                                            ? prev.color === removed
                                              ? nextColors[0]
                                              : prev.color
                                            : "",
                                        colorImages: nextColorImages,
                                        colorHexes: nextHexes,
                                        color_hexes: nextHexesSnake,
                                      };
                                    });
                                  }}
                                  className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-xl transition-colors cursor-pointer"
                                  title={`Remove colour ${colName}`}
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {colorUrls.length > 0 && (
                              <div className="pt-2 border-t border-white/5">
                                <div className="flex flex-wrap items-center gap-2">
                                  {colorUrls.map((url, urlIdx) => (
                                    <div
                                      key={`${url}-${urlIdx}`}
                                      className="relative group w-12 h-12 rounded-xl overflow-hidden bg-black/40 border border-white/15 hover:border-[#c5a880] transition-all shrink-0"
                                    >
                                      <img
                                        src={getAdminThumbnailUrl(url, 120)}
                                        alt={`${colName} visual ${urlIdx + 1}`}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          if (e.currentTarget.src !== url) {
                                            e.currentTarget.src = url;
                                          }
                                        }}
                                      />
                                      <span
                                        className={`absolute top-0.5 left-0.5 px-1 py-0.5 rounded text-[8px] font-mono font-bold leading-tight ${
                                          urlIdx === 0
                                            ? "bg-[#c5a880] text-black"
                                            : "bg-black/75 text-white"
                                        }`}
                                      >
                                        {urlIdx === 0 ? "★1" : `#${urlIdx + 1}`}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setForm((prev: any) => {
                                            const existing = prev.colorImages?.[colName];
                                            const list = (
                                              Array.isArray(existing)
                                                ? existing
                                                : typeof existing === "string" && existing
                                                ? [existing]
                                                : []
                                            ).filter((_: any, i: number) => i !== urlIdx);
                                            const next = { ...(prev.colorImages || {}) };
                                            if (list.length > 0) next[colName] = list;
                                            else delete next[colName];
                                            return { ...prev, colorImages: next };
                                          });
                                        }}
                                        className="absolute top-0.5 right-0.5 p-0.5 rounded-md bg-black/80 hover:bg-red-600 text-gray-300 hover:text-white transition-colors cursor-pointer"
                                        title={`Remove photo #${urlIdx + 1} from ${colName}`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ))}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setGalleryPickerTarget({ type: "color", key: colName })
                                    }
                                    className="w-12 h-12 rounded-xl border border-dashed border-white/20 hover:border-[#c5a880] hover:bg-[#c5a880]/10 flex flex-col items-center justify-center text-gray-400 hover:text-[#c5a880] transition-colors cursor-pointer shrink-0"
                                    title={`Add more photos to ${colName}`}
                                  >
                                    <Plus className="w-4 h-4" />
                                    <span className="text-[8px] font-bold">Add</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <input
                      type="text"
                      value={newColorInput}
                      onChange={(e) => setNewColorInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddColor();
                        }
                      }}
                      placeholder="Enter colour name (e.g. Charcoal Anthracite, Brown / Beige)..."
                      className="flex-1 bg-[#111827] border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                    />
                    <button
                      type="button"
                      onClick={handleAddColor}
                      className="px-4 py-2 bg-[#c5a880] hover:bg-[#b09166] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-[#c5a880]/20"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Colour</span>
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <CombinationProductMappingManager
                    availableSizes={form.availableSizes || []}
                    availableColors={form.availableColors || []}
                    mappings={form.combinationProductMappings || []}
                    onChange={(mappings: SizeColorProductMapping[]) => {
                      const norm = normalizeCombinationMappings(mappings);
                      const comboMap = buildCombinationImagesMap(norm);
                      setForm((prev: any) => ({
                        ...prev,
                        combinationProductMappings: norm,
                        combination_product_mappings: norm,
                        combinationImages: comboMap,
                      }));
                    }}
                    currentProduct={form}
                  />
                </div>
              </div>
            )}

            {/* TAB 4: DESCRIPTION & USES */}
            {activeTab === "description" && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <div>
                  <label className="block text-xs font-bold text-gray-200 mb-1">
                    Full Product Description
                  </label>
                  <p className="text-[11px] text-gray-400 mb-2">
                    Editorial architectural narrative displayed on the public product page.
                  </p>
                  <textarea
                    rows={6}
                    value={form.description || ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Enter complete product narrative, surface texture characteristics, and architectural design intent..."
                    className="w-full bg-[#111827] border border-white/10 rounded-2xl p-4 text-xs text-white leading-relaxed focus:outline-none focus:border-[#c5a880]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-200 mb-1">
                    Recommended Uses & Applications
                  </label>
                  <div className="flex flex-wrap gap-2 pt-1 mb-3">
                    {USAGE_PRESETS.map((useOpt) => {
                      const active = (form.usage || "")
                        .toLowerCase()
                        .includes(useOpt.toLowerCase());
                      return (
                        <button
                          key={useOpt}
                          type="button"
                          onClick={() => {
                            const currentList = form.usage
                              ? String(form.usage)
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              : [];
                            const nextList = currentList.includes(useOpt)
                              ? currentList.filter((s) => s !== useOpt)
                              : [...currentList, useOpt];
                            const joined = nextList.join(", ");
                            setForm({ ...form, usage: joined, application: joined });
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                            active
                              ? "bg-[#c5a880] text-black font-bold shadow-md shadow-[#c5a880]/20"
                              : "bg-[#111827] text-gray-300 border border-white/10 hover:border-white/25"
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-black" />}
                          <span>{useOpt}</span>
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={form.usage || ""}
                    onChange={(e) =>
                      setForm({ ...form, usage: e.target.value, application: e.target.value })
                    }
                    placeholder="e.g. Wall & Floor, Bathroom, Living Room, Luxury Commercial"
                    className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white"
                  />
                </div>
              </div>
            )}

            {/* TAB 5: IMAGE GALLERY & VIDEO */}
            {activeTab === "images" && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label className="text-xs font-bold text-gray-200 block">
                        Product Images Gallery ({form.images?.length || 0})
                      </label>
                      <p className="text-[11px] text-gray-400">
                        Upload multiple images, drag to reorder, set the primary cover, or pick from Media Library.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowMediaModal(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#c5a880]/15 hover:bg-[#c5a880]/25 text-[#c5a880] border border-[#c5a880]/30 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Media Library</span>
                      </button>
                    </div>
                  </div>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFiles(true);
                    }}
                    onDragLeave={() => setIsDraggingFiles(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFiles(false);
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        handleBatchImageUpload(e.dataTransfer.files);
                      }
                    }}
                    onClick={() => {
                      const input = document.getElementById("batch-image-upload-input");
                      input?.click();
                    }}
                    className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                      isDraggingFiles
                        ? "border-[#c5a880] bg-[#c5a880]/10"
                        : "border-white/15 bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/30"
                    }`}
                  >
                    <input
                      id="batch-image-upload-input"
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          handleBatchImageUpload(e.target.files);
                        }
                      }}
                    />
                    {uploadingImages ? (
                      <div className="space-y-2 py-2">
                        <div className="w-8 h-8 border-2 border-[#c5a880] border-t-transparent rounded-full animate-spin mx-auto" />
                        <p className="text-xs font-bold text-[#c5a880]">
                          {uploadStatusText || "Uploading images..."}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-[#c5a880]">
                          <UploadCloud className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">
                            Drag &amp; drop multiple image files here, or{" "}
                            <span className="text-[#c5a880] underline">browse</span>
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            Supports WEBP, JPG, PNG. Select multiple files at once.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="Or paste external image URL (https://...)..."
                      className="flex-1 bg-[#111827] border border-white/10 rounded-xl px-4 py-2 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => addImageUrlToGallery(newImageUrl)}
                      className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      + Add URL
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-white/[0.02] border border-white/5 rounded-2xl space-y-1.5">
                  <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">
                    Quick Preset Image Samples
                  </span>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {PRESET_IMAGES.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => addImageUrlToGallery(preset.url)}
                        className="px-2.5 py-1 rounded-lg bg-[#111827] text-gray-300 hover:text-white border border-white/10 text-[11px] cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <ProductVideoSection form={form} setForm={setForm} />

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-gray-200">
                      Active Images ({form.images?.length || 0}) —{" "}
                      <span className="text-[#c5a880] font-normal">
                        First image is the Primary Hero Cover
                      </span>
                    </label>
                    <span className="text-[10px] text-gray-400">
                      Drag cards or use arrows to reorder
                    </span>
                  </div>

                  {Boolean(
                    (form.videoEnabled || form.video_enabled) &&
                      extractYouTubeVideoId(form.videoUrl || form.video_url)
                  ) && (
                    <div className="mb-3 px-3.5 py-2.5 bg-[#c5a880]/10 border border-[#c5a880]/30 rounded-xl flex items-center justify-between text-xs text-[#c5a880]">
                      <div className="flex items-center gap-2">
                        <Video className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-semibold">
                          YouTube Video Active — Assigned to Gallery Slot #
                          {Math.min(
                            Math.max(
                              1,
                              parseInt(String(form.videoPosition || form.video_position || 1), 10)
                            ),
                            (form.images?.length || 0) + 1
                          )}
                        </span>
                      </div>
                      <span className="text-[11px] text-gray-400">
                        Total gallery items: {(form.images?.length || 0) + 1}
                      </span>
                    </div>
                  )}

                  {(form.images || []).length === 0 ? (
                    <div className="p-8 text-center text-gray-500 bg-[#090d16] border border-dashed border-white/10 rounded-2xl">
                      <ImageIcon className="w-8 h-8 mx-auto mb-2 text-gray-600" />
                      <p className="text-xs">
                        No images added yet. Upload files above or choose from Media Library.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                      {(form.images || []).map((imgUrl: string, idx: number) => {
                        const isCover = idx === 0;
                        const isDragging = draggedIdx === idx;
                        const isDragOver = dragOverIdx === idx && draggedIdx !== idx;
                        const sizeTag = Object.entries(form.sizeImages || {}).find(
                          ([, v]) => v === imgUrl
                        )?.[0];
                        const colorTag = Object.entries(form.colorImages || {}).find(([, v]) =>
                          Array.isArray(v) ? v.includes(imgUrl) : v === imgUrl
                        )?.[0];
                        const spaceTags = Object.entries(form.spaceImages || {})
                          .filter(([, v]) => v === imgUrl)
                          .map(([k]) => k);

                        return (
                          <div
                            key={`${imgUrl}-${idx}`}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData("text/plain", idx.toString());
                              setDraggedIdx(idx);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (dragOverIdx !== idx) setDragOverIdx(idx);
                            }}
                            onDragLeave={() => {
                              if (dragOverIdx === idx) setDragOverIdx(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (draggedIdx !== null && draggedIdx !== idx) {
                                reorderImage(draggedIdx, idx);
                              }
                              setDraggedIdx(null);
                              setDragOverIdx(null);
                            }}
                            onDragEnd={() => {
                              setDraggedIdx(null);
                              setDragOverIdx(null);
                            }}
                            className={`relative rounded-2xl overflow-hidden border group bg-[#090d16] transition-all cursor-grab active:cursor-grabbing ${
                              isCover
                                ? "border-[#c5a880] ring-2 ring-[#c5a880]/30 shadow-lg"
                                : isDragOver
                                ? "border-[#c5a880] ring-2 ring-white/50 scale-[1.02]"
                                : "border-white/10 hover:border-white/30"
                            } ${isDragging ? "opacity-40" : "opacity-100"}`}
                          >
                            <div className="aspect-square relative overflow-hidden bg-black/40">
                              <img
                                src={getAdminThumbnailUrl(imgUrl, 320)}
                                alt={`Product image ${idx + 1}`}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  if (e.currentTarget.src !== imgUrl) {
                                    e.currentTarget.src = imgUrl;
                                  }
                                }}
                              />
                            </div>

                            <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1 z-10">
                              {isCover ? (
                                <span className="px-2 py-0.5 rounded-md bg-[#c5a880] text-black text-[9px] font-extrabold uppercase shadow-md flex items-center gap-1">
                                  <Star className="w-2.5 h-2.5 fill-black" />
                                  <span>Primary Cover</span>
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs text-white text-[9px] font-mono font-bold">
                                  Image {idx + 1}
                                </span>
                              )}

                              {sizeTag && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 backdrop-blur-xs text-emerald-400 border border-emerald-500/40 text-[9px] font-bold">
                                  📏 {sizeTag}
                                </span>
                              )}
                              {colorTag && (
                                <span className="px-2 py-0.5 rounded-md bg-[#c5a880]/20 backdrop-blur-xs text-[#c5a880] border border-[#c5a880]/40 text-[9px] font-bold">
                                  🎨 {colorTag}
                                </span>
                              )}
                              {spaceTags.map((sp) => (
                                <span
                                  key={sp}
                                  className="px-2 py-0.5 rounded-md bg-sky-500/20 backdrop-blur-xs text-sky-300 border border-sky-500/40 text-[9px] font-bold truncate max-w-[120px]"
                                  title={`Assigned to ${sp}`}
                                >
                                  🏡 {sp.replace(/\s+Tiles$/i, "")}
                                </span>
                              ))}
                            </div>

                            <div className="absolute top-2 right-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all z-10">
                              <button
                                type="button"
                                disabled={rotatingIdx !== null}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  rotateImageAtIndex(idx);
                                }}
                                className="p-1.5 rounded-lg bg-black/70 hover:bg-[#c5a880] hover:text-black text-white transition-all cursor-pointer shadow-md disabled:opacity-50"
                                title="Rotate 90° clockwise"
                              >
                                {rotatingIdx === idx ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <RotateCw className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setForm((prev: any) => ({
                                    ...prev,
                                    images: (prev.images || []).filter(
                                      (_: any, i: number) => i !== idx
                                    ),
                                  }));
                                }}
                                className="p-1.5 rounded-lg bg-black/70 hover:bg-red-600 text-white transition-all cursor-pointer shadow-md"
                                title="Remove image"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity z-10">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    reorderImage(idx, idx - 1);
                                  }}
                                  className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:pointer-events-none text-white transition-colors cursor-pointer"
                                  title="Move left"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === (form.images || []).length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    reorderImage(idx, idx + 1);
                                  }}
                                  className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:pointer-events-none text-white transition-colors cursor-pointer"
                                  title="Move right"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewImage(imgUrl);
                                  }}
                                  className="p-1 rounded bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                                  title="Preview image full size"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </button>
                                {!isCover && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setForm((prev: any) => {
                                        const list = [...(prev.images || [])];
                                        const [picked] = list.splice(idx, 1);
                                        return { ...prev, images: [picked, ...list] };
                                      });
                                    }}
                                    className="px-2 py-1 rounded bg-[#c5a880] text-black text-[9px] font-extrabold uppercase transition-colors cursor-pointer shadow-xs"
                                    title="Set as primary cover"
                                  >
                                    Set Cover
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Space-Specific Product Images */}
                <div className="pt-6 border-t border-white/10 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-gray-200 block">
                          Space-Specific Product Images
                        </label>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                          {selectedSpaces.length} Assigned{" "}
                          {selectedSpaces.length === 1 ? "Space" : "Spaces"}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">
                        Assign a distinct image from this product&apos;s gallery to each selected space (e.g. Living Room, Bedroom, Bathroom). When visitors browse that specific space page, the product will showcase this tailored image instead of the general cover.
                      </p>
                    </div>
                  </div>

                  {selectedSpaces.length === 0 ? (
                    <div className="p-5 rounded-2xl bg-[#090d16] border border-white/10 space-y-3">
                      <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>No spaces are currently selected for this product.</span>
                      </div>
                      <p className="text-[11px] text-gray-400">
                        Select spaces below to assign space-specific gallery images:
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {spacesOptions.map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => toggleSpace(sp)}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 cursor-pointer transition-colors"
                          >
                            + {sp}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {selectedSpaces.map((sp) => {
                        const assignedImg =
                          getProductSpaceImage(form, sp) ||
                          form.spaceImages?.[sp] ||
                          form.space_images?.[sp];
                        const hasAssigned = Boolean(assignedImg && assignedImg.trim());

                        return (
                          <div
                            key={sp}
                            className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                              hasAssigned
                                ? "bg-[#0b1220] border-sky-500/40 shadow-sm"
                                : "bg-[#090d16] border-white/10"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                              <span className="text-xs font-bold text-white truncate" title={sp}>
                                🏡 {sp}
                              </span>
                              {hasAssigned ? (
                                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shrink-0">
                                  Assigned
                                </span>
                              ) : (
                                <span className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-white/5 text-gray-400 border border-white/10 shrink-0">
                                  Default Cover
                                </span>
                              )}
                            </div>

                            <div className="relative aspect-video rounded-xl overflow-hidden bg-black/40 border border-white/10 mb-3 group/preview">
                              <img
                                src={getAdminThumbnailUrl(
                                  assignedImg || form.images?.[0] || "/images/hero-bg.jpg",
                                  320
                                )}
                                alt={`${sp} assigned image`}
                                loading="lazy"
                                className={`w-full h-full object-cover transition-opacity ${
                                  hasAssigned ? "opacity-100" : "opacity-40 filter grayscale-[50%]"
                                }`}
                                onError={(e) => {
                                  const fallback =
                                    assignedImg || form.images?.[0] || "/images/hero-bg.jpg";
                                  if (e.currentTarget.src !== fallback) {
                                    e.currentTarget.src = fallback;
                                  }
                                }}
                              />
                              {!hasAssigned && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center pointer-events-none">
                                  <span className="text-[10px] text-gray-300 font-semibold bg-black/70 px-2.5 py-1 rounded-md border border-white/10">
                                    Using Default Product Cover
                                  </span>
                                </div>
                              )}
                              {hasAssigned && (
                                <div className="absolute top-1.5 right-1.5 opacity-0 group-hover/preview:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImage(assignedImg || null)}
                                    className="p-1 rounded bg-black/75 hover:bg-black text-white cursor-pointer shadow-md"
                                    title="Preview full size"
                                  >
                                    <Maximize2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 pt-1 border-t border-white/5">
                              <button
                                type="button"
                                onClick={() =>
                                  setGalleryPickerTarget({ type: "space", key: sp })
                                }
                                className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                                  hasAssigned
                                    ? "bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30"
                                    : "bg-[#c5a880]/15 hover:bg-[#c5a880]/25 text-[#c5a880] border border-[#c5a880]/30"
                                }`}
                              >
                                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {hasAssigned ? "Change Image" : "+ Assign Gallery Image"}
                                </span>
                              </button>
                              {hasAssigned && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setForm((prev: any) => {
                                      const nextSpace = { ...(prev.spaceImages || {}) };
                                      const nextSpaceSnake = { ...(prev.space_images || {}) };
                                      const spSlug = slugifyText(sp);
                                      delete nextSpace[sp];
                                      delete nextSpace[spSlug];
                                      delete nextSpaceSnake[sp];
                                      delete nextSpaceSnake[spSlug];
                                      return {
                                        ...prev,
                                        spaceImages: nextSpace,
                                        space_images: nextSpaceSnake,
                                      };
                                    });
                                  }}
                                  className="p-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-colors cursor-pointer shrink-0"
                                  title="Remove space-specific image (reverts to default cover)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 6: SEO & SEARCH */}
            {activeTab === "seo" && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <div className="p-4 bg-[#090d16] border border-white/5 rounded-2xl space-y-1">
                  <span className="text-[10px] text-[#c5a880] uppercase font-bold tracking-wider">
                    Search Engine Snippet Preview
                  </span>
                  <p className="text-sm font-semibold text-blue-400 truncate">
                    {form.metaTitle || `${form.name || "Product"} | Timex Ceramic`}
                  </p>
                  <p className="text-[11px] text-emerald-400 font-mono truncate">
                    https://www.timexceramic.com/product/{form.slug || "product-slug"}
                  </p>
                  <p className="text-xs text-gray-400 line-clamp-2">
                    {form.metaDescription ||
                      form.description ||
                      "Discover luxury architectural ceramic tiles and vitrified surfaces engineered by Timex Ceramic."}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-200 mb-1">
                    SEO Meta Title
                  </label>
                  <input
                    type="text"
                    value={form.metaTitle || ""}
                    onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                    placeholder="e.g. Arenta Series Premium Stone Look Porcelain Tiles | Timex Ceramic"
                    className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-200 mb-1">
                    SEO Meta Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.metaDescription || ""}
                    onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                    placeholder="Enter compelling meta description for search engine result pages..."
                    className="w-full bg-[#111827] border border-white/10 rounded-xl p-3 text-xs text-white leading-relaxed focus:outline-none focus:border-[#c5a880]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-200 mb-1">
                    Focus Keywords &amp; Search Tags
                  </label>
                  <input
                    type="text"
                    value={form.keywords || ""}
                    onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                    placeholder="e.g. stone tiles, vitrified porcelain, arenta series, matte finish tiles"
                    className="w-full bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#c5a880]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Sticky Modal Footer */}
          <div className="shrink-0 px-6 py-4 bg-[#0e1628]/95 border-t border-white/10 flex items-center justify-between z-20">
            <button
              type="button"
              onClick={handleRequestClose}
              className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold rounded-xl cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveState === "saving" || saving || saveState === "saved" || uploadingImages}
              className={`px-6 py-2.5 font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-lg flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed ${
                saveState === "saved"
                  ? "bg-emerald-500 text-white shadow-emerald-500/20"
                  : "bg-gradient-to-r from-[#c5a880] to-[#b09166] text-black hover:opacity-90 shadow-[#c5a880]/20"
              }`}
            >
              {uploadingImages ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  <span>Uploading Images...</span>
                </>
              ) : saveState === "saving" || saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  <span>Saving Product...</span>
                </>
              ) : saveState === "saved" ? (
                <>
                  <Check className="w-4 h-4 text-white" />
                  <span>Saved successfully ✓</span>
                </>
              ) : (
                <span>SAVE PRODUCT</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Media Library Picker Modal */}
      {(showMediaModal || mediaTarget !== null) && (
        <div className="fixed inset-0 z-[105] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0d1424] border border-white/10 rounded-3xl max-w-5xl w-full max-h-[85vh] overflow-y-auto p-6 relative shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
              <h3 className="font-serif text-lg font-bold text-white">
                {mediaTarget?.type === "catalogue"
                  ? "Select Catalogue (PDF) from Media Library"
                  : mediaTarget?.type === "size"
                  ? `Select Visual for Size: ${mediaTarget.key}`
                  : mediaTarget?.type === "color"
                  ? `Select Visual for Colour: ${mediaTarget.key}`
                  : mediaTarget?.type === "space"
                  ? `Select Visual for Space: ${mediaTarget.key}`
                  : "Select Image from Media Library"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowMediaModal(false);
                  setMediaTarget(null);
                }}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <MediaManagerClient
              isPickerMode
              onSelectMedia={(item: any) => {
                if (mediaTarget && mediaTarget.type !== "gallery") {
                  if (mediaTarget.type === "catalogue") {
                    const fname = (
                      item.filename ||
                      item.url.split("/").pop() ||
                      ""
                    ).toLowerCase();
                    const catUrl = fname ? `/catalogue/${fname}` : item.url;
                    setForm((f: any) => ({
                      ...f,
                      catalogueUrl: catUrl,
                      catalogue_url: catUrl,
                      catalogue: catUrl,
                      productPdf: catUrl,
                      catalogueMediaId: item.id,
                      catalogueName:
                        item.altText || item.originalName || item.filename || "Catalogue.pdf",
                    }));
                  } else if (mediaTarget.type === "size" && mediaTarget.key) {
                    const key = mediaTarget.key;
                    setForm((f: any) => ({
                      ...f,
                      sizeImages: { ...(f.sizeImages || {}), [key]: item.url },
                    }));
                  } else if (mediaTarget.type === "color" && mediaTarget.key) {
                    const key = mediaTarget.key;
                    setForm((f: any) => {
                      const existing = f.colorImages?.[key];
                      const list = Array.isArray(existing)
                        ? [...existing]
                        : typeof existing === "string" && existing
                        ? [existing]
                        : [];
                      const nextList = list.includes(item.url) ? list : [...list, item.url];
                      const nextImages = (f.images || []).includes(item.url)
                        ? f.images
                        : [...(f.images || []), item.url];
                      return {
                        ...f,
                        images: nextImages,
                        colorImages: { ...(f.colorImages || {}), [key]: nextList },
                      };
                    });
                  } else if (mediaTarget.type === "space" && mediaTarget.key) {
                    const key = mediaTarget.key;
                    const keySlug = slugifyText(key);
                    setForm((f: any) => ({
                      ...f,
                      spaceImages: {
                        ...(f.spaceImages || {}),
                        [key]: item.url,
                        [keySlug]: item.url,
                      },
                      space_images: {
                        ...(f.space_images || {}),
                        [key]: item.url,
                        [keySlug]: item.url,
                      },
                    }));
                  }
                } else {
                  addImageUrlToGallery(item.url);
                }
                setShowMediaModal(false);
                setMediaTarget(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Existing Gallery Picker Modal (Size / Color / Space) */}
      {galleryPickerTarget && (
        <div className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1628] border border-white/15 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <span className="text-[10px] font-bold text-[#c5a880] uppercase tracking-wider block">
                  {isPickerColorMode ? "Multi-Photo Assignment" : "Image Assignment"}
                </span>
                <h3 className="font-serif text-lg font-bold text-white">
                  {isPickerColorMode
                    ? `Select Photos for Colour: ${galleryPickerTarget.key}`
                    : `Assign Image for ${
                        galleryPickerTarget.type === "size" ? "Size" : "Space"
                      }: ${galleryPickerTarget.key}`}
                </h3>
                {isPickerColorMode && (
                  <p className="text-xs text-gray-400 mt-1">
                    Click photos to toggle them. You can select multiple photos for this colour (1st is primary).
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setGalleryPickerTarget(null)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-gray-300 block">
                  Choose from Existing Gallery ({(form.images || []).length} images)
                </label>
                {isPickerColorMode && (
                  <span className="text-[11px] font-bold text-[#c5a880]">
                    {pickedColorUrls.length} photo{pickedColorUrls.length === 1 ? "" : "s"}{" "}
                    selected
                  </span>
                )}
              </div>

              {(form.images || []).length === 0 ? (
                <p className="text-xs text-gray-500 italic py-2">
                  No images in product gallery yet. Pick from Media Library below.
                </p>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5 max-h-56 overflow-y-auto p-2 bg-[#070b14] rounded-xl border border-white/5">
                  {(form.images || []).map((imgUrl: string, idx: number) => {
                    const selected = isPickerColorMode
                      ? pickedColorUrls.includes(imgUrl)
                      : galleryPickerTarget.type === "size"
                      ? form.sizeImages?.[galleryPickerTarget.key] === imgUrl
                      : (getProductSpaceImage(form, galleryPickerTarget.key) ||
                          form.spaceImages?.[galleryPickerTarget.key]) === imgUrl;
                    const orderIdx = isPickerColorMode ? pickedColorUrls.indexOf(imgUrl) : -1;

                    return (
                      <button
                        key={imgUrl}
                        type="button"
                        onClick={() => {
                          const key = galleryPickerTarget.key;
                          if (isPickerColorMode) {
                            setForm((prev: any) => {
                              const existing = prev.colorImages?.[key];
                              const list = Array.isArray(existing)
                                ? [...existing]
                                : typeof existing === "string" && existing
                                ? [existing]
                                : [];
                              const nextList = list.includes(imgUrl)
                                ? list.filter((u) => u !== imgUrl)
                                : [...list, imgUrl];
                              const nextColorImages = { ...(prev.colorImages || {}) };
                              if (nextList.length > 0) nextColorImages[key] = nextList;
                              else delete nextColorImages[key];
                              return { ...prev, colorImages: nextColorImages };
                            });
                            return;
                          }

                          if (galleryPickerTarget.type === "size") {
                            setForm((prev: any) => ({
                              ...prev,
                              sizeImages: { ...(prev.sizeImages || {}), [key]: imgUrl },
                            }));
                          } else if (galleryPickerTarget.type === "space") {
                            const keySlug = slugifyText(key);
                            setForm((prev: any) => ({
                              ...prev,
                              spaceImages: {
                                ...(prev.spaceImages || {}),
                                [key]: imgUrl,
                                [keySlug]: imgUrl,
                              },
                              space_images: {
                                ...(prev.space_images || {}),
                                [key]: imgUrl,
                                [keySlug]: imgUrl,
                              },
                            }));
                          }
                          setGalleryPickerTarget(null);
                        }}
                        className={`relative aspect-square rounded-xl overflow-hidden border transition-all cursor-pointer group ${
                          selected
                            ? "border-[#c5a880] ring-2 ring-[#c5a880] shadow-md shadow-[#c5a880]/30 scale-[1.02]"
                            : "border-white/10 hover:border-[#c5a880] hover:scale-105"
                        }`}
                      >
                        <img
                          src={getAdminThumbnailUrl(imgUrl, 160)}
                          alt={`Gallery ${idx}`}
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
                            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                          }`}
                        >
                          <Check
                            className={`w-4 h-4 ${
                              selected ? "text-[#c5a880] stroke-[3]" : "text-white"
                            }`}
                          />
                        </div>
                        {selected && isPickerColorMode && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono font-bold text-[#c5a880] border border-[#c5a880]/40">
                            {orderIdx === 0 ? "★1" : `#${orderIdx + 1}`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = { ...galleryPickerTarget };
                  setGalleryPickerTarget(null);
                  setMediaTarget(target);
                }}
                className="inline-flex items-center space-x-2 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>+ Media Library</span>
              </button>
              <button
                type="button"
                onClick={() => setGalleryPickerTarget(null)}
                className={`px-5 py-2 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
                  isPickerColorMode
                    ? "bg-[#c5a880] hover:bg-[#b0936d] text-black shadow-md shadow-[#c5a880]/20"
                    : "bg-white/5 hover:bg-white/10 text-gray-300"
                }`}
              >
                {isPickerColorMode ? `Done (${pickedColorUrls.length} selected)` : "Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Image Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute -top-12 right-0 p-2 text-white hover:text-[#c5a880] transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="rounded-2xl overflow-hidden border border-white/15 max-h-[85vh] shadow-2xl bg-black">
              <img
                src={previewImage}
                alt="Product preview"
                className="max-h-[85vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Discard Unsaved Changes Confirmation */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0e1628] border border-white/10 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="font-serif text-lg font-bold text-white">Discard Unsaved Changes?</h3>
            </div>
            <p className="text-xs text-gray-300 leading-relaxed">
              You have made changes to this product that have not been saved. Unsaved changes will be lost. Continue?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-lg"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
