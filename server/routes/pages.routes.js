const express = require("express");
const router = express.Router();
const { getPool, isMysqlConnected, loadFallbackStore, saveFallbackStore } = require("../config/db");

const DEFAULT_PAGES = [
  { id: "page-home", title: "Home - Luxury Surfaces", slug: "home", path: "/", template: "Landing Page", status: "Published", metaTitle: "Timex Ceramic | International Premium Tiles", metaDescription: "Experience luxury surfaces with Timex Ceramic. Explore premium floor tiles, vitrified slabs, bathware, and interactive visualizers.", is_trashed: false },
  { id: "page-products", title: "World of Tiles", slug: "world-of-tiles", path: "/world-of-tiles", template: "World of Tiles Grid", status: "Published", metaTitle: "World of Tiles | Timex Ceramic", metaDescription: "Explore 500+ architectural tile surfaces across 20 curated categories.", is_trashed: false },
  { id: "page-collections", title: "Design Collections", slug: "collections", path: "/collections", template: "Collections Gallery", status: "Published", metaTitle: "Curated Design Collections | Timex Ceramic", metaDescription: "Explore our curated design collections inspired by Italian artistry.", is_trashed: false },
  { id: "page-about", title: "About Timex Ceramic", slug: "about", path: "/about", template: "Corporate Story", status: "Published", metaTitle: "About Us | Timex Ceramic Luxury Surfaces", metaDescription: "Over two decades of ceramic innovation, global exports, and architectural surface engineering.", is_trashed: false },
  { id: "page-contact", title: "Contact & Experience Centre", slug: "contact", path: "/contact", template: "Contact & Locator", status: "Published", metaTitle: "Contact Us & Mumbai Experience Centre | Timex Ceramic", metaDescription: "Connect with Timex Ceramic relationship managers or visit our Mumbai Experience Centre.", is_trashed: false },
  { id: "page-visualiser", title: "3D Room Visualizer", slug: "visualiser", path: "/visualiser", template: "Interactive Tool", status: "Published", metaTitle: "AI 3D Room Visualiser | Timex Ceramic", metaDescription: "Experience virtual reality tile placement inside 3D architectures.", is_trashed: false },
  { id: "page-calculator", title: "Tile Area Calculator", slug: "calculator", path: "/calculator", template: "Utility Calculator", status: "Published", metaTitle: "Tile Area & Box Requirement Calculator | Timex Ceramic", metaDescription: "Calculate boxes, wastage allowance, and adhesive requirements.", is_trashed: false },
  { id: "page-catalogue-maker", title: "PDF Catalogue Maker", slug: "catalogue-maker", path: "/catalogue-maker", template: "Export Tool", status: "Published", metaTitle: "Custom PDF Catalogue Maker | Timex Ceramic", metaDescription: "Curate tailored product specifications into branded client presentations.", is_trashed: false },
  { id: "page-architect-portal", title: "Architect Portal", slug: "architect-portal", path: "/architect-portal", template: "B2B Portal", status: "Published", metaTitle: "Architect & Specifier Portal | Timex Ceramic", metaDescription: "Technical specifications, CAD/BIM downloads, and commercial procurement for specifiers.", is_trashed: false },
  { id: "page-dealer-portal", title: "Dealer Portal", slug: "dealer-portal", path: "/dealer-portal", template: "B2B Portal", status: "Published", metaTitle: "Authorized Dealer & Stockist Portal | Timex Ceramic", metaDescription: "Distributor onboarding and dealer inventory resources.", is_trashed: false },
  { id: "page-downloads", title: "Technical Downloads", slug: "downloads", path: "/downloads", template: "Download Center", status: "Published", metaTitle: "Technical Downloads & Certifications | Timex Ceramic", metaDescription: "Download test reports, ISO certificates, and product brochures.", is_trashed: false },
  { id: "page-inspiration", title: "Inspiration Gallery", slug: "inspiration", path: "/inspiration", template: "Lookbook", status: "Published", metaTitle: "Inspiration Lookbook & Spaces | Timex Ceramic", metaDescription: "Architectural inspiration for living spaces, wet lounges, and luxury facades.", is_trashed: false },
  { id: "page-projects", title: "Architectural Projects", slug: "projects", path: "/projects", template: "Case Studies", status: "Published", metaTitle: "Architectural Projects & Installations | Timex Ceramic", metaDescription: "Case studies across luxury villas, corporate towers, and boutique hotels.", is_trashed: false },
  { id: "page-compare", title: "Product Comparison", slug: "compare", path: "/compare", template: "Compare Table", status: "Published", metaTitle: "Compare Surfaces & Slabs | Timex Ceramic", metaDescription: "Compare tile technical specifications side-by-side.", is_trashed: false },
  { id: "page-wishlist", title: "Project Wishlist", slug: "wishlist", path: "/wishlist", template: "Client Wishlist", status: "Published", metaTitle: "Saved Surfaces & Project Wishlist | Timex Ceramic", metaDescription: "Review saved finishes and generate enquiry proposals.", is_trashed: false },
];

