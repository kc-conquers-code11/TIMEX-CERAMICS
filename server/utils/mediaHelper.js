const fs = require("fs");
const path = require("path");

const isServerless = Boolean(
  process.env.NETLIFY ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.VERCEL ||
  process.env.LAMBDA_TASK_ROOT
);

const UPLOAD_ROOT_DIR = isServerless
  ? "/tmp/uploads"
  : path.resolve(__dirname, "../../public/uploads");

const UPLOAD_PRODUCTS_DIR = path.join(UPLOAD_ROOT_DIR, "products");
const UPLOAD_CATALOGUES_DIR = path.join(UPLOAD_ROOT_DIR, "catalogues");
const CATALOGUES_DIR = path.resolve(__dirname, "../../public/catalogues");
const PUBLIC_CATALOGUE_DIR = isServerless
  ? "/tmp/catalogue"
  : path.resolve(__dirname, "../../public/catalogue");
const THUMBNAILS_DIR = path.resolve(__dirname, "../../public/uploads/thumbnails");
const UPLOAD_DIR = UPLOAD_PRODUCTS_DIR;

// Ensure directories exist
try {
  [UPLOAD_ROOT_DIR, UPLOAD_PRODUCTS_DIR, UPLOAD_CATALOGUES_DIR, CATALOGUES_DIR, PUBLIC_CATALOGUE_DIR, THUMBNAILS_DIR].forEach((d) => {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  });
} catch (_) {}

function sanitizeBaseName(rawBase) {
  if (!rawBase) return "media";
  // Clean whitespace to hyphens, remove unsafe filesystem / URL characters
  let clean = rawBase
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_\-\.]/g, "")
    .replace(/-+/g, "-");
  clean = clean.replace(/^[.\-]+|[.\-]+$/g, "");
  return clean || "media";
}

function sanitizeCatalogueBaseName(rawBase) {
  if (!rawBase) return "catalogue";
  let clean = rawBase
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_\-\.]/g, "")
    .replace(/-+/g, "-")
    .replace(/^[.\-]+|[.\-]+$/g, "");
  return clean || "catalogue";
}

function formatCatalogueUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase() === "no catalogue" || trimmed.toLowerCase() === "none") return "";
  const fn = path.basename(trimmed).toLowerCase();
  if (fn && fn.endsWith(".pdf")) {
    return `/catalogue/${fn}`;
  }
  return trimmed;
}

/**
 * Generates a unique, clean filename preserving the original filename.
 * For catalogues/PDFs: enforces lowercase, hyphenated, URL-safe filenames.
 * If duplicate, safely increments: filename.pdf -> filename-1.pdf -> filename-2.pdf.
 */
function getUniqueFilename(originalName, destinationDir = UPLOAD_PRODUCTS_DIR, existingMediaList = [], activeBatchSet = new Set()) {
  const ext = (path.extname(originalName) || "").toLowerCase();
  const rawBase = path.basename(originalName, path.extname(originalName));
  const isPdf = ext === ".pdf";
  const cleanBase = isPdf ? sanitizeCatalogueBaseName(rawBase) : sanitizeBaseName(rawBase);

  // Pre-index existing media names for fast O(1) checks
  const existingMediaNames = new Set();
  if (Array.isArray(existingMediaList)) {
    for (const m of existingMediaList) {
      if (!m || m.is_trashed) continue;
      if (m.filename) existingMediaNames.add(m.filename.toLowerCase());
      if (m.url) {
        const uFn = m.url.split("/").pop();
        if (uFn) existingMediaNames.add(uFn.toLowerCase());
      }
    }
  }

  const dirsToCheck = isPdf
    ? [PUBLIC_CATALOGUE_DIR, CATALOGUES_DIR, UPLOAD_CATALOGUES_DIR]
    : Array.from(new Set([destinationDir, UPLOAD_PRODUCTS_DIR, UPLOAD_ROOT_DIR].filter(Boolean)));

  let candidate = `${cleanBase}${ext}`;

  const isTaken = (filename) => {
    const fnLower = filename.toLowerCase();

    // 1. Check in-memory batch set (for concurrent files in same upload request)
    if (activeBatchSet && activeBatchSet.has(fnLower)) {
      return true;
    }

    // 2. Check indexed media list records
    if (existingMediaNames.has(fnLower)) {
      return true;
    }

    // 3. Check disk in relevant directories
    for (const dir of dirsToCheck) {
      try {
        if (fs.existsSync(path.join(dir, filename))) {
          return true;
        }
      } catch (_) {}
    }

    return false;
  };

  if (!isTaken(candidate)) {
    if (activeBatchSet) activeBatchSet.add(candidate.toLowerCase());
    return candidate;
  }

  let counter = 1;
  while (isTaken(candidate)) {
    candidate = `${cleanBase}-${counter}${ext}`;
    counter++;
  }

  if (activeBatchSet) activeBatchSet.add(candidate.toLowerCase());
  return candidate;
}

function normalizeMediaUrl(url) {
  if (!url) return "";
  return url.toString().trim();
}

