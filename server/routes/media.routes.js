const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { getPool, isMysqlConnected, loadFallbackStore, saveFallbackStore } = require("../config/db");
const {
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
  formatCatalogueUrl,
} = require("../utils/mediaHelper");

// Ensure upload directories exist
try {
  [UPLOAD_ROOT_DIR, UPLOAD_PRODUCTS_DIR, UPLOAD_CATALOGUES_DIR, CATALOGUES_DIR, PUBLIC_CATALOGUE_DIR, THUMBNAILS_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
} catch (e) {
  console.warn("Could not create upload dirs:", e);
}

// Configure multer storage with original filename preservation & duplicate resolution
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const isDoc =
      file.mimetype === "application/pdf" ||
      file.originalname.toLowerCase().endsWith(".pdf");
    const dest = isDoc ? PUBLIC_CATALOGUE_DIR : UPLOAD_PRODUCTS_DIR;
    cb(null, dest);
  },
  filename: function (req, file, cb) {
    try {
      req._batchAssigned = req._batchAssigned || new Set();
      if (!req._cachedStore) {
        req._cachedStore = loadFallbackStore();
      }
      const existingMedia = Array.isArray(req._cachedStore?.media) ? req._cachedStore.media : [];
      const isDoc =
        file.mimetype === "application/pdf" ||
        file.originalname.toLowerCase().endsWith(".pdf");
      const dest = isDoc ? PUBLIC_CATALOGUE_DIR : UPLOAD_PRODUCTS_DIR;
      const uniqueFilename = getUniqueFilename(
        file.originalname,
        dest,
        existingMedia,
        req._batchAssigned
      );
      cb(null, uniqueFilename);
    } catch (err) {
      cb(err);
    }
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|webp|avif|gif|svg|pdf|mp4|webm/;
  const ext = path.extname(file.originalname).toLowerCase().slice(1);
  const mimetypeValid = allowed.test(file.mimetype) || file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/");

  if (mimetypeValid) {
    return cb(null, true);
  }
  cb(new Error("Allowed formats: JPG, PNG, WebP, AVIF, GIF, SVG, PDF, MP4, WebM."));
};

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter,
});

function detectFileType(mimeType, ext) {
  const m = (mimeType || "").toLowerCase();
  const e = (ext || "").toLowerCase();
  if (e === ".svg" || m.includes("svg")) return "svg";
  if (m.startsWith("video/") || e === ".mp4" || e === ".webm") return "video";
  if (e === ".pdf" || m.includes("pdf") || e === ".doc" || e === ".docx") return "document";
  return "image";
}

// GET /api/v1/media/stats
router.get("/stats", (req, res) => {
  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);
    const stats = getMediaStatistics(store);
    return res.json({ success: true, stats });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/media/thumbnail/:filename
router.get("/thumbnail/:filename", async (req, res) => {
  try {
    const rawFilename = req.params.filename || "";
    const filename = path.basename(decodeURIComponent(rawFilename));
    if (!filename) return res.status(400).send("Filename required");

    const width = Math.min(Math.max(parseInt(req.query.w) || 240, 32), 1600);
    const quality = Math.min(Math.max(parseInt(req.query.q) || 80, 20), 100);

    const ext = path.extname(filename).toLowerCase();
    // Non-raster images or documents
    if (ext === ".svg" || ext === ".pdf" || ext === ".mp4" || ext === ".webm") {
      const candidateDirs = [UPLOAD_PRODUCTS_DIR, UPLOAD_ROOT_DIR, PUBLIC_CATALOGUE_DIR];
      for (const dir of candidateDirs) {
        const p = path.join(dir, filename);
        if (fs.existsSync(p)) {
          return res.sendFile(p);
        }
      }
      return res.status(404).send("File not found");
    }

    // Locate source file
    let sourcePath = null;
    const searchDirs = [
      UPLOAD_PRODUCTS_DIR,
      UPLOAD_ROOT_DIR,
      path.resolve(__dirname, "../../public/images/collections"),
      path.resolve(__dirname, "../../public/images"),
    ];

    for (const dir of searchDirs) {
      const candidate = path.join(dir, filename);
      if (fs.existsSync(candidate)) {
        sourcePath = candidate;
        break;
      }
    }

    if (!sourcePath) {
      return res.status(404).send("Source image not found");
    }

    const thumbBase = path.basename(filename, ext);
    const thumbFilename = `thumb_${thumbBase}_w${width}q${quality}.webp`;
    const thumbPath = path.join(THUMBNAILS_DIR, thumbFilename);

    res.setHeader("Cache-Control", "public, max-age=2592000, immutable");

    if (fs.existsSync(thumbPath)) {
      return res.sendFile(thumbPath);
    }

    const sharp = require("sharp");
    await sharp(sourcePath)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality })
      .toFile(thumbPath);

    return res.sendFile(thumbPath);
  } catch (err) {
    // Graceful fallback to original image
    try {
      const rawFilename = req.params.filename || "";
      const filename = path.basename(decodeURIComponent(rawFilename));
      for (const dir of [UPLOAD_PRODUCTS_DIR, UPLOAD_ROOT_DIR]) {
        const p = path.join(dir, filename);
        if (fs.existsSync(p)) return res.sendFile(p);
      }
    } catch (_) {}
    return res.status(500).send("Thumbnail processing error");
  }
});