function ensurePagesInitialized(store) {
  if (!Array.isArray(store.pages) || store.pages.length === 0) {
    store.pages = JSON.parse(JSON.stringify(DEFAULT_PAGES));
    saveFallbackStore(store);
  }
  return store.pages;
}

function normalizePageRow(r) {
  return {
    id: r.id,
    title: r.title || "",
    slug: r.slug || "",
    path: r.path || "/",
    template: r.template || "Standard",
    status: r.status || "Published",
    metaTitle: r.meta_title || r.metaTitle || "",
    metaDescription: r.meta_description || r.metaDescription || "",
    content_json: r.content_json || r.contentJson || null,
    is_trashed: r.is_trashed !== undefined ? Boolean(r.is_trashed) : false,
    updatedAt: r.updated_at || r.updatedAt || null,
  };
}

async function upsertPageMysql(pool, p) {
  const serializedContent =
    p.content_json === undefined || p.content_json === null
      ? null
      : typeof p.content_json === "string"
        ? p.content_json
        : JSON.stringify(p.content_json);
  await pool.query(
    `INSERT INTO pages (id, title, slug, path, template, status, meta_title, meta_description, content_json, is_trashed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       title = VALUES(title),
       slug = VALUES(slug),
       path = VALUES(path),
       template = VALUES(template),
       status = VALUES(status),
       meta_title = VALUES(meta_title),
       meta_description = VALUES(meta_description),
       content_json = VALUES(content_json),
       is_trashed = VALUES(is_trashed),
       updated_at = NOW()`,
    [
      p.id,
      p.title || "",
      p.slug || p.id,
      p.path || "/",
      p.template || "Standard",
      p.status || "Published",
      p.metaTitle || p.meta_title || "",
      p.metaDescription || p.meta_description || "",
      serializedContent,
      Boolean(p.is_trashed),
    ]
  );
}

// GET /api/v1/pages
router.get("/", async (req, res) => {
  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const includeTrashed = req.query.includeTrashed === "true";
    const activeOnly = req.query.activeOnly === "true";
    let pages = Array.isArray(store.pages) ? [...store.pages] : [];

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        const [rows] = await pool.query("SELECT * FROM pages ORDER BY id ASC");
        if (Array.isArray(rows) && rows.length > 0) {
          const map = new Map(pages.map((p) => [String(p.id), p]));
          for (const r of rows) {
            const norm = normalizePageRow(r);
            const prev = map.get(String(norm.id)) || {};
            map.set(String(norm.id), { ...prev, ...norm });
          }
          pages = Array.from(map.values());
        }
      } catch (_) {}
    }

    if (!includeTrashed) {
      pages = pages.filter((p) => !p.is_trashed);
    }

    if (activeOnly) {
      pages = pages.filter((p) => String(p.status || "Published").toLowerCase() !== "draft");
    }

    const search = (req.query.search || "").toLowerCase().trim();
    if (search) {
      pages = pages.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.slug.toLowerCase().includes(search) ||
          p.path.toLowerCase().includes(search)
      );
    }

    return res.json({ success: true, count: pages.length, pages });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/pages/bulk-status (Move selected pages to Draft or Published)