function parseJsonSafe(val, fallback) {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "object") return val;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/**
 * Loads an augmented store snapshot combining store.json and live MySQL tables
 * so media dependency checks never miss DB-only references.
 */
async function loadMediaUsageStoreSnapshot(baseStore = null) {
  const { getPool, isMysqlConnected, loadFallbackStore } = require("../config/db");
  const base = baseStore || loadFallbackStore();
  const snapshot = {
    ...base,
    products: Array.isArray(base.products) ? [...base.products] : [],
    blogs: Array.isArray(base.blogs) ? [...base.blogs] : [],
    seo_metadata: Array.isArray(base.seo_metadata) ? [...base.seo_metadata] : [],
    custom_categories: Array.isArray(base.custom_categories) ? [...base.custom_categories] : [],
    tiles_by_space: Array.isArray(base.tiles_by_space) ? [...base.tiles_by_space] : [],
    custom_collections: Array.isArray(base.custom_collections) ? [...base.custom_collections] : [],
    videos: Array.isArray(base.videos) ? [...base.videos] : [],
    pages: Array.isArray(base.pages) ? [...base.pages] : [],
    blog_categories: Array.isArray(base.blog_categories) ? [...base.blog_categories] : [],
  };

  if (!isMysqlConnected()) {
    return snapshot;
  }

  try {
    const pool = getPool();

    try {
      const [prodRows] = await pool.query(
        "SELECT id, slug, name, images_json, color_images_json, size_images_json, space_images_json, combination_images_json, combination_product_mappings_json, catalogue_url, product_pdf, catalogue_media_id, video_url, is_trashed FROM products"
      );
      if (Array.isArray(prodRows) && prodRows.length > 0) {
        const prodMap = new Map(snapshot.products.map((p) => [String(p.id || p.slug), p]));
        for (const r of prodRows) {
          const key = String(r.id || r.slug);
          const prev = prodMap.get(key) || {};
          prodMap.set(key, {
            ...prev,
            id: r.id || prev.id,
            slug: r.slug || prev.slug,
            name: r.name || prev.name,
            images: parseJsonSafe(r.images_json, prev.images || []),
            colorImages: parseJsonSafe(r.color_images_json, prev.colorImages || {}),
            sizeImages: parseJsonSafe(r.size_images_json, prev.sizeImages || {}),
            spaceImages: parseJsonSafe(r.space_images_json, prev.spaceImages || {}),
            combinationImages: parseJsonSafe(r.combination_images_json, prev.combinationImages || {}),
            combinationProductMappings: parseJsonSafe(r.combination_product_mappings_json, prev.combinationProductMappings || []),
            catalogueUrl: r.catalogue_url || prev.catalogueUrl || prev.catalogue,
            productPdf: r.product_pdf || prev.productPdf,
            catalogueMediaId: r.catalogue_media_id || prev.catalogueMediaId,
            videoUrl: r.video_url || prev.videoUrl,
            is_trashed: r.is_trashed !== undefined ? Boolean(r.is_trashed) : Boolean(prev.is_trashed),
          });
        }
        snapshot.products = Array.from(prodMap.values());
      }
    } catch (_) {}

    try {
      const [blogRows] = await pool.query(
        "SELECT id, slug, title, cover_image, author_avatar, content_json, is_trashed FROM blogs"
      );
      if (Array.isArray(blogRows) && blogRows.length > 0) {
        const blogMap = new Map(snapshot.blogs.map((b) => [String(b.id || b.slug), b]));
        for (const r of blogRows) {
          const key = String(r.id || r.slug);
          const prev = blogMap.get(key) || {};
          blogMap.set(key, {
            ...prev,
            id: r.id || prev.id,
            slug: r.slug || prev.slug,
            title: r.title || prev.title,
            coverImage: r.cover_image || prev.coverImage,
            author: { ...(prev.author || {}), avatar: r.author_avatar || prev.author?.avatar },
            content: parseJsonSafe(r.content_json, prev.content),
            is_trashed: r.is_trashed !== undefined ? Boolean(r.is_trashed) : Boolean(prev.is_trashed),
          });
        }
        snapshot.blogs = Array.from(blogMap.values());
      }
    } catch (_) {}

    try {
      const [catRows] = await pool.query("SELECT id, slug, name, banner, og_image, twitter_image, media_id FROM categories");
      if (Array.isArray(catRows) && catRows.length > 0) {
        const catMap = new Map(snapshot.custom_categories.map((c) => [String(c.id || c.slug), c]));
        for (const r of catRows) {
          const key = String(r.id || r.slug);
          const prev = catMap.get(key) || {};
          catMap.set(key, { ...prev, ...r, ogImage: r.og_image || prev.ogImage, twitterImage: r.twitter_image || prev.twitterImage, mediaId: r.media_id || prev.mediaId });
        }
        snapshot.custom_categories = Array.from(catMap.values());
      }
    } catch (_) {}

    try {
      const [spaceRows] = await pool.query("SELECT id, slug, name, image, og_image, media_id, is_trashed FROM spaces");
      if (Array.isArray(spaceRows) && spaceRows.length > 0) {
        const spMap = new Map(snapshot.tiles_by_space.map((s) => [String(s.id || s.slug), s]));
        for (const r of spaceRows) {
          const key = String(r.id || r.slug);
          const prev = spMap.get(key) || {};
          spMap.set(key, { ...prev, ...r, ogImage: r.og_image || prev.ogImage, mediaId: r.media_id || prev.mediaId });
        }
        snapshot.tiles_by_space = Array.from(spMap.values());
      }
    } catch (_) {}

    try {
      const [colRows] = await pool.query("SELECT id, slug, name, image FROM collections");
      if (Array.isArray(colRows) && colRows.length > 0) {
        const colMap = new Map(snapshot.custom_collections.map((c) => [String(c.id || c.slug), c]));
        for (const r of colRows) {
          const key = String(r.id || r.slug);
          colMap.set(key, { ...(colMap.get(key) || {}), ...r });
        }
        snapshot.custom_collections = Array.from(colMap.values());
      }
    } catch (_) {}

    try {
      const [vidRows] = await pool.query("SELECT id, platform, url, thumbnail, hq_thumbnail, is_trashed FROM videos");
      if (Array.isArray(vidRows) && vidRows.length > 0) {
        const vidMap = new Map(snapshot.videos.map((v) => [String(v.id), v]));
        for (const r of vidRows) {
          const prev = vidMap.get(String(r.id)) || {};
          vidMap.set(String(r.id), {
            ...prev,
            ...r,
            hqThumbnail: r.hq_thumbnail || prev.hqThumbnail,
            is_trashed: r.is_trashed !== undefined ? Boolean(r.is_trashed) : Boolean(prev.is_trashed),
          });
        }
        snapshot.videos = Array.from(vidMap.values());
      }
    } catch (_) {}

    try {
      const [pageRows] = await pool.query("SELECT id, title, slug, path, content_json, is_trashed FROM pages");
      if (Array.isArray(pageRows) && pageRows.length > 0) {
        const pageMap = new Map(snapshot.pages.map((p) => [String(p.id || p.slug), p]));
        for (const r of pageRows) {
          const key = String(r.id || r.slug);
          const prev = pageMap.get(key) || {};
          pageMap.set(key, {
            ...prev,
            ...r,
            content: parseJsonSafe(r.content_json, prev.content || prev.content_json),
            is_trashed: r.is_trashed !== undefined ? Boolean(r.is_trashed) : Boolean(prev.is_trashed),
          });
        }
        snapshot.pages = Array.from(pageMap.values());
      }
    } catch (_) {}

    try {
      const [seoRows] = await pool.query("SELECT id, title, page_path, og_image, twitter_image, schema_data FROM seo_metadata");
      if (Array.isArray(seoRows) && seoRows.length > 0) {
        const seoMap = new Map(snapshot.seo_metadata.map((s) => [String(s.page_path || s.id), s]));
        for (const r of seoRows) {
          const key = String(r.page_path || r.id);
          seoMap.set(key, { ...(seoMap.get(key) || {}), ...r });
        }
        snapshot.seo_metadata = Array.from(seoMap.values());
      }
    } catch (_) {}
  } catch (_) {}

  return snapshot;
}

