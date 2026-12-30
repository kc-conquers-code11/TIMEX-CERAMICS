const defaultSpaces = require("../data/defaultSpaces.json");
const defaultColors = require("../data/defaultColors.json");
const { getPool, isMysqlConnected, saveFallbackStore } = require("../config/db");

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sizeToSlug(s) {
  let cleaned = String(s || "").toLowerCase().trim();
  if (cleaned.includes("format")) {
    return cleaned.replace(/\s+tiles$/, "").replace(/\s+/g, "-") + "-size-tiles";
  }
  cleaned = cleaned.replace(/\s*x\s*/gi, "x");
  cleaned = cleaned.replace(/mm/gi, "");
  return `${cleaned}mm-size-tiles`;
}

function normalizePath(p) {
  if (!p) return "/";
  let cleaned = String(p).trim();
  if (!cleaned.startsWith("/")) cleaned = "/" + cleaned;
  if (cleaned.length > 1) cleaned = cleaned.replace(/\/+$/, "");
  return cleaned.toLowerCase();
}

const TAXONOMY_SECTIONS = [
  {
    key: "tiles-from",
    label: "Tiles From",
    filterKey: "origin",
    groupId: "tiles-from",
    eyebrow: "ORIGIN ARCHIVE",
    slugSuffix: "-tiles",
  },
  {
    key: "material",
    label: "Material",
    filterKey: "material",
    groupId: "material",
    eyebrow: "MATERIAL ENGINEERING",
    slugSuffix: "-tiles",
  },
  {
    key: "finish",
    label: "Finish",
    filterKey: "finish",
    groupId: "finish",
    eyebrow: "SURFACE FINISH",
    slugSuffix: "-finish-tiles",
  },
  {
    key: "shape",
    label: "Shape",
    filterKey: "shape",
    groupId: "shape",
    eyebrow: "GEOMETRIC ARCHITECTURE",
    slugSuffix: "-shape-tiles",
  },
  {
    key: "size",
    label: "Size",
    filterKey: "size",
    groupId: "size",
    eyebrow: "FORMAT DIMENSIONS",
    slugSuffix: "-size-tiles",
  },
  {
    key: "uses",
    label: "Uses",
    filterKey: "application",
    groupId: "application",
    eyebrow: "APPLICATION & USAGE",
    slugSuffix: "-tiles",
  },
  {
    key: "space",
    label: "Space",
    filterKey: "space",
    groupId: "space",
    eyebrow: "SPATIAL DESIGN",
    slugSuffix: "-tiles",
  },
  {
    key: "color",
    label: "Color",
    filterKey: "color",
    groupId: "color",
    eyebrow: "CHROMATIC PALETTE",
    slugSuffix: "-color-tiles",
  },
];

const TAXONOMY_SECTION_MAP = Object.fromEntries(TAXONOMY_SECTIONS.map((s) => [s.key, s]));

const TILES_FROM_SEED = [
  { name: "Imported Tiles", slug: "imported-tiles", filterValue: "Imported Tiles" },
  { name: "Italian Tiles", slug: "italian-tiles", filterValue: "Italian Tiles" },
  { name: "Spanish Tiles", slug: "spanish-tiles", filterValue: "Spanish Tiles" },
  { name: "European Tiles", slug: "european-tiles", filterValue: "European Tiles" },
];

const MATERIAL_SEED = [
  { name: "Ceramic Tiles", slug: "ceramic-tiles", filterValue: "Ceramic Tiles" },
  { name: "Porcelain Tiles", slug: "porcelain-tiles", filterValue: "Porcelain Tiles" },
  { name: "Designer Tiles", slug: "designer-tiles", filterValue: "Designer Tiles" },
  { name: "Anti Skid Tiles", slug: "anti-skid-tiles", filterValue: "Anti Skid Tiles" },
];

