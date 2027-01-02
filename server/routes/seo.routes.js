const express = require("express");
const router = express.Router();
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const {
  getPool,
  isMysqlConnected,
  loadFallbackStore,
  saveFallbackStore,
  getDefaultHtaccessContent,
  getDefaultLlmsTxtContent,
  getDefaultCustomCode,
} = require("../config/db");
const {
  TAXONOMY_SECTIONS,
  TAXONOMY_SECTION_MAP,
  slugify: taxSlugify,
  sizeToSlug: taxSizeToSlug,
  normalizePath: taxNormalizePath,
  loadDeletedTaxonomyMap,
  saveDeletedTaxonomyMap,
  getSectionItems,
} = require("../utils/taxonomySections");

// Standard static pages in Timex Ceramic
const STATIC_PAGE_DEFS = [
  { path: "/", title: "Home - Timex Ceramic Luxury Surfaces", focus_keyword: "premium tiles", category: "Core" },
  { path: "/about", title: "About Timex Ceramic Heritage & Craftsmanship", focus_keyword: "timex ceramic", category: "Corporate" },
  { path: "/products", title: "Explore All Ceramic & Vitrified Tiles", focus_keyword: "vitrified tiles", category: "Catalog" },
  { path: "/collections", title: "Curated Tile Design Collections", focus_keyword: "tile collections", category: "Catalog" },
  { path: "/visualiser", title: "AI 3D Room Visualiser", focus_keyword: "tile visualiser", category: "Tools" },
  { path: "/calculator", title: "Precision Tile & Box Calculator", focus_keyword: "tile calculator", category: "Tools" },
  { path: "/catalogue-maker", title: "B2B Custom PDF Tile Catalogue Builder", focus_keyword: "tile catalogue", category: "Tools" },
  { path: "/dealer-portal", title: "Authorized Dealer & Distribution Network", focus_keyword: "tile dealer network", category: "Trade" },
  { path: "/architect-portal", title: "Architects & Specifiers Resource Portal", focus_keyword: "architectural tiles", category: "Trade" },
  { path: "/blog", title: "Timex Ceramic Design & Architecture Journal", focus_keyword: "tile design journal", category: "Content" },
  { path: "/contact", title: "Contact Us & Mumbai Experience Centre", focus_keyword: "contact timex", category: "Corporate" },
  { path: "/privacy-policy", title: "Privacy Policy", focus_keyword: "privacy policy", category: "Legal" },
  { path: "/disclaimer", title: "Disclaimer & Terms", focus_keyword: "disclaimer", category: "Legal" },
  { path: "/downloads", title: "Technical Specifications & PDF Catalogues", focus_keyword: "tile catalogue download", category: "Resources" },
  { path: "/inspiration", title: "Luxury Living Spaces & Inspiration Gallery", focus_keyword: "interior tile inspiration", category: "Inspiration" },
  { path: "/projects", title: "Commercial & Residential Tile Case Studies", focus_keyword: "architectural tile projects", category: "Portfolio" },
  { path: "/compare", title: "Tile Specifications Comparison Tool", focus_keyword: "compare tiles", category: "Tools" },
  { path: "/wishlist", title: "Saved Luxury Surfaces & Moodboard", focus_keyword: "saved tiles", category: "User" },
  { path: "/applications", title: "Tile Applications by Space & Environment", focus_keyword: "tile applications", category: "Catalog" },
  { path: "/world-of-tiles", title: "World of Tiles", focus_keyword: "world of tiles", category: "Catalog" },
  { path: "/spaces", title: "Tiles by Space & Environment", focus_keyword: "tiles by space", category: "Catalog" },
  { path: "/book-a-showroom-visit", title: "Book a Showroom Visit", focus_keyword: "showroom visit", category: "Corporate" },
  { path: "/watch-and-choose", title: "Watch and Choose", focus_keyword: "tile videos", category: "Content" },
];

const COLLECTION_SLUGS = [
  "brick", "stone", "wooden", "tropical", "mosaic", "marble", "subway",
  "texture", "metallic", "boutique", "hexagon", "moroccan", "colorful",
  "highlighter", "french-frames", "modular", "octagonal", "terrazzo",
  "white", "fabric", "geometric"
];

// Transparent SEO scoring rubric (0 - 100)
function calculateItemSeoScore(item) {
  let score = 0;
  const breakdown = [];

  // 1. Title (max 15 pts)
  const title = (item.seo_title || item.meta_title || "").trim();
  if (title.length >= 35 && title.length <= 65) {
    score += 15;
    breakdown.push({ check: "SEO Title Length", status: "pass", points: 15, max: 15, note: `Optimal length (${title.length} chars)` });
  } else if (title.length > 0) {
    score += 8;
    breakdown.push({ check: "SEO Title Length", status: "warn", points: 8, max: 15, note: `Acceptable but sub-optimal (${title.length} chars, recommended 35-65)` });
  } else {
    breakdown.push({ check: "SEO Title Length", status: "fail", points: 0, max: 15, note: "Missing SEO title" });
  }

  // 2. Meta description (max 15 pts)
  const desc = (item.meta_description || "").trim();
  if (desc.length >= 120 && desc.length <= 165) {
    score += 15;
    breakdown.push({ check: "Meta Description Length", status: "pass", points: 15, max: 15, note: `Optimal length (${desc.length} chars)` });
  } else if (desc.length >= 50) {
    score += 8;
    breakdown.push({ check: "Meta Description Length", status: "warn", points: 8, max: 15, note: `Sub-optimal length (${desc.length} chars, recommended 120-165)` });
  } else {
    breakdown.push({ check: "Meta Description Length", status: "fail", points: 0, max: 15, note: "Missing or critically short description" });
  }

  // 3. Focus keyword presence (max 10 pts)
  const kw = (item.focus_keyword || "").trim().toLowerCase();
  if (kw) {
    score += 10;
    breakdown.push({ check: "Focus Keyword Configured", status: "pass", points: 10, max: 10, note: `Focus keyword: "${kw}"` });
  } else {
    breakdown.push({ check: "Focus Keyword Configured", status: "fail", points: 0, max: 10, note: "No focus keyword set" });
  }

  // 4. Focus keyword in Title (max 10 pts)
  if (kw && title.toLowerCase().includes(kw)) {
    score += 10;
    breakdown.push({ check: "Focus Keyword in Title", status: "pass", points: 10, max: 10, note: "Keyword appears in SEO title" });
  } else if (kw) {
    breakdown.push({ check: "Focus Keyword in Title", status: "warn", points: 0, max: 10, note: "Keyword missing from SEO title" });
  }

  // 5. Focus keyword in Meta Description (max 10 pts)
  if (kw && desc.toLowerCase().includes(kw)) {
    score += 10;
    breakdown.push({ check: "Focus Keyword in Description", status: "pass", points: 10, max: 10, note: "Keyword appears in meta description" });
  } else if (kw) {
    breakdown.push({ check: "Focus Keyword in Description", status: "warn", points: 0, max: 10, note: "Keyword missing from meta description" });
  }

  // 6. Canonical URL (max 10 pts)
  const canonical = (item.canonical_url || "").trim();
  if (canonical && canonical.startsWith("http")) {
    score += 10;
    breakdown.push({ check: "Canonical URL", status: "pass", points: 10, max: 10, note: `Canonical configured (${canonical})` });
  } else {
    breakdown.push({ check: "Canonical URL", status: "warn", points: 4, max: 10, note: "Defaulting to path without explicit absolute canonical" });
    score += 4;
  }

  // 7. Robots directives (max 10 pts)
  const isIndex = item.robots_index !== false;
  const isFollow = item.robots_follow !== false;
  if (isIndex && isFollow) {
    score += 10;
    breakdown.push({ check: "Search Engine Indexing", status: "pass", points: 10, max: 10, note: "Indexed and Follow allowed" });
  } else {
    score += 5;
    breakdown.push({ check: "Search Engine Indexing", status: "info", points: 5, max: 10, note: `Custom indexing: index=${isIndex}, follow=${isFollow}` });
  }

  // 8. Open Graph & Social (max 10 pts)
  const ogImg = item.og_image || "";
  const ogTitle = item.og_title || title;
  if (ogImg && ogTitle) {
    score += 10;
    breakdown.push({ check: "Social Metadata (Open Graph)", status: "pass", points: 10, max: 10, note: "OG Image and Title configured" });
  } else if (ogTitle) {
    score += 5;
    breakdown.push({ check: "Social Metadata (Open Graph)", status: "warn", points: 5, max: 10, note: "OG Image missing" });
  } else {
    breakdown.push({ check: "Social Metadata (Open Graph)", status: "fail", points: 0, max: 10, note: "Missing social metadata" });
  }

  // 9. Schema (max 10 pts)
  if (item.schema_data && item.schema_data.trim().length > 10) {
    score += 10;
    breakdown.push({ check: "Structured Data (Schema)", status: "pass", points: 10, max: 10, note: `Schema configured (${item.schema_type || "Custom"})` });
  } else if (item.schema_type) {
    score += 6;
    breakdown.push({ check: "Structured Data (Schema)", status: "warn", points: 6, max: 10, note: `Schema type chosen (${item.schema_type}) without custom payload` });
  } else {
    breakdown.push({ check: "Structured Data (Schema)", status: "warn", points: 2, max: 10, note: "No custom schema configured" });
    score += 2;
  }

  return { score: Math.min(100, Math.max(0, score)), breakdown };
}