function collectNestedMediaUrls(val, out = []) {
  if (!val) return out;
  if (typeof val === "string") {
    if (val.trim()) out.push(val.trim());
    return out;
  }
  if (Array.isArray(val)) {
    for (const item of val) collectNestedMediaUrls(item, out);
    return out;
  }
  if (typeof val === "object") {
    for (const v of Object.values(val)) collectNestedMediaUrls(v, out);
  }
  return out;
}

/**
 * Calculates all places where a media URL, filename, or media ID is referenced
 */
function calculateMediaUsage(urlOrFilename, store, mediaId = null) {
  if ((!urlOrFilename && !mediaId) || !store) return { count: 0, activeCount: 0, usedBy: [] };

  const target = normalizeMediaUrl(urlOrFilename || "").toLowerCase();
  const filename = target ? path.basename(target.split("?")[0]) : "";
  const targetMediaId = mediaId ? String(mediaId).trim().toLowerCase() : "";
  const usedBy = [];
  const pushRef = (ref) => {
    if (!usedBy.some((u) => u.type === ref.type && String(u.id) === String(ref.id))) {
      usedBy.push(ref);
    }
  };

  const matchesUrl = (img) => {
    if (!img || typeof img !== "string") return false;
    const norm = normalizeMediaUrl(img).split("?")[0].toLowerCase();
    if (!norm) return false;
    const normBase = path.basename(norm);
    return (target && norm === target.split("?")[0]) || (filename && normBase === filename);
  };

  const matchesAnyInObjOrArray = (val) => {
    const urls = collectNestedMediaUrls(val, []);
    return urls.some(matchesUrl);
  };

  const matchesBlobText = (val) => {
    if (!val) return false;
    const text = (typeof val === "string" ? val : JSON.stringify(val)).toLowerCase();
    if (target && text.includes(target.split("?")[0])) return true;
    return Boolean(filename && filename.length > 3 && text.includes(filename));
  };

  // 1. Check Products
  if (Array.isArray(store.products)) {
    for (const p of store.products) {
      let isUsed = false;
      if (Array.isArray(p.images) && p.images.some(matchesUrl)) isUsed = true;
      if (!isUsed && matchesAnyInObjOrArray(p.colorImages || p.color_images_json)) isUsed = true;
      if (!isUsed && matchesAnyInObjOrArray(p.sizeImages || p.size_images_json)) isUsed = true;
      if (!isUsed && matchesAnyInObjOrArray(p.spaceImages || p.space_images || p.space_images_json)) isUsed = true;
      if (!isUsed && matchesAnyInObjOrArray(p.combinationImages || p.combination_images_json)) isUsed = true;
      if (!isUsed && matchesAnyInObjOrArray(p.combinationProductMappings || p.combination_product_mappings_json)) isUsed = true;
      if (!isUsed && (matchesUrl(p.catalogueUrl || p.catalogue_url || p.catalogue) || matchesUrl(p.productPdf || p.product_pdf) || matchesUrl(p.videoUrl || p.video_url))) {
        isUsed = true;
      }
      if (!isUsed && targetMediaId && String(p.catalogueMediaId || p.catalogue_media_id || "").toLowerCase() === targetMediaId) {
        isUsed = true;
      }
      if (isUsed) {
        pushRef({
          type: "Product",
          id: p.id,
          name: p.name || p.title || "Product",
          slug: p.slug,
          is_trashed: Boolean(p.is_trashed),
        });
      }
    }
  }

  // 2. Check Blogs
  if (Array.isArray(store.blogs)) {
    for (const b of store.blogs) {
      let isUsed = false;
      if (matchesUrl(b.coverImage || b.cover_image)) isUsed = true;
      if (!isUsed && (matchesUrl(b.author?.avatar) || matchesUrl(b.author_avatar))) isUsed = true;
      if (!isUsed && matchesBlobText(b.content || b.content_json)) isUsed = true;
      if (isUsed) {
        pushRef({
          type: "Blog",
          id: b.id,
          name: b.title || "Blog Post",
          slug: b.slug,
          is_trashed: Boolean(b.is_trashed),
        });
      }
    }
  }

  // 3. Check Categories & Collection SEO
  const allCategories = [...(Array.isArray(store.custom_categories) ? store.custom_categories : [])];
  for (const c of allCategories) {
    if (
      matchesUrl(c.banner) ||
      matchesUrl(c.ogImage || c.og_image) ||
      matchesUrl(c.twitterImage || c.twitter_image) ||
      (targetMediaId && String(c.mediaId || c.media_id || "").toLowerCase() === targetMediaId)
    ) {
      pushRef({
        type: "Category",
        id: c.id || c.slug,
        name: c.name || c.slug || "Category",
        slug: c.slug,
        is_trashed: false,
      });
    }
  }
  if (store.collection_seo && typeof store.collection_seo === "object") {
    for (const [slug, val] of Object.entries(store.collection_seo)) {
      if (val && typeof val === "object" && matchesUrl(val.banner)) {
        pushRef({
          type: "Collection",
          id: slug,
          name: `${slug} Collection Banner`,
          slug,
          is_trashed: false,
        });
      }
    }
  }
  if (Array.isArray(store.custom_collections)) {
    for (const c of store.custom_collections) {
      if (matchesUrl(c.image)) {
        pushRef({
          type: "Collection",
          id: c.id || c.slug,
          name: c.name || c.slug || "Collection",
          slug: c.slug,
          is_trashed: false,
        });
      }
    }
  }

  // 4. Check Spaces
  if (Array.isArray(store.tiles_by_space)) {
    for (const s of store.tiles_by_space) {
      if (
        matchesUrl(s.image) ||
        matchesUrl(s.ogImage || s.og_image) ||
        (targetMediaId && String(s.mediaId || s.media_id || "").toLowerCase() === targetMediaId)
      ) {
        pushRef({
          type: "Space",
          id: s.id || s.slug,
          name: s.name || s.slug || "Space",
          slug: s.slug,
          is_trashed: Boolean(s.is_trashed),
        });
      }
    }
  }

  // 5. Check Blog Categories
  if (Array.isArray(store.blog_categories)) {
    for (const bc of store.blog_categories) {
      if (matchesUrl(bc.image) || (targetMediaId && String(bc.mediaId || "").toLowerCase() === targetMediaId)) {
        pushRef({
          type: "Blog Category",
          id: bc.id || bc.slug,
          name: bc.name || "Blog Category",
          slug: bc.slug,
          is_trashed: false,
        });
      }
    }
  }

  // 6. Check Videos
  if (Array.isArray(store.videos)) {
    for (const v of store.videos) {
      if (matchesUrl(v.thumbnail) || matchesUrl(v.hqThumbnail || v.hq_thumbnail)) {
        pushRef({
          type: "Video",
          id: v.id,
          name: `Video #${v.order || v.id} (${v.platform || "Video"})`,
          slug: v.id,
          is_trashed: Boolean(v.is_trashed),
        });
      }
    }
  }

  // 7. Check Pages
  if (Array.isArray(store.pages)) {
    for (const p of store.pages) {
      if (matchesBlobText(p.content || p.content_json)) {
        pushRef({
          type: "Page",
          id: p.id || p.slug,
          name: p.title || p.path || "Page",
          slug: p.path || p.slug,
          is_trashed: Boolean(p.is_trashed),
        });
      }
    }
  }

  // 8. Check SEO Metadata & Settings
  if (Array.isArray(store.seo_metadata)) {
    for (const s of store.seo_metadata) {
      if (matchesUrl(s.og_image) || matchesUrl(s.twitter_image) || matchesBlobText(s.schema_data)) {
        pushRef({
          type: "Page SEO",
          id: s.id || s.page_path,
          name: s.title || s.page_path || "Page SEO",
          slug: s.page_path,
          is_trashed: false,
        });
      }
    }
  }
  if (store.seo_settings && typeof store.seo_settings === "object") {
    if (matchesUrl(store.seo_settings.default_og_image) || matchesUrl(store.seo_settings.organization_data?.logo)) {
      pushRef({
        type: "SEO Settings",
        id: "global-seo-settings",
        name: "Global SEO Settings",
        slug: "/admin/seo",
        is_trashed: false,
      });
    }
  }

  const activeCount = usedBy.filter((u) => !u.is_trashed).length;

  return {
    count: usedBy.length,
    activeCount,
    usedBy,
  };
}