const FINISH_SEED = [
  { name: "Matt", slug: "matt-finish-tiles", filterValue: "Matt" },
  { name: "Glossy", slug: "glossy-finish-tiles", filterValue: "Glossy" },
  { name: "Rustic", slug: "rustic-finish-tiles", filterValue: "Rustic" },
  { name: "Textured", slug: "textured-finish-tiles", filterValue: "Textured" },
  { name: "3D", slug: "3d-finish-tiles", filterValue: "3D" },
  { name: "Metallic", slug: "metallic-finish-tiles", filterValue: "Metallic" },
  { name: "Hand-Made", slug: "hand-made-finish-tiles", filterValue: "Hand-Made" },
  { name: "Modern", slug: "modern-finish-tiles", filterValue: "Modern" },
  { name: "Contemporary", slug: "contemporary-finish-tiles", filterValue: "Contemporary" },
  { name: "Vintage", slug: "vintage-finish-tiles", filterValue: "Vintage" },
];

const SHAPE_SEED = [
  { name: "Rectangle", slug: "rectangle-shape-tiles", filterValue: "Rectangle" },
  { name: "Square", slug: "square-shape-tiles", filterValue: "Square" },
  { name: "Hexagon", slug: "hexagon-shape-tiles", filterValue: "Hexagon" },
  { name: "Octagon", slug: "octagon-shape-tiles", filterValue: "Octagon" },
  { name: "Brick", slug: "brick-shape-tiles", filterValue: "Brick" },
  { name: "Modular", slug: "modular-shape-tiles", filterValue: "Modular" },
  { name: "Diamond", slug: "diamond-shape-tiles", filterValue: "Diamond" },
  { name: "Fishscal", slug: "fishscal-shape-tiles", filterValue: "Fishscal" },
  { name: "Kite", slug: "kite-shape-tiles", filterValue: "Kite" },
  { name: "Petal", slug: "petal-shape-tiles", filterValue: "Petal" },
  { name: "Chevron", slug: "chevron-shape-tiles", filterValue: "Chevron" },
  { name: "Geometric", slug: "geometric-shape-tiles", filterValue: "Geometric" },
  { name: "Gesigner", slug: "gesigner-shape-tiles", filterValue: "Gesigner" },
  { name: "Decorative", slug: "decorative-shape-tiles", filterValue: "Decorative" },
  { name: "Picket", slug: "picket-shape-tiles", filterValue: "Picket" },
];

const RAW_SIZE_NAMES = [
  "Small Format Tiles",
  "Medium Format Tiles",
  "Large Format Tiles",
  "600mm X 1200mm",
  "150mm X 150mm",
  "150mm x 300mm",
  "198mm x 228mm",
  "200mm x 200mm",
  "200mm X 400mm",
  "210mm x 630mm",
  "125mm X 250mm",
  "250mm x 250mm",
  "250mm x 500mm",
  "285mm x 330mm",
  "300mm x 600mm",
  "300mm x 900mm",
  "333mm X 333mm",
  "400mm x 1200mm",
  "500mm x 500mm",
  "600mm x 1200mm",
  "200mm x 600mm",
  "300mm X 600mm",
  "600mm X 600mm",
  "60mm x 246mm",
  "65mm X 200mm",
  "442mm x 664mm",
  "75mm X 300mm",
  "300mm X 900mm",
  "110mm x 110mm",
  "1200mm X 1200mm",
  "150mm X 450mm",
  "161mm X 300mm",
  "165mm x 165mm",
  "232mm x 267mm",
  "240mm x 740mm",
  "320mm x 272mm",
  "276mm X 302mm",
  "280mm X 300mm",
  "284mm X 296mm",
  "295mm X 298mm",
  "300mm X 303mm",
  "292mm x 302mm",
  "301mm x 303mm",
  "305mm X 305mm",
  "249mm x 312mm",
  "330mm X 330mm",
  "350mm x 350mm",
  "300mm x 382mm",
  "400mm X 400mm",
  "400mm x 600mm",
  "400mm X 620mm",
  "440mm X 660mm",
  "48mm x 450mm",
  "50mm x 150mm",
  "50mm X 400mm",
  "50mmX500mm",
  "55mm x 220mm",
  "580mm x 580mm",
  "60mm X 240mm",
  "620mm X 1200mm",
  "62mm X 125mm",
  "62mm x 250mm",
  "65mm X 265mm",
  "800mm X 1800mm",
  "80mm x 200mm",
  "325mm x 330mm",
  "52mm x 160mm",
  "60mm x 260mm",
  "100mm x 100mm",
  "50mm x 300mm",
  "150mm x 900mm",
];

