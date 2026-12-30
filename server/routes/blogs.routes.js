const express = require("express");
const router = express.Router();
const { getPool, isMysqlConnected, loadFallbackStore, saveFallbackStore } = require("../config/db");

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s\W-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseMysqlBlog(r) {
  const fallbackDate = r.created_at
    ? new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : undefined;
  return {
    ...r,
    date: r.post_date || fallbackDate,
    author: {
      name: r.author_name || "Timex Design Editorial",
      role: r.author_role || "Senior Tile Architect",
      avatar: r.author_avatar || "",
    },
    coverImage: r.cover_image,
    content: r.content_json ? JSON.parse(r.content_json) : { intro: r.excerpt || "", sections: [] },
    tags: r.tags_json ? JSON.parse(r.tags_json) : [r.category || "TILES"],
    readTime: r.read_time,
    metaTitle: r.meta_title,
    metaDescription: r.meta_description,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// Merge trash state + published date fields from the store.json twin (MySQL has no such columns)
function mergeStoreBlog(blog, store) {
  const twin = (store.blogs || []).find((b) => b.id === blog.id || b.slug === blog.slug);
  if (!twin) return blog;
  return {
    ...blog,
    is_trashed: Boolean(twin.is_trashed),
    deleted_at: twin.deleted_at || null,
    date: twin.date || blog.date,
    published_at: twin.published_at || twin.publishedAt || blog.published_at,
    publishedAt: twin.publishedAt || twin.published_at || blog.publishedAt,
  };
}

const BLOG_MONTH_MAP = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
  apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
  aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9,
  nov: 10, november: 10, dec: 11, december: 11,
};

function parseServerBlogDate(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const d = new Date(raw);
    return { ms: raw, ymd: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, hasTime: true };
  }
  const str = String(raw).trim();
  if (!str) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str);
  if (iso) {
    const ms = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return { ms, ymd: `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`, hasTime: false };
  }
  const named = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(str);
  if (named && BLOG_MONTH_MAP[named[1].toLowerCase()] !== undefined) {
    const y = Number(named[3]);
    const m = BLOG_MONTH_MAP[named[1].toLowerCase()];
    const day = Number(named[2]);
    return { ms: Date.UTC(y, m, day), ymd: `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`, hasTime: false };
  }
  if (/\d{1,2}:\d{2}/.test(str)) {
    const ms = Date.parse(str);
    if (!Number.isNaN(ms)) {
      const d = new Date(ms);
      return { ms, ymd: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, hasTime: true };
    }
  }
  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    const ms = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    return { ms, ymd: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, hasTime: false };
  }
  return null;
}

function getServerBlogPublishedMs(b) {
  if (!b || typeof b !== "object") return 0;
  let explicit = null;
  for (const k of ["publishedAt", "published_at", "publishDate", "publish_date", "publishedDate", "published_date"]) {
    const p = parseServerBlogDate(b[k]);
    if (p) { explicit = p; break; }
  }
  let postDate = null;
  for (const k of ["postDate", "post_date", "date"]) {
    const p = parseServerBlogDate(b[k]);
    if (p) { postDate = p; break; }
  }
  if (explicit && postDate) {
    if (!postDate.hasTime && explicit.ymd === postDate.ymd) return explicit.ms;
    return postDate.ms;
  }
  if (explicit) return explicit.ms;
  if (postDate) return postDate.ms;
  for (const k of ["createdAt", "created_at"]) {
    const p = parseServerBlogDate(b[k]);
    if (p) return p.ms;
  }
  return 0;
}

function sortServerBlogsDesc(list) {
  return [...list].sort((a, b) => getServerBlogPublishedMs(b) - getServerBlogPublishedMs(a));
}