/**
 * Fast O(N) Media Usage Index Builder.
 * Precomputes references across all products, blogs, categories, spaces, videos, pages, and SEO records in a single pass.
 */
function buildMediaUsageIndex(store) {
  const usageMap = new Map();

  if (!store) return usageMap;

  const registerUsage = (rawUrlOrId, item, isMediaId = false) => {
    if (!rawUrlOrId || typeof rawUrlOrId !== "string") return;
    const keys = [];
    if (isMediaId) {
      keys.push(`id:${rawUrlOrId.trim().toLowerCase()}`);
    } else {
      const target = normalizeMediaUrl(rawUrlOrId).split("?")[0].toLowerCase();
      if (!target) return;
      const filename = path.basename(target);
      keys.push(target);
      if (filename) keys.push(filename);
    }

    for (const k of keys) {
      if (!k) continue;
      let record = usageMap.get(k);
      if (!record) {
        record = { count: 0, activeCount: 0, usedBy: [] };
        usageMap.set(k, record);
      }
      if (!record.usedBy.some((u) => u.type === item.type && String(u.id) === String(item.id))) {
        record.usedBy.push(item);
        record.count++;
        if (!item.is_trashed) record.activeCount++;
      }
    }
  };

  // 1. Products
  if (Array.isArray(store.products)) {
    for (const p of store.products) {
      const pItem = {
        type: "Product",
        id: p.id,
        name: p.name || p.title || "Product",
        slug: p.slug,
        is_trashed: Boolean(p.is_trashed),
      };
      for (const u of collectNestedMediaUrls([
        p.images,
        p.colorImages || p.color_images_json,
        p.sizeImages || p.size_images_json,
        p.spaceImages || p.space_images || p.space_images_json,
        p.combinationImages || p.combination_images_json,
        p.combinationProductMappings || p.combination_product_mappings_json,
        p.catalogueUrl || p.catalogue_url || p.catalogue,
        p.productPdf || p.product_pdf,
        p.videoUrl || p.video_url,
      ])) {
        registerUsage(u, pItem);
      }
      const catMediaId = p.catalogueMediaId || p.catalogue_media_id;
      if (catMediaId) registerUsage(String(catMediaId), pItem, true);
    }
  }

  // 2. Blogs
  if (Array.isArray(store.blogs)) {
    for (const b of store.blogs) {
      const bItem = {
        type: "Blog",
        id: b.id,
        name: b.title || "Blog Post",
        slug: b.slug,
        is_trashed: Boolean(b.is_trashed),
      };
      if (b.coverImage || b.cover_image) registerUsage(b.coverImage || b.cover_image, bItem);
      if (b.author?.avatar || b.author_avatar) registerUsage(b.author?.avatar || b.author_avatar, bItem);
    }
  }

  // 3. Categories & Collections
  if (Array.isArray(store.custom_categories)) {
    for (const c of store.custom_categories) {
      const cItem = {
        type: "Category",
        id: c.id || c.slug,
        name: c.name || c.slug || "Category",
        slug: c.slug,
        is_trashed: false,
      };
      registerUsage(c.banner, cItem);
      registerUsage(c.ogImage || c.og_image, cItem);
      registerUsage(c.twitterImage || c.twitter_image, cItem);
      if (c.mediaId || c.media_id) registerUsage(String(c.mediaId || c.media_id), cItem, true);
    }
  }
  if (store.collection_seo && typeof store.collection_seo === "object") {
    for (const [slug, val] of Object.entries(store.collection_seo)) {
      if (val && typeof val === "object" && val.banner) {
        registerUsage(val.banner, {
          type: "Collection",
          id: slug,
          name: `${slug} Collection Banner`,
          slug,
          is_trashed: false,
        });
      }
    }
  }
  if (Array.isArray(store.custom_collections)) {
    for (const c of store.custom_collections) {
      registerUsage(c.image, {
        type: "Collection",
        id: c.id || c.slug,
        name: c.name || c.slug || "Collection",
        slug: c.slug,
        is_trashed: false,
      });
    }
  }

  // 4. Spaces
  if (Array.isArray(store.tiles_by_space)) {
    for (const s of store.tiles_by_space) {
      const sItem = {
        type: "Space",
        id: s.id || s.slug,
        name: s.name || s.slug || "Space",
        slug: s.slug,
        is_trashed: Boolean(s.is_trashed),
      };
      registerUsage(s.image, sItem);
      registerUsage(s.ogImage || s.og_image, sItem);
      if (s.mediaId || s.media_id) registerUsage(String(s.mediaId || s.media_id), sItem, true);
    }
  }

  // 5. Blog Categories
  if (Array.isArray(store.blog_categories)) {
    for (const bc of store.blog_categories) {
      const bcItem = {
        type: "Blog Category",
        id: bc.id || bc.slug,
        name: bc.name || "Blog Category",
        slug: bc.slug,
        is_trashed: false,
      };
      registerUsage(bc.image, bcItem);
      if (bc.mediaId) registerUsage(String(bc.mediaId), bcItem, true);
    }
  }

  // 6. Videos
  if (Array.isArray(store.videos)) {
    for (const v of store.videos) {
      const vItem = {
        type: "Video",
        id: v.id,
        name: `Video #${v.order || v.id}`,
        slug: v.id,
        is_trashed: Boolean(v.is_trashed),
      };
      registerUsage(v.thumbnail, vItem);
      registerUsage(v.hqThumbnail || v.hq_thumbnail, vItem);
    }
  }

  // 7. SEO Metadata & Settings
  if (Array.isArray(store.seo_metadata)) {
    for (const s of store.seo_metadata) {
      const sItem = {
        type: "Page SEO",
        id: s.id || s.page_path,
        name: s.title || s.page_path || "Page SEO",
        slug: s.page_path,
        is_trashed: false,
      };
      if (s.og_image) registerUsage(s.og_image, sItem);
      if (s.twitter_image) registerUsage(s.twitter_image, sItem);
    }
  }
  if (store.seo_settings && typeof store.seo_settings === "object") {
    const gItem = {
      type: "SEO Settings",
      id: "global-seo-settings",
      name: "Global SEO Settings",
      slug: "/admin/seo",
      is_trashed: false,
    };
    registerUsage(store.seo_settings.default_og_image, gItem);
    registerUsage(store.seo_settings.organization_data?.logo, gItem);
  }

  return usageMap;
}