router.post("/bulk-status", async (req, res) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = Array.from(new Set(rawIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (ids.length === 0) {
    return res.status(400).json({ success: false, error: "At least one page ID is required." });
  }

  const nextStatus = String(req.body?.status || "Draft").toLowerCase() === "published" ? "Published" : "Draft";
  const idSet = new Set(ids.map((v) => v.toLowerCase()));

  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const updatedPages = [];
    const skippedProtected = [];

    for (const p of store.pages || []) {
      const match =
        (p.id && idSet.has(String(p.id).toLowerCase())) ||
        (p.slug && idSet.has(String(p.slug).toLowerCase()));
      if (!match) continue;
      if (nextStatus === "Draft" && p.path === "/") {
        skippedProtected.push(p.title || "/");
        continue;
      }
      p.status = nextStatus;
      p.updatedAt = new Date().toISOString();
      updatedPages.push(p);
    }

    saveFallbackStore(store);

    if (isMysqlConnected() && updatedPages.length > 0) {
      try {
        const pool = getPool();
        for (const p of updatedPages) {
          await upsertPageMysql(pool, p);
        }
      } catch (_) {}
    }

    if (updatedPages.length === 0 && skippedProtected.length > 0) {
      return res.status(400).json({
        success: false,
        error: "The Home page (/) cannot be moved to Draft.",
      });
    }

    return res.json({
      success: true,
      updatedCount: updatedPages.length,
      skippedProtected,
      status: nextStatus,
      message:
        skippedProtected.length > 0
          ? `${updatedPages.length} page(s) moved to ${nextStatus}. Home (/) stayed Published.`
          : `${updatedPages.length} page(s) moved to ${nextStatus}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/pages/bulk-delete (Soft-delete selected pages -> Recycle Bin, protecting '/')
router.post("/bulk-delete", async (req, res) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = Array.from(new Set(rawIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (ids.length === 0) {
    return res.status(400).json({ success: false, error: "At least one page ID is required." });
  }

  const deletedBy = req.body?.deletedBy || "admin";
  const deletedAt = new Date().toISOString();
  const idSet = new Set(ids.map((v) => v.toLowerCase()));

  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const trashedPages = [];
    const skippedProtected = [];

    for (const p of store.pages || []) {
      const match =
        (p.id && idSet.has(String(p.id).toLowerCase())) ||
        (p.slug && idSet.has(String(p.slug).toLowerCase()));
      if (!match || p.is_trashed) continue;
      if (p.path === "/") {
        skippedProtected.push(p.title || "/");
        continue;
      }
      p.is_trashed = true;
      p.deleted_at = deletedAt;
      p.deleted_by = deletedBy;
      trashedPages.push(p);
    }

    saveFallbackStore(store);

    if (isMysqlConnected() && trashedPages.length > 0) {
      try {
        const pool = getPool();
        for (const p of trashedPages) {
          await upsertPageMysql(pool, p);
        }
      } catch (_) {}
    }

    if (trashedPages.length === 0 && skippedProtected.length > 0) {
      return res.status(400).json({
        success: false,
        error: "The Home page (/) cannot be deleted.",
      });
    }

    return res.json({
      success: true,
      deletedCount: trashedPages.length,
      skippedProtected,
      message:
        skippedProtected.length > 0
          ? `${trashedPages.length} page(s) moved to Recycle Bin. Home (/) was preserved.`
          : `${trashedPages.length} page(s) moved to Recycle Bin.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/pages
router.post("/", async (req, res) => {
  const data = req.body;
  if (!data.title || !data.path) {
    return res.status(400).json({ success: false, error: "Page title and path are required." });
  }

  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const slug = data.slug || data.path.replace(/^\//, "").replace(/\//g, "-") || "custom-page";
    const newPage = {
      id: `page-${Date.now()}`,
      title: data.title.trim(),
      slug,
      path: data.path.startsWith("/") ? data.path : `/${data.path}`,
      template: data.template || "Standard Page",
      status: data.status || "Published",
      metaTitle: data.metaTitle || `${data.title} | Timex Ceramic`,
      metaDescription: data.metaDescription || "",
      content_json: data.content_json || data.contentJson || null,
      is_trashed: false,
      deleted_at: null,
      deleted_by: null,
      updatedAt: new Date().toISOString(),
    };

    store.pages = [newPage, ...(store.pages || [])];
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await upsertPageMysql(pool, newPage);
      } catch (_) {}
    }

    return res.status(201).json({ success: true, page: newPage });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/v1/pages/:id
router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const idx = (store.pages || []).findIndex((p) => p.id === id || p.slug === id);
    if (idx === -1) return res.status(404).json({ success: false, error: "Page not found." });

    const updated = {
      ...store.pages[idx],
      ...updates,
      id: store.pages[idx].id,
      updatedAt: new Date().toISOString(),
    };

    store.pages[idx] = updated;

    // Sync to store.seo_metadata
    if (!Array.isArray(store.seo_metadata)) {
      store.seo_metadata = [];
    }
    const pageTarget = updated.path || (updated.slug ? `/${updated.slug}` : "/");
    const seoIdx = store.seo_metadata.findIndex((s) => s.page_path === pageTarget);
    const seoRecord = {
      id: seoIdx >= 0 ? store.seo_metadata[seoIdx].id : `seo-page-${updated.id}`,
      page_path: pageTarget,
      content_type: "page",
      content_id: updated.id,
      title: updated.title || "",
      meta_title: updated.metaTitle || updated.meta_title || updated.title || "",
      seo_title: updated.metaTitle || updated.meta_title || updated.title || "",
      meta_description: updated.metaDescription || updated.meta_description || "",
      updated_at: new Date().toISOString(),
    };
    if (seoIdx >= 0) {
      store.seo_metadata[seoIdx] = { ...store.seo_metadata[seoIdx], ...seoRecord };
    } else {
      store.seo_metadata.push(seoRecord);
    }

    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await upsertPageMysql(pool, updated);
      } catch (_) {}
    }

    return res.json({ success: true, page: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/pages/:id (SOFT DELETE -> Recycle Bin)
router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const page = (store.pages || []).find((p) => p.id === id || p.slug === id);
    if (!page) return res.status(404).json({ success: false, error: "Page not found." });

    if (page.path === "/") {
      return res.status(400).json({ success: false, error: "The Home page (/) cannot be deleted." });
    }

    page.is_trashed = true;
    page.deleted_at = new Date().toISOString();
    page.deleted_by = req.body?.deletedBy || "admin";

    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await upsertPageMysql(pool, page);
      } catch (_) {}
    }

    return res.json({ success: true, message: `Page "${page.title}" moved to Recycle Bin.`, page });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/pages/:id/restore
router.post("/:id/restore", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const page = (store.pages || []).find((p) => p.id === id || p.slug === id);
    if (!page) return res.status(404).json({ success: false, error: "Page not found in Recycle Bin." });

    page.is_trashed = false;
    page.deleted_at = null;
    page.deleted_by = null;

    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query("UPDATE pages SET is_trashed = FALSE, updated_at = NOW() WHERE id = ? OR slug = ?", [page.id, page.slug]);
      } catch (_) {}
    }

    return res.json({ success: true, message: `Page "${page.title}" restored.`, page });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/pages/:id/permanent
router.delete("/:id/permanent", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    ensurePagesInitialized(store);

    const idx = (store.pages || []).findIndex((p) => p.id === id || p.slug === id);
    if (idx === -1) return res.status(404).json({ success: false, error: "Page not found." });

    const page = store.pages[idx];
    store.pages.splice(idx, 1);
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query("DELETE FROM pages WHERE id = ? OR slug = ?", [page.id, page.slug]);
      } catch (_) {}
    }

    return res.json({ success: true, message: `Page "${page.title}" permanently deleted.` });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
