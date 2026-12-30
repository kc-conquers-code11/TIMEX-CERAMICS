import type { NextRequest } from "next/server";
import { queryMysqlSafe, getStoreData } from "@/services/seo";
import { getProductBySlug, getProductByCode } from "@/services/product";
import { getBlogBySlug } from "@/services/blog";
import { getCategoryBySlug, getCategoryByUrl, isCategoryDeleted } from "@/services/categories";
import { getCollectionBySlug } from "@/data/collections";
import { getSpaceBySlug } from "@/services/spaces";
import { resolveTaxonomyPageServerAsync } from "@/services/taxonomyPages";
import { isPublicPageDraftOrTrashed } from "@/services/pagesServer";

export interface StoredRedirectRule {
  id: string;
  source_url: string;
  destination_url: string;
  redirect_type: 301 | 302;
  is_active: boolean;
}

const KNOWN_SITE_HOSTS = new Set([
  "timexceramic.com",
  "www.timexceramic.com",
  "localhost",
  "127.0.0.1",
]);

const EXCLUDED_PREFIXES = [
  "/api",
  "/v1",
  "/admin",
  "/_next",
  "/_vercel",
  "/__nextjs",
  "/uploads",
  "/images",
  "/catalogue",
  "/catalogues",
];

const EXCLUDED_EXACT_PATHS = new Set([
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
  "/llms.txt",
  "/.htaccess",
  "/manifest.webmanifest",
  "/opengraph-image",
  "/twitter-image",
]);

const STATIC_ASSET_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "avif",
  "svg",
  "ico",
  "bmp",
  "tiff",
  "css",
  "js",
  "mjs",
  "cjs",
  "map",
  "woff",
  "woff2",
  "ttf",
  "otf",
  "eot",
  "mp4",
  "webm",
  "ogg",
  "mp3",
  "wav",
  "pdf",
  "json",
  "xml",
  "txt",
  "csv",
  "zip",
  "gz",
  "glb",
  "usdz",
  "dwg",
]);

const STATIC_CONTENT_ROUTES = new Set([
  "/about",
  "/architect-portal",
  "/blog",
  "/book-a-showroom-visit",
  "/calculator",
  "/catalogue-maker",
  "/collections",
  "/contact",
  "/dealer-portal",
  "/disclaimer",
  "/downloads",
  "/inspiration",
  "/privacy-policy",
  "/projects",
  "/sitemap",
  "/spaces",
  "/visualiser",
  "/watch-and-choose",
  "/wishlist",
  "/world-of-tiles",
]);

// Dedicated App Router routes whose page renders a framework redirect
const FRAMEWORK_REDIRECT_ROUTES = new Set([
  "/applications",
  "/compare",
  "/products",
]);

const DEDICATED_SPACE_ROUTES = new Set([
  "/bathroom-tiles",
  "/kitchen-tiles",
  "/living-dining-room-tiles",
  "/bedroom-tiles",
  "/balcony-terrace-tiles",
  "/elevation-exterior-tiles",
  "/hotel-hospitality-tiles",
  "/cafe-restaurant-tiles",
  "/commercial-office-tiles",
  "/spa-wellness-tiles",
  "/swimming-pool-tiles",
  "/outdoor-landscape-tiles",
]);

const LEGACY_REDIRECT_STUB_SLUGS = new Set([
  "living-room-tiles",
  "dining-room-tiles",
  "cafe-tiles",
  "restaurant-tiles",
  "commercial-tiles",
  "office-tiles",
  "elevation-tiles",
  "featured-wall-tiles",
  "hotel-tiles",
  "outdoor-tiles",
  "parking-tiles",
  "blogs",
]);

// Also excluded inside dynamic [spaceSlug]/page.tsx
const EXISTING_STATIC_SLUGS = new Set([
  ...Array.from(STATIC_CONTENT_ROUTES).map((r) => r.slice(1)),
  ...Array.from(FRAMEWORK_REDIRECT_ROUTES).map((r) => r.slice(1)),
  ...Array.from(DEDICATED_SPACE_ROUTES).map((r) => r.slice(1)),
  ...Array.from(LEGACY_REDIRECT_STUB_SLUGS),
  "product",
  "product-category",
]);