function getUsageFromIndex(urlOrFilename, usageMap, mediaId = null) {
  if ((!urlOrFilename && !mediaId) || !usageMap) return { count: 0, activeCount: 0, usedBy: [] };
  const target = normalizeMediaUrl(urlOrFilename || "").split("?")[0].toLowerCase();
  const filename = target ? path.basename(target) : "";
  const idKey = mediaId ? `id:${String(mediaId).trim().toLowerCase()}` : "";

  const hits = [
    target ? usageMap.get(target) : null,
    filename ? usageMap.get(filename) : null,
    idKey ? usageMap.get(idKey) : null,
  ].filter(Boolean);

  if (hits.length === 0) return { count: 0, activeCount: 0, usedBy: [] };
  if (hits.length === 1) return hits[0];

  const merged = [];
  for (const h of hits) {
    for (const u of h.usedBy || []) {
      if (!merged.some((m) => m.type === u.type && String(m.id) === String(u.id))) {
        merged.push(u);
      }
    }
  }
  return {
    count: merged.length,
    activeCount: merged.filter((u) => !u.is_trashed).length,
    usedBy: merged,
  };
}

/**
 * Seed initial media from disk and current references if store.media is missing/empty
 */
function seedInitialMedia(store) {
  if (!store) return [];
  if (Array.isArray(store.media) && store.media.length > 0) {
    return store.media;
  }

  const mediaList = [];
  const registeredUrls = new Set();

  function addMediaEntry({ filename, originalName, url, fileType = "image", mimeType = "image/jpeg", size = 102400, dimensions = "1200 x 800" }) {
    const cleanUrl = normalizeMediaUrl(url);
    if (!cleanUrl || registeredUrls.has(cleanUrl)) return;
    registeredUrls.add(cleanUrl);

    const id = `media-${Date.now()}-${Math.round(Math.random() * 1e5)}`;
    mediaList.push({
      id,
      filename: filename || path.basename(cleanUrl),
      originalName: originalName || path.basename(cleanUrl),
      url: cleanUrl,
      mimeType,
      fileType,
      size,
      dimensions,
      uploadedAt: new Date().toISOString(),
      uploadedBy: "System Seed",
      is_trashed: false,
      deleted_at: null,
      deleted_by: null,
      altText: originalName || filename || "Timex Ceramic Surface",
      caption: "",
    });
  }

  // 1. Read existing uploads directory on disk
  try {
    // Check root uploads directory
    if (fs.existsSync(UPLOAD_ROOT_DIR)) {
      const files = fs.readdirSync(UPLOAD_ROOT_DIR);
      for (const file of files) {
        const fullPath = path.join(UPLOAD_ROOT_DIR, file);
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          const ext = path.extname(file).toLowerCase();
          let mime = "image/jpeg";
          if (ext === ".png") mime = "image/png";
          else if (ext === ".webp") mime = "image/webp";
          else if (ext === ".svg") mime = "image/svg+xml";

          addMediaEntry({
            filename: file,
            originalName: file,
            url: `/uploads/${file}`,
            mimeType: mime,
            fileType: ext === ".svg" ? "svg" : "image",
            size: stat.size,
            dimensions: "1200 x 800",
          });
        }
      }
    }
    // Also check products/ subdirectory for legacy files
    if (fs.existsSync(UPLOAD_PRODUCTS_DIR)) {
      const files = fs.readdirSync(UPLOAD_PRODUCTS_DIR);
      for (const file of files) {
        const fullPath = path.join(UPLOAD_PRODUCTS_DIR, file);
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          const ext = path.extname(file).toLowerCase();
          let mime = "image/jpeg";
          if (ext === ".png") mime = "image/png";
          else if (ext === ".webp") mime = "image/webp";
          else if (ext === ".svg") mime = "image/svg+xml";

          addMediaEntry({
            filename: file,
            originalName: file,
            url: `/uploads/products/${file}`,
            mimeType: mime,
            fileType: ext === ".svg" ? "svg" : "image",
            size: stat.size,
            dimensions: "1200 x 800",
          });
        }
      }
    }
  } catch (err) {
    console.warn("[Media Helper] Error scanning upload dir:", err.message);
  }

  // 2. Scan products in store
  if (Array.isArray(store.products)) {
    for (const p of store.products) {
      if (Array.isArray(p.images)) {
        p.images.forEach((img, idx) => {
          if (img) {
            addMediaEntry({
              filename: `${p.slug || "product"}-${idx + 1}.jpg`,
              originalName: `${p.name || "Product"} View ${idx + 1}`,
              url: img,
              mimeType: "image/jpeg",
              fileType: "image",
              size: 256000,
              dimensions: p.size ? `${p.size} Tile Spec` : "1200 x 800",
            });
          }
        });
      }
      if (p.colorImages && typeof p.colorImages === "object") {
        Object.entries(p.colorImages).forEach(([color, img]) => {
          const imgs = Array.isArray(img) ? img : (img ? [img] : []);
          imgs.forEach((singleImg, imgIdx) => {
            if (singleImg) {
              addMediaEntry({
                filename: `${p.slug || "product"}-${color.toLowerCase()}${imgs.length > 1 ? `-${imgIdx + 1}` : ""}.jpg`,
                originalName: `${p.name || "Product"} (${color}${imgs.length > 1 ? ` #${imgIdx + 1}` : ""})`,
                url: singleImg,
                mimeType: "image/jpeg",
                fileType: "image",
                size: 210000,
                dimensions: "1200 x 800",
              });
            }
          });
        });
      }
    }
  }

  // 3. Scan blogs in store
  if (Array.isArray(store.blogs)) {
    for (const b of store.blogs) {
      if (b.coverImage) {
        addMediaEntry({
          filename: `${b.slug || "blog"}-cover.jpg`,
          originalName: `${b.title || "Blog"} Editorial Cover`,
          url: b.coverImage,
          mimeType: "image/jpeg",
          fileType: "image",
          size: 384000,
          dimensions: "1920 x 1080",
        });
      }
      if (b.author && b.author.avatar) {
        addMediaEntry({
          filename: `author-${(b.author.name || "user").toLowerCase().replace(/\s+/g, "-")}.jpg`,
          originalName: `${b.author.name || "Author"} Avatar`,
          url: b.author.avatar,
          mimeType: "image/jpeg",
          fileType: "image",
          size: 64000,
          dimensions: "300 x 300",
        });
      }
    }
  }

  // 4. Scan collection banners from public/images/collections
  const collDir = path.resolve(__dirname, "../../public/images/collections");
  try {
    if (fs.existsSync(collDir)) {
      const collFiles = fs.readdirSync(collDir);
      for (const f of collFiles) {
        const ext = path.extname(f).toLowerCase();
        const stat = fs.statSync(path.join(collDir, f));
        if (stat.isFile()) {
          addMediaEntry({
            filename: f,
            originalName: `Collection: ${path.basename(f, ext)}`,
            url: `/images/collections/${f}`,
            mimeType: ext === ".svg" ? "image/svg+xml" : "image/png",
            fileType: ext === ".svg" ? "svg" : "image",
            size: stat.size,
            dimensions: "800 x 800",
          });
        }
      }
    }
  } catch (e) {}

  store.media = mediaList;
  return mediaList;
}