const USES_SEED = [
  { name: "Wall", slug: "wall-tiles", filterValue: "Wall" },
  { name: "Floor", slug: "floor-tiles", filterValue: "Floor" },
  { name: "Wall & Floor", slug: "wall-floor-tiles", filterValue: "Wall & Floor" },
  { name: "Exterior", slug: "exterior-tiles", filterValue: "Exterior" },
];

const SPACE_FALLBACK_SEED = [
  { name: "Bathroom Tiles", slug: "bathroom-tiles", filterValue: "Bathroom Tiles" },
  { name: "Kitchen Tiles", slug: "kitchen-tiles", filterValue: "Kitchen Tiles" },
  { name: "Living & Dining Room Tiles", slug: "living-dining-room-tiles", filterValue: "Living & Dining Room Tiles" },
  { name: "Bedroom Tiles", slug: "bedroom-tiles", filterValue: "Bedroom Tiles" },
  { name: "Balcony & Terrace Tiles", slug: "balcony-terrace-tiles", filterValue: "Balcony & Terrace Tiles" },
  { name: "Elevation & Exterior Tiles", slug: "elevation-exterior-tiles", filterValue: "Elevation & Exterior Tiles" },
  { name: "Hotel & Hospitality Tiles", slug: "hotel-hospitality-tiles", filterValue: "Hotel & Hospitality Tiles" },
  { name: "Café & Restaurant Tiles", slug: "cafe-restaurant-tiles", filterValue: "Café & Restaurant Tiles" },
  { name: "Commercial & Office Tiles", slug: "commercial-office-tiles", filterValue: "Commercial & Office Tiles" },
  { name: "Spa & Wellness Tiles", slug: "spa-wellness-tiles", filterValue: "Spa & Wellness Tiles" },
  { name: "Swimming Pool Tiles", slug: "swimming-pool-tiles", filterValue: "Swimming Pool Tiles" },
  { name: "Outdoor & Landscape Tiles", slug: "outdoor-landscape-tiles", filterValue: "Outdoor & Landscape Tiles" },
];

const COLOR_FALLBACK_SEED = [
  "Beige", "Black", "Blue", "Brown", "Colourful", "Copper", "Cotto", "Dark Wenge",
  "Gold", "Green", "Grey", "Pink", "Red", "Silver", "White", "Yellow",
].map((name) => {
  const s = slugify(name);
  return { name, slug: `${s}-color-tiles`, colorSlug: s, filterValue: name };
});

function parseContentJsonSafe(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function loadDeletedTaxonomyMap(store) {
  const map = {};
  const fromStore =
    store && store.deleted_taxonomy_pages && typeof store.deleted_taxonomy_pages === "object"
      ? store.deleted_taxonomy_pages
      : {};
  for (const [k, arr] of Object.entries(fromStore)) {
    map[k] = Array.isArray(arr) ? [...arr] : [];
  }

  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query(
        "SELECT setting_value FROM site_settings WHERE setting_key = 'taxonomy_deleted_pages' LIMIT 1"
      );
      if (Array.isArray(rows) && rows[0]?.setting_value) {
        const parsed = parseContentJsonSafe(rows[0].setting_value);
        for (const [k, arr] of Object.entries(parsed)) {
          if (Array.isArray(arr)) {
            map[k] = Array.from(new Set([...(map[k] || []), ...arr]));
          }
        }
      }
    } catch (_) {}
  }

  return map;
}

