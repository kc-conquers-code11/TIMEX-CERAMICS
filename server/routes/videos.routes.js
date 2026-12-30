const express = require("express");
const router = express.Router();
const { getPool, isMysqlConnected, loadFallbackStore, saveFallbackStore } = require("../config/db");

function extractYouTubeId(url) {
  const m = url.match(/(?:shorts\/|v\/|watch\?v=|embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function extractInstagramShortcode(url) {
  const m = url.match(/instagram\.com\/(?:reel|p)\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

function normalizeMysqlVideo(r, fallback = {}) {
  let categories = fallback.categories || [];
  if (r.categories_json) {
    try {
      categories = typeof r.categories_json === "string" ? JSON.parse(r.categories_json) : r.categories_json;
    } catch (_) {}
  }
  return {
    ...fallback,
    id: r.id,
    order: Number(r.display_order ?? fallback.order ?? 1),
    platform: r.platform || fallback.platform || "YouTube",
    postType: r.post_type || fallback.postType || "Short",
    post_type: r.post_type || fallback.post_type || "Short",
    url: r.url || fallback.url || "",
    videoId: r.video_id || fallback.videoId || null,
    video_id: r.video_id || fallback.video_id || null,
    shortcode: r.shortcode || fallback.shortcode || null,
    categories: Array.isArray(categories) ? categories : [],
    thumbnail: r.thumbnail || fallback.thumbnail || "",
    hqThumbnail: r.hq_thumbnail || fallback.hqThumbnail || r.thumbnail || "",
    hq_thumbnail: r.hq_thumbnail || fallback.hq_thumbnail || r.thumbnail || "",
    embedUrl: r.embed_url || fallback.embedUrl || "",
    embed_url: r.embed_url || fallback.embed_url || "",
    status: r.status || fallback.status || "published",
    is_trashed: r.is_trashed !== undefined ? Boolean(r.is_trashed) : Boolean(fallback.is_trashed),
    created_at: r.created_at || fallback.created_at,
    updated_at: r.updated_at || fallback.updated_at,
  };
}

async function upsertVideoMysql(pool, v) {
  await pool.query(
    `INSERT INTO videos (id, display_order, platform, post_type, url, video_id, shortcode, categories_json, thumbnail, hq_thumbnail, embed_url, status, is_trashed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       display_order = VALUES(display_order),
       categories_json = VALUES(categories_json),
       status = VALUES(status),
       is_trashed = VALUES(is_trashed),
       updated_at = NOW()`,
    [
      v.id,
      Number(v.order) || 1,
      v.platform || "YouTube",
      v.postType || v.post_type || "Short",
      v.url || "",
      v.videoId || v.video_id || null,
      v.shortcode || null,
      JSON.stringify(Array.isArray(v.categories) ? v.categories : []),
      v.thumbnail || "",
      v.hqThumbnail || v.hq_thumbnail || "",
      v.embedUrl || v.embed_url || "",
      v.status || "published",
      Boolean(v.is_trashed),
    ]
  );
}

// GET /api/v1/videos
router.get("/", async (req, res) => {
  try {
    const store = loadFallbackStore();
    let videos = Array.isArray(store.videos) ? [...store.videos] : [];

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        const [rows] = await pool.query("SELECT * FROM videos ORDER BY display_order ASC");
        if (Array.isArray(rows) && rows.length > 0) {
          const map = new Map(videos.map((v) => [String(v.id), v]));
          for (const r of rows) {
            map.set(String(r.id), normalizeMysqlVideo(r, map.get(String(r.id)) || {}));
          }
          videos = Array.from(map.values());
        }
      } catch (_) {}
    }

    // Filter out trashed unless requested
    if (req.query.include_trashed !== "true" && req.query.includeTrashed !== "true") {
      videos = videos.filter((v) => !v.is_trashed);
    }

    // Filter by platform
    if (req.query.platform) {
      const p = String(req.query.platform).toLowerCase();
      videos = videos.filter((v) => v.platform?.toLowerCase() === p);
    }

    // Filter by category
    if (req.query.category && req.query.category !== "ALL VIDEOS") {
      const c = String(req.query.category).toUpperCase();
      videos = videos.filter((v) => Array.isArray(v.categories) && v.categories.includes(c));
    }

    // Filter by status (case-insensitive)
    if (req.query.status) {
      const targetSt = String(req.query.status).toLowerCase().trim();
      videos = videos.filter((v) => String(v.status || "published").toLowerCase().trim() === targetSt);
    }

    // Sort by order ascending
    videos.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

    return res.json({
      success: true,
      total: videos.length,
      data: videos,
    });
  } catch (err) {
    console.error("Error fetching videos:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/videos/bulk-status (Move selected videos to draft or published)
router.post("/bulk-status", async (req, res) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = Array.from(new Set(rawIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (ids.length === 0) {
    return res.status(400).json({ success: false, error: "At least one video ID is required." });
  }

  const nextStatus = String(req.body?.status || "draft").toLowerCase() === "published" ? "published" : "draft";
  const idSet = new Set(ids);

  try {
    const store = loadFallbackStore();
    store.videos = Array.isArray(store.videos) ? store.videos : [];
    const updatedVideos = [];

    for (const v of store.videos) {
      if (idSet.has(String(v.id))) {
        v.status = nextStatus;
        v.updated_at = new Date().toISOString();
        updatedVideos.push(v);
      }
    }
    saveFallbackStore(store);

    if (isMysqlConnected() && updatedVideos.length > 0) {
      try {
        const pool = getPool();
        for (const v of updatedVideos) {
          await upsertVideoMysql(pool, v);
        }
      } catch (_) {}
    }

    return res.json({
      success: true,
      updatedCount: updatedVideos.length,
      status: nextStatus,
      message: `${updatedVideos.length} video(s) updated to ${nextStatus}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/videos/bulk-delete (Soft-delete selected videos -> Recycle Bin)
router.post("/bulk-delete", async (req, res) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = Array.from(new Set(rawIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (ids.length === 0) {
    return res.status(400).json({ success: false, error: "At least one video ID is required." });
  }

  const deletedBy = req.body?.deletedBy || "admin";
  const deletedAt = new Date().toISOString();
  const idSet = new Set(ids);

  try {
    const store = loadFallbackStore();
    store.videos = Array.isArray(store.videos) ? store.videos : [];
    const trashedVideos = [];

    for (const v of store.videos) {
      if (idSet.has(String(v.id)) && !v.is_trashed) {
        v.is_trashed = true;
        v.deleted_at = deletedAt;
        v.deleted_by = deletedBy;
        v.updated_at = deletedAt;
        trashedVideos.push(v);
      }
    }
    saveFallbackStore(store);

    if (isMysqlConnected() && trashedVideos.length > 0) {
      try {
        const pool = getPool();
        for (const v of trashedVideos) {
          await upsertVideoMysql(pool, v);
        }
      } catch (_) {}
    }

    return res.json({
      success: true,
      deletedCount: trashedVideos.length,
      message: `${trashedVideos.length} video(s) moved to Recycle Bin.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/videos/:id
router.get("/:id", (req, res) => {
  try {
    const store = loadFallbackStore();
    const videos = Array.isArray(store.videos) ? store.videos : [];
    const allowTrashed = req.query.include_trashed === "true" || req.query.includeTrashed === "true";
    const activeOnly = req.query.activeOnly === "true";
    const video = videos.find((v) => v.id === req.params.id || String(v.order) === req.params.id);

    if (!video || (video.is_trashed && !allowTrashed)) {
      return res.status(404).json({ success: false, error: "Video not found" });
    }
    if (activeOnly && String(video.status || "published").toLowerCase() !== "published") {
      return res.status(404).json({ success: false, error: "Video not found" });
    }

    return res.json({ success: true, data: video });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/videos (Add new video)
router.post("/", async (req, res) => {
  try {
    const { url, categories = ["PRODUCT HIGHLIGHTS"], status = "published" } = req.body;
    if (!url || typeof url !== "string") {
      return res.status(400).json({ success: false, error: "A valid video URL is required." });
    }

    const store = loadFallbackStore();
    store.videos = Array.isArray(store.videos) ? store.videos : [];

    // Duplicate check
    const cleanUrl = url.replace(/\?.*$/, "").replace(/\/$/, "");
    const existing = store.videos.find((v) => {
      const vClean = (v.url || "").replace(/\?.*$/, "").replace(/\/$/, "");
      return vClean === cleanUrl;
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        error: "A video with this URL already exists.",
        data: existing,
      });
    }

    const isYouTube = url.includes("youtube.com") || url.includes("youtu.be");
    const isInstagram = url.includes("instagram.com");

    if (!isYouTube && !isInstagram) {
      return res.status(400).json({
        success: false,
        error: "URL must be a valid YouTube Shorts or Instagram Reel/Post URL.",
      });
    }

    const newOrder = store.videos.length > 0
      ? Math.max(...store.videos.map((v) => Number(v.order) || 0)) + 1
      : 1;

    let newEntry;
    if (isYouTube) {
      const videoId = extractYouTubeId(url);
      if (!videoId) {
        return res.status(400).json({ success: false, error: "Could not extract YouTube video ID." });
      }
      newEntry = {
        id: `wac-yt-${Date.now()}`,
        order: newOrder,
        platform: "YouTube",
        post_type: "Short",
        url,
        video_id: videoId,
        categories: Array.isArray(categories) ? categories : [categories],
        thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        hq_thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
        embed_url: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`,
        status,
        is_trashed: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    } else {
      const shortcode = extractInstagramShortcode(url);
      const isReel = url.includes("/reel/");
      if (!shortcode) {
        return res.status(400).json({ success: false, error: "Could not extract Instagram shortcode." });
      }
      newEntry = {
        id: `wac-ig-${Date.now()}`,
        order: newOrder,
        platform: "Instagram",
        post_type: isReel ? "Reel" : "Post",
        url,
        shortcode,
        categories: Array.isArray(categories) ? categories : [categories],
        thumbnail: `/images/instagram/${shortcode}.jpg`,
        embed_url: `https://www.instagram.com/${isReel ? "reel" : "p"}/${shortcode}/embed/`,
        status,
        is_trashed: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }

    store.videos.push(newEntry);
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query(
          `INSERT INTO videos (
            id, display_order, platform, post_type, url, video_id, shortcode,
            categories_json, thumbnail, hq_thumbnail, embed_url, status, is_trashed, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
          ON DUPLICATE KEY UPDATE
            display_order = VALUES(display_order), platform = VALUES(platform),
            post_type = VALUES(post_type), url = VALUES(url), video_id = VALUES(video_id),
            shortcode = VALUES(shortcode), categories_json = VALUES(categories_json),
            thumbnail = VALUES(thumbnail), hq_thumbnail = VALUES(hq_thumbnail),
            embed_url = VALUES(embed_url), status = VALUES(status),
            is_trashed = VALUES(is_trashed), updated_at = NOW()`,
          [
            newEntry.id, newEntry.order || 1, newEntry.platform || "YouTube", newEntry.post_type || "Short",
            newEntry.url, newEntry.video_id || null, newEntry.shortcode || null, JSON.stringify(newEntry.categories || []),
            newEntry.thumbnail || null, newEntry.hq_thumbnail || null, newEntry.embed_url || null,
            newEntry.status || "published", false
          ]
        );
      } catch (dbErr) {
        console.warn("[Database] Could not sync video to MySQL:", dbErr.message);
      }
    }

    return res.status(201).json({ success: true, data: newEntry });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/v1/videos/:id (Update video)
router.put("/:id", async (req, res) => {
  try {
    const store = loadFallbackStore();
    store.videos = Array.isArray(store.videos) ? store.videos : [];
    const idx = store.videos.findIndex((v) => v.id === req.params.id);

    if (idx === -1) {
      return res.status(404).json({ success: false, error: "Video not found" });
    }

    const current = store.videos[idx];
    const { categories, status, order } = req.body;

    if (Array.isArray(categories)) current.categories = categories;
    if (status) current.status = status;
    if (order !== undefined) current.order = Number(order) || current.order;
    current.updated_at = new Date().toISOString();

    store.videos[idx] = current;
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await upsertVideoMysql(pool, current);
      } catch (_) {}
    }

    return res.json({ success: true, data: current });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/videos/:id (Soft delete)
router.delete("/:id", async (req, res) => {
  try {
    const store = loadFallbackStore();
    store.videos = Array.isArray(store.videos) ? store.videos : [];
    const idx = store.videos.findIndex((v) => v.id === req.params.id);

    if (idx === -1) {
      return res.status(404).json({ success: false, error: "Video not found" });
    }

    store.videos[idx].is_trashed = true;
    store.videos[idx].deleted_at = new Date().toISOString();
    store.videos[idx].deleted_by = req.body?.deletedBy || "admin";
    store.videos[idx].updated_at = store.videos[idx].deleted_at;
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await upsertVideoMysql(pool, store.videos[idx]);
      } catch (_) {}
    }

    return res.json({ success: true, message: "Video moved to trash" });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/videos/:id/restore
router.post("/:id/restore", async (req, res) => {
  try {
    const store = loadFallbackStore();
    store.videos = Array.isArray(store.videos) ? store.videos : [];
    const idx = store.videos.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "Video not found" });
    }

    store.videos[idx].is_trashed = false;
    store.videos[idx].deleted_at = null;
    store.videos[idx].deleted_by = null;
    store.videos[idx].updated_at = new Date().toISOString();
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await upsertVideoMysql(pool, store.videos[idx]);
      } catch (_) {}
    }

    return res.json({ success: true, message: "Video restored", data: store.videos[idx] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/videos/:id/permanent
router.delete("/:id/permanent", async (req, res) => {
  try {
    const store = loadFallbackStore();
    store.videos = Array.isArray(store.videos) ? store.videos : [];
    const idx = store.videos.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "Video not found" });
    }

    store.videos.splice(idx, 1);
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query("DELETE FROM videos WHERE id = ?", [req.params.id]);
      } catch (_) {}
    }

    return res.json({ success: true, message: "Video permanently deleted" });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