let _cachedMysqlRedirects: StoredRedirectRule[] | null = null;
let _cachedMysqlRedirectsAt = 0;
let _cachedMysqlRedirectsStoreMtime = 0;
const MYSQL_REDIRECTS_TTL_MS = 1000;

type NodeFsModule = typeof import("fs");
type NodePathModule = typeof import("path");

interface MysqlRedirectRow {
  id?: string | number;
  source_url?: string;
  destination_url?: string;
  redirect_type?: number | string;
  is_active?: boolean | number;
}

interface MysqlSpaceRow {
  id?: string;
  status?: string;
}

interface StoreRedirectEntry {
  id?: string;
  source_url?: string;
  destination_url?: string;
  redirect_type?: number | string;
  is_active?: boolean;
}

function getNodeFs(): NodeFsModule | null {
  try {
    return eval("require")("fs") as NodeFsModule;
  } catch {
    return null;
  }
}

function getNodePath(): NodePathModule | null {
  try {
    return eval("require")("path") as NodePathModule;
  } catch {
    return null;
  }
}

function getStoreFileMtimeMs(): number {
  const fs = getNodeFs();
  const path = getNodePath();
  if (!fs || !path) return 0;
  try {
    const isServerless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL);
    const p =
      isServerless && fs.existsSync("/tmp/data/store.json")
        ? "/tmp/data/store.json"
        : path.resolve(process.cwd(), "server/data/store.json");
    return fs.existsSync(p) ? fs.statSync(p).mtimeMs : 0;
  } catch {
    return 0;
  }
}