// GET /api/v1/blogs
router.get("/", async (req, res) => {
  const allowTrashed = req.query.includeTrashed === "true";
  const activeOnly = req.query.activeOnly === "true";

  try {
    if (isMysqlConnected()) {
      const pool = getPool();
      const store = loadFallbackStore();
      const [rows] = await pool.query("SELECT * FROM blogs ORDER BY created_at DESC");
      let blogs = rows.map((r) => mergeStoreBlog(parseMysqlBlog(r), store));
      if (!allowTrashed) {
        blogs = blogs.filter((b) => !b.is_trashed);
      }
      if (activeOnly) {
        blogs = blogs.filter((b) => String(b.status || "Published").toLowerCase() !== "draft");
      }
      blogs = sortServerBlogsDesc(blogs);
      return res.json({ success: true, count: blogs.length, blogs });
    }

    const store = loadFallbackStore();
    let blogs = store.blogs || [];
    if (!allowTrashed) {
      blogs = blogs.filter((b) => !b.is_trashed);
    }
    if (activeOnly) {
      blogs = blogs.filter((b) => String(b.status || "Published").toLowerCase() !== "draft");
    }
    blogs = sortServerBlogsDesc(blogs);
    return res.json({ success: true, count: blogs.length, blogs });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/blogs/bulk-status (Move selected blogs to Draft or Published)
router.post("/bulk-status", async (req, res) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = Array.from(new Set(rawIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (ids.length === 0) {
    return res.status(400).json({ success: false, error: "At least one blog ID is required." });
  }

  const nextStatus = String(req.body?.status || "Draft").toLowerCase() === "published" ? "Published" : "Draft";
  const idSet = new Set(ids.map((v) => v.toLowerCase()));

  try {
    const store = loadFallbackStore();
    let updatedCount = 0;

    for (const b of store.blogs || []) {
      const match =
        (b.id && idSet.has(String(b.id).toLowerCase())) ||
        (b.slug && idSet.has(String(b.slug).toLowerCase()));
      if (match) {
        b.status = nextStatus;
        b.updatedAt = new Date().toISOString();
        updatedCount++;
      }
    }
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        const [result] = await pool.query(
          "UPDATE blogs SET status = ?, updated_at = NOW() WHERE id IN (?) OR slug IN (?)",
          [nextStatus, ids, ids]
        );
        if (result?.affectedRows) {
          updatedCount = Math.max(updatedCount, result.affectedRows);
        }
      } catch (dbErr) {
        console.warn("[Database] Bulk blog status warning:", dbErr.message);
      }
    }

    return res.json({
      success: true,
      updatedCount,
      status: nextStatus,
      message: `${updatedCount} blog article(s) moved to ${nextStatus}.`,
    });
  } catch (err) {
    console.error("Bulk blog status error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/blogs/bulk-delete (Soft-delete selected blogs -> Recycle Bin)
router.post("/bulk-delete", async (req, res) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = Array.from(new Set(rawIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (ids.length === 0) {
    return res.status(400).json({ success: false, error: "At least one blog ID is required." });
  }

  const deletedBy = req.body?.deletedBy || "admin";
  const deletedAt = new Date().toISOString();
  const idSet = new Set(ids.map((v) => v.toLowerCase()));

  try {
    const store = loadFallbackStore();
    let deletedCount = 0;

    for (const b of store.blogs || []) {
      const match =
        (b.id && idSet.has(String(b.id).toLowerCase())) ||
        (b.slug && idSet.has(String(b.slug).toLowerCase()));
      if (match && !b.is_trashed) {
        b.is_trashed = true;
        b.deleted_at = deletedAt;
        b.deleted_by = deletedBy;
        deletedCount++;
      }
    }
    saveFallbackStore(store);

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query(
          "UPDATE blogs SET is_trashed = TRUE, updated_at = NOW() WHERE id IN (?) OR slug IN (?)",
          [ids, ids]
        );
      } catch (_) {}
    }

    return res.json({
      success: true,
      deletedCount,
      message: `${deletedCount} blog article(s) moved to Recycle Bin.`,
    });
  } catch (err) {
    console.error("Bulk blog delete error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/blogs/:slug
router.get("/:slug", async (req, res) => {
  const { slug } = req.params;
  const norm = slug.toLowerCase().trim();
  const allowTrashed = req.query.includeTrashed === "true";
  const activeOnly = req.query.activeOnly === "true";

  try {
    if (isMysqlConnected()) {
      const pool = getPool();
      const [rows] = await pool.query("SELECT * FROM blogs WHERE LOWER(slug) = ? OR LOWER(id) = ? LIMIT 1", [norm, norm]);
      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: "Blog post not found." });
      }
      const blog = mergeStoreBlog(parseMysqlBlog(rows[0]), loadFallbackStore());
      if (blog.is_trashed && !allowTrashed) {
        return res.status(404).json({ success: false, error: "Blog post not found." });
      }
      if (activeOnly && String(blog.status || "Published").toLowerCase() === "draft") {
        return res.status(404).json({ success: false, error: "Blog post not found." });
      }
      return res.json({ success: true, blog });
    }

    const store = loadFallbackStore();
    const blog = (store.blogs || []).find((b) => b.slug?.toLowerCase().trim() === norm || b.id?.toLowerCase().trim() === norm);
    if (!blog || (blog.is_trashed && !allowTrashed)) {
      return res.status(404).json({ success: false, error: "Blog post not found." });
    }
    if (activeOnly && String(blog.status || "Published").toLowerCase() === "draft") {
      return res.status(404).json({ success: false, error: "Blog post not found." });
    }
    return res.json({ success: true, blog });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/blogs
router.post("/", async (req, res) => {
  const data = req.body;
  if (!data.title || !data.title.trim()) {
    return res.status(400).json({ success: false, error: "Blog title is required." });
  }

  try {
    const store = loadFallbackStore();
    const blogs = store.blogs || [];
    const baseSlug = data.slug ? slugify(data.slug) : slugify(data.title);

    let candidateSlug = baseSlug;
    let counter = 1;
    while (blogs.some((b) => b.slug === candidateSlug)) {
      candidateSlug = `${baseSlug}-${counter}`;
      counter++;
    }

    const newBlog = {
      ...data,
      id: data.id || `blog-${Date.now()}`,
      slug: candidateSlug,
      title: data.title.trim(),
      subtitle: data.subtitle || "",
      category: data.category || "DESIGN TIPS",
      date: data.date || new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      readTime: data.readTime ? String(data.readTime).trim() : "",
      author: data.author || {
        name: data.authorName || "Timex Design Editorial",
        role: data.authorRole || "Senior Tile Architect",
        avatar: data.authorAvatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
      },
      coverImage: data.coverImage || "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1200&q=80",
      excerpt: data.excerpt || "",
      content: data.content || {
        intro: data.excerpt || "",
        sections: [{ heading: "1. Overview", body: [data.excerpt || ""] }],
        keyTakeaways: ["High quality ceramic tiles", "Expert design insights"],
      },
      tags: Array.isArray(data.tags) ? data.tags : [data.category || "TILES"],
      status: data.status || "Published",
      metaTitle: data.metaTitle || `${data.title} | Timex Ceramic Blog`,
      metaDescription: data.metaDescription || data.excerpt || "",
      keywords: data.keywords || `${data.title}, ${data.category}, tiles, timex ceramic`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (isMysqlConnected()) {
      const pool = getPool();
      await pool.query(
        `INSERT INTO blogs (
          id, slug, title, subtitle, category, author_name, author_role, author_avatar,
          cover_image, excerpt, content_json, tags_json, status, read_time, meta_title,
          meta_description, keywords
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newBlog.id, newBlog.slug, newBlog.title, newBlog.subtitle, newBlog.category,
          newBlog.author.name, newBlog.author.role, newBlog.author.avatar,
          newBlog.coverImage, newBlog.excerpt,
          JSON.stringify(newBlog.content), JSON.stringify(newBlog.tags),
          newBlog.status, newBlog.readTime || null, newBlog.metaTitle,
          newBlog.metaDescription, newBlog.keywords
        ]
      );
    }

    store.blogs = [newBlog, ...blogs];
    saveFallbackStore(store);

    return res.status(201).json({ success: true, blog: newBlog });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/v1/blogs/:id
router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  try {
    const store = loadFallbackStore();
    const blogs = store.blogs || [];
    let idx = blogs.findIndex((b) => b.id === id || b.slug === id);
    let current = idx !== -1 ? blogs[idx] : null;

    if (!current && isMysqlConnected()) {
      try {
        const pool = getPool();
        const norm = id.toLowerCase().trim();
        const [rows] = await pool.query(
          "SELECT * FROM blogs WHERE LOWER(id) = ? OR LOWER(slug) = ? LIMIT 1",
          [norm, norm]
        );
        if (rows.length > 0) {
          current = mergeStoreBlog(parseMysqlBlog(rows[0]), store);
        }
      } catch (_) {}
    }

    if (!current) {
      return res.status(404).json({ success: false, error: "Blog post not found." });
    }

    const updated = {
      ...current,
      ...updates,
      id: current.id,
      slug: updates.slug ? slugify(updates.slug) : current.slug,
      updatedAt: new Date().toISOString(),
    };

    if (isMysqlConnected()) {
      const pool = getPool();
      await pool.query(
        `UPDATE blogs SET
          slug = ?, title = ?, subtitle = ?, category = ?, author_name = ?, author_role = ?,
          author_avatar = ?, cover_image = ?, excerpt = ?, content_json = ?, tags_json = ?,
          status = ?, read_time = ?, meta_title = ?, meta_description = ?, keywords = ?
        WHERE id = ?`,
        [
          updated.slug, updated.title, updated.subtitle || "", updated.category || "DESIGN TIPS",
          updated.author?.name || current.author?.name, updated.author?.role || current.author?.role,
          updated.author?.avatar || current.author?.avatar, updated.coverImage || current.coverImage,
          updated.excerpt || "", JSON.stringify(updated.content || current.content),
          JSON.stringify(updated.tags || current.tags), updated.status || "Published",
          updated.readTime || null, updated.metaTitle || `${updated.title} | Timex Ceramic Blog`,
          updated.metaDescription || updated.excerpt || "", updated.keywords || "",
          current.id
        ]
      );
    }

    if (idx !== -1) {
      blogs[idx] = updated;
    } else {
      blogs.unshift(updated);
    }
    store.blogs = blogs;
    saveFallbackStore(store);

    return res.json({ success: true, blog: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/blogs/:id (SOFT DELETE -> Recycle Bin)
router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    const blog = (store.blogs || []).find((b) => b.id === id || b.slug === id);

    if (!blog) {
      return res.status(404).json({ success: false, error: "Blog post not found." });
    }

    blog.is_trashed = true;
    blog.deleted_at = new Date().toISOString();
    blog.deleted_by = req.body?.deletedBy || "admin";

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query("UPDATE blogs SET is_trashed = TRUE, updated_at = NOW() WHERE id = ? OR slug = ?", [blog.id, blog.slug]);
      } catch (_) {}
    }

    saveFallbackStore(store);
    return res.json({ success: true, message: `Blog post "${blog.title}" moved to Recycle Bin.`, blog });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/blogs/:id/restore (RESTORE from Recycle Bin)
router.post("/:id/restore", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    const blog = (store.blogs || []).find((b) => b.id === id || b.slug === id);

    if (!blog) {
      return res.status(404).json({ success: false, error: "Blog post not found in Recycle Bin." });
    }

    blog.is_trashed = false;
    blog.status = "Published";
    blog.deleted_at = null;
    blog.deleted_by = null;

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query("UPDATE blogs SET is_trashed = FALSE, status = 'Published', updated_at = NOW() WHERE id = ? OR slug = ?", [blog.id, blog.slug]);
      } catch (_) {}
    }

    saveFallbackStore(store);
    return res.json({ success: true, message: `Blog post "${blog.title}" restored.`, blog });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/blogs/:id/permanent (PERMANENT DELETE)
router.delete("/:id/permanent", async (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    const initialLen = (store.blogs || []).length;
    const blogToDelete = (store.blogs || []).find((b) => b.id === id || b.slug === id);

    if (!blogToDelete && initialLen > 0) {
      return res.status(404).json({ success: false, error: "Blog post not found in Recycle Bin." });
    }

    if (isMysqlConnected() && blogToDelete) {
      const pool = getPool();
      await pool.query("DELETE FROM blogs WHERE id = ? OR slug = ?", [blogToDelete.id, blogToDelete.slug]);
    }

    store.blogs = (store.blogs || []).filter((b) => b.id !== id && b.slug !== id);
    saveFallbackStore(store);
    return res.json({ success: true, message: "Blog post permanently deleted." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