async function saveDeletedTaxonomyMap(store, deletedMap) {
  store.deleted_taxonomy_pages = deletedMap;
  saveFallbackStore(store);

  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      await pool.query(
        `INSERT INTO site_settings (setting_key, setting_value)
         VALUES ('taxonomy_deleted_pages', ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()`,
        [JSON.stringify(deletedMap)]
      );
    } catch (_) {}
  }
}

async function loadMysqlPagesByTemplate(sectionKey) {
  if (!isMysqlConnected()) return [];
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      "SELECT * FROM pages WHERE template = ?",
      [`taxonomy:${sectionKey}`]
    );
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

async function loadMysqlSeoMap() {
  const seoMap = new Map();
  if (!isMysqlConnected()) return seoMap;
  try {
    const pool = getPool();
    const [rows] = await pool.query("SELECT * FROM seo_metadata");
    for (const r of rows || []) {
      if (r.page_path) {
        seoMap.set(normalizePath(r.page_path), r);
      }
    }
  } catch (_) {}
  return seoMap;
}

function buildDefaultDescription(sectionKey, name) {
  switch (sectionKey) {
    case "tiles-from":
      return `Explore authentic architectural ${name} from Timex Ceramic. Imported precision and curated European surface engineering.`;
    case "material":
      return `Discover high-performance ${name} engineered with zero-porosity composition, acoustic warmth, and architectural longevity.`;
    case "finish":
      return `Browse luxury tiles in our signature ${name} surface finish for walls, floors, and architectural spaces.`;
    case "shape":
      return `Explore precision-cut ${name} geometric tiles designed to elevate contemporary interiors and statement walls.`;
    case "size":
      return `Shop precision calibrated ${name} ceramic and porcelain tiles tailored for seamless architectural installations.`;
    case "uses":
      return `Browse architectural tiles specially rated for ${name} installations across residential and commercial environments.`;
    case "space":
      return `Curated ${name} designed for luxury interiors, wet areas, and high-traffic architectural environments.`;
    case "color":
      return `Explore Timex Ceramic's curated ${name} color tile collection engineered with Italian ceramic craftsmanship.`;
    default:
      return `Explore ${name} tiles and surfaces by Timex Ceramic.`;
  }
}