export function isExcludedRoute(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  if (EXCLUDED_EXACT_PATHS.has(lower)) return true;
  for (const prefix of EXCLUDED_PREFIXES) {
    if (lower === prefix || lower.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return false;
}

export function getExtension(pathname: string): string {
  const base = pathname.split("/").pop() || "";
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === base.length - 1) return "";
  return base.slice(dotIdx + 1).toLowerCase();
}

export function isStaticAssetExtension(pathname: string): boolean {
  const ext = getExtension(pathname);
  return Boolean(ext && STATIC_ASSET_EXTENSIONS.has(ext));
}

export function existsInPublicDirectory(pathname: string): boolean {
  const fs = getNodeFs();
  const path = getNodePath();
  if (!fs || !path) return false;
  try {
    const rel = decodeURIComponent(pathname).replace(/^\/+/, "");
    if (!rel || rel.includes("\0")) return false;
    const publicDir = path.resolve(process.cwd(), "public");
    const targetPath = path.resolve(publicDir, rel);
    if (!targetPath.startsWith(`${publicDir}${path.sep}`)) return false;
    return fs.existsSync(targetPath) && fs.statSync(targetPath).isFile();
  } catch {
    return false;
  }
}

export function resolveRequestOriginInfo(request: NextRequest): {
  origin: string;
  isLocalHost: boolean;
  homepageUrl: string;
} {
  const forwardedHost = (request.headers.get("x-forwarded-host") || "").split(",")[0].trim();
  const hostHeader = forwardedHost || (request.headers.get("host") || "").split(",")[0].trim();
  const rawHost = hostHeader || request.nextUrl.host || "localhost:3000";
  const hostnameOnly = rawHost.replace(/:\d+$/, "").toLowerCase();

  const isLocalHost =
    hostnameOnly === "localhost" ||
    hostnameOnly === "127.0.0.1" ||
    hostnameOnly === "::1" ||
    hostnameOnly === "[::1]" ||
    hostnameOnly.startsWith("192.168.") ||
    hostnameOnly.startsWith("10.") ||
    hostnameOnly.endsWith(".local") ||
    hostnameOnly.endsWith(".trycloudflare.com") ||
    hostnameOnly.endsWith(".loca.lt") ||
    hostnameOnly.endsWith(".ngrok-free.app") ||
    hostnameOnly.endsWith(".ngrok.io");

  const forwardedProto = (request.headers.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  const proto = forwardedProto || (isLocalHost ? "http" : "https");
  const origin = isLocalHost ? `${proto}://${rawHost}` : "https://www.timexceramic.com";
  const homepageUrl = isLocalHost ? `${origin}/` : "https://www.timexceramic.com/";

  return { origin, isLocalHost, homepageUrl };
}

function normalizeComparableUrl(rawUrl: string): { isExternal: boolean; path: string; full: string } {
  const val = String(rawUrl || "").trim();
  if (!val) return { isExternal: false, path: "/", full: "/" };

  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      const host = parsed.hostname.toLowerCase();
      if (!KNOWN_SITE_HOSTS.has(host)) {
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

function normalizeSearchWithoutRsc(searchParams: URLSearchParams): string {
  const filtered = new URLSearchParams();
  searchParams.forEach((value, key) => {
    if (key !== "_rsc") {
      filtered.append(key, value);
    }
  });
  const str = filtered.toString();
  return str ? `?${str}` : "";
}

async function getStoredRedirects(): Promise<StoredRedirectRule[]> {
  const currentMtime = getStoreFileMtimeMs();
  const now = Date.now();

  if (
    _cachedMysqlRedirects &&
    _cachedMysqlRedirectsStoreMtime === currentMtime &&
    now - _cachedMysqlRedirectsAt < MYSQL_REDIRECTS_TTL_MS
  ) {
    return _cachedMysqlRedirects;
  }

  const dbRows = await queryMysqlSafe<MysqlRedirectRow>(
    "SELECT id, source_url, destination_url, redirect_type, is_active FROM seo_redirects ORDER BY updated_at DESC, created_at DESC"
  );

  if (dbRows !== null) {
    const dbInitRows = await queryMysqlSafe<{ setting_value?: string }>(
      "SELECT setting_value FROM site_settings WHERE setting_key = 'seo_redirects_initialized' LIMIT 1"
    );
    const isInitialized = Boolean(dbInitRows && dbInitRows.length > 0);
    if (dbRows.length > 0 || isInitialized) {
      const normalized = dbRows
        .filter((r) => r && r.source_url && r.destination_url)
        .map((r) => ({
          id: String(r.id),
          source_url: String(r.source_url),
          destination_url: String(r.destination_url),
          redirect_type: (Number(r.redirect_type) === 302 ? 302 : 301) as 301 | 302,
          is_active: Number(r.is_active) !== 0 && r.is_active !== false,
        }));
      _cachedMysqlRedirects = normalized;
      _cachedMysqlRedirectsAt = now;
      _cachedMysqlRedirectsStoreMtime = currentMtime;
      return normalized;
    }
  }

  const store = getStoreData();
  const list: StoreRedirectEntry[] = Array.isArray(store?.seo_redirects) ? store.seo_redirects : [];
  const normalized = list
    .filter((r) => r && r.source_url && r.destination_url)
    .map((r) => ({
      id: String(r.id || ""),
      source_url: String(r.source_url),
      destination_url: String(r.destination_url),
      redirect_type: (Number(r.redirect_type) === 302 ? 302 : 301) as 301 | 302,
      is_active: r.is_active !== undefined ? Boolean(r.is_active) : true,
    }));

  _cachedMysqlRedirects = null;
  return normalized;
}

export async function matchActiveCustomRedirect(
  request: NextRequest,
  cleanPathLower: string
): Promise<{ rule: StoredRedirectRule; targetUrl: string; status: 301 | 302 } | null> {
  if (cleanPathLower === "/") return null;

  const allRules = await getStoredRedirects();
  const activeRules = allRules.filter((r) => r.is_active);
  if (activeRules.length === 0) return null;

  const cleanSearch = normalizeSearchWithoutRsc(request.nextUrl.searchParams);
  const fullIncoming = `${cleanPathLower}${cleanSearch.toLowerCase()}`;

  // 1. Exact path + query match first, then path-only match
  let matchedRule: StoredRedirectRule | undefined;
  if (cleanSearch) {
    matchedRule = activeRules.find((r) => normalizeComparableUrl(r.source_url).full === fullIncoming);
  }
  if (!matchedRule) {
    matchedRule = activeRules.find((r) => {
      const comp = normalizeComparableUrl(r.source_url);
      return !comp.full.includes("?") && comp.path === cleanPathLower;
    });
  }

  if (!matchedRule) return null;

  // Guard against self-redirects & cycles at runtime
  const srcComp = normalizeComparableUrl(matchedRule.source_url);
  const dstComp = normalizeComparableUrl(matchedRule.destination_url);

  if (!dstComp.isExternal) {
    if (
      dstComp.full === fullIncoming ||
      dstComp.full === srcComp.full ||
      (dstComp.path === cleanPathLower && !matchedRule.destination_url.includes("?"))
    ) {
      return null;
    }

    const activeGraph = new Map<string, { isExternal: boolean; path: string; full: string }>();
    for (const r of activeRules) {
      const s = normalizeComparableUrl(r.source_url);
      const d = normalizeComparableUrl(r.destination_url);
      activeGraph.set(s.full, d);
      if (!s.full.includes("?")) activeGraph.set(s.path, d);
    }

    const visited = new Set<string>([srcComp.full, cleanPathLower]);
    let curr = dstComp;
    for (let hop = 0; hop < 15; hop++) {
      if (curr.isExternal) break;
      if (visited.has(curr.full) || visited.has(curr.path)) {
        return null;
      }
      visited.add(curr.full);
      const next = activeGraph.get(curr.full) || activeGraph.get(curr.path);
      if (!next) break;
      curr = next;
    }
  }

  const { origin } = resolveRequestOriginInfo(request);
  let targetUrl = matchedRule.destination_url.trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    const destPath = targetUrl.startsWith("/") ? targetUrl : `/${targetUrl}`;
    const resolved = new URL(destPath, origin);
    if (!destPath.includes("?") && cleanSearch) {
      resolved.search = cleanSearch;
    }
    targetUrl = resolved.toString();
  }

  return {
    rule: matchedRule,
    targetUrl,
    status: matchedRule.redirect_type === 302 ? 302 : 301,
  };
}

async function productExistsActive(slug: string): Promise<boolean> {
  const localProd = (await getProductBySlug(slug)) || (await getProductByCode(slug));
  if (localProd) return true;

  const norm = slug.toLowerCase().trim();
  const rows = await queryMysqlSafe<{ id: string }>(
    `SELECT id FROM products
     WHERE (LOWER(slug) = ? OR LOWER(code) = ? OR LOWER(id) = ? OR LOWER(sku) = ?)
       AND is_active = TRUE
       AND (is_trashed = FALSE OR is_trashed IS NULL)
     LIMIT 1`,
    [norm, norm, norm, norm]
  );
  return Boolean(rows && rows.length > 0);
}

async function blogExistsPublished(slug: string): Promise<boolean> {
  const localBlog = await getBlogBySlug(slug);
  if (localBlog) return true;

  const norm = slug.toLowerCase().trim();
  const rows = await queryMysqlSafe<{ id: string }>(
    `SELECT id FROM blogs
     WHERE (LOWER(slug) = ? OR LOWER(id) = ?)
       AND LOWER(COALESCE(status, 'Published')) != 'draft'
     LIMIT 1`,
    [norm, norm]
  );
  return Boolean(rows && rows.length > 0);
}

async function categoryExistsValid(slug: string): Promise<boolean> {
  const norm = slug.toLowerCase().trim();
  if (isCategoryDeleted(norm)) return false;

  const localCat = getCategoryBySlug(norm) || getCollectionBySlug(norm);
  if (localCat) return true;

  const rows = await queryMysqlSafe<{ id: string }>(
    `SELECT id FROM categories
     WHERE (LOWER(slug) = ? OR LOWER(id) = ?)
       AND (is_trashed = FALSE OR is_trashed IS NULL)
     LIMIT 1`,
    [norm, norm]
  );
  return Boolean(rows && rows.length > 0);
}

export async function isColorSlugValid(colorSlug: string): Promise<boolean> {
  const cleanColorSlug = colorSlug.toLowerCase().trim().replace(/-color(?:-tiles)?$/, "");
  if (!cleanColorSlug) return false;
  const tax = await resolveTaxonomyPageServerAsync(`/${cleanColorSlug}-color-tiles`);
  return tax.status === "found";
}

/**
 * Checks whether `cleanPathExact` (case-preserved except no trailing slash) resolves
 * to a valid live frontend page or built-in framework redirect in the Next.js App Router.
 * Returns null if storage/database checks both failed (fail-open safety).
 */
export async function validateFrontendRoute(cleanPathExact: string): Promise<boolean | null> {
  const cleanPathLower = cleanPathExact.toLowerCase();

  // Homepage is always valid
  if (cleanPathLower === "/") return true;

  try {
    // Draft / trashed CMS override check (matches SiteLayout guard)
    if (await isPublicPageDraftOrTrashed(cleanPathLower)) {
      return false;
    }

    // 1. Static content routes (App Router directories are lowercase)
    if (STATIC_CONTENT_ROUTES.has(cleanPathExact)) {
      return true;
    }

    // 2. Built-in framework redirect pages
    if (FRAMEWORK_REDIRECT_ROUTES.has(cleanPathExact)) {
      return true;
    }

    // 3. Dedicated space routes
    if (DEDICATED_SPACE_ROUTES.has(cleanPathExact)) {
      const spaceSlug = cleanPathExact.slice(1);
      const space = await getSpaceBySlug(spaceSlug);
      return Boolean(space);
    }

    // 4. Multi-segment dynamic routes
    const segments = cleanPathExact.split("/").filter(Boolean);
    if (segments.length === 2) {
      const [prefix, rawSlug] = segments;
      let slug = rawSlug;
      try {
        slug = decodeURIComponent(rawSlug);
      } catch {}

      if (prefix === "product" || prefix === "products") {
        return await productExistsActive(slug);
      }
      if (prefix === "blog") {
        return await blogExistsPublished(slug);
      }
      if (prefix === "product-category" || prefix === "collections") {
        return await categoryExistsValid(slug);
      }
      // /color/:slug is valid only when its color taxonomy exists
      if (prefix === "color") {
        return await isColorSlugValid(slug);
      }
    }

    // 5. Dynamic single-segment catch-all /[spaceSlug]
    if (segments.length === 1) {
      let spaceSlug = segments[0];
      try {
        spaceSlug = decodeURIComponent(segments[0]);
      } catch {}

      // Legacy redirect stubs / non-standalone static prefixes are NOT content pages
      if (EXISTING_STATIC_SLUGS.has(spaceSlug) || LEGACY_REDIRECT_STUB_SLUGS.has(spaceSlug.toLowerCase())) {
        return false;
      }

      // 5a. Custom category URL (e.g. edited URL in Admin -> Product Categories)
      const customCat = getCategoryByUrl(`/${spaceSlug}`);
      if (customCat && customCat.status !== "draft" && !isCategoryDeleted(customCat.slug)) {
        return true;
      }

      // 5b. Active Space / Filter / Taxonomy page
      const taxResolved = await resolveTaxonomyPageServerAsync(`/${spaceSlug}`);
      if (taxResolved.status === "deleted") {
        return false;
      }
      if (taxResolved.status === "found") {
        return true;
      }

      const space = await getSpaceBySlug(spaceSlug);
      if (space) {
        return true;
      }

      // Check MySQL spaces directly if present and active
      const dbSpaces = await queryMysqlSafe<MysqlSpaceRow>(
        `SELECT id, status FROM spaces
         WHERE (LOWER(slug) = ? OR LOWER(id) = ?)
           AND (is_trashed = FALSE OR is_trashed IS NULL)
         LIMIT 1`,
        [spaceSlug.toLowerCase(), spaceSlug.toLowerCase()]
      );
      if (dbSpaces && dbSpaces.length > 0) {
        return String(dbSpaces[0].status || "published").toLowerCase() !== "draft";
      }

      return false;
    }

    return false;
  } catch {
    // Fail-open when unexpected data access failure occurs
    return null;
  }
}

export function notifyBackendAsync(path: string, body?: Record<string, unknown>): void {
  const backendUrl = process.env.BACKEND_INTERNAL_URL || "http://localhost:5001";
  const url = `${backendUrl}${path}`;
  try {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 1500) : null;
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller ? controller.signal : undefined,
    })
      .catch(() => {})
      .finally(() => {
        if (timer) clearTimeout(timer);
      });
  } catch {}
}