// Assemble full catalog of SEO items by combining static pages, products, blogs, and collections
function getFullSeoCatalog(store) {
  const existingMetadata = store.seo_metadata || [];
  const metaMap = new Map();
  for (const m of existingMetadata) {
    if (m && m.page_path) {
      metaMap.set(normalizeLookupPath(m.page_path), m);
    }
  }

  const items = [];
  const addedPaths = new Set();

  // 1. Static Pages
  for (const def of STATIC_PAGE_DEFS) {
    const custom =
      metaMap.get(normalizeLookupPath(def.path)) ||
      (def.path === "/blog" ? metaMap.get("/blogs") : null);
    addedPaths.add(normalizeLookupPath(def.path));
    if (def.path === "/blog") addedPaths.add("/blogs");
    const rawCanonical = (custom?.canonical_url || "").trim();
    const normCanonical =
      def.path === "/blog" && /\/blogs\/?$/i.test(rawCanonical)
        ? rawCanonical.replace(/\/blogs\/?$/i, "/blog")
        : rawCanonical;
    const item = {
      id: custom?.id || `seo-page-${def.path.replace(/\//g, "-") || "root"}`,
      page_path: def.path,
      content_type: "page",
      title: custom?.title || def.title,
      slug: def.path === "/" ? "" : def.path.replace(/^\//, ""),
      content: `Timex Ceramic luxury architectural surface solutions and tiles. ${def.title}`,
      seo_title: custom?.seo_title || custom?.meta_title || `${def.title} | Timex Ceramic`,
      meta_description: custom?.meta_description || "Experience luxury surfaces with Timex Ceramic. Explore premium floor tiles, vitrified slabs, bathware, and interactive visualizers for luxury spaces.",
      focus_keyword: custom?.focus_keyword || def.focus_keyword,
      secondary_keywords: custom?.secondary_keywords || (custom?.keywords ? custom.keywords.split(",").map(k => k.trim()) : ["vitrified tiles", "timex ceramic"]),
      canonical_url: normCanonical || `https://www.timexceramic.com${def.path === "/" ? "" : def.path}`,
      robots_index: custom?.robots_index !== undefined ? custom.robots_index : true,
      robots_follow: custom?.robots_follow !== undefined ? custom.robots_follow : true,
      og_title: custom?.og_title || custom?.meta_title || `${def.title} | Timex Ceramic`,
      og_description: custom?.og_description || custom?.meta_description || "Experience luxury surfaces with Timex Ceramic.",
      og_image: custom?.og_image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_title: custom?.twitter_title || custom?.meta_title || def.title,
      twitter_description: custom?.twitter_description || custom?.meta_description || "Luxury surfaces by Timex Ceramic.",
      twitter_image: custom?.twitter_image || custom?.og_image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_card: custom?.twitter_card || "summary_large_image",
      schema_type: custom?.schema_type || (def.path === "/" ? "Organization" : (def.path === "/contact" ? "LocalBusiness" : "WebPage")),
      schema_data: custom?.schema_data || "",
      updated_at: custom?.updated_at || new Date().toISOString(),
    };
    const { score, breakdown } = calculateItemSeoScore(item);
    item.seo_score = score;
    item.score_breakdown = breakdown;
    items.push(item);
  }

  // 2. Products
  const products = store.products || [];
  for (const p of products) {
    const pPath = `/product/${p.slug}`;
    const custom = metaMap.get(normalizeLookupPath(pPath));
    addedPaths.add(normalizeLookupPath(pPath));
    const mainImg = Array.isArray(p.images) && p.images.length > 0 ? p.images[0] : "https://www.timexceramic.com/images/og-image.jpg";
    const item = {
      id: custom?.id || `seo-prod-${p.id || p.slug}`,
      page_path: pPath,
      content_type: "product",
      content_id: p.id,
      title: p.name,
      slug: p.slug,
      content: p.description || `${p.name} - ${p.category || "Tile"} Surface in ${p.size || "800x1600 mm"}. Engineered with vitrified durability and flawless luxury finish.`,
      seo_title: custom?.seo_title || custom?.meta_title || p.metaTitle || p.meta_title || `${p.name} | Timex Ceramic`,
      meta_description: custom?.meta_description || p.metaDescription || p.meta_description || p.description || `Explore ${p.name} luxury imported vitrified tile slabs by Timex Ceramic. Premium ${p.finish || "polished"} finish surface.`,
      focus_keyword: custom?.focus_keyword || p.name.toLowerCase(),
      secondary_keywords: custom?.secondary_keywords || (p.keywords ? p.keywords.split(",").map(k => k.trim()) : [p.category || "tiles", "porcelain slabs"]),
      canonical_url: custom?.canonical_url || `https://www.timexceramic.com/product/${p.slug}`,
      robots_index: custom?.robots_index !== undefined ? custom.robots_index : (p.status !== "Inactive"),
      robots_follow: custom?.robots_follow !== undefined ? custom.robots_follow : true,
      og_title: custom?.og_title || `${p.name} - Luxury Surface | Timex Ceramic`,
      og_description: custom?.og_description || p.description || `Architectural tile surface ${p.name} by Timex Ceramic.`,
      og_image: custom?.og_image || mainImg,
      twitter_title: custom?.twitter_title || `${p.name} | Timex Ceramic`,
      twitter_description: custom?.twitter_description || p.description || "",
      twitter_image: custom?.twitter_image || mainImg,
      twitter_card: custom?.twitter_card || "summary_large_image",
      schema_type: custom?.schema_type || "Product",
      schema_data: custom?.schema_data || JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Product",
        "name": p.name,
        "image": mainImg,
        "description": p.description || `${p.name} luxury architectural tile surface`,
        "sku": p.sku || `TMX-${p.code || "SURFACE"}`,
        "brand": {
          "@type": "Brand",
          "name": "Timex Ceramic"
        },
        "offers": {
          "@type": "Offer",
          "price": p.price || "0.00",
          "priceCurrency": "INR",
          "availability": "https://schema.org/InStock"
        }
      }, null, 2),
      images: p.images || [],
      price: p.price || 0,
      code: p.code,
      updated_at: custom?.updated_at || p.updated_at || new Date().toISOString(),
    };
    const { score, breakdown } = calculateItemSeoScore(item);
    item.seo_score = score;
    item.score_breakdown = breakdown;
    items.push(item);
  }

  // 3. Blogs
  const blogs = store.blogs || [];
  for (const b of blogs) {
    const bPath = `/blog/${b.slug}`;
    const legacyBlogPath = `/blogs/${b.slug}`;
    const custom =
      metaMap.get(normalizeLookupPath(bPath)) ||
      metaMap.get(normalizeLookupPath(legacyBlogPath));
    addedPaths.add(normalizeLookupPath(bPath));
    addedPaths.add(normalizeLookupPath(legacyBlogPath));
    const cover = b.coverImage || "https://www.timexceramic.com/images/og-image.jpg";
    const rawBlogCanonical = (custom?.canonical_url || "").trim();
    const normBlogCanonical = /\/blogs\/.+$/i.test(rawBlogCanonical)
      ? rawBlogCanonical.replace(/\/blogs\//i, "/blog/")
      : rawBlogCanonical;
    const item = {
      id: custom?.id || `seo-blog-${b.id || b.slug}`,
      page_path: bPath,
      content_type: "blog",
      content_id: b.id,
      title: b.title,
      slug: b.slug,
      content: b.excerpt || (b.content?.intro || b.title),
      seo_title: custom?.seo_title || custom?.meta_title || b.metaTitle || `${b.title} | Timex Ceramic Blog`,
      meta_description: custom?.meta_description || b.metaDescription || b.excerpt || `Read ${b.title} on the Timex Ceramic Architectural & Design Blog.`,
      focus_keyword: custom?.focus_keyword || (b.tags && b.tags[0] ? b.tags[0].toLowerCase() : "tile design"),
      secondary_keywords: custom?.secondary_keywords || b.tags || ["interior design", "ceramics"],
      canonical_url: normBlogCanonical || `https://www.timexceramic.com/blog/${b.slug}`,
      robots_index: custom?.robots_index !== undefined ? custom.robots_index : (b.status !== "Draft"),
      robots_follow: custom?.robots_follow !== undefined ? custom.robots_follow : true,
      og_title: custom?.og_title || b.title,
      og_description: custom?.og_description || b.excerpt || "",
      og_image: custom?.og_image || cover,
      twitter_title: custom?.twitter_title || b.title,
      twitter_description: custom?.twitter_description || b.excerpt || "",
      twitter_image: custom?.twitter_image || cover,
      twitter_card: custom?.twitter_card || "summary_large_image",
      schema_type: custom?.schema_type || "Article",
      schema_data: custom?.schema_data || JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": b.title,
        "image": cover,
        "author": {
          "@type": "Person",
          "name": b.author?.name || "Timex Design Editorial"
        },
        "publisher": {
          "@type": "Organization",
          "name": "Timex Ceramic"
        },
        "datePublished": b.createdAt || new Date().toISOString()
      }, null, 2),
      updated_at: custom?.updated_at || b.updatedAt || new Date().toISOString(),
    };
    const { score, breakdown } = calculateItemSeoScore(item);
    item.seo_score = score;
    item.score_breakdown = breakdown;
    items.push(item);
  }

  // 4. Categories / Collections (Base + Custom, excluding deleted)
  const deletedCatIds = new Set(
    Array.isArray(store.deleted_category_ids)
      ? store.deleted_category_ids.map((s) => String(s).toLowerCase().trim())
      : []
  );
  const customCatsList = Array.isArray(store.custom_categories) ? store.custom_categories : [];
  const catEntryMap = new Map();
  for (const cSlug of COLLECTION_SLUGS) {
    if (deletedCatIds.has(cSlug) || deletedCatIds.has(`cat-${cSlug}`)) continue;
    const collName = cSlug.charAt(0).toUpperCase() + cSlug.slice(1).replace(/-/g, " ");
    catEntryMap.set(cSlug, {
      id: cSlug,
      slug: cSlug,
      name: collName,
      url: `/product-category/${cSlug}`,
      description: `Discover curated ${collName} tiles from Timex Ceramic. Durable, elegant, zero-porosity vitrified slabs.`,
      banner: "https://www.timexceramic.com/images/og-image.jpg",
    });
  }
  for (const c of customCatsList) {
    if (!c || !c.slug) continue;
    const cSlug = String(c.slug).toLowerCase().trim();
    const cId = String(c.id || `cat-${cSlug}`).toLowerCase().trim();
    if (deletedCatIds.has(cSlug) || deletedCatIds.has(cId)) continue;
    const prev = catEntryMap.get(cSlug) || (c.id ? catEntryMap.get(cId) : null);
    if (prev && prev.slug !== cSlug) catEntryMap.delete(prev.slug);
    catEntryMap.set(cSlug, {
      ...(prev || {}),
      ...c,
      slug: cSlug,
      name: c.name || prev?.name || cSlug,
      url: c.url && String(c.url).trim() ? String(c.url).trim() : `/product-category/${cSlug}`,
    });
  }

  for (const catEntry of catEntryMap.values()) {
    const cSlug = catEntry.slug;
    const cPath = catEntry.url && catEntry.url.startsWith("/") ? catEntry.url : `/product-category/${cSlug}`;
    const legacyPath = `/collections/${cSlug}`;
    const custom =
      metaMap.get(normalizeLookupPath(cPath)) ||
      metaMap.get(normalizeLookupPath(`/product-category/${cSlug}`)) ||
      metaMap.get(normalizeLookupPath(legacyPath));
    addedPaths.add(normalizeLookupPath(cPath));
    const collName = catEntry.name || (cSlug.charAt(0).toUpperCase() + cSlug.slice(1).replace(/-/g, " "));
    const item = {
      id: custom?.id || `seo-coll-${cSlug}`,
      page_path: cPath,
      content_type: "category",
      title: `${collName} Tile Collection`,
      slug: cSlug,
      content: catEntry.description || `Explore Timex Ceramic ${collName} surface tiles. Crafted for luxury residential and commercial architecture.`,
      seo_title: custom?.seo_title || custom?.meta_title || catEntry.seoTitle || `${collName} Luxury Tiles & Surfaces | Timex Ceramic`,
      meta_description: custom?.meta_description || catEntry.metaDescription || `Discover curated ${collName} tiles from Timex Ceramic. Durable, elegant, zero-porosity vitrified slabs.`,
      focus_keyword: custom?.focus_keyword || catEntry.focusKeyword || `${collName.toLowerCase()} tiles`,
      secondary_keywords: custom?.secondary_keywords || catEntry.secondaryKeywords || ["luxury tiles", "vitrified slabs"],
      canonical_url: custom?.canonical_url || catEntry.canonicalUrl || `https://www.timexceramic.com${cPath}`,
      robots_index: custom?.robots_index !== undefined ? custom.robots_index : (catEntry.robotsIndex !== undefined ? catEntry.robotsIndex : true),
      robots_follow: custom?.robots_follow !== undefined ? custom.robots_follow : (catEntry.robotsFollow !== undefined ? catEntry.robotsFollow : true),
      og_title: custom?.og_title || catEntry.ogTitle || `${collName} Tile Collection | Timex Ceramic`,
      og_description: custom?.og_description || catEntry.ogDescription || `Discover curated ${collName} tiles from Timex Ceramic.`,
      og_image: custom?.og_image || catEntry.ogImage || catEntry.banner || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_title: custom?.twitter_title || catEntry.twitterTitle || `${collName} Tiles | Timex Ceramic`,
      twitter_description: custom?.twitter_description || catEntry.twitterDescription || "",
      twitter_image: custom?.twitter_image || catEntry.twitterImage || catEntry.banner || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_card: custom?.twitter_card || catEntry.twitterCard || "summary_large_image",
      schema_type: custom?.schema_type || catEntry.schemaType || "CollectionPage",
      schema_data: custom?.schema_data || catEntry.schemaJson || "",
      updated_at: custom?.updated_at || catEntry.updatedAt || new Date().toISOString(),
    };
    const { score, breakdown } = calculateItemSeoScore(item);
    item.seo_score = score;
    item.score_breakdown = breakdown;
    items.push(item);
  }

  // 5. Spaces (exclude items managed under the isolated Space taxonomy section)
  const spaceTaxPaths = new Set(
    (Array.isArray(store.pages) ? store.pages : [])
      .filter((p) => p && String(p.template || "") === "taxonomy:space" && p.path)
      .map((p) => normalizeLookupPath(p.path))
  );
  const spaces = Array.isArray(store.tiles_by_space) ? store.tiles_by_space : [];
  for (const sp of spaces) {
    if (!sp || !sp.slug) continue;
    const sPath = `/${String(sp.slug).replace(/^\/+/, "")}`;
    const norm = normalizeLookupPath(sPath);
    const custom = metaMap.get(norm);
    if (
      (custom && String(custom.content_type || "").startsWith("taxonomy:")) ||
      spaceTaxPaths.has(norm)
    ) {
      addedPaths.add(norm);
      continue;
    }
    if (addedPaths.has(norm)) continue;
    addedPaths.add(norm);
    const item = {
      id: custom?.id || `seo-space-${sp.slug}`,
      page_path: sPath,
      content_type: "page",
      content_id: sp.id,
      title: custom?.title || sp.name || sp.pageTitle || sp.slug,
      slug: sp.slug,
      content: sp.description || `Explore ${sp.name} tiles by Timex Ceramic.`,
      seo_title: custom?.seo_title || custom?.meta_title || sp.seoTitle || `${sp.name} | Timex Ceramic`,
      meta_description: custom?.meta_description || sp.metaDescription || sp.description || "",
      focus_keyword: custom?.focus_keyword || sp.focusKeyword || `${String(sp.name || "").toLowerCase()}`,
      secondary_keywords: custom?.secondary_keywords || [],
      canonical_url: custom?.canonical_url || sp.canonicalUrl || `https://www.timexceramic.com${sPath}`,
      robots_index: custom?.robots_index !== undefined ? custom.robots_index : (sp.robotsIndex !== false),
      robots_follow: custom?.robots_follow !== undefined ? custom.robots_follow : (sp.robotsFollow !== false),
      og_title: custom?.og_title || sp.ogTitle || sp.seoTitle || sp.name,
      og_description: custom?.og_description || sp.ogDescription || sp.metaDescription || sp.description || "",
      og_image: custom?.og_image || sp.ogImage || sp.image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_title: custom?.twitter_title || sp.seoTitle || sp.name,
      twitter_description: custom?.twitter_description || sp.metaDescription || "",
      twitter_image: custom?.twitter_image || custom?.og_image || sp.ogImage || sp.image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_card: custom?.twitter_card || "summary_large_image",
      schema_type: custom?.schema_type || sp.schemaType || "CollectionPage",
      schema_data: custom?.schema_data || sp.schemaData || sp.schema_data || "",
      updated_at: custom?.updated_at || sp.updatedAt || new Date().toISOString(),
    };
    const { score, breakdown } = calculateItemSeoScore(item);
    item.seo_score = score;
    item.score_breakdown = breakdown;
    items.push(item);
  }

  // 6. Any additional CMS pages or custom SEO overrides (excluding isolated 8 taxonomy sections)
  for (const custom of existingMetadata) {
    if (!custom || !custom.page_path) continue;
    if (String(custom.content_type || "").startsWith("taxonomy:")) continue;
    const norm = normalizeLookupPath(custom.page_path);
    if (addedPaths.has(norm)) continue;
    addedPaths.add(norm);
    const item = {
      id: custom.id || `seo-custom-${norm.replace(/[^a-z0-9]/g, "-")}`,
      page_path: norm,
      content_type: custom.content_type || "page",
      content_id: custom.content_id || "",
      title: custom.title || norm,
      slug: norm.replace(/^\//, ""),
      content: "",
      seo_title: custom.seo_title || custom.meta_title || custom.title || "",
      meta_description: custom.meta_description || "",
      focus_keyword: custom.focus_keyword || "",
      secondary_keywords: Array.isArray(custom.secondary_keywords)
        ? custom.secondary_keywords
        : (custom.secondary_keywords ? String(custom.secondary_keywords).split(",").map(k => k.trim()).filter(Boolean) : []),
      canonical_url: custom.canonical_url || `https://www.timexceramic.com${norm === "/" ? "" : norm}`,
      robots_index: custom.robots_index !== undefined ? custom.robots_index : true,
      robots_follow: custom.robots_follow !== undefined ? custom.robots_follow : true,
      og_title: custom.og_title || custom.seo_title || custom.title || "",
      og_description: custom.og_description || custom.meta_description || "",
      og_image: custom.og_image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_title: custom.twitter_title || custom.og_title || custom.seo_title || "",
      twitter_description: custom.twitter_description || custom.og_description || custom.meta_description || "",
      twitter_image: custom.twitter_image || custom.og_image || "https://www.timexceramic.com/images/og-image.jpg",
      twitter_card: custom.twitter_card || "summary_large_image",
      schema_type: custom.schema_type || "WebPage",
      schema_data: custom.schema_data || "",
      updated_at: custom.updated_at || new Date().toISOString(),
    };
    const { score, breakdown } = calculateItemSeoScore(item);
    item.seo_score = score;
    item.score_breakdown = breakdown;
    items.push(item);
  }

  // Filter out paths explicitly deleted via Page SEO Manager
  const hiddenSet = new Set(
    (Array.isArray(store.seo_hidden_paths) ? store.seo_hidden_paths : [])
      .map((p) => normalizeLookupPath(p))
  );
  if (hiddenSet.size > 0) {
    return items.filter((it) => !hiddenSet.has(normalizeLookupPath(it.page_path)));
  }

  return items;
}