function buildBaseSeedForSection(sectionKey, store) {
  switch (sectionKey) {
    case "tiles-from":
      return TILES_FROM_SEED.map((x) => ({
        ...x,
        page_path: `/${x.slug}`,
        title: x.name,
        isDefault: true,
      }));
    case "material":
      return MATERIAL_SEED.map((x) => ({
        ...x,
        page_path: `/${x.slug}`,
        title: x.name,
        isDefault: true,
      }));
    case "finish":
      return FINISH_SEED.map((x) => ({
        ...x,
        page_path: `/${x.slug}`,
        title: `${x.name} Finish Tiles`,
        isDefault: true,
      }));
    case "shape": {
      const seen = new Set();
      const out = [];
      for (const x of SHAPE_SEED) {
        seen.add(x.slug.toLowerCase());
        out.push({
          ...x,
          page_path: `/${x.slug}`,
          title: `${x.name} Shape Tiles`,
          isDefault: true,
        });
      }
      const customShapes = Array.isArray(store.custom_shapes) ? store.custom_shapes : [];
      for (const s of customShapes) {
        const name = typeof s === "string" ? s : s?.name;
        if (!name) continue;
        const slug = `${slugify(name)}-shape-tiles`;
        if (seen.has(slug)) continue;
        seen.add(slug);
        out.push({
          name,
          slug,
          page_path: `/${slug}`,
          title: `${name} Shape Tiles`,
          filterValue: name,
          isDefault: false,
        });
      }
      return out;
    }
    case "size": {
      const seen = new Set();
      const out = [];
      const addSize = (name, isDefault) => {
        const slug = sizeToSlug(name);
        if (seen.has(slug.toLowerCase())) return;
        seen.add(slug.toLowerCase());
        out.push({
          name,
          slug,
          page_path: `/${slug}`,
          title: `${name} Size Tiles`,
          filterValue: name,
          isDefault,
        });
      };
      RAW_SIZE_NAMES.forEach((n) => addSize(n, true));
      const customSizes = Array.isArray(store.custom_tiles_by_size) ? store.custom_tiles_by_size : [];
      customSizes.forEach((s) => {
        const name = typeof s === "string" ? s : s?.name;
        if (name) addSize(name, false);
      });
      return out;
    }
    case "uses":
      return USES_SEED.map((x) => ({
        ...x,
        page_path: `/${x.slug}`,
        title: `${x.name} Tiles`,
        isDefault: true,
      }));
    case "space": {
      const deletedSpaces = new Set(
        Array.isArray(store.deleted_spaces) ? store.deleted_spaces.map((s) => String(s).toLowerCase()) : []
      );
      const rawList =
        Array.isArray(store.tiles_by_space) && store.tiles_by_space.length > 0
          ? store.tiles_by_space
          : (Array.isArray(defaultSpaces) && defaultSpaces.length > 0 ? defaultSpaces : SPACE_FALLBACK_SEED);
      return rawList
        .filter((sp) => sp && sp.slug && !deletedSpaces.has(String(sp.slug).toLowerCase()))
        .map((sp) => ({
          name: sp.name,
          slug: sp.slug,
          page_path: `/${sp.slug}`,
          title: sp.pageTitle || sp.page_title || sp.name,
          page_description: sp.description || "",
          filterValue: sp.name,
          seo_title: sp.seoTitle || sp.seo_title || "",
          meta_description: sp.metaDescription || sp.meta_description || "",
          focus_keyword: sp.focusKeyword || sp.focus_keyword || "",
          canonical_url: sp.canonicalUrl || sp.canonical_url || "",
          robots_index: sp.robotsIndex !== undefined ? sp.robotsIndex : true,
          robots_follow: sp.robotsFollow !== undefined ? sp.robotsFollow : true,
          og_title: sp.ogTitle || sp.og_title || "",
          og_description: sp.ogDescription || sp.og_description || "",
          og_image: sp.ogImage || sp.og_image || sp.image || "",
          schema_type: sp.schemaType || sp.schema_type || "CollectionPage",
          schema_data: sp.schemaData || sp.schema_data || "",
          status: sp.status || "published",
          isDefault: true,
        }));
    }
    case "color": {
      const seen = new Set();
      const out = [];
      const storeColors =
        Array.isArray(store.colors) && store.colors.length > 0
          ? store.colors
          : (Array.isArray(defaultColors) && defaultColors.length > 0 ? defaultColors : COLOR_FALLBACK_SEED);
      for (const c of storeColors) {
        if (!c || !c.name) continue;
        const rawSlug = slugify(c.slug || c.name);
        const pageSlug = rawSlug.endsWith("-color-tiles") ? rawSlug : rawSlug.endsWith("-color") ? `${rawSlug}-tiles` : `${rawSlug}-color-tiles`;
        if (seen.has(pageSlug)) continue;
        seen.add(pageSlug);
        out.push({
          name: c.name,
          slug: pageSlug,
          colorSlug: rawSlug.replace(/-color-tiles$/, "").replace(/-color$/, ""),
          page_path: `/${pageSlug}`,
          title: `${c.name} Color Tiles`,
          filterValue: c.name,
          hexCode: c.hexCode || c.hex || "",
          isDefault: true,
        });
      }
      for (const c of COLOR_FALLBACK_SEED) {
        if (!seen.has(c.slug)) {
          seen.add(c.slug);
          out.push({
            ...c,
            page_path: `/${c.slug}`,
            title: `${c.name} Color Tiles`,
            isDefault: true,
          });
        }
      }
      return out;
    }
    default:
      return [];
  }
}