/**
 * Safely delete physical file on disk ONLY if not used by any active item or other media record
 */
function safeDeleteMediaFile(mediaItem, store) {
  if (!mediaItem || !mediaItem.url) {
    return { deleted: false, reason: "No media URL specified." };
  }

  const usage = calculateMediaUsage(mediaItem.url, store, mediaItem.id);
  if (usage.activeCount > 0) {
    const activeNames = usage.usedBy.filter((u) => !u.is_trashed).map((u) => `${u.name} (${u.type})`).join(", ");
    return {
      deleted: false,
      reason: `Media file is actively used by: ${activeNames}. Physical file was preserved.`,
    };
  }

  const targetNorm = normalizeMediaUrl(mediaItem.url).split("?")[0].toLowerCase();
  const targetBase = path.basename(targetNorm);
  const sharedByOtherMedia = (Array.isArray(store?.media) ? store.media : []).some(
    (m) =>
      m &&
      m.id !== mediaItem.id &&
      m.url &&
      (normalizeMediaUrl(m.url).split("?")[0].toLowerCase() === targetNorm ||
        (targetBase && path.basename(normalizeMediaUrl(m.url).split("?")[0].toLowerCase()) === targetBase))
  );
  if (sharedByOtherMedia) {
    return {
      deleted: false,
      reason: "Another media entry references the same file path; physical file was preserved.",
    };
  }

  // If URL points to local /uploads/ directory
  if (mediaItem.url.startsWith("/uploads/")) {
    const relPath = mediaItem.url.replace(/^\/uploads\//, "").split("?")[0];
    const baseFilename = path.basename(relPath);
    const candidatePaths = Array.from(
      new Set([
        path.resolve(__dirname, "../../public/uploads", relPath),
        path.join(UPLOAD_ROOT_DIR, baseFilename),
        path.join(UPLOAD_PRODUCTS_DIR, baseFilename),
      ])
    );
    try {
      let removed = false;
      for (const p of candidatePaths) {
        if (fs.existsSync(p)) {
          fs.unlinkSync(p);
          removed = true;
        }
      }
      if (removed) {
        return { deleted: true, path: candidatePaths[0] };
      }
    } catch (err) {
      console.warn("[Media Helper] Unlink error:", err.message);
      return { deleted: false, reason: err.message };
    }
  }

  // If URL points to local /catalogue/, /catalogues/, or /uploads/catalogues/ directory
  if (mediaItem.url.startsWith("/catalogue/") || mediaItem.url.startsWith("/catalogues/")) {
    const baseFilename = path.basename(mediaItem.url.split("?")[0]);
    const candidatePaths = Array.from(
      new Set([
        path.join(PUBLIC_CATALOGUE_DIR, baseFilename),
        path.join(CATALOGUES_DIR, baseFilename),
        path.join(UPLOAD_CATALOGUES_DIR, baseFilename),
      ])
    );
    try {
      let removed = false;
      for (const p of candidatePaths) {
        if (fs.existsSync(p)) {
          fs.unlinkSync(p);
          removed = true;
        }
      }
      if (removed) {
        return { deleted: true, path: candidatePaths[0] };
      }
    } catch (err) {
      console.warn("[Media Helper] Unlink error:", err.message);
      return { deleted: false, reason: err.message };
    }
  }

  return { deleted: true, reason: "External or static asset record removed." };
}

/**
 * Calculate total storage size and media counts
 */
function getMediaStatistics(store) {
  const media = Array.isArray(store?.media) ? store.media : [];
  const activeMedia = media.filter((m) => !m.is_trashed);
  const trashedMedia = media.filter((m) => Boolean(m.is_trashed));

  const totalSize = activeMedia.reduce((acc, m) => acc + (m.size || 0), 0);
  const totalImages = activeMedia.filter((m) => m.fileType === "image").length;
  const totalSvgs = activeMedia.filter((m) => m.fileType === "svg").length;
  const totalVideos = activeMedia.filter((m) => m.fileType === "video").length;
  const totalDocuments = activeMedia.filter((m) => m.fileType === "document").length;

  const oneDayAgo = Date.now() - 86400000;
  const recentlyUploadedCount = activeMedia.filter((m) => new Date(m.uploadedAt).getTime() > oneDayAgo).length;

  return {
    totalMedia: activeMedia.length,
    totalImages,
    totalSvgs,
    totalVideos,
    totalDocuments,
    totalSize,
    trashedCount: trashedMedia.length,
    recentlyUploadedCount,
  };
}

module.exports = {
  loadMediaUsageStoreSnapshot,
  calculateMediaUsage,
  buildMediaUsageIndex,
  getUsageFromIndex,
  seedInitialMedia,
  safeDeleteMediaFile,
  getMediaStatistics,
  UPLOAD_DIR,
  UPLOAD_ROOT_DIR,
  UPLOAD_PRODUCTS_DIR,
  UPLOAD_CATALOGUES_DIR,
  CATALOGUES_DIR,
  PUBLIC_CATALOGUE_DIR,
  THUMBNAILS_DIR,
  getUniqueFilename,
  sanitizeBaseName,
  sanitizeCatalogueBaseName,
  formatCatalogueUrl,
};