let _cachedUsageIndex = null;
let _lastUsageIndexBuild = 0;

function invalidateMediaUsageCache() {
  _cachedUsageIndex = null;
  _lastUsageIndexBuild = 0;
}

async function getCachedUsageIndex(store) {
  const now = Date.now();
  if (_cachedUsageIndex && now - _lastUsageIndexBuild < 15000) {
    return _cachedUsageIndex;
  }
  const snapshot = await loadMediaUsageStoreSnapshot(store);
  _cachedUsageIndex = buildMediaUsageIndex(snapshot);
  _lastUsageIndexBuild = now;
  return _cachedUsageIndex;
}

// GET /api/v1/media
router.get("/", async (req, res) => {
  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);

    let mediaList = Array.isArray(store.media) ? [...store.media] : [];

    // Merge live MySQL media rows if available
    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        const [rows] = await pool.query("SELECT * FROM media ORDER BY created_at DESC");
        if (Array.isArray(rows) && rows.length > 0) {
          const map = new Map(mediaList.map((m) => [String(m.id), m]));
          for (const r of rows) {
            const existing = map.get(String(r.id)) || {};
            map.set(String(r.id), {
              ...existing,
              id: r.id,
              filename: r.filename || existing.filename,
              originalName: r.original_name || existing.originalName || r.filename,
              url: r.url || existing.url,
              mimeType: r.mime_type || existing.mimeType || "application/octet-stream",
              fileType: r.file_type || existing.fileType || "image",
              size: Number(r.size ?? existing.size ?? 0),
              dimensions: r.dimensions || existing.dimensions || "",
              uploadedBy: r.uploaded_by || existing.uploadedBy || "admin",
              altText: r.alt_text ?? existing.altText ?? "",
              caption: r.caption ?? existing.caption ?? "",
              is_trashed: r.is_trashed !== undefined ? Boolean(r.is_trashed) : Boolean(existing.is_trashed),
              deleted_at: r.deleted_at || existing.deleted_at || null,
              deleted_by: r.deleted_by || existing.deleted_by || null,
              uploadedAt: r.created_at || existing.uploadedAt || new Date().toISOString(),
            });
          }
          mediaList = Array.from(map.values());
        }
      } catch (_) {}
    }
    const includeTrashed = req.query.includeTrashed === "true";
    // Accept both `fileType` and `type` (the admin UI sends `type`)
    const fileType = req.query.fileType || req.query.type || "all";
    const search = (req.query.search || "").toLowerCase().trim();
    const rawSort = req.query.sort || "newest";
    // Map legacy short sort names used by the admin UI
    const sortAliases = { name: "name_asc", size: "size_desc" };
    const sort = sortAliases[rawSort] || rawSort;

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = req.query.limit !== undefined ? Math.max(0, parseInt(req.query.limit)) : 0;

    // Filter trashed
    if (!includeTrashed) {
      mediaList = mediaList.filter((m) => !m.is_trashed);
    }

    // Filter file type
    if (fileType !== "all") {
      mediaList = mediaList.filter((m) => m.fileType === fileType);
    }

    // Filter search
    if (search) {
      mediaList = mediaList.filter(
        (m) =>
          (m.filename && m.filename.toLowerCase().includes(search)) ||
          (m.originalName && m.originalName.toLowerCase().includes(search)) ||
          (m.altText && m.altText.toLowerCase().includes(search))
      );
    }

    // Sort
    mediaList.sort((a, b) => {
      if (sort === "oldest") {
        return new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
      }
      if (sort === "name_asc") {
        return (a.originalName || "").localeCompare(b.originalName || "");
      }
      if (sort === "name_desc") {
        return (b.originalName || "").localeCompare(a.originalName || "");
      }
      if (sort === "size_desc") {
        return (b.size || 0) - (a.size || 0);
      }
      if (sort === "size_asc") {
        return (a.size || 0) - (b.size || 0);
      }
      // default: newest
      return new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
    });

    const total = mediaList.length;
    const totalPages = limit > 0 ? Math.ceil(total / limit) || 1 : 1;

    // Slice for pagination if limit > 0
    const pagedSlice = limit > 0 ? mediaList.slice((page - 1) * limit, page * limit) : mediaList;

    // Precompute usage index in a single pass across products, blogs, categories, spaces, videos, pages, and SEO
    const usageIndex = await getCachedUsageIndex(store);

    // Fast O(1) enrichment for each item in the slice
    const enriched = pagedSlice.map((m) => {
      const usage = getUsageFromIndex(m.url || m.filename, usageIndex, m.id);
      return {
        ...m,
        thumbnailUrl: m.fileType === "image" ? `/api/v1/media/thumbnail/${encodeURIComponent(m.filename)}?w=240` : m.url,
        usedBy: usage.usedBy,
        usedByCount: usage.count,
        activeUsedCount: usage.activeCount,
      };
    });

    return res.json({
      success: true,
      count: enriched.length,
      total,
      page,
      totalPages,
      limit,
      media: enriched,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/media/bulk-delete (Dependency-safe bulk delete -> skips media in active use)
router.post("/bulk-delete", async (req, res) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = Array.from(new Set(rawIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (ids.length === 0) {
    return res.status(400).json({ success: false, error: "At least one media ID is required." });
  }

  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);
    const snapshot = await loadMediaUsageStoreSnapshot(store);

    const deletedIds = [];
    const blockedItems = [];
    const deletedAt = new Date().toISOString();
    const deletedBy = req.body?.deletedBy || "admin";

    for (const id of ids) {
      let media = (store.media || []).find((m) => String(m.id) === id);
      if (!media && isMysqlConnected()) {
        try {
          const pool = getPool();
          const [rows] = await pool.query("SELECT * FROM media WHERE id = ? LIMIT 1", [id]);
          if (rows.length > 0) {
            const r = rows[0];
            media = {
              id: r.id,
              filename: r.filename,
              originalName: r.original_name || r.filename,
              url: r.url,
              mimeType: r.mime_type,
              fileType: r.file_type,
              size: r.size,
              dimensions: r.dimensions,
              uploadedBy: r.uploaded_by,
              altText: r.alt_text,
              caption: r.caption,
              is_trashed: Boolean(r.is_trashed),
              uploadedAt: r.created_at,
            };
            store.media.push(media);
          }
        } catch (_) {}
      }
      if (!media) continue;

      const usage = calculateMediaUsage(media.url || media.filename, snapshot, media.id);
      if (usage.activeCount > 0) {
        blockedItems.push({
          id: media.id,
          name: media.originalName || media.filename || media.id,
          usedBy: usage.usedBy.filter((u) => !u.is_trashed),
        });
        continue;
      }

      media.is_trashed = true;
      media.deleted_at = deletedAt;
      media.deleted_by = deletedBy;
      deletedIds.push(media.id);
    }

    if (deletedIds.length > 0) {
      saveFallbackStore(store);
      invalidateMediaUsageCache();

      if (isMysqlConnected()) {
        try {
          const pool = getPool();
          await pool.query(
            "UPDATE media SET is_trashed = TRUE, deleted_at = NOW(), deleted_by = ? WHERE id IN (?)",
            [deletedBy, deletedIds]
          );
        } catch (_) {}
      }
    }

    if (deletedIds.length === 0 && blockedItems.length > 0) {
      return res.status(409).json({
        success: false,
        deletedCount: 0,
        deletedIds: [],
        blockedCount: blockedItems.length,
        blockedItems,
        error: `${blockedItems.length} selected media item(s) are still used by active content and were not deleted.`,
      });
    }

    return res.json({
      success: true,
      deletedCount: deletedIds.length,
      deletedIds,
      blockedCount: blockedItems.length,
      blockedItems,
      message:
        blockedItems.length > 0
          ? `${deletedIds.length} unused media item(s) moved to Recycle Bin. Skipped ${blockedItems.length} item(s) still used by active content.`
          : `${deletedIds.length} media item(s) moved to Recycle Bin.`,
    });
  } catch (err) {
    console.error("Bulk delete media error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/media/:id
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);
    const media = (store.media || []).find((m) => m.id === id);
    if (!media) {
      return res.status(404).json({ success: false, error: "Media item not found." });
    }

    const snapshot = await loadMediaUsageStoreSnapshot(store);
    const usage = calculateMediaUsage(media.url || media.filename, snapshot, media.id);
    return res.json({
      success: true,
      media: {
        ...media,
        usedBy: usage.usedBy,
        usedByCount: usage.count,
        activeUsedCount: usage.activeCount,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/media/upload
router.post("/upload", upload.any(), async (req, res) => {
  try {
    const files = req.files || (req.file ? [req.file] : []);
    if (!files || files.length === 0) {
      return res.status(400).json({ success: false, error: "No media files uploaded." });
    }

    const store = req._cachedStore || loadFallbackStore();
    seedInitialMedia(store);

    const uploadedMedia = files.map((file) => {
      const ext = path.extname(file.filename || file.originalname).toLowerCase();
      const fileType = detectFileType(file.mimetype, ext);
      const isDoc = fileType === "document" || ext === ".pdf";
      const cleanFilename = isDoc ? file.filename.toLowerCase() : file.filename;
      const publicUrl = isDoc
        ? `/catalogue/${cleanFilename}`
        : `/uploads/products/${file.filename}`;
      const id = `media-${Date.now()}-${Math.round(Math.random() * 1e5)}`;

      // Mirror file across directories asynchronously for non-blocking I/O
      try {
        if (isDoc) {
          const srcPath = path.join(file.destination || PUBLIC_CATALOGUE_DIR, file.filename);
          [PUBLIC_CATALOGUE_DIR, CATALOGUES_DIR, UPLOAD_CATALOGUES_DIR].forEach((targetDir) => {
            try {
              if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
              const targetPath = path.join(targetDir, cleanFilename);
              if (srcPath !== targetPath && fs.existsSync(srcPath)) {
                fs.copyFile(srcPath, targetPath, () => {});
              }
            } catch (_) {}
          });
        } else {
          const prodPath = path.join(UPLOAD_PRODUCTS_DIR, file.filename);
          const rootPath = path.join(UPLOAD_ROOT_DIR, file.filename);
          if (fs.existsSync(prodPath) && !fs.existsSync(rootPath)) {
            fs.copyFile(prodPath, rootPath, () => {});
          }
        }
      } catch (_) {}

      return {
        id,
        filename: cleanFilename,
        originalName: file.originalname || cleanFilename,
        url: publicUrl,
        mimeType: isDoc ? "application/pdf" : (file.mimetype || "image/jpeg"),
        fileType,
        size: file.size,
        dimensions: fileType === "image" ? "1200 x 800" : undefined,
        uploadedAt: new Date().toISOString(),
        uploadedBy: req.body?.uploadedBy || "admin",
        is_trashed: false,
        deleted_at: null,
        deleted_by: null,
        altText: req.body?.altText || path.basename(file.filename, ext).replace(/[_-]/g, " "),
        caption: req.body?.caption || "",
      };
    });

    store.media = [...uploadedMedia, ...(store.media || [])];
    saveFallbackStore(store);
    invalidateMediaUsageCache();

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        for (const m of uploadedMedia) {
          await pool.query(
            `INSERT INTO media (
              id, filename, original_name, url, mime_type, file_type, size, dimensions,
              uploaded_by, alt_text, caption, is_trashed, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE
              filename = VALUES(filename), original_name = VALUES(original_name),
              mime_type = VALUES(mime_type), file_type = VALUES(file_type),
              size = VALUES(size), dimensions = VALUES(dimensions),
              alt_text = VALUES(alt_text), caption = VALUES(caption),
              is_trashed = VALUES(is_trashed), updated_at = NOW()`,
            [
              m.id, m.filename, m.originalName, m.url, m.mimeType, m.fileType,
              m.size || 0, m.dimensions || "", m.uploadedBy || "admin",
              m.altText || "", m.caption || "", false
            ]
          );
        }
      } catch (dbErr) {
        console.warn("[Database] Could not sync uploaded media to MySQL:", dbErr.message);
      }
    }

    return res.status(201).json({
      success: true,
      count: uploadedMedia.length,
      media: uploadedMedia[0],
      allMedia: uploadedMedia,
      urls: uploadedMedia.map((m) => m.url),
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/v1/media/:id
router.patch("/:id", async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);
    const media = (store.media || []).find((m) => m.id === id);
    if (!media) {
      return res.status(404).json({ success: false, error: "Media item not found." });
    }

    if (updates.altText !== undefined) media.altText = updates.altText;
    if (updates.caption !== undefined) media.caption = updates.caption;
    if (updates.originalName !== undefined) media.originalName = updates.originalName;

    saveFallbackStore(store);
    invalidateMediaUsageCache();

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query(
          "UPDATE media SET alt_text = ?, caption = ?, original_name = ? WHERE id = ?",
          [media.altText || "", media.caption || "", media.originalName || "", media.id]
        );
      } catch (_) {}
    }
    return res.json({ success: true, media });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/media/:id (SOFT DELETE -> Recycle Bin; blocks if used by active content)
router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);
    const media = (store.media || []).find((m) => m.id === id);
    if (!media) {
      return res.status(404).json({ success: false, error: "Media item not found." });
    }

    const snapshot = await loadMediaUsageStoreSnapshot(store);
    const usage = calculateMediaUsage(media.url || media.filename, snapshot, media.id);
    if (usage.activeCount > 0) {
      const activeRefs = usage.usedBy.filter((u) => !u.is_trashed);
      const activeNames = activeRefs.map((u) => `${u.name} (${u.type})`).join(", ");
      return res.status(409).json({
        success: false,
        error: `Cannot delete media "${media.originalName || media.filename}". It is actively used by: ${activeNames}.`,
        usedBy: activeRefs,
      });
    }

    media.is_trashed = true;
    media.deleted_at = new Date().toISOString();
    media.deleted_by = req.body?.deletedBy || "admin";

    saveFallbackStore(store);
    invalidateMediaUsageCache();

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query(
          "UPDATE media SET is_trashed = TRUE, deleted_at = NOW(), deleted_by = ? WHERE id = ?",
          [media.deleted_by || "admin", media.id]
        );
      } catch (_) {}
    }

    return res.json({
      success: true,
      message: `Media "${media.originalName || media.filename}" moved to Recycle Bin.`,
      media,
      activeUsageWarning: null,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/media/:id/restore (RESTORE from Recycle Bin)
router.post("/:id/restore", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);
    const media = (store.media || []).find((m) => m.id === id);
    if (!media) {
      return res.status(404).json({ success: false, error: "Media item not found." });
    }

    media.is_trashed = false;
    media.deleted_at = null;
    media.deleted_by = null;

    saveFallbackStore(store);
    invalidateMediaUsageCache();

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query(
          "UPDATE media SET is_trashed = FALSE, deleted_at = NULL, deleted_by = NULL WHERE id = ?",
          [media.id]
        );
      } catch (_) {}
    }
    return res.json({
      success: true,
      message: `Media "${media.originalName || media.filename}" restored to library.`,
      media,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/media/:id/permanent (PERMANENT DELETE)
router.delete("/:id/permanent", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    seedInitialMedia(store);
    const idx = (store.media || []).findIndex((m) => m.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "Media item not found." });
    }

    const media = store.media[idx];
    const snapshot = await loadMediaUsageStoreSnapshot(store);
    const usage = calculateMediaUsage(media.url || media.filename, snapshot, media.id);

    // SAFETY CHECK: If still used by ACTIVE non-trashed items, prevent permanent file deletion
    // (unless force=true is supplied, matching the admin UI's override checkbox)
    if (usage.activeCount > 0 && req.query.force !== "true") {
      const activeNames = usage.usedBy
        .filter((u) => !u.is_trashed)
        .map((u) => `${u.name} (${u.type})`)
        .join(", ");
      return res.status(400).json({
        success: false,
        error: `Cannot permanently delete media. It is actively used by: ${activeNames}. Please reassign or delete referencing items first.`,
        usedBy: usage.usedBy.filter((u) => !u.is_trashed),
      });
    }

    // Safely delete physical file if local
    const fileResult = safeDeleteMediaFile(media, snapshot);

    // Remove from database
    store.media.splice(idx, 1);
    saveFallbackStore(store);
    invalidateMediaUsageCache();

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query("DELETE FROM media WHERE id = ?", [media.id]);
      } catch (_) {}
    }

    return res.json({
      success: true,
      message: `Media "${media.originalName || media.filename}" permanently deleted.`,
      fileResult,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