async function getSectionItems(sectionKey, store, calculateItemSeoScore) {
  const sectionDef = TAXONOMY_SECTION_MAP[sectionKey];
  if (!sectionDef) return [];

  const deletedMap = await loadDeletedTaxonomyMap(store);
  const deletedSet = new Set(
    (deletedMap[sectionKey] || []).map((v) => String(v).toLowerCase().trim())
  );

  const seoList = Array.isArray(store.seo_metadata) ? store.seo_metadata : [];
  const storeSeoMap = new Map();
  for (const s of seoList) {
    if (s && s.page_path) storeSeoMap.set(normalizePath(s.page_path), s);
  }
  const mysqlSeoMap = await loadMysqlSeoMap();

  const itemMap = new Map();

  const isSectionDeleted = (slugLower, pathLower) => {
    if (deletedSet.has(slugLower) || deletedSet.has(pathLower)) return true;
    if (sectionKey === "color") {
      const base = slugLower.replace(/-color(?:-tiles)?$/, "");
      return (
        deletedSet.has(base) ||
        deletedSet.has(`${base}-color`) ||
        deletedSet.has(`${base}-color-tiles`) ||
        deletedSet.has(`/${base}-color`) ||
        deletedSet.has(`/${base}-color-tiles`) ||
        deletedSet.has(`/color/${base}`)
      );
    }
    return false;
  };

  // 1. Seed base items ONLY for this section
  const baseItems = buildBaseSeedForSection(sectionKey, store);
  for (const base of baseItems) {
    const slugLower = String(base.slug).toLowerCase();
    const pathLower = normalizePath(base.page_path);
    if (isSectionDeleted(slugLower, pathLower)) continue;
    itemMap.set(slugLower, {
      ...base,
      sectionKey,
      id: `tax-${sectionKey}-${slugLower}`,
      status: base.status || "published",
      eyebrow: base.eyebrow || sectionDef.eyebrow,
      page_description: base.page_description || buildDefaultDescription(sectionKey, base.name),
      body_content: base.body_content || "",
    });
  }

  // 1b. For color section, also merge active colors directly from MySQL `colors` table
  const activeMysqlColorSlugs = new Set();
  if (sectionKey === "color" && isMysqlConnected()) {
    try {
      const pool = getPool();
      const [dbColors] = await pool.query(
        "SELECT id, name, slug, hex, is_active FROM colors WHERE is_active = TRUE ORDER BY display_order ASC, name ASC"
      );
      for (const c of dbColors || []) {
        if (!c || !c.name) continue;
        const baseColorSlug = slugify(c.slug || c.name).replace(/-color(?:-tiles)?$/, "");
        if (!baseColorSlug) continue;
        const canonicalSlug = `${baseColorSlug}-color-tiles`;
        activeMysqlColorSlugs.add(canonicalSlug);
        const existing = itemMap.get(canonicalSlug) || {};
        itemMap.set(canonicalSlug, {
          ...existing,
          id: existing.id || `tax-color-${canonicalSlug}`,
          sectionKey: "color",
          name: String(c.name).trim(),
          title: existing.title || `${String(c.name).trim()} Color Tiles`,
          slug: canonicalSlug,
          colorSlug: baseColorSlug,
          page_path: `/${canonicalSlug}`,
          filterKey: "color",
          filterValue: String(c.name).trim(),
          hexCode: c.hex || existing.hexCode || "",
          status: existing.status || "published",
          eyebrow: existing.eyebrow || sectionDef.eyebrow,
          page_description: existing.page_description || buildDefaultDescription("color", c.name),
          body_content: existing.body_content || "",
          isDefault: true,
        });
      }
    } catch (e) {
      console.warn("[TaxonomySections] MySQL colors merge warning:", e.message);
    }
  }

  // 2. Overlay MySQL pages + store.pages belonging STRICTLY to template = taxonomy:<sectionKey>
  const templateTag = `taxonomy:${sectionKey}`;
  const mysqlPages = await loadMysqlPagesByTemplate(sectionKey);
  const storePages = Array.isArray(store.pages)
    ? store.pages.filter((p) => p && p.template === templateTag)
    : [];

  const combinedPages = [];
  const pageByKey = new Map();
  for (const p of storePages) {
    pageByKey.set(String(p.slug || p.path || p.id).toLowerCase(), p);
  }
  for (const mp of mysqlPages) {
    const normKey = String(mp.slug || mp.path || mp.id).toLowerCase();
    const prev = pageByKey.get(normKey) || {};
    pageByKey.set(normKey, {
      ...prev,
      ...mp,
      metaTitle: mp.meta_title || mp.metaTitle || prev.metaTitle,
      metaDescription: mp.meta_description || mp.metaDescription || prev.metaDescription,
      content_json: mp.content_json || prev.content_json,
      is_trashed: mp.is_trashed !== undefined ? Boolean(mp.is_trashed) : Boolean(prev.is_trashed),
      updatedAt: mp.updated_at || prev.updatedAt,
    });
  }
  for (const v of pageByKey.values()) combinedPages.push(v);

  for (const p of combinedPages) {
    const rawSlugLower = slugify(p.slug || (p.path || "").replace(/^\//, ""));
    const slugLower =
      sectionKey === "color"
        ? `${rawSlugLower.replace(/(?:-color(?:-tiles)?)+$/g, "")}-color-tiles`
        : rawSlugLower;
    const pathLower = normalizePath(p.path || `/${slugLower}`);
    const isActiveInMysqlColors = sectionKey === "color" && activeMysqlColorSlugs.has(slugLower);
    if (p.is_trashed || (!isActiveInMysqlColors && isSectionDeleted(slugLower, pathLower))) {
      itemMap.delete(slugLower);
      continue;
    }

    const extra = parseContentJsonSafe(p.content_json || p.contentJson);
    const prev = itemMap.get(slugLower) || {};
    const rawCandidateName = prev.name || extra.name || p.title || slugLower;
    const resolvedColorName =
      sectionKey === "color"
        ? String(rawCandidateName).replace(/\s+Color\s+Tiles$/i, "").trim()
        : (extra.name || prev.name || p.title || slugLower);
    itemMap.set(slugLower, {
      ...prev,
      id: p.id || prev.id || `tax-${sectionKey}-${slugLower}`,
      sectionKey,
      name: resolvedColorName,
      title: extra.title || p.title || prev.title || extra.name || slugLower,
      slug: sectionKey === "color" ? slugLower : (p.slug || slugLower),
      page_path: sectionKey === "color" ? `/${slugLower}` : (p.path || prev.page_path || `/${slugLower}`),
      eyebrow: extra.eyebrow || prev.eyebrow || sectionDef.eyebrow,
      page_description:
        extra.description !== undefined
          ? extra.description
          : (prev.page_description || p.metaDescription || buildDefaultDescription(sectionKey, extra.name || p.title || slugLower)),
      body_content: extra.bodyContent !== undefined ? extra.bodyContent : (prev.body_content || ""),
      filterKey: sectionDef.filterKey,
      filterValue: prev.filterValue || extra.filterValue || resolvedColorName,
      hexCode: extra.hexCode || prev.hexCode || "",
      status: String(p.status || prev.status || "published").toLowerCase() === "draft" ? "draft" : "published",
      seo_title: p.metaTitle || p.meta_title || prev.seo_title || "",
      meta_description: p.metaDescription || p.meta_description || prev.meta_description || "",
      og_image: extra.ogImage || prev.og_image || "",
      isDefault: prev.isDefault || false,
      updated_at: p.updatedAt || p.updated_at || prev.updated_at,
    });
  }

  // 3. Merge SEO metadata record per item and compute score
  const finalItems = [];
  for (const item of itemMap.values()) {
    const pathKey = normalizePath(item.page_path);
    const altColorKey =
      sectionKey === "color"
        ? normalizePath(`/color/${String(item.slug).replace(/-color(?:-tiles)?$/, "")}`)
        : "";
    const seoRec =
      mysqlSeoMap.get(pathKey) ||
      storeSeoMap.get(pathKey) ||
      (altColorKey ? mysqlSeoMap.get(altColorKey) || storeSeoMap.get(altColorKey) : null) ||
      null;

    const merged = {
      id: item.id,
      sectionKey,
      filterKey: sectionDef.filterKey,
      filterValue: item.filterValue || item.name,
      name: item.name,
      title: item.title || item.name,
      slug: item.slug,
      page_path: item.page_path,
      eyebrow: item.eyebrow || sectionDef.eyebrow,
      page_description: item.page_description || "",
      body_content: item.body_content || "",
      hexCode: item.hexCode || "",
      status: item.status || "published",
      isDefault: Boolean(item.isDefault),
      seo_title: (seoRec?.seo_title || seoRec?.meta_title || item.seo_title || `${item.title || item.name} | Timex Ceramic`).trim(),
      meta_description: (seoRec?.meta_description || item.meta_description || item.page_description || "").trim(),
      focus_keyword: (seoRec?.focus_keyword || item.focus_keyword || `${String(item.name).toLowerCase()} tiles`).trim(),
      secondary_keywords: Array.isArray(seoRec?.secondary_keywords)
        ? seoRec.secondary_keywords
        : (seoRec?.secondary_keywords ? String(seoRec.secondary_keywords).split(",").map((s) => s.trim()).filter(Boolean) : []),
      canonical_url: (seoRec?.canonical_url || item.canonical_url || `https://www.timexceramic.com${item.page_path}`).trim(),
      robots_index: seoRec?.robots_index !== undefined ? Boolean(seoRec.robots_index) : (item.robots_index !== undefined ? Boolean(item.robots_index) : true),
      robots_follow: seoRec?.robots_follow !== undefined ? Boolean(seoRec.robots_follow) : (item.robots_follow !== undefined ? Boolean(item.robots_follow) : true),
      og_title: seoRec?.og_title || item.og_title || seoRec?.seo_title || `${item.title || item.name} | Timex Ceramic`,
      og_description: seoRec?.og_description || item.og_description || seoRec?.meta_description || item.page_description || "",
      og_image: seoRec?.og_image || item.og_image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_title: seoRec?.twitter_title || seoRec?.og_title || seoRec?.seo_title || item.title || item.name,
      twitter_description: seoRec?.twitter_description || seoRec?.meta_description || "",
      twitter_image: seoRec?.twitter_image || seoRec?.og_image || item.og_image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_card: seoRec?.twitter_card || "summary_large_image",
      schema_type: seoRec?.schema_type || item.schema_type || "CollectionPage",
      schema_data: seoRec?.schema_data || item.schema_data || "",
      updated_at: seoRec?.updated_at || item.updated_at || new Date().toISOString(),
    };

    if (typeof calculateItemSeoScore === "function") {
      const { score, breakdown } = calculateItemSeoScore(merged);
      merged.seo_score = score;
      merged.score_breakdown = breakdown;
    } else {
      merged.seo_score = seoRec?.seo_score || 75;
    }

    finalItems.push(merged);
  }

  return finalItems;
}

module.exports = {
  TAXONOMY_SECTIONS,
  TAXONOMY_SECTION_MAP,
  slugify,
  sizeToSlug,
  normalizePath,
  parseContentJsonSafe,
  loadDeletedTaxonomyMap,
  saveDeletedTaxonomyMap,
  getSectionItems,
};