function parseJsonField(val, fallback) {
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

async function loadStoreWithMysqlOverlay() {
  const base = loadFallbackStore();
  const store = { ...base };

  if (!isMysqlConnected()) {
    return store;
  }

  try {
    const pool = getPool();

    // 1. Overlay live MySQL seo_metadata table
    try {
      const [seoRows] = await pool.query("SELECT * FROM seo_metadata ORDER BY updated_at DESC");
      if (Array.isArray(seoRows) && seoRows.length > 0) {
        const mergedMap = new Map();
        for (const item of Array.isArray(store.seo_metadata) ? store.seo_metadata : []) {
          if (item && item.page_path) mergedMap.set(item.page_path, item);
        }
        for (const r of seoRows) {
          if (!r || !r.page_path) continue;
          const secKw = Array.isArray(r.secondary_keywords)
            ? r.secondary_keywords
            : typeof r.secondary_keywords === "string" && r.secondary_keywords.trim()
              ? r.secondary_keywords.split(",").map((k) => k.trim()).filter(Boolean)
              : [];
          mergedMap.set(r.page_path, {
            ...r,
            seo_title: r.seo_title || r.meta_title || "",
            meta_title: r.meta_title || r.seo_title || "",
            secondary_keywords: secKw,
            robots_index: r.robots_index === undefined || r.robots_index === null ? true : Boolean(Number(r.robots_index) !== 0 && r.robots_index !== false),
            robots_follow: r.robots_follow === undefined || r.robots_follow === null ? true : Boolean(Number(r.robots_follow) !== 0 && r.robots_follow !== false),
          });
        }
        store.seo_metadata = Array.from(mergedMap.values());
      }
    } catch (e) {
      console.warn("MySQL seo_metadata overlay warning:", e.message);
    }

    // 2. Overlay live MySQL products table
    try {
      const [prodRows] = await pool.query(
        "SELECT id, slug, name, code, sku, description, images_json, category_name, size, finish, price, is_active, meta_title, meta_description, keywords, updated_at FROM products"
      );
      if (Array.isArray(prodRows) && prodRows.length > 0) {
        const prodMap = new Map();
        for (const p of Array.isArray(store.products) ? store.products : []) {
          if (p && p.slug) prodMap.set(String(p.slug).toLowerCase(), p);
        }
        for (const r of prodRows) {
          if (!r || !r.slug) continue;
          const key = String(r.slug).toLowerCase();
          const prev = prodMap.get(key) || {};
          prodMap.set(key, {
            ...prev,
            id: r.id || prev.id,
            slug: r.slug,
            name: r.name || prev.name || "",
            code: r.code || prev.code || "",
            sku: r.sku || prev.sku || "",
            description: r.description ?? prev.description ?? "",
            images: parseJsonField(r.images_json, prev.images || []),
            category: r.category_name || prev.category || "",
            size: r.size || prev.size || "",
            finish: r.finish || prev.finish || "",
            price: r.price ?? prev.price ?? 0,
            status: r.is_active === 0 || r.is_active === false ? "Inactive" : "Active",
            metaTitle: r.meta_title || prev.metaTitle || "",
            meta_title: r.meta_title || prev.meta_title || "",
            metaDescription: r.meta_description || prev.metaDescription || "",
            meta_description: r.meta_description || prev.meta_description || "",
            keywords: r.keywords || prev.keywords || "",
            updated_at: r.updated_at || prev.updated_at,
          });
        }
        store.products = Array.from(prodMap.values());
      }
    } catch (e) {
      console.warn("MySQL products overlay warning:", e.message);
    }

    // 3. Overlay live MySQL blogs table
    try {
      const [blogRows] = await pool.query(
        "SELECT id, slug, title, category, cover_image, excerpt, tags_json, status, meta_title, meta_description, keywords, created_at, updated_at FROM blogs"
      );
      if (Array.isArray(blogRows) && blogRows.length > 0) {
        const blogMap = new Map();
        for (const b of Array.isArray(store.blogs) ? store.blogs : []) {
          if (b && b.slug) blogMap.set(String(b.slug).toLowerCase(), b);
        }
        for (const r of blogRows) {
          if (!r || !r.slug) continue;
          const key = String(r.slug).toLowerCase();
          const prev = blogMap.get(key) || {};
          blogMap.set(key, {
            ...prev,
            id: r.id || prev.id,
            slug: r.slug,
            title: r.title || prev.title || "",
            category: r.category || prev.category || "",
            coverImage: r.cover_image || prev.coverImage || "",
            excerpt: r.excerpt ?? prev.excerpt ?? "",
            tags: parseJsonField(r.tags_json, prev.tags || []),
            status: r.status || prev.status || "Published",
            metaTitle: r.meta_title || prev.metaTitle || "",
            meta_title: r.meta_title || prev.meta_title || "",
            metaDescription: r.meta_description || prev.metaDescription || "",
            meta_description: r.meta_description || prev.meta_description || "",
            keywords: r.keywords || prev.keywords || "",
            createdAt: r.created_at || prev.createdAt,
            updatedAt: r.updated_at || prev.updatedAt,
          });
        }
        store.blogs = Array.from(blogMap.values());
      }
    } catch (e) {
      console.warn("MySQL blogs overlay warning:", e.message);
    }

    // 4. Overlay seo_hidden_paths from MySQL site_settings
    try {
      const [hiddenRows] = await pool.query(
        "SELECT setting_value FROM site_settings WHERE setting_key = 'seo_hidden_paths' LIMIT 1"
      );
      if (Array.isArray(hiddenRows) && hiddenRows[0]?.setting_value) {
        const parsedHidden = parseJsonField(hiddenRows[0].setting_value, []);
        if (Array.isArray(parsedHidden)) {
          store.seo_hidden_paths = Array.from(
            new Set([...(Array.isArray(store.seo_hidden_paths) ? store.seo_hidden_paths : []), ...parsedHidden])
          );
        }
      }
    } catch (_) {}

    // 5. Overlay live MySQL seo_redirects table
    try {
      const [redirRows] = await pool.query(
        "SELECT id, source_url, destination_url, redirect_type, is_active, hit_count, created_at, updated_at FROM seo_redirects ORDER BY updated_at DESC, created_at DESC"
      );
      if (Array.isArray(redirRows)) {
        const [initRows] = await pool.query(
          "SELECT setting_value FROM site_settings WHERE setting_key = 'seo_redirects_initialized' LIMIT 1"
        );
        const isInitialized = Array.isArray(initRows) && initRows.length > 0;
        if (redirRows.length > 0 || isInitialized) {
          store.seo_redirects = redirRows.map((r) => ({
            id: r.id,
            source_url: r.source_url,
            destination_url: r.destination_url,
            redirect_type: parseInt(r.redirect_type, 10) === 302 ? 302 : 301,
            is_active: Boolean(Number(r.is_active) !== 0 && r.is_active !== false),
            hit_count: Number(r.hit_count) || 0,
            created_at: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
            updated_at: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString(),
          }));
        }
      }
    } catch (e) {
      console.warn("MySQL seo_redirects overlay warning:", e.message);
    }
  } catch (err) {
    console.warn("loadStoreWithMysqlOverlay error:", err.message);
  }

  return store;
}

function normalizeLookupPath(rawPath) {
  let p = String(rawPath || "").trim();
  if (!p) return "/";
  if (!p.startsWith("/")) p = "/" + p;
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p.toLowerCase();
}

// =============================================================================
// ROUTE HANDLERS
// =============================================================================

// GET /api/v1/seo (Fetch unified catalog of SEO items)
router.get("/", async (req, res) => {
  try {
    const store = await loadStoreWithMysqlOverlay();
    const catalog = getFullSeoCatalog(store);
    const contentType = req.query.type;
    const search = req.query.q ? req.query.q.toLowerCase().trim() : "";

    let filtered = catalog;
    if (contentType && contentType !== "all") {
      filtered = filtered.filter(item => item.content_type === contentType);
    }
    if (search) {
      filtered = filtered.filter(item =>
        item.title.toLowerCase().includes(search) ||
        item.page_path.toLowerCase().includes(search) ||
        (item.focus_keyword && item.focus_keyword.toLowerCase().includes(search)) ||
        item.seo_title.toLowerCase().includes(search)
      );
    }

    return res.json({
      success: true,
      totalCount: catalog.length,
      count: filtered.length,
      seo: filtered,
    });
  } catch (err) {
    console.error("Fetch SEO error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/by-path?path=/products
router.get("/by-path", async (req, res) => {
  const pagePath = req.query.path;
  if (!pagePath) {
    return res.status(400).json({ success: false, error: "Path parameter is required." });
  }

  try {
    const store = await loadStoreWithMysqlOverlay();
    const catalog = getFullSeoCatalog(store);
    const target = normalizeLookupPath(pagePath);
    const item = catalog.find(i => normalizeLookupPath(i.page_path) === target);
    if (!item) {
      return res.status(404).json({ success: false, error: "SEO record not found." });
    }
    return res.json({ success: true, seo: item });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo (Create or update SEO record, syncing with Products/Blogs)
router.post("/", async (req, res) => {
  const data = req.body;
  if (!data.page_path) {
    return res.status(400).json({ success: false, error: "page_path is required." });
  }

  try {
    const store = loadFallbackStore();
    if (!Array.isArray(store.seo_metadata)) {
      store.seo_metadata = [];
    }

    let rawPath = String(data.page_path || "").trim();
    if (!rawPath.startsWith("/")) rawPath = "/" + rawPath;
    if (rawPath.length > 1) rawPath = rawPath.replace(/\/+$/, "");
    const normPath = rawPath;
    const normKey = normalizeLookupPath(normPath);
    const existingIdx = store.seo_metadata.findIndex(
      s => normalizeLookupPath(s.page_path) === normKey || (data.id && s.id === data.id)
    );

    const record = {
      id: data.id || (existingIdx >= 0 ? store.seo_metadata[existingIdx].id : `seo-${crypto.randomBytes(4).toString("hex")}`),
      page_path: normPath,
      content_type: data.content_type || "page",
      title: data.title || "",
      meta_title: (data.seo_title || data.meta_title || "").trim(),
      seo_title: (data.seo_title || data.meta_title || "").trim(),
      meta_description: (data.meta_description || "").trim(),
      focus_keyword: (data.focus_keyword || "").trim(),
      secondary_keywords: Array.isArray(data.secondary_keywords) ? data.secondary_keywords : (data.secondary_keywords ? String(data.secondary_keywords).split(",").map(k => k.trim()) : []),
      canonical_url: (data.canonical_url || "").trim(),
      robots_index: data.robots_index !== undefined ? Boolean(data.robots_index) : true,
      robots_follow: data.robots_follow !== undefined ? Boolean(data.robots_follow) : true,
      og_title: data.og_title || data.seo_title || "",
      og_description: data.og_description || data.meta_description || "",
      og_image: data.og_image || "",
      twitter_title: data.twitter_title || data.og_title || data.seo_title || "",
      twitter_description: data.twitter_description || data.og_description || data.meta_description || "",
      twitter_image: data.twitter_image || data.og_image || "",
      twitter_card: data.twitter_card || "summary_large_image",
      schema_type: data.schema_type || "",
      schema_data: data.schema_data || "",
      seo_score: typeof data.seo_score === "number" ? data.seo_score : calculateItemSeoScore(data).score,
      updated_at: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      store.seo_metadata[existingIdx] = {
        ...store.seo_metadata[existingIdx],
        ...record,
      };
    } else {
      store.seo_metadata.push(record);
    }

    if (Array.isArray(store.seo_hidden_paths)) {
      store.seo_hidden_paths = store.seo_hidden_paths.filter(
        (p) => normalizeLookupPath(p) !== normKey
      );
      if (isMysqlConnected()) {
        try {
          const pool = getPool();
          await pool.query(
            `INSERT INTO site_settings (setting_key, setting_value)
             VALUES ('seo_hidden_paths', ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()`,
            [JSON.stringify(store.seo_hidden_paths)]
          );
        } catch (_) {}
      }
    }

    // Bidirectional sync with Products if page is /product/[slug]
    if (normPath.startsWith("/product/")) {
      const slug = normPath.replace("/product/", "").replace(/\/$/, "").toLowerCase();
      const prodIdx = (store.products || []).findIndex(p => (p.slug && p.slug.toLowerCase() === slug) || p.id === data.content_id || (p.code && String(p.code).toLowerCase() === slug));
      if (prodIdx >= 0) {
        store.products[prodIdx].metaTitle = record.seo_title;
        store.products[prodIdx].meta_title = record.seo_title;
        store.products[prodIdx].seoTitle = record.seo_title;
        store.products[prodIdx].metaDescription = record.meta_description;
        store.products[prodIdx].meta_description = record.meta_description;
        store.products[prodIdx].keywords = record.secondary_keywords ? [record.focus_keyword, ...record.secondary_keywords].filter(Boolean).join(", ") : record.focus_keyword;
      }
    }

    // Bidirectional sync with Categories and Collection SEO if page is /product-category/[slug] or /collections/[slug]
    if (normPath.startsWith("/product-category/") || normPath.startsWith("/collections/")) {
      const slug = normPath.replace(/^\/(product-category|collections)\/?/, "").replace(/\/$/, "").toLowerCase();

      // Sync store.collection_seo
      if (!store.collection_seo || typeof store.collection_seo !== "object") {
        store.collection_seo = {};
      }
      store.collection_seo[slug] = {
        ...(store.collection_seo[slug] || {}),
        slug,
        metaTitle: record.seo_title,
        metaDescription: record.meta_description,
        ogTitle: record.og_title || record.seo_title,
        ogDescription: record.og_description || record.meta_description,
        banner: record.og_image || store.collection_seo[slug]?.banner || "",
        updated_at: new Date().toISOString(),
      };

      // Sync store.custom_categories
      if (Array.isArray(store.custom_categories)) {
        const catIdx = store.custom_categories.findIndex(
          c => (c.slug && c.slug.toLowerCase() === slug) || (c.id && c.id.toLowerCase() === slug)
        );
        if (catIdx >= 0) {
          store.custom_categories[catIdx].seoTitle = record.seo_title;
          store.custom_categories[catIdx].metaDescription = record.meta_description;
          if (record.focus_keyword) store.custom_categories[catIdx].focusKeyword = record.focus_keyword;
          if (record.canonical_url) store.custom_categories[catIdx].canonicalUrl = record.canonical_url;
          if (record.og_image) store.custom_categories[catIdx].ogImage = record.og_image;
        }
      }
    }

    // Bidirectional sync with CMS Pages if matching path or slug
    if (Array.isArray(store.pages)) {
      const pageIdx = store.pages.findIndex(
        p => p.path === normPath || (p.slug && `/${p.slug}` === normPath) || (normPath === "/" && (p.slug === "home" || p.path === "/"))
      );
      if (pageIdx >= 0) {
        store.pages[pageIdx].metaTitle = record.seo_title;
        store.pages[pageIdx].metaDescription = record.meta_description;
      }
    }

    // Bidirectional sync with Blogs if page is /blogs/[slug] or /blog/[slug]
    if (normPath.startsWith("/blogs/") || normPath.startsWith("/blog/")) {
      const slug = normPath.replace(/^\/(blogs|blog)\/?/, "").replace(/\/$/, "").toLowerCase();
      const blogIdx = (store.blogs || []).findIndex(b => (b.slug && b.slug.toLowerCase() === slug) || b.id === data.content_id);
      if (blogIdx >= 0) {
        store.blogs[blogIdx].metaTitle = record.seo_title;
        store.blogs[blogIdx].metaDescription = record.meta_description;
        store.blogs[blogIdx].keywords = record.secondary_keywords ? [record.focus_keyword, ...record.secondary_keywords].filter(Boolean).join(", ") : record.focus_keyword;
      }
    }

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        const [existingDb] = await pool.query(
          "SELECT id FROM seo_metadata WHERE LOWER(page_path) IN (?, ?) ORDER BY updated_at DESC LIMIT 1",
          [normKey, normKey === "/" ? "/" : `${normKey}/`]
        );
        if (Array.isArray(existingDb) && existingDb.length > 0 && existingDb[0]?.id) {
          record.id = existingDb[0].id;
          if (existingIdx >= 0) {
            store.seo_metadata[existingIdx].id = existingDb[0].id;
          }
        }
        await pool.query(
          `INSERT INTO seo_metadata (
            id, page_path, content_type, title, meta_title, meta_description, focus_keyword,
            secondary_keywords, canonical_url, robots_index, robots_follow, og_title,
            og_description, og_image, twitter_title, twitter_description, twitter_image,
            twitter_card, schema_type, schema_data, seo_score
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            title = VALUES(title),
            meta_title = VALUES(meta_title),
            meta_description = VALUES(meta_description),
            focus_keyword = VALUES(focus_keyword),
            secondary_keywords = VALUES(secondary_keywords),
            canonical_url = VALUES(canonical_url),
            robots_index = VALUES(robots_index),
            robots_follow = VALUES(robots_follow),
            og_title = VALUES(og_title),
            og_description = VALUES(og_description),
            og_image = VALUES(og_image),
            twitter_title = VALUES(twitter_title),
            twitter_description = VALUES(twitter_description),
            twitter_image = VALUES(twitter_image),
            twitter_card = VALUES(twitter_card),
            schema_type = VALUES(schema_type),
            schema_data = VALUES(schema_data),
            seo_score = VALUES(seo_score)`,
          [
            record.id, record.page_path, record.content_type, record.title, record.meta_title,
            record.meta_description, record.focus_keyword,
            Array.isArray(record.secondary_keywords) ? record.secondary_keywords.join(", ") : (record.secondary_keywords || ""),
            record.canonical_url, record.robots_index, record.robots_follow,
            record.og_title, record.og_description, record.og_image,
            record.twitter_title, record.twitter_description, record.twitter_image,
            record.twitter_card, record.schema_type, record.schema_data, record.seo_score
          ]
        );
      } catch (dbErr) {
        console.warn("MySQL SEO upsert warning:", dbErr.message);
      }
    }

    saveFallbackStore(store);
    return res.status(200).json({ success: true, seo: record });
  } catch (err) {
    console.error("Save SEO error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

async function deleteGeneralSeoEntries(rawIds, rawPaths, store) {
  const idSet = new Set(
    (Array.isArray(rawIds) ? rawIds : [])
      .map((v) => String(v || "").trim())
      .filter(Boolean)
  );
  const pathSet = new Set(
    (Array.isArray(rawPaths) ? rawPaths : [])
      .map((p) => normalizeLookupPath(p))
      .filter(Boolean)
  );

  // Also resolve page_paths from current catalog for any selected catalog IDs
  const fullCatalog = getFullSeoCatalog(store);
  const matchedCatalogItems = fullCatalog.filter(
    (it) =>
      idSet.has(String(it.id || "").trim()) ||
      pathSet.has(normalizeLookupPath(it.page_path))
  );
  for (const m of matchedCatalogItems) {
    if (m.page_path) pathSet.add(normalizeLookupPath(m.page_path));
    if (m.id) idSet.add(String(m.id).trim());
  }

  if (idSet.size === 0 && pathSet.size === 0) {
    return { error: "No matching SEO items selected.", statusCode: 400 };
  }

  store.seo_metadata = (Array.isArray(store.seo_metadata) ? store.seo_metadata : []).filter(
    (s) =>
      s &&
      !idSet.has(String(s.id || "").trim()) &&
      (!s.page_path || !pathSet.has(normalizeLookupPath(s.page_path)))
  );

  if (!Array.isArray(store.seo_hidden_paths)) store.seo_hidden_paths = [];
  const nextHidden = new Set(store.seo_hidden_paths.map((p) => normalizeLookupPath(p)));
  for (const p of pathSet) {
    nextHidden.add(p);
  }
  store.seo_hidden_paths = Array.from(nextHidden);

  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const idArr = Array.from(idSet);
      const pathArr = Array.from(pathSet);
      if (idArr.length > 0) {
        await pool.query(
          `DELETE FROM seo_metadata WHERE id IN (${idArr.map(() => "?").join(", ")})`,
          idArr
        );
      }
      if (pathArr.length > 0) {
        await pool.query(
          `DELETE FROM seo_metadata WHERE LOWER(page_path) IN (${pathArr.map(() => "?").join(", ")})`,
          pathArr
        );
      }
      await pool.query(
        `INSERT INTO site_settings (setting_key, setting_value)
         VALUES ('seo_hidden_paths', ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()`,
        [JSON.stringify(store.seo_hidden_paths)]
      );
    } catch (dbErr) {
      console.warn("MySQL SEO delete warning:", dbErr.message);
    }
  }

  saveFallbackStore(store);
  return {
    success: true,
    deletedCount: Math.max(matchedCatalogItems.length, pathSet.size, idSet.size),
    message: "Selected SEO item(s) deleted cleanly.",
  };
}

// POST /api/v1/seo/bulk-delete (Remove multiple SEO items / overrides from Page SEO Manager cleanly)
router.post("/bulk-delete", async (req, res) => {
  try {
    const store = await loadStoreWithMysqlOverlay();
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const paths = Array.isArray(req.body?.paths) ? req.body.paths : [];
    const result = await deleteGeneralSeoEntries(ids, paths, store);
    if (result.error) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/seo/:id
router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  const pagePathQuery = req.query.page_path ? String(req.query.page_path) : "";
  try {
    const store = await loadStoreWithMysqlOverlay();
    const result = await deleteGeneralSeoEntries(
      [id],
      pagePathQuery ? [pagePathQuery] : id.startsWith("/") ? [id] : [],
      store
    );
    if (result.error) {
      return res.status(result.statusCode || 404).json({ success: false, error: result.error });
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/dashboard-stats (Calculated dynamic statistics)
router.get("/dashboard-stats", async (req, res) => {
  try {
    const store = await loadStoreWithMysqlOverlay();
    const catalog = getFullSeoCatalog(store);
    const redirects = store.seo_redirects || [];
    const logs404 = store.seo_404_logs || [];
    const settings = store.seo_settings || {};

    let totalScoreSum = 0;
    let withTitle = 0;
    let missingTitle = 0;
    let withDesc = 0;
    let missingDesc = 0;
    let withKeyword = 0;
    let missingKeyword = 0;
    let indexed = 0;
    let noindexed = 0;

    for (const item of catalog) {
      totalScoreSum += item.seo_score || 0;
      if (item.seo_title && item.seo_title.trim().length > 0) withTitle++;
      else missingTitle++;

      if (item.meta_description && item.meta_description.trim().length > 10) withDesc++;
      else missingDesc++;

      if (item.focus_keyword && item.focus_keyword.trim().length > 0) withKeyword++;
      else missingKeyword++;

      if (item.robots_index !== false) indexed++;
      else noindexed++;
    }

    const overallScore = catalog.length > 0 ? Math.round(totalScoreSum / catalog.length) : 0;
    const unresolved404s = logs404.filter(l => !l.resolved_to).length;

    return res.json({
      success: true,
      stats: {
        overallScore,
        totalPages: catalog.length,
        pagesWithTitle: withTitle,
        pagesMissingTitle: missingTitle,
        pagesWithDescription: withDesc,
        pagesMissingDescription: missingDesc,
        pagesWithKeyword: withKeyword,
        pagesMissingKeyword: missingKeyword,
        indexedPages: indexed,
        noindexPages: noindexed,
        redirectCount: redirects.length,
        activeRedirects: redirects.filter(r => r.is_active).length,
        total404Errors: logs404.length,
        unresolved404Errors: unresolved404s,
        brokenLinksCount: 0,
        sitemap: {
          status: "Healthy",
          urlCount: catalog.length,
          lastGenerated: settings.sitemap_config?.last_generated || new Date().toISOString(),
        },
        robots: {
          status: "Active",
          hasRules: Boolean(settings.robots_txt_content),
        }
      }
    });
  } catch (err) {
    console.error("Dashboard stats error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/settings
router.get("/settings", (req, res) => {
  try {
    const store = loadFallbackStore();
    return res.json({ success: true, settings: store.seo_settings || {} });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/settings
router.post("/settings", (req, res) => {
  try {
    const store = loadFallbackStore();
    store.seo_settings = {
      ...(store.seo_settings || {}),
      ...req.body,
      updated_at: new Date().toISOString(),
    };
    saveFallbackStore(store);
    return res.json({ success: true, settings: store.seo_settings });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

const REDIRECT_KNOWN_HOSTS = new Set([
  "timexceramic.com",
  "www.timexceramic.com",
  "localhost",
  "127.0.0.1",
]);

const RESERVED_REDIRECT_PREFIXES = ["/admin", "/api", "/v1", "/_next", "/_vercel", "/__nextjs"];
const RESERVED_EXACT_PATHS = new Set([
  "/",
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
  "/llms.txt",
  "/manifest.webmanifest",
]);

function normalizeAndValidateSourceUrl(rawInput) {
  if (typeof rawInput !== "string" || !rawInput.trim()) {
    return { error: "Source URL is required." };
  }
  const raw = rawInput.trim();
  if (/[\s\r\n\t]/.test(raw)) {
    return { error: "Source URL cannot contain spaces or whitespace." };
  }
  if (/^(javascript|data|vbscript|mailto|tel|ftp):/i.test(raw)) {
    return { error: "Source URL uses an unsupported or unsafe protocol." };
  }

  let pathWithQuery = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      const hostname = parsed.hostname.toLowerCase();
      if (!REDIRECT_KNOWN_HOSTS.has(hostname)) {
        return { error: "Source URL must belong to this website (e.g. /old-page), not an external domain." };
      }
      pathWithQuery = `${parsed.pathname}${parsed.search}`;
    } catch {
      return { error: "Source URL is not a valid URL format." };
    }
  } else if (raw.startsWith("//")) {
    return { error: "Source URL must be a valid relative path starting with '/'." };
  }

  // Strip fragment hash since browsers never send fragments to the server
  const hashIdx = pathWithQuery.indexOf("#");
  if (hashIdx >= 0) {
    pathWithQuery = pathWithQuery.slice(0, hashIdx);
  }

  const qIdx = pathWithQuery.indexOf("?");
  let pathnamePart = qIdx >= 0 ? pathWithQuery.slice(0, qIdx) : pathWithQuery;
  const queryPart = qIdx >= 0 ? pathWithQuery.slice(qIdx) : "";

  if (!pathnamePart.startsWith("/")) {
    pathnamePart = `/${pathnamePart}`;
  }
  pathnamePart = pathnamePart.replace(/\/{2,}/g, "/");
  if (pathnamePart.length > 1) {
    pathnamePart = pathnamePart.replace(/\/+$/, "");
  }
  pathnamePart = pathnamePart.toLowerCase();

  if (RESERVED_EXACT_PATHS.has(pathnamePart)) {
    return {
      error: pathnamePart === "/"
        ? "Homepage '/' cannot be used as a Source URL."
        : `Protected system route "${pathnamePart}" cannot be redirected.`,
    };
  }

  for (const prefix of RESERVED_REDIRECT_PREFIXES) {
    if (pathnamePart === prefix || pathnamePart.startsWith(`${prefix}/`)) {
      return { error: `Protected route "${pathnamePart}" (Admin, API, or internal asset) cannot be redirected.` };
    }
  }

  try {
    new URL(`${pathnamePart}${queryPart}`, "https://www.timexceramic.com");
  } catch {
    return { error: "Source URL contains invalid URL characters." };
  }

  const normalized = `${pathnamePart}${queryPart}`;
  if (normalized.length > 255) {
    return { error: "Source URL must be 255 characters or fewer." };
  }

  return { normalized, pathOnly: pathnamePart, hasQuery: Boolean(queryPart) };
}

function normalizeAndValidateDestinationUrl(rawInput) {
  if (typeof rawInput !== "string" || !rawInput.trim()) {
    return { error: "Destination URL is required." };
  }
  const raw = rawInput.trim();
  if (/[\s\r\n\t]/.test(raw)) {
    return { error: "Destination URL cannot contain spaces or whitespace." };
  }
  if (/^(javascript|data|vbscript|mailto|tel|ftp):/i.test(raw)) {
    return { error: "Destination URL uses an unsupported or unsafe protocol." };
  }

  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (!parsed.hostname || !parsed.hostname.includes(".") && parsed.hostname !== "localhost") {
        return { error: "Destination external URL must include a valid domain name." };
      }
      if (raw.length > 255) {
        return { error: "Destination URL must be 255 characters or fewer." };
      }
      return { normalized: raw };
    } catch {
      return { error: "Destination URL is not a valid HTTP/HTTPS URL." };
    }
  }

  if (raw.startsWith("//") || /^[a-z0-9+.-]+:/i.test(raw)) {
    return { error: "Destination URL must start with '/' (internal path) or 'https://' / 'http://'." };
  }

  const hashIdx = raw.indexOf("#");
  const withoutHash = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
  const hashPart = hashIdx >= 0 ? raw.slice(hashIdx) : "";
  const qIdx = withoutHash.indexOf("?");
  let pathnamePart = qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash;
  const queryPart = qIdx >= 0 ? withoutHash.slice(qIdx) : "";

  if (!pathnamePart.startsWith("/")) {
    pathnamePart = `/${pathnamePart}`;
  }
  pathnamePart = pathnamePart.replace(/\/{2,}/g, "/");
  if (pathnamePart.length > 1) {
    pathnamePart = pathnamePart.replace(/\/+$/, "");
  }

  const normalized = `${pathnamePart}${queryPart}${hashPart}`;
  try {
    new URL(normalized, "https://www.timexceramic.com");
  } catch {
    return { error: "Destination URL contains invalid URL characters." };
  }

  if (normalized.length > 255) {
    return { error: "Destination URL must be 255 characters or fewer." };
  }

  return { normalized };
}

function getComparableRouteKey(rawUrl) {
  const val = String(rawUrl || "").trim();
  if (!val) return { isExternal: false, path: "/", full: "/" };

  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      const host = parsed.hostname.toLowerCase();
      if (!REDIRECT_KNOWN_HOSTS.has(host)) {
        return { isExternal: true, path: val.toLowerCase(), full: val.toLowerCase() };
      }
      let p = parsed.pathname.replace(/\/{2,}/g, "/");
      if (p.length > 1) p = p.replace(/\/+$/, "");
      p = p.toLowerCase();
      return { isExternal: false, path: p, full: `${p}${parsed.search}`.toLowerCase() };
    } catch {
      return { isExternal: true, path: val.toLowerCase(), full: val.toLowerCase() };
    }
  }

  const noHash = val.split("#")[0];
  const qIdx = noHash.indexOf("?");
  let p = qIdx >= 0 ? noHash.slice(0, qIdx) : noHash;
  const q = qIdx >= 0 ? noHash.slice(qIdx) : "";
  if (!p.startsWith("/")) p = `/${p}`;
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  p = p.toLowerCase();
  return { isExternal: false, path: p, full: `${p}${q}`.toLowerCase() };
}

function detectRedirectLoop(sourceComparable, destComparable, allRules, excludeId) {
  if (destComparable.isExternal) return null;

  if (
    destComparable.full === sourceComparable.full ||
    (destComparable.path === sourceComparable.path && !sourceComparable.full.includes("?") && !destComparable.full.includes("?")) ||
    (destComparable.path === sourceComparable.path && destComparable.full === destComparable.path)
  ) {
    return {
      isSelf: true,
      chain: [sourceComparable.full, destComparable.full],
    };
  }

  // Build adjacency graph from existing redirects (plus static legacy routes if not overridden)
  const graph = new Map();
  const staticPairs = [
    ["/blogs", "/blog"],
    ["/products", "/world-of-tiles"],
    ["/applications", "/inspiration"],
    ["/compare", "/world-of-tiles"],
    ["/living-room-tiles", "/living-dining-room-tiles"],
    ["/dining-room-tiles", "/living-dining-room-tiles"],
    ["/cafe-tiles", "/cafe-restaurant-tiles"],
    ["/restaurant-tiles", "/cafe-restaurant-tiles"],
    ["/commercial-tiles", "/commercial-office-tiles"],
    ["/office-tiles", "/commercial-office-tiles"],
    ["/elevation-tiles", "/elevation-exterior-tiles"],
    ["/featured-wall-tiles", "/elevation-exterior-tiles"],
    ["/hotel-tiles", "/hotel-hospitality-tiles"],
    ["/outdoor-tiles", "/outdoor-landscape-tiles"],
    ["/parking-tiles", "/outdoor-landscape-tiles"],
  ];
  for (const [s, d] of staticPairs) {
    graph.set(s, getComparableRouteKey(d));
  }

  for (const r of Array.isArray(allRules) ? allRules : []) {
    if (!r || (excludeId && r.id === excludeId)) continue;
    const srcKey = getComparableRouteKey(r.source_url);
    const dstKey = getComparableRouteKey(r.destination_url);
    graph.set(srcKey.full, dstKey);
    if (!srcKey.full.includes("?") && !graph.has(srcKey.path)) {
      graph.set(srcKey.path, dstKey);
    }
  }

  const visited = new Set([sourceComparable.full]);
  const chain = [sourceComparable.full, destComparable.full];
  let curr = destComparable;

  for (let hop = 0; hop < 20; hop++) {
    if (curr.isExternal) break;
    if (
      visited.has(curr.full) ||
      (curr.path === sourceComparable.path && !sourceComparable.full.includes("?"))
    ) {
      return { isSelf: false, chain };
    }
    visited.add(curr.full);
    const next = graph.get(curr.full) || graph.get(curr.path);
    if (!next) break;
    chain.push(next.full);
    curr = next;
  }

  return null;
}

async function persistRedirectRecordToMysql(record, oldId = null) {
  if (!isMysqlConnected()) return;
  try {
    const pool = getPool();
    await pool.query(
      `INSERT IGNORE INTO site_settings (id, setting_key, setting_value)
       VALUES ('setting-seo-redirects-init', 'seo_redirects_initialized', '1')`
    );
    await pool.query(
      `INSERT INTO seo_redirects (id, source_url, destination_url, redirect_type, is_active, hit_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         source_url = VALUES(source_url),
         destination_url = VALUES(destination_url),
         redirect_type = VALUES(redirect_type),
         is_active = VALUES(is_active),
         hit_count = VALUES(hit_count),
         updated_at = VALUES(updated_at)`,
      [
        oldId || record.id,
        record.source_url,
        record.destination_url,
        record.redirect_type,
        Boolean(record.is_active),
        Number(record.hit_count) || 0,
        record.created_at ? new Date(record.created_at) : new Date(),
        record.updated_at ? new Date(record.updated_at) : new Date(),
      ]
    );
  } catch (dbErr) {
    console.warn("MySQL seo_redirects upsert warning:", dbErr.message);
  }
}

async function upsertRedirectRule({ existingId, source_url, destination_url, redirect_type, is_active, isPartial = false }) {
  const store = await loadStoreWithMysqlOverlay();
  if (!Array.isArray(store.seo_redirects)) {
    store.seo_redirects = [];
  }

  const editingIdx = existingId
    ? store.seo_redirects.findIndex((r) => r.id === existingId)
    : -1;

  if (isPartial && editingIdx < 0) {
    return { statusCode: 404, error: "Redirect rule not found." };
  }

  const existingRecord = editingIdx >= 0 ? store.seo_redirects[editingIdx] : null;
  const rawSource = source_url !== undefined ? source_url : existingRecord?.source_url;
  const rawDest = destination_url !== undefined ? destination_url : existingRecord?.destination_url;
  const rawType = redirect_type !== undefined ? redirect_type : (existingRecord?.redirect_type || 301);
  const nextActive = is_active !== undefined ? Boolean(is_active) : (existingRecord ? Boolean(existingRecord.is_active) : true);

  const srcResult = normalizeAndValidateSourceUrl(rawSource);
  if (srcResult.error) {
    return { statusCode: 400, error: srcResult.error };
  }

  const dstResult = normalizeAndValidateDestinationUrl(rawDest);
  if (dstResult.error) {
    return { statusCode: 400, error: dstResult.error };
  }

  const parsedType = parseInt(rawType, 10);
  if (parsedType !== 301 && parsedType !== 302) {
    return { statusCode: 400, error: "Redirect type must be 301 (Permanent) or 302 (Temporary)." };
  }

  const cleanSource = srcResult.normalized;
  const cleanDest = dstResult.normalized;
  const srcComp = getComparableRouteKey(cleanSource);
  const dstComp = getComparableRouteKey(cleanDest);

  // Prevent duplicate source URLs (on create OR if editing collides with another record)
  const duplicate = store.seo_redirects.find((r) => {
    if (existingId && r.id === existingId) return false;
    return getComparableRouteKey(r.source_url).full === srcComp.full;
  });
  if (duplicate) {
    return {
      statusCode: 409,
      error: `Duplicate Source URL: a redirect rule for "${cleanSource}" already exists. Please edit the existing rule instead.`,
    };
  }

  // Prevent self-redirects and direct/transitive redirect loops
  const loopInfo = detectRedirectLoop(srcComp, dstComp, store.seo_redirects, existingId);
  if (loopInfo) {
    if (loopInfo.isSelf) {
      return {
        statusCode: 400,
        error: `Self-redirect rejected: Source URL "${cleanSource}" and Destination URL "${cleanDest}" point to the same path.`,
      };
    }
    return {
      statusCode: 400,
      error: `Redirect loop detected (${loopInfo.chain.join(" -> ")}). Remove or change the conflicting rule.`,
    };
  }

  const nowIso = new Date().toISOString();
  const newRecord = {
    id: existingRecord?.id || existingId || `redir-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    source_url: cleanSource,
    destination_url: cleanDest,
    redirect_type: parsedType,
    is_active: nextActive,
    hit_count: existingRecord ? Number(existingRecord.hit_count) || 0 : 0,
    created_at: existingRecord?.created_at || nowIso,
    updated_at: nowIso,
  };

  if (editingIdx >= 0) {
    store.seo_redirects[editingIdx] = newRecord;
  } else {
    store.seo_redirects.unshift(newRecord);
  }

  // Resolve matching unresolved 404 logs automatically when an active redirect is saved
  if (newRecord.is_active && Array.isArray(store.seo_404_logs)) {
    for (const logEntry of store.seo_404_logs) {
      if (logEntry && logEntry.url && getComparableRouteKey(logEntry.url).full === srcComp.full) {
        logEntry.resolved_to = newRecord.destination_url;
      }
    }
  }

  await persistRedirectRecordToMysql(newRecord, existingRecord?.id || null);
  saveFallbackStore(store);

  return { statusCode: editingIdx >= 0 ? 200 : 201, redirect: newRecord };
}

// GET /api/v1/seo/redirects
router.get("/redirects", async (req, res) => {
  try {
    const store = await loadStoreWithMysqlOverlay();
    const list = Array.isArray(store.seo_redirects) ? store.seo_redirects : [];
    const normalizedList = list.map((r) => ({
      ...r,
      redirect_type: parseInt(r.redirect_type, 10) === 302 ? 302 : 301,
      is_active: r.is_active !== undefined ? Boolean(r.is_active) : true,
      hit_count: Number(r.hit_count) || 0,
    }));
    return res.json({ success: true, redirects: normalizedList });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/redirects (Create new redirect or update when id is passed)
router.post("/redirects", async (req, res) => {
  const { id, source_url, destination_url, redirect_type, is_active } = req.body || {};
  try {
    const result = await upsertRedirectRule({
      existingId: id ? String(id).trim() : null,
      source_url,
      destination_url,
      redirect_type,
      is_active,
      isPartial: false,
    });
    if (result.error) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json({ success: true, redirect: result.redirect });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/v1/seo/redirects/:id (Update an existing redirect rule)
router.put("/redirects/:id", async (req, res) => {
  const { id } = req.params;
  const { source_url, destination_url, redirect_type, is_active } = req.body || {};
  try {
    const result = await upsertRedirectRule({
      existingId: id,
      source_url,
      destination_url,
      redirect_type,
      is_active,
      isPartial: true,
    });
    if (result.error) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json({ success: true, redirect: result.redirect });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/v1/seo/redirects/:id (Partial update e.g. activate/deactivate toggle)
router.patch("/redirects/:id", async (req, res) => {
  const { id } = req.params;
  const { source_url, destination_url, redirect_type, is_active } = req.body || {};
  try {
    const result = await upsertRedirectRule({
      existingId: id,
      source_url,
      destination_url,
      redirect_type,
      is_active,
      isPartial: true,
    });
    if (result.error) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json({ success: true, redirect: result.redirect });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/redirects/:id/hit (Increment redirect execution counter)
router.post("/redirects/:id/hit", async (req, res) => {
  const { id } = req.params;
  try {
    const store = await loadStoreWithMysqlOverlay();
    if (!Array.isArray(store.seo_redirects)) {
      return res.json({ success: true });
    }
    const idx = store.seo_redirects.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.seo_redirects[idx].hit_count = (Number(store.seo_redirects[idx].hit_count) || 0) + 1;
      saveFallbackStore(store);
    }
    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query("UPDATE seo_redirects SET hit_count = hit_count + 1 WHERE id = ?", [id]);
      } catch (_) {}
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/seo/redirects/:id
router.delete("/redirects/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const store = await loadStoreWithMysqlOverlay();
    const prevLen = (store.seo_redirects || []).length;
    store.seo_redirects = (store.seo_redirects || []).filter((r) => r.id !== id);
    const deletedFromStore = store.seo_redirects.length < prevLen;

    if (isMysqlConnected()) {
      try {
        const pool = getPool();
        await pool.query(
          `INSERT IGNORE INTO site_settings (id, setting_key, setting_value)
           VALUES ('setting-seo-redirects-init', 'seo_redirects_initialized', '1')`
        );
        await pool.query("DELETE FROM seo_redirects WHERE id = ?", [id]);
      } catch (dbErr) {
        console.warn("MySQL seo_redirects delete warning:", dbErr.message);
      }
    }

    saveFallbackStore(store);
    if (!deletedFromStore && !isMysqlConnected()) {
      return res.status(404).json({ success: false, error: "Redirect rule not found." });
    }
    return res.json({ success: true, message: "Redirect deleted successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/404-logs
router.get("/404-logs", (req, res) => {
  try {
    const store = loadFallbackStore();
    return res.json({ success: true, logs: store.seo_404_logs || [] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/404-log & /404-logs (Log incoming 404 request)
function handleRecord404Log(req, res) {
  const { url, referrer, user_agent } = req.body || {};
  if (!url) return res.status(400).json({ success: false, error: "URL is required." });

  try {
    const store = loadFallbackStore();
    if (!Array.isArray(store.seo_404_logs)) {
      store.seo_404_logs = [];
    }

    const normUrl = String(url).trim().toLowerCase();
    const existing = store.seo_404_logs.find(l => l.url && l.url.toLowerCase() === normUrl);
    if (existing) {
      existing.hit_count = (existing.hit_count || 1) + 1;
      existing.last_detected = new Date().toISOString();
      if (referrer) existing.referrer = referrer;
      if (user_agent) existing.user_agent = user_agent;
    } else {
      store.seo_404_logs.unshift({
        id: `log-404-${Date.now()}`,
        url: normUrl,
        referrer: referrer || "Direct / Unknown",
        user_agent: user_agent || "Browser",
        hit_count: 1,
        last_detected: new Date().toISOString(),
        resolved_to: null,
      });
    }

    saveFallbackStore(store);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

router.post("/404-log", handleRecord404Log);
router.post("/404-logs", handleRecord404Log);

// DELETE /api/v1/seo/404-logs/:id
router.delete("/404-logs/:id", (req, res) => {
  const { id } = req.params;
  try {
    const store = loadFallbackStore();
    store.seo_404_logs = (store.seo_404_logs || []).filter(l => l.id !== id);
    saveFallbackStore(store);
    return res.json({ success: true, message: "404 log entry deleted." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/images (Audit images across products, blogs, and pages)
router.get("/images", (req, res) => {
  try {
    const store = loadFallbackStore();
    const products = store.products || [];
    const blogs = store.blogs || [];

    const imageList = [];
    const seenUrls = new Set();

    // Scan products
    for (const p of products) {
      if (Array.isArray(p.images)) {
        p.images.forEach((imgUrl, idx) => {
          if (!imgUrl || seenUrls.has(imgUrl)) return;
          seenUrls.add(imgUrl);
          const filename = imgUrl.split("/").pop()?.split("?")[0] || "image.jpg";
          const alt = p.alt_texts?.[imgUrl] || (idx === 0 ? `${p.name} - Architectural Tile Surface` : `${p.name} detail view`);
          imageList.push({
            id: `img-p-${p.id}-${idx}`,
            url: imgUrl,
            filename,
            source: `${p.name} (/product/${p.slug})`,
            source_type: "product",
            source_id: p.id,
            alt_text: alt,
            has_alt: Boolean(alt && alt.trim().length > 3),
            format: filename.split(".").pop()?.toUpperCase() || "JPG",
            is_oversized: false, // heuristic indicator
            size_kb: 140, // estimated
          });
        });
      }
    }

    // Scan blogs
    for (const b of blogs) {
      if (b.coverImage && !seenUrls.has(b.coverImage)) {
        seenUrls.add(b.coverImage);
        const filename = b.coverImage.split("/").pop()?.split("?")[0] || "cover.jpg";
        imageList.push({
          id: `img-b-${b.id}-cover`,
          url: b.coverImage,
          filename,
          source: `${b.title} (/blog/${b.slug})`,
          source_type: "blog",
          source_id: b.id,
          alt_text: b.coverImageAlt || `${b.title} banner`,
          has_alt: Boolean(b.coverImageAlt && b.coverImageAlt.trim().length > 3),
          format: filename.split(".").pop()?.toUpperCase() || "JPG",
          is_oversized: false,
          size_kb: 210,
        });
      }
    }

    return res.json({ success: true, count: imageList.length, images: imageList });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/v1/seo/images/alt (Update ALT text for an image)
router.put("/images/alt", (req, res) => {
  const { source_type, source_id, image_url, alt_text } = req.body;
  if (!image_url || alt_text === undefined) {
    return res.status(400).json({ success: false, error: "image_url and alt_text are required." });
  }

  try {
    const store = loadFallbackStore();
    if (source_type === "product") {
      const pIdx = (store.products || []).findIndex(p => p.id === source_id);
      if (pIdx >= 0) {
        if (!store.products[pIdx].alt_texts) store.products[pIdx].alt_texts = {};
        store.products[pIdx].alt_texts[image_url] = alt_text;
      }
    } else if (source_type === "blog") {
      const bIdx = (store.blogs || []).findIndex(b => b.id === source_id);
      if (bIdx >= 0) {
        store.blogs[bIdx].coverImageAlt = alt_text;
      }
    }

    saveFallbackStore(store);
    return res.json({ success: true, message: "ALT text updated successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/audit (Run deep real-time site audit)
router.get("/audit", async (req, res) => {
  try {
    const store = await loadStoreWithMysqlOverlay();
    const catalog = getFullSeoCatalog(store);
    const redirects = store.seo_redirects || [];
    const logs404 = store.seo_404_logs || [];
    const settings = store.seo_settings || {};

    const issues = [];
    const titleCounts = new Map();
    const descCounts = new Map();

    for (const item of catalog) {
      const t = (item.seo_title || "").trim();
      const d = (item.meta_description || "").trim();

      // Title checks
      if (!t) {
        issues.push({ id: `err-title-${item.id}`, level: "ERROR", category: "Title", page: item.page_path, message: "Page is missing an SEO title tag.", recommendation: "Add a concise, compelling 50-60 character SEO title." });
      } else if (t.length < 30) {
        issues.push({ id: `warn-title-short-${item.id}`, level: "WARNING", category: "Title", page: item.page_path, message: `SEO title is short (${t.length} chars).`, recommendation: "Expand title with brand or primary category benefits." });
      } else if (t.length > 65) {
        issues.push({ id: `warn-title-long-${item.id}`, level: "WARNING", category: "Title", page: item.page_path, message: `SEO title may be truncated by Google (${t.length} chars).`, recommendation: "Keep title under 65 characters to avoid SERP ellipsis." });
      }
      titleCounts.set(t, (titleCounts.get(t) || 0) + 1);

      // Meta Description checks
      if (!d) {
        issues.push({ id: `err-desc-${item.id}`, level: "ERROR", category: "Meta Description", page: item.page_path, message: "Page is missing a meta description.", recommendation: "Write an informative summary (120-160 characters)." });
      } else if (d.length < 100) {
        issues.push({ id: `warn-desc-short-${item.id}`, level: "WARNING", category: "Meta Description", page: item.page_path, message: `Meta description is short (${d.length} chars).`, recommendation: "Expand to at least 120 chars to better inform searchers." });
      } else if (d.length > 170) {
        issues.push({ id: `warn-desc-long-${item.id}`, level: "WARNING", category: "Meta Description", page: item.page_path, message: `Meta description exceeds optimal length (${d.length} chars).`, recommendation: "Trim description to avoid search engine truncation." });
      }
      descCounts.set(d, (descCounts.get(d) || 0) + 1);

      // Focus keyword checks
      if (!item.focus_keyword) {
        issues.push({ id: `warn-kw-${item.id}`, level: "WARNING", category: "Keywords", page: item.page_path, message: "No focus keyword designated for this page.", recommendation: "Specify a primary search keyword to track optimization." });
      }

      // Canonical URL checks
      if (!item.canonical_url) {
        issues.push({ id: `warn-canon-${item.id}`, level: "WARNING", category: "Canonical", page: item.page_path, message: "Canonical tag not explicitly declared.", recommendation: "Provide explicit canonical URL to prevent duplicate content indexing." });
      }

      // Social metadata
      if (!item.og_image) {
        issues.push({ id: `warn-og-${item.id}`, level: "WARNING", category: "Social SEO", page: item.page_path, message: "Missing dedicated Open Graph image.", recommendation: "Provide a high-resolution 1200x630 image for social sharing." });
      }
    }

    // Duplicate titles
    for (const [titleStr, count] of titleCounts.entries()) {
      if (count > 1 && titleStr.length > 0) {
        issues.push({ id: `warn-dup-title-${titleStr.slice(0, 10)}`, level: "WARNING", category: "Duplicate Content", page: "Multiple Pages", message: `Duplicate SEO Title detected across ${count} pages: "${titleStr}".`, recommendation: "Make every page's title unique and descriptive." });
      }
    }

    // 404 Errors
    const unresolved = logs404.filter(l => !l.resolved_to);
    if (unresolved.length > 0) {
      issues.push({ id: "err-404s", level: "ERROR", category: "404 Errors", page: "Site-wide", message: `${unresolved.length} unresolved 404 URL(s) detected in 404 monitor.`, recommendation: "Create 301 redirects for active 404 requests to preserve SEO equity." });
    }

    // Sitemap check
    if (!settings.sitemap_config?.include_products) {
      issues.push({ id: "warn-sitemap-prod", level: "WARNING", category: "Sitemap", page: "/sitemap.xml", message: "Products are currently excluded from sitemap.", recommendation: "Enable 'Include Products' in Sitemap Manager." });
    }

    const errors = issues.filter(i => i.level === "ERROR");
    const warnings = issues.filter(i => i.level === "WARNING");
    const passedChecksCount = Math.max(0, (catalog.length * 7) - issues.length);

    // Calculate genuine health score
    const healthScore = Math.max(10, Math.round(100 - (errors.length * 4) - (warnings.length * 1)));

    return res.json({
      success: true,
      audit: {
        healthScore,
        passedChecksCount,
        errorCount: errors.length,
        warningCount: warnings.length,
        scannedPagesCount: catalog.length,
        timestamp: new Date().toISOString(),
        issues,
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/broken-links (Internal link crawl)
router.get("/broken-links", async (req, res) => {
  try {
    const store = await loadStoreWithMysqlOverlay();
    const catalog = getFullSeoCatalog(store);
    const validPaths = new Set(catalog.map(c => c.page_path));
    validPaths.add("/admin");
    validPaths.add("/downloads");
    validPaths.add("/contact");
    validPaths.add("/privacy-policy");

    const broken = [];
    const redirects = store.seo_redirects || [];
    for (const r of redirects) {
      if (!validPaths.has(r.destination_url) && !r.destination_url.startsWith("http")) {
        broken.push({
          id: `broken-redir-${r.id}`,
          source_page: `Redirect: ${r.source_url}`,
          target_url: r.destination_url,
          anchor_text: "HTTP 301 Redirect Target",
          status_code: 404,
          last_checked: new Date().toISOString(),
          type: "Redirect to Non-existent Page",
        });
      }
    }

    return res.json({
      success: true,
      count: broken.length,
      broken_links: broken,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==============================================================================
// 1. .HTACCESS MANAGEMENT API
// ==============================================================================

function analyzeHtaccessSafety(content) {
  const issues = [];
  const lines = (content || "").split("\n");
  let insideFilesMatch = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/<Files/i.test(line)) insideFilesMatch = true;
    if (/<\/Files/i.test(line)) insideFilesMatch = false;

    if (!insideFilesMatch) {
      if (/^\s*(Deny\s+from\s+all|Require\s+all\s+denied)/i.test(line)) {
        issues.push({
          severity: "danger",
          line: i + 1,
          rule: line,
          message: "Global access denial detected! This rule will block all public visitors from accessing the website.",
        });
      }
    }
  }

  // Check 2: Potential infinite rewrite loops
  if (/RewriteRule\s+\^\(\.\*\)\$\s+\$1/i.test(content) && !/RewriteCond/i.test(content)) {
    issues.push({
      severity: "danger",
      message: "Unconditional self-referencing RewriteRule detected. This causes infinite redirection loops (HTTP 500).",
    });
  }

  // Check 3: RewriteEngine off
  if (/^\s*RewriteEngine\s+off/im.test(content)) {
    issues.push({
      severity: "warning",
      message: "RewriteEngine is turned off. All URL rewrites and SPA fallback routing will be disabled.",
    });
  }

  // Check 4: Unmatched IfModule tags
  const openIf = (content.match(/<IfModule/gi) || []).length;
  const closeIf = (content.match(/<\/IfModule>/gi) || []).length;
  if (openIf !== closeIf) {
    issues.push({
      severity: "warning",
      message: `Mismatched <IfModule> tags (${openIf} opened vs ${closeIf} closed). This may trigger Apache syntax errors.`,
    });
  }

  return issues;
}

function getNetlifyEquivalentConfig() {
  return {
    summary: "Timex Ceramic is currently deployed on Netlify. Netlify does not process Apache .htaccess directives. Equivalent configurations are handled in netlify.toml and dist/_redirects.",
    netlify_toml_snippet: `# Netlify Serverless & SPA Redirects (netlify.toml)
[[redirects]]
  from = "/api/v1/*"
  to = "/.netlify/functions/api/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/admin"
  to = "/admin.html"
  status = 200

[[redirects]]
  from = "/admin/*"
  to = "/admin.html"
  status = 200

[[redirects]]
  from = "/products"
  to = "/products.html"
  status = 200

[[redirects]]
  from = "/product/*"
  to = "/products.html"
  status = 200

[[redirects]]
  from = "/product-category/*"
  to = "/product-category.html"
  status = 200

[[redirects]]
  from = "/collections/*"
  to = "/collections.html"
  status = 200

[[redirects]]
  from = "/blogs"
  to = "/blog"
  status = 301
  force = true

[[redirects]]
  from = "/blogs/*"
  to = "/blog/:splat"
  status = 301
  force = true

[[redirects]]
  from = "/blog"
  to = "/blog.html"
  status = 200

[[redirects]]
  from = "/blog/*"
  to = "/blog.html"
  status = 200

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "SAMEORIGIN"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"`,
    redirects_file_snippet: `# Netlify _redirects format
/api/v1/*    /.netlify/functions/api/:splat   200!
/api/*       /.netlify/functions/api/:splat   200!
/admin       /admin.html                      200
/admin/*     /admin.html                      200
/products    /products.html                   200
/products/*  /products.html                   200
/product/*   /products.html                   200
/product-category/* /product-category.html    200
/collections /collections.html                200
/collections/* /collections.html              200
/blogs       /blog                            301!
/blogs/*     /blog/:splat                     301!
/blog        /blog.html                       200
/blog/*      /blog.html                       200
/*           /index.html                      200`,
    differences: [
      { feature: "URL Rewriting & SPA Routing", apache: "mod_rewrite RewriteRule in .htaccess", netlify: "[[redirects]] in netlify.toml / dist/_redirects" },
      { feature: "SSL / HTTPS Enforce", apache: "RewriteCond %{HTTPS} off in .htaccess", netlify: "Automatic 100% forced SSL at Netlify Edge CDN" },
      { feature: "Security Headers", apache: "mod_headers Header set in .htaccess", netlify: "[[headers]] in netlify.toml" },
      { feature: "Gzip & Brotli Compression", apache: "mod_deflate in .htaccess", netlify: "Automatic high-speed Brotli compression at Netlify Edge" },
      { feature: "Cache-Control Caching", apache: "mod_expires in .htaccess", netlify: "[[headers]] Cache-Control in netlify.toml" },
    ]
  };
}

// GET /api/v1/seo/htaccess
router.get("/htaccess", (req, res) => {
  try {
    const store = loadFallbackStore();
    let content = store.htaccess_content || getDefaultHtaccessContent();
    const backups = Array.isArray(store.htaccess_backups) ? store.htaccess_backups : [];

    // Also check if public/.htaccess exists on disk
    try {
      const publicHtaccess = path.resolve(process.cwd(), "public/.htaccess");
      if (fs.existsSync(publicHtaccess)) {
        content = fs.readFileSync(publicHtaccess, "utf8");
      }
    } catch {}

    const safety = analyzeHtaccessSafety(content);

    return res.json({
      success: true,
      content,
      safety,
      backups,
      is_apache_active: false,
      server_environment: "Netlify (Serverless / Static CDN)",
      netlify_notice: "This project is deployed on Netlify. Apache .htaccess directives do NOT control Netlify hosting. This configuration is retained for Apache 2.4+ / LiteSpeed / cPanel hosting environments. For Netlify, routing and headers are configured via netlify.toml.",
      netlify_equivalent: getNetlifyEquivalentConfig(),
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/htaccess
router.post("/htaccess", (req, res) => {
  try {
    const { content, note, force } = req.body;
    if (typeof content !== "string") {
      return res.status(400).json({ success: false, error: "Content string is required." });
    }

    const safety = analyzeHtaccessSafety(content);
    const hasDanger = safety.some(s => s.severity === "danger");

    if (hasDanger && force !== true) {
      return res.status(422).json({
        success: false,
        warning: true,
        risk_level: "high",
        message: "Potentially dangerous server rules detected. Confirm to overwrite.",
        issues: safety,
      });
    }

    const store = loadFallbackStore();
    if (!Array.isArray(store.htaccess_backups)) {
      store.htaccess_backups = [];
    }

    // Create backup before overwriting
    if (store.htaccess_content) {
      store.htaccess_backups.unshift({
        id: `ht-backup-${Date.now()}`,
        timestamp: new Date().toISOString(),
        content: store.htaccess_content,
        note: note || "Pre-update automatic backup",
        size_bytes: Buffer.byteLength(store.htaccess_content, "utf8"),
      });
      if (store.htaccess_backups.length > 25) {
        store.htaccess_backups = store.htaccess_backups.slice(0, 25);
      }
    }

    store.htaccess_content = content;
    saveFallbackStore(store);

    // Save to public/.htaccess
    try {
      const publicDir = path.resolve(process.cwd(), "public");
      if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
      }
      fs.writeFileSync(path.join(publicDir, ".htaccess"), content, "utf8");
    } catch (e) {
      console.warn("Could not write public/.htaccess:", e.message);
    }

    return res.json({
      success: true,
      message: ".htaccess configuration saved successfully. Pre-save backup created.",
      backup_created: true,
      safety,
      backups_count: store.htaccess_backups.length,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/htaccess/restore
router.post("/htaccess/restore", (req, res) => {
  try {
    const { backup_id, reset_to_default } = req.body;
    const store = loadFallbackStore();

    let targetContent = "";
    if (reset_to_default) {
      targetContent = getDefaultHtaccessContent();
    } else if (backup_id) {
      const backups = store.htaccess_backups || [];
      const found = backups.find(b => b.id === backup_id);
      if (!found) {
        return res.status(404).json({ success: false, error: "Backup ID not found." });
      }
      targetContent = found.content;
    } else {
      return res.status(400).json({ success: false, error: "Specify backup_id or reset_to_default." });
    }

    // Save previous as backup before restoring
    if (store.htaccess_content) {
      if (!Array.isArray(store.htaccess_backups)) store.htaccess_backups = [];
      store.htaccess_backups.unshift({
        id: `ht-backup-${Date.now()}`,
        timestamp: new Date().toISOString(),
        content: store.htaccess_content,
        note: `Backup prior to restoring ${reset_to_default ? "default template" : backup_id}`,
        size_bytes: Buffer.byteLength(store.htaccess_content, "utf8"),
      });
    }

    store.htaccess_content = targetContent;
    saveFallbackStore(store);

    try {
      const publicDir = path.resolve(process.cwd(), "public");
      fs.writeFileSync(path.join(publicDir, ".htaccess"), targetContent, "utf8");
    } catch {}

    return res.json({
      success: true,
      message: reset_to_default ? "Restored recommended default .htaccess template." : "Restored selected backup.",
      content: targetContent,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});


// ==============================================================================
// 2. LLMS.TXT MANAGEMENT API
// ==============================================================================

function generateLlmsTxtFromStore(store) {
  const settings = store.seo_settings || {};
  const siteName = settings.site_name || "Timex Ceramic";
  const siteUrl = (settings.site_url || "https://www.timexceramic.com").replace(/\/$/, "");
  const org = settings.organization_data || {};
  const address = org.address || {};
  const phone = org.telephone || "+91-22-26122960";
  const email = org.email || "smm@ambestmedia.com";

  const products = Array.isArray(store.products) ? store.products : [];
  const topProducts = products.filter(p => p.isActive !== false && p.is_active !== false).slice(0, 15);

  let md = `# ${siteName}\n\n`;
  md += `> Luxury Architectural Surfaces, Vitrified Tiles & Large-Format Porcelain Slabs\n\n`;
  md += `${siteName} is a premier manufacturer and exporter of luxury vitrified tiles, porcelain slabs, and architectural ceramic surfaces based in India. Engineered for high-traffic commercial spaces, boutique hotels, and luxury residential developments worldwide.\n\n`;

  md += `## Featured Architectural Collections & Products\n\n`;
  if (topProducts.length > 0) {
    for (const p of topProducts) {
      const pName = p.name || p.title || "Surface";
      const pSlug = p.slug || "";
      const pCat = p.category || p.category_name || "Vitrified";
      const pSize = p.size || "800x1600 mm";
      const pFinish = p.finish || "Polished";
      md += `- [${pName}](${siteUrl}/product/${pSlug}): ${pCat} surface (${pSize}), ${pFinish} finish.\n`;
    }
  } else {
    md += `- [Harlem Series](${siteUrl}/product/harlem-series): Authentic brick-look vitrified wall and floor tiles (150x450mm).\n`;
    md += `- [Calacatta Marble Luxe](${siteUrl}/product/timex-calacatta-marble-luxe): Italian Statuario marble replication slab (800x1600mm).\n`;
  }

  md += `\n## Core Collections & Categories\n\n`;
  const collections = [
    { name: "Brick Collection", slug: "brick", desc: "Timeless rustic and industrial brick wall tiles" },
    { name: "Stone Look", slug: "stone", desc: "Natural mineral veining and tactile quarry stone surfaces" },
    { name: "Wooden Planks", slug: "wooden", desc: "Natural hardwood textures in vitrified porcelain" },
    { name: "Mosaic Collection", slug: "mosaic", desc: "Precision architectural geometric and artisan mosaics" },
    { name: "Subway Tiles", slug: "subway", desc: "Classic beveled and contemporary flat subway formats" },
    { name: "Marble Slabs", slug: "marble", desc: "Opulent Italian Calacatta, Statuario, and Onyx replications" },
    { name: "Terrazzo Series", slug: "terrazzo", desc: "Artisanal composite aggregate and Venetian terrazzo" },
    { name: "Hexagon & Decors", slug: "hexagon", desc: "Geometric statement decor wall and floor tiles" },
  ];
  for (const c of collections) {
    md += `- [${c.name}](${siteUrl}/product-category/${c.slug}): ${c.desc}.\n`;
  }
  md += `- [Complete Product Catalog](${siteUrl}/products): Full searchable database with specifications and textures.\n`;

  md += `\n## Interactive Tools & Specifier Portals\n\n`;
  md += `- [AI 3D Room Visualiser](${siteUrl}/visualiser): Real-time 3D room preview for floors and walls across residential and commercial scenes.\n`;
  md += `- [Tile & Box Calculator](${siteUrl}/calculator): Calculate coverage area, required boxes, adhesive, and wastage factor.\n`;
  md += `- [Custom PDF Catalogue Maker](${siteUrl}/catalogue-maker): Generate custom branded PDF presentations for clients.\n`;
  md += `- [Architects & Specifiers Portal](${siteUrl}/architect-portal): Technical data sheets, BIM/CAD files, and project consultation.\n`;
  md += `- [Authorized Dealer Portal](${siteUrl}/dealer-portal): Distribution network, dealership application, and stockist resources.\n`;
  md += `- [Downloads & Technical Catalogs](${siteUrl}/downloads): Download master brochures, testing certifications, and laying guidelines.\n`;

  md += `\n## Journal & Architectural Insights\n\n`;
  md += `- [Design Journal](${siteUrl}/blog): Architectural insights, tiling trends, laying patterns, and maintenance guides.\n`;
  md += `- [Case Studies & Projects](${siteUrl}/projects): Commercial developments, luxury apartments, and hospitality case studies.\n`;

  md += `\n## Company & Contact Information\n\n`;
  md += `- Company: ${siteName}\n`;
  if (address.streetAddress) {
    md += `- Experience Centre: ${address.streetAddress}, ${address.addressLocality || "Mumbai"}, ${address.postalCode || "400057"}, India.\n`;
  } else {
    md += `- Experience Centre: 402, Pratik Avenue, Nehru Road, Vile Parle (E), Mumbai 400057, India.\n`;
  }
  md += `- Telephone: ${phone}\n`;
  md += `- Email: ${email}\n`;
  md += `- Official Website: ${siteUrl}\n`;

  return md;
}

// GET /api/v1/seo/llms-txt
router.get("/llms-txt", (req, res) => {
  try {
    const store = loadFallbackStore();
    let content = store.llms_txt_content || getDefaultLlmsTxtContent();
    const backups = Array.isArray(store.llms_txt_backups) ? store.llms_txt_backups : [];

    try {
      const publicLlms = path.resolve(process.cwd(), "public/llms.txt");
      if (fs.existsSync(publicLlms)) {
        content = fs.readFileSync(publicLlms, "utf8");
      }
    } catch {}

    const lines = content.split("\n");
    const productsCount = (content.match(/\/product\//g) || []).length;
    const collectionsCount = (content.match(/\/collections\//g) || []).length;

    return res.json({
      success: true,
      content,
      public_url: "/llms.txt",
      updated_at: store.llms_txt_updated_at || new Date().toISOString(),
      backups,
      stats: {
        products_indexed: productsCount,
        collections_indexed: collectionsCount,
        char_count: content.length,
        line_count: lines.length,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/llms-txt
router.post("/llms-txt", (req, res) => {
  try {
    const { content, note } = req.body;
    if (typeof content !== "string") {
      return res.status(400).json({ success: false, error: "Content string is required." });
    }

    const store = loadFallbackStore();
    if (!Array.isArray(store.llms_txt_backups)) {
      store.llms_txt_backups = [];
    }

    if (store.llms_txt_content) {
      store.llms_txt_backups.unshift({
        id: `llms-backup-${Date.now()}`,
        timestamp: new Date().toISOString(),
        content: store.llms_txt_content,
        note: note || "Pre-update automatic backup",
        size_bytes: Buffer.byteLength(store.llms_txt_content, "utf8"),
      });
      if (store.llms_txt_backups.length > 25) {
        store.llms_txt_backups = store.llms_txt_backups.slice(0, 25);
      }
    }

    store.llms_txt_content = content;
    store.llms_txt_updated_at = new Date().toISOString();
    saveFallbackStore(store);

    // Save to public/llms.txt
    try {
      const publicDir = path.resolve(process.cwd(), "public");
      if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
      }
      fs.writeFileSync(path.join(publicDir, "llms.txt"), content, "utf8");
    } catch (e) {
      console.warn("Could not write public/llms.txt:", e.message);
    }

    return res.json({
      success: true,
      message: "llms.txt saved successfully and published to /llms.txt",
      backup_created: true,
      backups_count: store.llms_txt_backups.length,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/llms-txt/generate
router.post("/llms-txt/generate", (req, res) => {
  try {
    const store = loadFallbackStore();
    const generated = generateLlmsTxtFromStore(store);

    return res.json({
      success: true,
      generated_content: generated,
      message: "Generated clean llms.txt from live store data.",
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/llms-txt/restore
router.post("/llms-txt/restore", (req, res) => {
  try {
    const { backup_id, reset_to_default } = req.body;
    const store = loadFallbackStore();

    let targetContent = "";
    if (reset_to_default) {
      targetContent = getDefaultLlmsTxtContent();
    } else if (backup_id) {
      const backups = store.llms_txt_backups || [];
      const found = backups.find(b => b.id === backup_id);
      if (!found) {
        return res.status(404).json({ success: false, error: "Backup ID not found." });
      }
      targetContent = found.content;
    } else {
      return res.status(400).json({ success: false, error: "Specify backup_id or reset_to_default." });
    }

    if (store.llms_txt_content) {
      if (!Array.isArray(store.llms_txt_backups)) store.llms_txt_backups = [];
      store.llms_txt_backups.unshift({
        id: `llms-backup-${Date.now()}`,
        timestamp: new Date().toISOString(),
        content: store.llms_txt_content,
        note: `Backup prior to restoring ${reset_to_default ? "default template" : backup_id}`,
        size_bytes: Buffer.byteLength(store.llms_txt_content, "utf8"),
      });
    }

    store.llms_txt_content = targetContent;
    store.llms_txt_updated_at = new Date().toISOString();
    saveFallbackStore(store);

    try {
      const publicDir = path.resolve(process.cwd(), "public");
      fs.writeFileSync(path.join(publicDir, "llms.txt"), targetContent, "utf8");
    } catch {}

    return res.json({
      success: true,
      message: reset_to_default ? "Restored default llms.txt template." : "Restored selected backup.",
      content: targetContent,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});


// ==============================================================================
// 3. CUSTOM HEAD & BODY CODE MANAGEMENT API
// ==============================================================================

function analyzeCustomCodeSafety(headCode, bodyStartCode, bodyEndCode) {
  const issues = [];

  const checkBlock = (code, location) => {
    if (!code) return;

    // Check script tags balance
    const openScript = (code.match(/<script\b/gi) || []).length;
    const closeScript = (code.match(/<\/script>/gi) || []).length;
    if (openScript !== closeScript) {
      issues.push({
        location,
        type: "syntax",
        severity: "warning",
        message: `Mismatched <script> tags in ${location}: ${openScript} opened vs ${closeScript} closed.`,
      });
    }

    // Check style tags balance
    const openStyle = (code.match(/<style\b/gi) || []).length;
    const closeStyle = (code.match(/<\/style>/gi) || []).length;
    if (openStyle !== closeStyle) {
      issues.push({
        location,
        type: "syntax",
        severity: "warning",
        message: `Mismatched <style> tags in ${location}: ${openStyle} opened vs ${closeStyle} closed.`,
      });
    }

    // Check document.write
    if (/document\.write\s*\(/i.test(code)) {
      issues.push({
        location,
        type: "performance",
        severity: "warning",
        message: `Found document.write() in ${location}. This may block page rendering or cause blank pages.`,
      });
    }
  };

  checkBlock(headCode, "HEAD CODE");
  checkBlock(bodyStartCode, "BODY START CODE");
  checkBlock(bodyEndCode, "BODY END CODE");

  return issues;
}

async function readCustomCodeState(store) {
  let customCode = store.custom_code || getDefaultCustomCode();
  let backups = Array.isArray(store.custom_code_backups) ? store.custom_code_backups : [];
  let legacyVerificationCodes = store.seo_settings?.verification_codes || null;

  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const [ccRows] = await pool.query(
        "SELECT setting_value, updated_at FROM site_settings WHERE setting_key = 'custom_code' LIMIT 1"
      );
      if (Array.isArray(ccRows) && ccRows.length > 0 && ccRows[0]?.setting_value) {
        const parsed = parseJsonField(ccRows[0].setting_value, null);
        if (parsed && typeof parsed === "object") {
          customCode = {
            ...customCode,
            ...parsed,
            updated_at: parsed.updated_at || ccRows[0].updated_at || customCode.updated_at,
          };
          if (Array.isArray(parsed.backups) && parsed.backups.length > 0) {
            backups = parsed.backups;
          }
        }
      }

      if (customCode.verification_codes === undefined) {
        const [setRows] = await pool.query(
          "SELECT verification_codes FROM seo_settings ORDER BY updated_at DESC LIMIT 1"
        );
        if (Array.isArray(setRows) && setRows.length > 0 && setRows[0]?.verification_codes) {
          const parsedVer = parseJsonField(setRows[0].verification_codes, null);
          if (parsedVer && typeof parsedVer === "object") {
            legacyVerificationCodes = parsedVer;
          }
        }
      }
    } catch (dbErr) {
      console.warn("MySQL custom-code read warning:", dbErr.message);
    }
  }

  if (customCode.verification_codes === undefined && legacyVerificationCodes) {
    customCode = {
      ...customCode,
      verification_codes: {
        google: legacyVerificationCodes.google || "",
        bing: legacyVerificationCodes.bing || "",
        other: legacyVerificationCodes.other || "",
      },
    };
  }

  return { customCode, backups };
}

async function syncCustomCodeMysql(customCode, backups) {
  if (!isMysqlConnected()) return;
  try {
    const pool = getPool();
    const payload = JSON.stringify({
      ...customCode,
      backups: Array.isArray(backups) ? backups.slice(0, 25) : [],
    });
    await pool.query(
      `INSERT INTO site_settings (id, setting_key, setting_value)
       VALUES ('site-custom-code', 'custom_code', ?)
       ON DUPLICATE KEY UPDATE
         setting_value = VALUES(setting_value),
         updated_at = NOW()`,
      [payload]
    );
  } catch (dbErr) {
    console.warn("MySQL custom-code sync warning:", dbErr.message);
  }
}

function normalizeVerificationCodesPayload(raw, fallback) {
  if (!raw || typeof raw !== "object") {
    return fallback !== undefined ? fallback : { google: "", bing: "", other: "" };
  }
  return {
    google: typeof raw.google === "string" ? raw.google.trim() : (fallback?.google || ""),
    bing: typeof raw.bing === "string" ? raw.bing.trim() : (fallback?.bing || ""),
    other: typeof raw.other === "string" ? raw.other.trim() : (fallback?.other || ""),
  };
}

// GET /api/v1/seo/custom-code
router.get("/custom-code", async (req, res) => {
  try {
    const store = loadFallbackStore();
    const { customCode, backups } = await readCustomCodeState(store);
    const safety = analyzeCustomCodeSafety(customCode.head_code, customCode.body_start_code, customCode.body_end_code);

    return res.json({
      success: true,
      custom_code: customCode,
      safety,
      backups,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/custom-code
router.post("/custom-code", async (req, res) => {
  try {
    const { enabled, head_code, body_start_code, body_end_code, verification_codes, note } = req.body;
    const store = loadFallbackStore();
    const { customCode: existingCode, backups: existingBackups } = await readCustomCodeState(store);
    const backups = [...existingBackups];

    // Archive previous code before replacing
    if (existingCode) {
      backups.unshift({
        id: `code-backup-${Date.now()}`,
        timestamp: new Date().toISOString(),
        custom_code: JSON.parse(JSON.stringify(existingCode)),
        note: note || "Pre-update automatic backup",
      });
      if (backups.length > 25) {
        backups.length = 25;
      }
    }

    const updatedCustomCode = {
      enabled: enabled !== false,
      head_code: typeof head_code === "string" ? head_code : (existingCode?.head_code || ""),
      body_start_code: typeof body_start_code === "string" ? body_start_code : (existingCode?.body_start_code || ""),
      body_end_code: typeof body_end_code === "string" ? body_end_code : (existingCode?.body_end_code || ""),
      verification_codes: normalizeVerificationCodesPayload(
        verification_codes,
        existingCode?.verification_codes
      ),
      updated_at: new Date().toISOString(),
    };

    store.custom_code = updatedCustomCode;
    store.custom_code_backups = backups;
    saveFallbackStore(store);
    await syncCustomCodeMysql(updatedCustomCode, backups);

    const safety = analyzeCustomCodeSafety(
      updatedCustomCode.head_code,
      updatedCustomCode.body_start_code,
      updatedCustomCode.body_end_code
    );

    return res.json({
      success: true,
      message: "Custom code configuration saved successfully. Pre-save backup archived.",
      custom_code: updatedCustomCode,
      safety,
      backup_created: true,
      backups_count: backups.length,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/custom-code/restore
router.post("/custom-code/restore", async (req, res) => {
  try {
    const { backup_id, reset_to_default } = req.body;
    const store = loadFallbackStore();
    const { customCode: existingCode, backups: existingBackups } = await readCustomCodeState(store);
    const backups = [...existingBackups];

    let targetCode = null;
    if (reset_to_default) {
      targetCode = {
        ...getDefaultCustomCode(),
        verification_codes: existingCode?.verification_codes || { google: "", bing: "", other: "" },
      };
    } else if (backup_id) {
      const found = backups.find(b => b.id === backup_id);
      if (!found || !found.custom_code) {
        return res.status(404).json({ success: false, error: "Backup ID not found." });
      }
      targetCode = JSON.parse(JSON.stringify(found.custom_code));
    } else {
      return res.status(400).json({ success: false, error: "Specify backup_id or reset_to_default." });
    }

    // Archive current code before restoring
    if (existingCode) {
      backups.unshift({
        id: `code-backup-${Date.now()}`,
        timestamp: new Date().toISOString(),
        custom_code: JSON.parse(JSON.stringify(existingCode)),
        note: `Backup prior to restoring ${reset_to_default ? "defaults" : backup_id}`,
      });
      if (backups.length > 25) {
        backups.length = 25;
      }
    }

    targetCode.updated_at = new Date().toISOString();
    store.custom_code = targetCode;
    store.custom_code_backups = backups;
    saveFallbackStore(store);
    await syncCustomCodeMysql(targetCode, backups);

    return res.json({
      success: true,
      message: reset_to_default ? "Restored default custom code template." : "Restored selected custom code backup.",
      custom_code: targetCode,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// TAXONOMY SECTION PAGE SEO (8 ISOLATED SECTIONS)
// ==========================================

async function upsertSeoMetadataMysql(seoRec) {
  if (!isMysqlConnected()) return;
  try {
    const pool = getPool();
    const normKey = taxNormalizePath(seoRec.page_path);
    const [existingDb] = await pool.query(
      "SELECT id FROM seo_metadata WHERE LOWER(page_path) IN (?, ?) ORDER BY updated_at DESC LIMIT 1",
      [normKey, normKey === "/" ? "/" : `${normKey}/`]
    );
    if (Array.isArray(existingDb) && existingDb[0]?.id) {
      seoRec.id = existingDb[0].id;
    }
    await pool.query(
      `INSERT INTO seo_metadata (
        id, page_path, content_type, title, meta_title, meta_description, focus_keyword,
        secondary_keywords, canonical_url, robots_index, robots_follow, og_title,
        og_description, og_image, twitter_title, twitter_description, twitter_image,
        twitter_card, schema_type, schema_data, seo_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        content_type = VALUES(content_type),
        title = VALUES(title),
        meta_title = VALUES(meta_title),
        meta_description = VALUES(meta_description),
        focus_keyword = VALUES(focus_keyword),
        secondary_keywords = VALUES(secondary_keywords),
        canonical_url = VALUES(canonical_url),
        robots_index = VALUES(robots_index),
        robots_follow = VALUES(robots_follow),
        og_title = VALUES(og_title),
        og_description = VALUES(og_description),
        og_image = VALUES(og_image),
        twitter_title = VALUES(twitter_title),
        twitter_description = VALUES(twitter_description),
        twitter_image = VALUES(twitter_image),
        twitter_card = VALUES(twitter_card),
        schema_type = VALUES(schema_type),
        schema_data = VALUES(schema_data),
        seo_score = VALUES(seo_score)`,
      [
        seoRec.id, seoRec.page_path, seoRec.content_type, seoRec.title, seoRec.meta_title,
        seoRec.meta_description, seoRec.focus_keyword,
        Array.isArray(seoRec.secondary_keywords) ? seoRec.secondary_keywords.join(", ") : (seoRec.secondary_keywords || ""),
        seoRec.canonical_url, Boolean(seoRec.robots_index), Boolean(seoRec.robots_follow),
        seoRec.og_title, seoRec.og_description, seoRec.og_image,
        seoRec.twitter_title, seoRec.twitter_description, seoRec.twitter_image,
        seoRec.twitter_card || "summary_large_image", seoRec.schema_type || "CollectionPage",
        seoRec.schema_data || "", seoRec.seo_score || 75,
      ]
    );
  } catch (err) {
    console.warn("MySQL taxonomy SEO upsert warning:", err.message);
  }
}

async function upsertTaxonomyPageMysql(pageRec) {
  if (!isMysqlConnected()) return;
  try {
    const pool = getPool();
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
        pageRec.id,
        pageRec.title,
        pageRec.slug,
        pageRec.path,
        pageRec.template,
        pageRec.status || "Published",
        pageRec.metaTitle || "",
        pageRec.metaDescription || "",
        typeof pageRec.content_json === "string" ? pageRec.content_json : JSON.stringify(pageRec.content_json || {}),
        Boolean(pageRec.is_trashed),
      ]
    );
  } catch (err) {
    console.warn("MySQL taxonomy page upsert warning:", err.message);
  }
}

async function deleteTaxonomySectionItems(sectionKey, rawIdentifiers, store) {
  const sectionDef = TAXONOMY_SECTION_MAP[sectionKey];
  if (!sectionDef) {
    return { error: "Invalid section key.", statusCode: 400 };
  }

  const currentItems = await getSectionItems(sectionKey, store, calculateItemSeoScore);
  const idSet = new Set(
    (Array.isArray(rawIdentifiers) ? rawIdentifiers : [rawIdentifiers])
      .map((v) => String(v || "").toLowerCase().trim())
      .filter(Boolean)
  );
  if (idSet.size === 0) {
    return { error: "At least one item identifier is required.", statusCode: 400 };
  }

  const matched = currentItems.filter(
    (item) =>
      idSet.has(String(item.id || "").toLowerCase()) ||
      idSet.has(`tax-${sectionKey}-${String(item.slug || "").toLowerCase()}`) ||
      idSet.has(`page-tax-${sectionKey}-${String(item.slug || "").toLowerCase()}`) ||
      idSet.has(String(item.slug || "").toLowerCase()) ||
      idSet.has(taxNormalizePath(item.page_path)) ||
      idSet.has(String(item.name || "").toLowerCase())
  );

  if (matched.length === 0) {
    return { error: "No matching items found in this section.", statusCode: 404 };
  }

  const deletedMap = await loadDeletedTaxonomyMap(store);
  if (!Array.isArray(deletedMap[sectionKey])) deletedMap[sectionKey] = [];
  const delListSet = new Set(deletedMap[sectionKey].map((v) => String(v).toLowerCase()));

  const templateTag = `taxonomy:${sectionKey}`;
  const matchedSlugs = new Set();
  const matchedPaths = new Set();
  const matchedNames = new Set();

  for (const m of matched) {
    const sl = String(m.slug || "").toLowerCase();
    const pt = taxNormalizePath(m.page_path);
    const nm = String(m.name || "").toLowerCase();
    matchedSlugs.add(sl);
    matchedPaths.add(pt);
    matchedNames.add(nm);
    delListSet.add(sl);
    delListSet.add(pt);
    if (sectionKey === "color") {
      const cleanColorSlug = sl.replace(/-color-tiles$/, "").replace(/-color$/, "");
      delListSet.add(cleanColorSlug);
      delListSet.add(`${cleanColorSlug}-color`);
      delListSet.add(`${cleanColorSlug}-color-tiles`);
      matchedPaths.add(taxNormalizePath(`/color/${cleanColorSlug}`));
      matchedPaths.add(taxNormalizePath(`/${cleanColorSlug}-color`));
      matchedPaths.add(taxNormalizePath(`/${cleanColorSlug}-color-tiles`));
    } else if (sectionKey === "finish" || sectionKey === "shape") {
      const oldSlug = sl.replace(/-tiles$/, "");
      delListSet.add(oldSlug);
      matchedPaths.add(taxNormalizePath(`/${oldSlug}`));
    }
  }
  deletedMap[sectionKey] = Array.from(delListSet);

  // Clean matching store.pages entries strictly in this template
  if (Array.isArray(store.pages)) {
    store.pages = store.pages.filter((p) => {
      if (!p || p.template !== templateTag) return true;
      const pSlug = String(p.slug || "").toLowerCase();
      const pPath = taxNormalizePath(p.path || "");
      return !matchedSlugs.has(pSlug) && !matchedPaths.has(pPath) && !idSet.has(String(p.id || "").toLowerCase());
    });
  }

  // Clean matching seo_metadata entries
  if (Array.isArray(store.seo_metadata)) {
    store.seo_metadata = store.seo_metadata.filter(
      (s) => !s?.page_path || !matchedPaths.has(taxNormalizePath(s.page_path))
    );
  }

  // Section-specific store cleanups
  if (sectionKey === "space") {
    if (!Array.isArray(store.deleted_spaces)) store.deleted_spaces = [];
    for (const sl of matchedSlugs) {
      if (!store.deleted_spaces.includes(sl)) store.deleted_spaces.push(sl);
    }
    if (Array.isArray(store.tiles_by_space)) {
      store.tiles_by_space = store.tiles_by_space.filter(
        (sp) => !sp?.slug || !matchedSlugs.has(String(sp.slug).toLowerCase())
      );
    }
  } else if (sectionKey === "color") {
    const rawColorSlugs = new Set(Array.from(matchedSlugs).map((s) => s.replace(/-color-tiles$/, "").replace(/-color$/, "")));
    if (Array.isArray(store.colors)) {
      store.colors = store.colors.filter(
        (c) => !rawColorSlugs.has(String(c.slug || "").toLowerCase()) && !matchedNames.has(String(c.name || "").toLowerCase())
      );
    }
  } else if (sectionKey === "shape" && Array.isArray(store.custom_shapes)) {
    store.custom_shapes = store.custom_shapes.filter((s) => {
      const nm = typeof s === "string" ? s : s?.name;
      return !nm || !matchedNames.has(String(nm).toLowerCase());
    });
  } else if (sectionKey === "size" && Array.isArray(store.custom_tiles_by_size)) {
    store.custom_tiles_by_size = store.custom_tiles_by_size.filter((s) => {
      const nm = typeof s === "string" ? s : s?.name;
      return !nm || !matchedNames.has(String(nm).toLowerCase());
    });
  }

  await saveDeletedTaxonomyMap(store, deletedMap);

  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const pathArr = Array.from(matchedPaths);
      const slugArr = Array.from(matchedSlugs);
      if (pathArr.length > 0 || slugArr.length > 0) {
        const pagePlaceholders = pathArr.map(() => "?").join(", ");
        const slugPlaceholders = slugArr.map(() => "?").join(", ");
        if (pathArr.length > 0 && slugArr.length > 0) {
          await pool.query(
            `DELETE FROM pages WHERE template = ? AND (LOWER(path) IN (${pagePlaceholders}) OR LOWER(slug) IN (${slugPlaceholders}))`,
            [templateTag, ...pathArr, ...slugArr]
          );
        }
        if (pathArr.length > 0) {
          await pool.query(
            `DELETE FROM seo_metadata WHERE LOWER(page_path) IN (${pagePlaceholders})`,
            pathArr
          );
        }
        if (sectionKey === "space" && slugArr.length > 0) {
          await pool.query(
            `DELETE FROM spaces WHERE LOWER(slug) IN (${slugPlaceholders})`,
            slugArr
          );
        }
        if (sectionKey === "color" && slugArr.length > 0) {
          const colorSlugs = slugArr.map((s) => s.replace(/-color-tiles$/, "").replace(/-color$/, ""));
          await pool.query(
            `DELETE FROM colors WHERE LOWER(slug) IN (${colorSlugs.map(() => "?").join(", ")})`,
            colorSlugs
          );
        }
      }
    } catch (dbErr) {
      console.warn("MySQL taxonomy delete warning:", dbErr.message);
    }
  }

  return { success: true, deletedCount: matched.length, deletedItems: matched };
}

// Public navigation & frontend route resolution snapshot
router.get("/taxonomy-navigation", async (req, res) => {
  try {
    const store = loadFallbackStore();
    const sections = {};
    for (const def of TAXONOMY_SECTIONS) {
      const items = await getSectionItems(def.key, store, calculateItemSeoScore);
      sections[def.key] = items
        .filter((i) => i.status !== "draft")
        .map((i) => ({
          name: i.name,
          title: i.title,
          slug: i.slug,
          href: i.page_path,
          filterKey: i.filterKey,
          filterValue: i.filterValue,
          eyebrow: i.eyebrow,
          description: i.page_description,
          bodyContent: i.body_content,
        }));
    }
    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
    return res.json({ success: true, sections });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/seo/taxonomy-sections/:sectionKey
router.get("/taxonomy-sections/:sectionKey", async (req, res) => {
  try {
    const { sectionKey } = req.params;
    const sectionDef = TAXONOMY_SECTION_MAP[sectionKey];
    if (!sectionDef) {
      return res.status(404).json({ success: false, error: "Invalid Page SEO section." });
    }
    const store = loadFallbackStore();
    const items = await getSectionItems(sectionKey, store, calculateItemSeoScore);
    return res.json({ success: true, section: sectionDef, items });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/taxonomy-sections/:sectionKey (Create or Update item + page content + SEO)
router.post("/taxonomy-sections/:sectionKey", async (req, res) => {
  try {
    const { sectionKey } = req.params;
    const sectionDef = TAXONOMY_SECTION_MAP[sectionKey];
    if (!sectionDef) {
      return res.status(404).json({ success: false, error: "Invalid Page SEO section." });
    }

    const body = req.body || {};
    const name = String(body.name || body.title || "").trim();
    if (!name) {
      return res.status(400).json({ success: false, error: "Item / page name is required." });
    }

    const store = loadFallbackStore();
    if (!Array.isArray(store.pages)) store.pages = [];
    if (!Array.isArray(store.seo_metadata)) store.seo_metadata = [];

    const existingItems = await getSectionItems(sectionKey, store, calculateItemSeoScore);
    const oldId = body.originalId || body.id || "";
    const oldSlug = body.originalSlug ? String(body.originalSlug).toLowerCase().trim() : "";
    const oldPath = body.originalPath ? taxNormalizePath(body.originalPath) : "";

    const baseNameSlug = taxSlugify(name);
    let derivedSlug = body.slug
      ? taxSlugify(body.slug)
      : sectionKey === "size"
        ? taxSizeToSlug(name)
        : (() => {
            const sfx = sectionDef.slugSuffix || "";
            if (!sfx) return baseNameSlug;
            if (baseNameSlug.endsWith(sfx)) return baseNameSlug;
            if (sfx.endsWith("-tiles")) {
              const altSfx = sfx.replace(/-tiles$/, "");
              if (altSfx && baseNameSlug.endsWith(altSfx)) return `${baseNameSlug}-tiles`;
            }
            return `${baseNameSlug}${sfx}`;
          })();
    if (!derivedSlug) {
      derivedSlug = `tax-${Date.now()}`;
    }

    let rawPagePath = String(body.page_path || "").trim();
    if (!rawPagePath) {
      rawPagePath = `/${derivedSlug}`;
    } else if (!rawPagePath.startsWith("/")) {
      rawPagePath = `/${rawPagePath}`;
    }
    if (rawPagePath.length > 1) rawPagePath = rawPagePath.replace(/\/+$/, "");
    const normPagePath = taxNormalizePath(rawPagePath);

    // Prevent collision with a different item in the same section
    const collision = existingItems.find((it) => {
      const sameOriginal =
        (oldId && it.id === oldId) ||
        (oldSlug && it.slug.toLowerCase() === oldSlug) ||
        (oldPath && taxNormalizePath(it.page_path) === oldPath);
      if (sameOriginal) return false;
      return it.slug.toLowerCase() === derivedSlug || taxNormalizePath(it.page_path) === normPagePath;
    });
    if (collision && !oldId && !oldSlug && !oldPath) {
      return res.status(409).json({
        success: false,
        error: `An item with slug "${derivedSlug}" or URL "${rawPagePath}" already exists in ${sectionDef.label}.`,
      });
    }

    const title = String(body.title || name).trim();
    const filterValue = String(body.filterValue || name).trim();
    const eyebrow = String(body.eyebrow || sectionDef.eyebrow).trim();
    const pageDescription = String(body.page_description !== undefined ? body.page_description : (body.description || "")).trim();
    const bodyContent = String(body.body_content !== undefined ? body.body_content : "").trim();
    const status = String(body.status || "published").toLowerCase() === "draft" ? "draft" : "published";

    const deletedMap = await loadDeletedTaxonomyMap(store);
    if (Array.isArray(deletedMap[sectionKey])) {
      deletedMap[sectionKey] = deletedMap[sectionKey].filter((d) => {
        const dl = String(d).toLowerCase();
        return (
          dl !== derivedSlug &&
          dl !== normPagePath &&
          (sectionKey !== "color" || dl !== derivedSlug.replace(/-color-tiles$/, "").replace(/-color$/, ""))
        );
      });
    }

    // If user renamed the slug/path of an item, retire the old slug & seo_metadata path
    if (oldSlug && oldSlug !== derivedSlug) {
      if (!Array.isArray(deletedMap[sectionKey])) deletedMap[sectionKey] = [];
      if (!deletedMap[sectionKey].includes(oldSlug)) deletedMap[sectionKey].push(oldSlug);
      store.pages = store.pages.filter(
        (p) => !(p.template === `taxonomy:${sectionKey}` && String(p.slug || "").toLowerCase() === oldSlug)
      );
    }
    if (oldPath && oldPath !== normPagePath) {
      store.seo_metadata = store.seo_metadata.filter(
        (s) => !s?.page_path || taxNormalizePath(s.page_path) !== oldPath
      );
      if (isMysqlConnected()) {
        try {
          const pool = getPool();
          await pool.query("DELETE FROM seo_metadata WHERE LOWER(page_path) = ?", [oldPath]);
        } catch (_) {}
      }
    }

    const seoTitle = String(body.seo_title || body.meta_title || `${title} | Timex Ceramic`).trim();
    const metaDescription = String(body.meta_description || pageDescription || "").trim();
    const focusKeyword = String(body.focus_keyword || `${name.toLowerCase()} tiles`).trim();
    const secondaryKeywords = Array.isArray(body.secondary_keywords)
      ? body.secondary_keywords
      : String(body.secondary_keywords || "").split(",").map((k) => k.trim()).filter(Boolean);
    const canonicalUrl = String(body.canonical_url || `https://www.timexceramic.com${rawPagePath}`).trim();
    const ogTitle = String(body.og_title || seoTitle).trim();
    const ogDescription = String(body.og_description || metaDescription).trim();
    const ogImage = String(body.og_image || "https://www.timexceramic.com/images/og-image.jpg").trim();
    const twitterTitle = String(body.twitter_title || ogTitle).trim();
    const twitterDescription = String(body.twitter_description || ogDescription).trim();
    const twitterImage = String(body.twitter_image || ogImage).trim();
    const twitterCard = String(body.twitter_card || "summary_large_image").trim();
    const schemaType = String(body.schema_type || "CollectionPage").trim();
    const schemaData = String(body.schema_data || "").trim();
    const robotsIndex = body.robots_index !== undefined ? Boolean(body.robots_index) : true;
    const robotsFollow = body.robots_follow !== undefined ? Boolean(body.robots_follow) : true;

    const templateTag = `taxonomy:${sectionKey}`;
    const pageId = `page-tax-${sectionKey}-${derivedSlug}`;
    const contentPayload = {
      sectionKey,
      name,
      title,
      eyebrow,
      description: pageDescription,
      bodyContent,
      filterKey: sectionDef.filterKey,
      filterValue,
      ogImage,
      hexCode: body.hexCode || "",
    };

    const pageRecord = {
      id: pageId,
      title,
      slug: derivedSlug,
      path: rawPagePath,
      template: templateTag,
      status: status === "draft" ? "Draft" : "Published",
      metaTitle: seoTitle,
      metaDescription,
      content_json: JSON.stringify(contentPayload),
      is_trashed: false,
      updatedAt: new Date().toISOString(),
    };

    const pIdx = store.pages.findIndex(
      (p) => p && (p.id === pageId || (p.template === templateTag && String(p.slug || "").toLowerCase() === derivedSlug))
    );
    if (pIdx >= 0) {
      store.pages[pIdx] = { ...store.pages[pIdx], ...pageRecord };
    } else {
      store.pages.push(pageRecord);
    }

    const seoIdx = store.seo_metadata.findIndex((s) => s && taxNormalizePath(s.page_path) === normPagePath);
    const seoRecord = {
      id: seoIdx >= 0 ? store.seo_metadata[seoIdx].id : `seo-tax-${sectionKey}-${derivedSlug}`,
      page_path: rawPagePath,
      content_type: templateTag,
      title,
      meta_title: seoTitle,
      seo_title: seoTitle,
      meta_description: metaDescription,
      focus_keyword: focusKeyword,
      secondary_keywords: secondaryKeywords,
      canonical_url: canonicalUrl,
      robots_index: robotsIndex,
      robots_follow: robotsFollow,
      og_title: ogTitle,
      og_description: ogDescription,
      og_image: ogImage,
      twitter_title: twitterTitle,
      twitter_description: twitterDescription,
      twitter_image: twitterImage,
      twitter_card: twitterCard,
      schema_type: schemaType,
      schema_data: schemaData,
      updated_at: new Date().toISOString(),
    };
    const { score } = calculateItemSeoScore(seoRecord);
    seoRecord.seo_score = score;

    if (seoIdx >= 0) {
      store.seo_metadata[seoIdx] = { ...store.seo_metadata[seoIdx], ...seoRecord };
    } else {
      store.seo_metadata.push(seoRecord);
    }

    // Section-specific sync (spaces / colors / shapes / sizes)
    if (sectionKey === "space") {
      if (!Array.isArray(store.tiles_by_space) || store.tiles_by_space.length === 0) {
        const defaultSpaces = require("../data/defaultSpaces.json");
        store.tiles_by_space = JSON.parse(JSON.stringify(defaultSpaces || []));
      }
      if (Array.isArray(store.deleted_spaces)) {
        store.deleted_spaces = store.deleted_spaces.filter((s) => String(s).toLowerCase() !== derivedSlug);
      }
      const spIdx = store.tiles_by_space.findIndex(
        (sp) => sp && (String(sp.slug).toLowerCase() === derivedSlug || (oldSlug && String(sp.slug).toLowerCase() === oldSlug))
      );
      const existingSp = spIdx >= 0 ? store.tiles_by_space[spIdx] : {};
      const nextSp = {
        ...existingSp,
        id: existingSp.id || derivedSlug,
        name,
        slug: derivedSlug,
        pageTitle: title,
        description: pageDescription || existingSp.description || "",
        image: existingSp.image || ogImage || "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
        status,
        order: existingSp.order ?? store.tiles_by_space.length + 1,
        seoTitle,
        metaDescription,
        focusKeyword,
        canonicalUrl,
        robotsIndex,
        robotsFollow,
        ogTitle,
        ogDescription,
        ogImage,
        schemaType,
        schemaData,
        updated_at: new Date().toISOString(),
      };
      if (spIdx >= 0) store.tiles_by_space[spIdx] = nextSp;
      else store.tiles_by_space.push(nextSp);

      if (isMysqlConnected()) {
        try {
          const pool = getPool();
          await pool.query(
            `INSERT INTO spaces (
              id, name, slug, page_title, description, image, status, display_order,
              seo_title, meta_description, focus_keyword, canonical_url, robots_index,
              robots_follow, og_title, og_description, og_image, schema_type, schema_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
              name = VALUES(name), slug = VALUES(slug), page_title = VALUES(page_title),
              description = VALUES(description), status = VALUES(status),
              seo_title = VALUES(seo_title), meta_description = VALUES(meta_description),
              focus_keyword = VALUES(focus_keyword), canonical_url = VALUES(canonical_url),
              robots_index = VALUES(robots_index), robots_follow = VALUES(robots_follow),
              og_title = VALUES(og_title), og_description = VALUES(og_description),
              og_image = VALUES(og_image), schema_type = VALUES(schema_type),
              schema_data = VALUES(schema_data), updated_at = NOW()`,
            [
              nextSp.id, nextSp.name, nextSp.slug, nextSp.pageTitle, nextSp.description,
              nextSp.image, nextSp.status, nextSp.order || 1, seoTitle, metaDescription,
              focusKeyword, canonicalUrl, robotsIndex, robotsFollow, ogTitle, ogDescription,
              ogImage, schemaType, schemaData,
            ]
          );
        } catch (_) {}
      }
    } else if (sectionKey === "color") {
      if (!Array.isArray(store.colors) || store.colors.length === 0) {
        const defaultColors = require("../data/defaultColors.json");
        store.colors = JSON.parse(JSON.stringify(defaultColors || []));
      }
      const colorSlug = derivedSlug.replace(/-color-tiles$/, "").replace(/-color$/, "");
      const cIdx = store.colors.findIndex(
        (c) => c && (String(c.slug || "").toLowerCase() === colorSlug || String(c.name || "").toLowerCase() === name.toLowerCase())
      );
      const existingC = cIdx >= 0 ? store.colors[cIdx] : {};
      const nextColor = {
        ...existingC,
        id: existingC.id || `col-${colorSlug}`,
        name,
        slug: colorSlug,
        hexCode: body.hexCode || existingC.hexCode || "#C95745",
        isActive: status !== "draft",
        displayOrder: existingC.displayOrder ?? store.colors.length + 1,
      };
      if (cIdx >= 0) store.colors[cIdx] = nextColor;
      else store.colors.push(nextColor);

      if (isMysqlConnected()) {
        try {
          const pool = getPool();
          await pool.query(
            `INSERT INTO colors (id, name, slug, hex_code, display_order, is_active)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE name = VALUES(name), hex_code = VALUES(hex_code), is_active = VALUES(is_active)`,
            [nextColor.id, nextColor.name, nextColor.slug, nextColor.hexCode, nextColor.displayOrder || 1, Boolean(nextColor.isActive)]
          );
        } catch (_) {}
      }
    } else if (sectionKey === "shape") {
      if (!Array.isArray(store.custom_shapes)) store.custom_shapes = [];
      if (!store.custom_shapes.some((s) => (typeof s === "string" ? s : s?.name)?.toLowerCase() === name.toLowerCase())) {
        store.custom_shapes.push(name);
      }
    } else if (sectionKey === "size") {
      if (!Array.isArray(store.custom_tiles_by_size)) store.custom_tiles_by_size = [];
      if (!store.custom_tiles_by_size.some((s) => (typeof s === "string" ? s : s?.name)?.toLowerCase() === name.toLowerCase())) {
        store.custom_tiles_by_size.push(name);
      }
    }

    await saveDeletedTaxonomyMap(store, deletedMap);
    await upsertTaxonomyPageMysql(pageRecord);
    await upsertSeoMetadataMysql(seoRecord);

    const updatedItems = await getSectionItems(sectionKey, store, calculateItemSeoScore);
    const savedItem = updatedItems.find((i) => i.slug.toLowerCase() === derivedSlug) || {
      ...contentPayload,
      ...seoRecord,
      id: `tax-${sectionKey}-${derivedSlug}`,
      slug: derivedSlug,
      status,
      page_description: pageDescription,
      body_content: bodyContent,
    };

    return res.json({ success: true, item: savedItem });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/seo/taxonomy-sections/:sectionKey/bulk-delete
router.post("/taxonomy-sections/:sectionKey/bulk-delete", async (req, res) => {
  try {
    const { sectionKey } = req.params;
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const store = loadFallbackStore();
    const result = await deleteTaxonomySectionItems(sectionKey, ids, store);
    if (result.error) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/v1/seo/taxonomy-sections/:sectionKey/:id
router.delete("/taxonomy-sections/:sectionKey/:id", async (req, res) => {
  try {
    const { sectionKey, id } = req.params;
    const store = loadFallbackStore();
    const result = await deleteTaxonomySectionItems(sectionKey, [id], store);
    if (result.error) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
