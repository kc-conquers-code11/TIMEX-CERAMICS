import type { Metadata } from "next";
import { MOCK_PRODUCTS } from "@/data/products";
import { BLOG_POSTS } from "@/data/blogs";
import { COLLECTIONS } from "@/data/collections";
import { getFilterRouteInfo } from "@/data/navigationFilters";
import {
  resolveWebmasterVerificationTags,
  type CustomVerificationCodes,
  type VerificationMetaTag,
} from "@/utils/webmasterVerification";
import defaultSpaces from "../../server/data/defaultSpaces.json";
import defaultColors from "../../server/data/defaultColors.json";

function getNodeFs(): any {
  if (typeof window === "undefined") {
    try {
      return eval("require")("fs");
    } catch {}
  }
  return null;
}

function getNodePath(): any {
  if (typeof window === "undefined") {
    try {
      return eval("require")("path");
    } catch {}
  }
  return null;
}

function loadEnvFilesOnce(): void {
  if (typeof window !== "undefined") return;
  const g = globalThis as any;
  if (g.__timexSeoEnvLoaded) return;
  g.__timexSeoEnvLoaded = true;

  try {
    const fs = getNodeFs();
    const path = getNodePath();
    const dotenv = eval("require")("dotenv");
    if (!fs || !path || !dotenv) return;
    // Preserve process env precedence while loading standard production/local env files cleanly
    for (const file of [".env.production", ".env.local", ".env"]) {
      const fullPath = path.resolve(process.cwd(), file);
      if (fs.existsSync(fullPath)) {
        dotenv.config({ path: fullPath, quiet: true });
      }
    }
  } catch {}
}

let _mysqlFailureTimestamp = 0;
const MYSQL_RETRY_COOLDOWN_MS = 15000;

async function getMysqlPool(): Promise<any | null> {
  if (typeof window !== "undefined") return null;
  loadEnvFilesOnce();

  const hasConfig = Boolean(
    process.env.DATABASE_URL ||
    process.env.MYSQL_HOST ||
    process.env.DB_HOST ||
    process.env.MYSQL_DATABASE ||
    process.env.DB_NAME
  );
  if (!hasConfig) return null;

  const g = globalThis as any;
  if (g.__timexSeoMysqlPool) return g.__timexSeoMysqlPool;

  if (_mysqlFailureTimestamp && Date.now() - _mysqlFailureTimestamp < MYSQL_RETRY_COOLDOWN_MS) {
    return null;
  }

  try {
    const mysql = eval("require")("mysql2/promise");
    let host = process.env.MYSQL_HOST || process.env.DB_HOST || "localhost";
    let user = process.env.MYSQL_USER || process.env.DB_USER || "root";
    let password = process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || "";
    let database = process.env.MYSQL_DATABASE || process.env.DB_NAME || "timex_ceramic";
    let port = parseInt(process.env.MYSQL_PORT || process.env.DB_PORT || "3306", 10);
    let ssl: any = undefined;

    if (process.env.DATABASE_URL) {
      try {
        const parsed = new URL(process.env.DATABASE_URL);
        host = parsed.hostname;
        port = parseInt(parsed.port || "3306", 10);
        user = decodeURIComponent(parsed.username);
        password = decodeURIComponent(parsed.password);
        database = parsed.pathname.replace(/^\//, "");
        if (
          parsed.searchParams.has("ssl") ||
          parsed.searchParams.get("sslmode") === "require" ||
          process.env.MYSQL_SSL === "true"
        ) {
          ssl = { rejectUnauthorized: false };
        }
      } catch {}
    } else if (process.env.MYSQL_SSL === "true") {
      ssl = { rejectUnauthorized: false };
    }

    const pool = mysql.createPool({
      host,
      user,
      password,
      database,
      port,
      ssl,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      connectTimeout: 2000,
    });

    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    g.__timexSeoMysqlPool = pool;
    return pool;
  } catch {
    _mysqlFailureTimestamp = Date.now();
    return null;
  }
}

export async function queryMysqlSafe<T = any>(sql: string, params: any[] = []): Promise<T[] | null> {
  const pool = await getMysqlPool();
  if (!pool) return null;
  try {
    const [rows] = await pool.query(sql, params);
    return Array.isArray(rows) ? (rows as T[]) : [];
  } catch {
    return null;
  }
}

function parseJsonSafe<T>(val: any, fallback: T): T {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "object") return val as T;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function toBool(val: any, fallback: boolean): boolean {
  if (val === undefined || val === null) return fallback;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  if (typeof val === "string") {
    const s = val.trim().toLowerCase();
    if (s === "true" || s === "1" || s === "yes") return true;
    if (s === "false" || s === "0" || s === "no") return false;
  }
  return Boolean(val);
}

function parseTimestamp(val: any): number {
  if (!val) return 0;
  const ts = new Date(val).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function normalizePath(p?: string): string {
  if (!p || typeof p !== "string") return "";
  let norm = p.trim().toLowerCase();
  if (!norm) return "";
  if (!norm.startsWith("/")) norm = "/" + norm;
  if (norm.length > 1 && norm.endsWith("/")) norm = norm.slice(0, -1);
  return norm;
}

function toAbsoluteUrl(url: string | undefined, siteUrl: string): string {
  const base = (siteUrl || "https://www.timexceramic.com").trim().replace(/\/$/, "");
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();
      if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0") {
        return `${base}${parsed.pathname}${parsed.search}`;
      }
      return trimmed;
    } catch {
      return trimmed;
    }
  }

  return trimmed.startsWith("/") ? `${base}${trimmed}` : `${base}/${trimmed}`;
}

function normalizeBlogCanonicalUrl(url: string | undefined, siteUrl: string): string {
  const abs = toAbsoluteUrl(url, siteUrl);
  if (!abs) return "";
  try {
    const baseHost = new URL((siteUrl || "https://www.timexceramic.com").trim()).hostname.toLowerCase();
    const parsed = new URL(abs);
    if (parsed.hostname.toLowerCase() === baseHost) {
      if (/^\/blogs\/?$/i.test(parsed.pathname)) {
        parsed.pathname = "/blog";
        return parsed.toString();
      }
      if (/^\/blogs\/.+$/i.test(parsed.pathname)) {
        parsed.pathname = parsed.pathname.replace(/^\/blogs\//i, "/blog/");
        return parsed.toString();
      }
    }
  } catch {}
  return abs;
}

function extractRawJsonLdCandidates(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (/<\s*script\b/i.test(trimmed)) {
    const matches: string[] = [];
    const scriptRegex = /<\s*script\b[^>]*>([\s\S]*?)<\s*\/\s*script\s*>/gi;
    let m: RegExpExecArray | null;
    while ((m = scriptRegex.exec(trimmed)) !== null) {
      if (m[1] && m[1].trim()) {
        matches.push(m[1].trim());
      }
    }
    if (matches.length > 0) return matches;
  }

  return [trimmed];
}

function isSchemaNodeLike(obj: any): boolean {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  return Boolean(obj["@context"] || obj["@type"] || obj["@graph"]);
}

function parseValidatedSchemaNodes(
  raw?: string,
  options?: { deduplicateOrgId?: string }
): any[] {
  if (!raw || typeof raw !== "string" || !raw.trim()) return [];
  const candidates = extractRawJsonLdCandidates(raw);
  const validNodes: any[] = [];
  const dedupOrgId = options?.deduplicateOrgId?.trim().replace(/\/$/, "");

  for (const chunk of candidates) {
    try {
      const parsed = JSON.parse(chunk);
      if (Array.isArray(parsed)) {
        const items = parsed.filter((item) => isSchemaNodeLike(item));
        if (items.length > 0) {
          validNodes.push(items);
        }
        continue;
      }
      if (!isSchemaNodeLike(parsed)) continue;

      if (dedupOrgId && Array.isArray(parsed["@graph"])) {
        const filteredGraph = parsed["@graph"].filter((node: any) => {
          const nodeId = typeof node?.["@id"] === "string" ? node["@id"].trim().replace(/\/$/, "") : "";
          return nodeId !== dedupOrgId;
        });
        if (filteredGraph.length > 0 && filteredGraph.length < parsed["@graph"].length) {
          validNodes.push({
            ...parsed,
            "@graph": filteredGraph,
          });
          continue;
        }
      }

      validNodes.push(parsed);
    } catch {
      // Ignore malformed JSON-LD strings safely without breaking SSR HTML
    }
  }

  return validNodes;
}

export function serializePageSchemaPayloads(
  raw?: string,
  options?: { deduplicateOrgId?: string }
): string[] {
  return parseValidatedSchemaNodes(raw, options).map((node) =>
    JSON.stringify(node).replace(/</g, "\\u003c")
  );
}

export function hasValidSchemaPayload(raw?: string): boolean {
  return parseValidatedSchemaNodes(raw).length > 0;
}

export function schemaContainsType(raw: string | undefined, schemaType: string): boolean {
  const target = schemaType.trim().toLowerCase();
  if (!target) return false;
  const nodes = parseValidatedSchemaNodes(raw);

  const checkNode = (node: any): boolean => {
    if (!node || typeof node !== "object") return false;
    if (Array.isArray(node)) return node.some(checkNode);
    const t = node["@type"];
    if (typeof t === "string" && t.toLowerCase() === target) return true;
    if (Array.isArray(t) && t.some((x) => typeof x === "string" && x.toLowerCase() === target)) return true;
    if (Array.isArray(node["@graph"]) && node["@graph"].some(checkNode)) return true;
    return false;
  };

  return nodes.some(checkNode);
}

export interface SeoMetadataResult {
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  robots: {
    index: boolean;
    follow: boolean;
  };
  openGraph: {
    title: string;
    description: string;
    url: string;
    siteName: string;
    locale: string;
    type: string;
    images: { url: string; width?: number; height?: number; alt?: string }[];
  };
  twitter: {
    card: "summary" | "summary_large_image";
    title: string;
    description: string;
    images: string[];
  };
  schemaType?: string;
  schemaData?: string;
}

const DEFAULT_FALLBACK_OG_IMAGE = "https://www.timexceramic.com/images/og-image.jpg";

/**
 * Standard Next.js Metadata builder from SeoMetadataResult.
 * Uses { absolute: seo.title } to ensure the exact configured title is rendered
 * without being distorted by layout title templates.
 */
export function buildPageMetadata(seo: SeoMetadataResult): Metadata {
  const title = (seo.title || "Timex Ceramic | International Premium Tiles & Ceramics").trim();
  const description = (
    seo.description ||
    "Experience luxury surfaces with Timex Ceramic. Explore premium floor tiles, vitrified slabs, bathware, and interactive visualizers for luxury spaces."
  ).trim();
  const canonical = (seo.canonicalUrl || "https://www.timexceramic.com").trim();
  const keywords = Array.isArray(seo.keywords)
    ? seo.keywords.map((k) => String(k || "").trim()).filter(Boolean)
    : [];

  const validOgImages = (seo.openGraph?.images || [])
    .filter((img) => Boolean(img?.url && img.url.trim()))
    .map((img) => ({
      ...img,
      url: img.url.trim(),
      alt: img.alt || title,
    }));
  const ogImages =
    validOgImages.length > 0 ? validOgImages : [{ url: DEFAULT_FALLBACK_OG_IMAGE, alt: title }];

  const validTwitterImages = (seo.twitter?.images || [])
    .map((img) => String(img || "").trim())
    .filter(Boolean);
  const twitterImages =
    validTwitterImages.length > 0 ? validTwitterImages : [ogImages[0].url];

  const ogType = seo.openGraph?.type === "article" ? "article" : "website";

  return {
    title: {
      absolute: title,
    },
    description,
    keywords,
    alternates: {
      canonical,
    },
    robots: {
      index: seo.robots?.index !== false,
      follow: seo.robots?.follow !== false,
    },
    openGraph: {
      title: (seo.openGraph?.title || title).trim(),
      description: (seo.openGraph?.description || description).trim(),
      url: (seo.openGraph?.url || canonical).trim(),
      siteName: (seo.openGraph?.siteName || "Timex Ceramic").trim(),
      locale: seo.openGraph?.locale || "en_US",
      type: ogType,
      images: ogImages,
    },
    twitter: {
      card: seo.twitter?.card || "summary_large_image",
      title: (seo.twitter?.title || title).trim(),
      description: (seo.twitter?.description || description).trim(),
      images: twitterImages,
    },
  };
}

export interface GlobalSeoSettings {
  site_name: string;
  site_url: string;
  default_title_template: string;
  default_meta_description: string;
  default_og_image: string;
  default_robots_index: boolean;
  default_robots_follow: boolean;
  robots_txt_content: string;
  sitemap_config: {
    include_pages: boolean;
    include_posts: boolean;
    include_products: boolean;
    include_categories: boolean;
    include_images: boolean;
    last_generated?: string;
  };
  organization_data: Record<string, any>;
  verification_codes: {
    google?: string;
    bing?: string;
    pinterest?: string;
  };
  social_links: Record<string, string>;
}

const DEFAULT_GLOBAL_SEO_SETTINGS: GlobalSeoSettings = {
  site_name: "Timex Ceramic",
  site_url: "https://www.timexceramic.com",
  default_title_template: "%s | Timex Ceramic",
  default_meta_description:
    "Experience luxury surfaces with Timex Ceramic. Explore premium floor tiles, vitrified slabs, bathware, and interactive visualizers for luxury spaces.",
  default_og_image: "https://www.timexceramic.com/images/og-image.jpg",
  default_robots_index: true,
  default_robots_follow: true,
  robots_txt_content: `# Timex Ceramic Robots.txt Exclusion Standard\nUser-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /customer-dashboard\nDisallow: /_next/\n\nSitemap: https://www.timexceramic.com/sitemap.xml\n`,
  sitemap_config: {
    include_pages: true,
    include_posts: true,
    include_products: true,
    include_categories: true,
    include_images: true,
  },
  organization_data: {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://www.timexceramic.com/#organization",
    name: "Timex Ceramic",
    url: "https://www.timexceramic.com/",
    logo: "https://www.timexceramic.com/timex-logo.png",
    email: "info@timexceramic.com",
    telephone: "+91-22-26122960",
    address: {
      "@type": "PostalAddress",
      streetAddress: "402, Pratik Avenue, Opp. Shiv Sagar Rest., Nehru Road, Vile Parle (E)",
      addressLocality: "Mumbai",
      addressRegion: "Maharashtra",
      postalCode: "400057",
      addressCountry: "IN",
    },
  },
  verification_codes: {
    google: "google-site-verification-timex-sample",
  },
  social_links: {
    facebook: "https://facebook.com/timexceramic",
    instagram: "https://instagram.com/timexceramic",
    linkedin: "https://linkedin.com/company/timexceramic",
  },
};

function getSeoStorePath(): string {
  const fs = getNodeFs();
  const path = getNodePath();
  if (!path) return "server/data/store.json";

  const isServerless = Boolean(
    process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.VERCEL ||
    process.env.LAMBDA_TASK_ROOT
  );
  if (isServerless && fs) {
    const tmpDir = "/tmp/data";
    const tmpPath = path.join(tmpDir, "store.json");
    try {
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      if (!fs.existsSync(tmpPath)) {
        const bundled = path.resolve(process.cwd(), "server/data/store.json");
        if (fs.existsSync(bundled)) {
          fs.copyFileSync(bundled, tmpPath);
        }
      }
    } catch {}
    return fs.existsSync(tmpPath) ? tmpPath : path.resolve(process.cwd(), "server/data/store.json");
  }
  return path.resolve(process.cwd(), "server/data/store.json");
}

let _cachedSeoStore: any = null;
let _cachedSeoMtime = 0;

export function invalidateSeoCache(): void {
  _cachedSeoStore = null;
  _cachedSeoMtime = 0;
}

export function getStoreData(): any {
  return readStoreFile();
}

function readStoreFile(): any {
  if (typeof window !== "undefined") return {};
  const fs = getNodeFs();
  if (!fs) return {};
  try {
    const storePath = getSeoStorePath();
    if (fs.existsSync(storePath)) {
      const stat = fs.statSync(storePath);
      if (_cachedSeoStore && stat.mtimeMs === _cachedSeoMtime) {
        return _cachedSeoStore;
      }

      const content = fs.readFileSync(storePath, "utf8");
      _cachedSeoStore = JSON.parse(content);
      _cachedSeoMtime = stat.mtimeMs;
      return _cachedSeoStore;
    }
  } catch (err) {
    console.warn("Could not read store.json in seo service:", err);
  }
  return _cachedSeoStore || {};
}

function writeStoreFile(store: any): boolean {
  if (typeof window !== "undefined") return false;
  const fs = getNodeFs();
  if (!fs) return false;
  try {
    const storePath = getSeoStorePath();
    fs.writeFileSync(storePath, JSON.stringify(store, null, 2), "utf8");
    _cachedSeoStore = store;
    try {
      _cachedSeoMtime = fs.statSync(storePath).mtimeMs;
    } catch {}
    return true;
  } catch (err) {
    console.error("Could not write store.json in seo service:", err);
    return false;
  }
}

function mergeGlobalSettings(raw: any): GlobalSeoSettings {
  if (!raw || typeof raw !== "object") return DEFAULT_GLOBAL_SEO_SETTINGS;
  return {
    site_name: raw.site_name || DEFAULT_GLOBAL_SEO_SETTINGS.site_name,
    site_url: raw.site_url || DEFAULT_GLOBAL_SEO_SETTINGS.site_url,
    default_title_template:
      raw.default_title_template || DEFAULT_GLOBAL_SEO_SETTINGS.default_title_template,
    default_meta_description:
      raw.default_meta_description || DEFAULT_GLOBAL_SEO_SETTINGS.default_meta_description,
    default_og_image: raw.default_og_image || DEFAULT_GLOBAL_SEO_SETTINGS.default_og_image,
    default_robots_index: toBool(
      raw.default_robots_index,
      DEFAULT_GLOBAL_SEO_SETTINGS.default_robots_index
    ),
    default_robots_follow: toBool(
      raw.default_robots_follow,
      DEFAULT_GLOBAL_SEO_SETTINGS.default_robots_follow
    ),
    robots_txt_content: raw.robots_txt_content || DEFAULT_GLOBAL_SEO_SETTINGS.robots_txt_content,
    sitemap_config: {
      ...DEFAULT_GLOBAL_SEO_SETTINGS.sitemap_config,
      ...parseJsonSafe(raw.sitemap_config, {}),
    },
    organization_data: (() => {
      const parsedOrg = parseJsonSafe<Record<string, any>>(
        raw.organization_data,
        DEFAULT_GLOBAL_SEO_SETTINGS.organization_data
      );
      return {
        ...DEFAULT_GLOBAL_SEO_SETTINGS.organization_data,
        ...(parsedOrg && typeof parsedOrg === "object" ? parsedOrg : {}),
        logo: "https://www.timexceramic.com/timex-logo.png",
        email: "info@timexceramic.com",
      };
    })(),
    verification_codes: parseJsonSafe(
      raw.verification_codes,
      DEFAULT_GLOBAL_SEO_SETTINGS.verification_codes
    ),
    social_links: parseJsonSafe(raw.social_links, DEFAULT_GLOBAL_SEO_SETTINGS.social_links),
  };
}

export function getGlobalSeoSettings(): GlobalSeoSettings {
  const store = readStoreFile();
  if (store.seo_settings && typeof store.seo_settings === "object") {
    return mergeGlobalSettings(store.seo_settings);
  }
  return DEFAULT_GLOBAL_SEO_SETTINGS;
}

export async function getGlobalSeoSettingsAsync(): Promise<GlobalSeoSettings> {
  const rows = await queryMysqlSafe(
    "SELECT * FROM seo_settings ORDER BY updated_at DESC LIMIT 1"
  );
  if (rows && rows.length > 0) {
    return mergeGlobalSettings(rows[0]);
  }
  return getGlobalSeoSettings();
}

export { resolveWebmasterVerificationTags, type CustomVerificationCodes, type VerificationMetaTag };

export interface CustomCodeSettings {
  enabled: boolean;
  head_code: string;
  body_start_code: string;
  body_end_code: string;
  verification_codes?: CustomVerificationCodes;
  updated_at: string;
  backups?: { id: string; timestamp: string; note?: string; custom_code: any }[];
}

export function getCustomCodeSettings(): CustomCodeSettings {
  const store = readStoreFile();
  if (store.custom_code && typeof store.custom_code === "object") {
    return {
      enabled: store.custom_code.enabled !== false,
      head_code: store.custom_code.head_code || "",
      body_start_code: store.custom_code.body_start_code || "",
      body_end_code: store.custom_code.body_end_code || "",
      verification_codes: store.custom_code.verification_codes,
      updated_at: store.custom_code.updated_at || new Date().toISOString(),
      backups: store.custom_code.backups || store.custom_code_backups || [],
    };
  }

  return {
    enabled: true,
    head_code:
      '<!-- Google Verification & Metadata -->\n<meta name="robots" content="max-image-preview:large" />',
    body_start_code: "",
    body_end_code: "",
    updated_at: new Date().toISOString(),
    backups: [],
  };
}

export async function getCustomCodeSettingsAsync(): Promise<CustomCodeSettings> {
  const rows = await queryMysqlSafe(
    "SELECT setting_value, updated_at FROM site_settings WHERE setting_key = 'custom_code' LIMIT 1"
  );
  if (rows && rows.length > 0) {
    const parsed = parseJsonSafe<any>(rows[0].setting_value, null);
    if (parsed && typeof parsed === "object") {
      return {
        enabled: parsed.enabled !== false,
        head_code: parsed.head_code || "",
        body_start_code: parsed.body_start_code || "",
        body_end_code: parsed.body_end_code || "",
        verification_codes: parsed.verification_codes,
        updated_at: parsed.updated_at || rows[0].updated_at || new Date().toISOString(),
        backups: parsed.backups || [],
      };
    }
  }
  return getCustomCodeSettings();
}

export function getLlmsTxtContent(): string {
  const store = readStoreFile();
  if (store.llms_txt_content && typeof store.llms_txt_content === "string") {
    return store.llms_txt_content;
  }
  const fs = getNodeFs();
  const path = getNodePath();
  if (fs && path) {
    try {
      const p = path.resolve(process.cwd(), "public/llms.txt");
      if (fs.existsSync(p)) {
        return fs.readFileSync(p, "utf8");
      }
    } catch {}
  }

  return `# Timex Ceramic\n\n> Luxury Architectural Surfaces, Vitrified Tiles & Porcelain Slabs\n\nTimex Ceramic is a premier manufacturer and exporter of luxury vitrified tiles, large-format porcelain slabs, and architectural ceramic surfaces based in India.\n\n## Core Products\n- [Harlem Series](/product/harlem-series): Brick-look vitrified tiles (150x450mm).\n- [Calacatta Marble Luxe](/product/timex-calacatta-marble-luxe): Italian marble replication slab.\n- [All Products](/products): Full catalog of vitrified and ceramic tiles.\n\n## Tools & Portals\n- [AI Visualiser](/visualiser): 3D Room Visualiser.\n- [Calculator](/calculator): Tile requirement calculator.\n\n## Contact\n- Head Office: Mumbai, India | Phone: +91-22-26122960\n- Website: https://www.timexceramic.com\n`;
}

export function getHtaccessContent(): string {
  const store = readStoreFile();
  if (store.htaccess_content && typeof store.htaccess_content === "string") {
    return store.htaccess_content;
  }
  const fs = getNodeFs();
  const path = getNodePath();
  if (fs && path) {
    try {
      const p = path.resolve(process.cwd(), "public/.htaccess");
      if (fs.existsSync(p)) {
        return fs.readFileSync(p, "utf8");
      }
    } catch {}
  }

  return `# Apache / LiteSpeed .htaccess Configuration\nRewriteEngine On\nRewriteBase /\nRewriteCond %{HTTPS} off\nRewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n`;
}

export function getActiveRedirects(): {
  source_url: string;
  destination_url: string;
  redirect_type: number;
}[] {
  const store = readStoreFile();
  const list = store.seo_redirects || [];
  return list.filter((r: any) => r.is_active);
}

export function record404Hit(url: string, referrer?: string, userAgent?: string): void {
  const store = readStoreFile();
  if (!Array.isArray(store.seo_404_logs)) {
    store.seo_404_logs = [];
  }

  const norm = url.trim().toLowerCase();
  const existing = store.seo_404_logs.find((l: any) => l.url?.toLowerCase() === norm);
  if (existing) {
    existing.hit_count = (existing.hit_count || 1) + 1;
    existing.last_detected = new Date().toISOString();
  } else {
    store.seo_404_logs.unshift({
      id: `log-404-${Date.now()}`,
      url: norm,
      referrer: referrer || "Direct",
      user_agent: userAgent || "Unknown",
      hit_count: 1,
      last_detected: new Date().toISOString(),
      resolved_to: null,
    });
  }

  writeStoreFile(store);
}

function buildSeoPathCandidates(normPath: string): string[] {
  const candidates: string[] = [];
  const add = (p: string) => {
    if (p && !candidates.includes(p)) candidates.push(p);
  };

  add(normPath);
  if (normPath !== "/") {
    add(`${normPath}/`);
  }

  if (normPath.startsWith("/product-category/")) {
    const slug = normPath.slice("/product-category/".length);
    const alias = slug === "colourful" ? "colorful" : slug === "colorful" ? "colourful" : "";
    add(`/collections/${slug}`);
    add(`/collections/${slug}/`);
    if (alias) {
      add(`/product-category/${alias}`);
      add(`/collections/${alias}`);
    }
  } else if (normPath.startsWith("/collections/")) {
    const slug = normPath.slice("/collections/".length);
    const alias = slug === "colourful" ? "colorful" : slug === "colorful" ? "colourful" : "";
    add(`/product-category/${slug}`);
    add(`/product-category/${slug}/`);
    if (alias) {
      add(`/collections/${alias}`);
      add(`/product-category/${alias}`);
    }
  } else if (normPath.startsWith("/products/")) {
    const slug = normPath.slice("/products/".length);
    add(`/product/${slug}`);
    add(`/product/${slug}/`);
  } else if (normPath === "/blog") {
    add("/blogs");
    add("/blogs/");
  } else if (normPath === "/blogs") {
    add("/blog");
    add("/blog/");
  } else if (normPath.startsWith("/blog/")) {
    const slug = normPath.slice("/blog/".length);
    add(`/blogs/${slug}`);
    add(`/blogs/${slug}/`);
  } else if (normPath.startsWith("/blogs/")) {
    const slug = normPath.slice("/blogs/".length);
    add(`/blog/${slug}`);
    add(`/blog/${slug}/`);
  }

  return candidates;
}

async function findSeoOverride(normPath: string, store: any): Promise<any | null> {
  const candidates = buildSeoPathCandidates(normPath);
  const candidateSet = new Set(candidates.map((c) => normalizePath(c)).filter(Boolean));

  const placeholders = candidates.map(() => "?").join(", ");
  const dbRows = await queryMysqlSafe(
    `SELECT * FROM seo_metadata WHERE LOWER(page_path) IN (${placeholders}) ORDER BY updated_at DESC`,
    candidates.map((c) => c.toLowerCase())
  );

  if (dbRows && dbRows.length > 0) {
    // Prefer exact normalized match first
    for (const candidate of candidates) {
      const exact = dbRows.find((r: any) => normalizePath(r.page_path) === normalizePath(candidate));
      if (exact) return exact;
    }
    return dbRows[0];
  }

  const overrides: any[] = Array.isArray(store.seo_metadata) ? store.seo_metadata : [];
  for (const candidate of candidates) {
    const candNorm = normalizePath(candidate);
    const found = overrides.find((s: any) => {
      const sp = normalizePath(s?.page_path);
      return Boolean(sp) && sp === candNorm && candidateSet.has(sp);
    });
    if (found) return found;
  }
  return null;
}

function parseKeywordsList(custom: any, fallbackList: string[]): string[] {
  const rawSec = custom?.secondary_keywords;
  const rawFocus = custom?.focus_keyword;
  let extra: string[] = [];

  if (Array.isArray(rawSec)) {
    extra = rawSec.map((k: any) => String(k || "").trim()).filter(Boolean);
  } else if (typeof rawSec === "string" && rawSec.trim()) {
    extra = rawSec
      .split(",")
      .map((k: string) => k.trim())
      .filter(Boolean);
  }

  const combined = [rawFocus ? String(rawFocus).trim() : "", ...extra].filter(Boolean);
  if (combined.length > 0) return combined;
  return fallbackList.map((k) => String(k || "").trim()).filter(Boolean);
}

export interface SeoFallbackOverrides {
  title?: string;
  description?: string;
  keywords?: string[];
  ogImage?: string;
  twitterImage?: string;
  canonicalUrl?: string;
}

export async function getSeoMetadata(
  pagePath: string,
  fallbackOverrides?: SeoFallbackOverrides
): Promise<SeoMetadataResult> {
  const store = readStoreFile();
  const settings = await getGlobalSeoSettingsAsync();
  const siteUrl = (settings.site_url || "https://www.timexceramic.com").trim().replace(/\/$/, "");
  const defaultOgImg =
    toAbsoluteUrl(settings.default_og_image || "/images/og-image.jpg", siteUrl) ||
    DEFAULT_FALLBACK_OG_IMAGE;

  const rawNorm = pagePath === "/" ? "/" : normalizePath(pagePath);
  const normPath = rawNorm || "/";

  let custom = await findSeoOverride(normPath, store);

  // Resolve custom category URL if it doesn't use /product-category/ prefix
  let matchedCustomCat: any = null;
  if (!normPath.startsWith("/product-category/") && !normPath.startsWith("/collections/") && normPath !== "/") {
    const customDbCats = await queryMysqlSafe(
      "SELECT * FROM categories WHERE LOWER(url) = ? LIMIT 1",
      [normPath]
    );
    const customCats = Array.isArray(store.custom_categories) ? store.custom_categories : [];
    matchedCustomCat =
      (customDbCats && customDbCats.length > 0 ? customDbCats[0] : null) ||
      customCats.find((c: any) => c?.url && normalizePath(c.url) === normPath) ||
      null;
  }

  // 1. PRODUCT CATEGORY / COLLECTION PAGES
  if (normPath.startsWith("/product-category/") || normPath.startsWith("/collections/") || matchedCustomCat) {
    const rawSlug = matchedCustomCat
      ? String(matchedCustomCat.slug || normPath.replace(/^\//, ""))
      : normPath.replace(/^\/(product-category|collections)\/?/, "").replace(/\/$/, "");
    const slug = rawSlug.toLowerCase();
    const aliasSlug = slug === "colourful" ? "colorful" : slug === "colorful" ? "colourful" : slug;
    const collName = slug
      ? slug
          .split("-")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ")
      : "Collection";

    // Query live MySQL categories row first
    const dbCats = await queryMysqlSafe(
      "SELECT * FROM categories WHERE LOWER(slug) IN (?, ?) OR LOWER(id) IN (?, ?) OR LOWER(url) = ? LIMIT 1",
      [slug, aliasSlug, slug, aliasSlug, normPath]
    );
    const dbCat = dbCats && dbCats.length > 0 ? dbCats[0] : null;

    const customCats = Array.isArray(store.custom_categories) ? store.custom_categories : [];
    const storeCat = customCats.find(
      (c: any) =>
        (c.slug && (c.slug.toLowerCase() === slug || c.slug.toLowerCase() === aliasSlug)) ||
        (c.id && (c.id.toLowerCase() === slug || c.id.toLowerCase() === aliasSlug)) ||
        (c.url && normalizePath(c.url) === normPath)
    );

    const staticCol = COLLECTIONS.find(
      (c) => c.slug.toLowerCase() === slug || c.slug.toLowerCase() === aliasSlug
    );
    const cat = dbCat || storeCat || staticCol;

    const collSeo =
      store.collection_seo && typeof store.collection_seo === "object"
        ? store.collection_seo[slug] || store.collection_seo[aliasSlug]
        : null;

    let defaultMetaTitle = "";
    let defaultMetaDesc = "";
    let defaultBanner = "";
    try {
      const { getDefaultCollectionSeo } = require("@/data/collectionSeoData");
      const defData = getDefaultCollectionSeo(slug);
      if (defData) {
        defaultMetaTitle = defData.metaTitle || defData.title || "";
        defaultMetaDesc = defData.metaDescription || "";
        if (defData.banner) defaultBanner = defData.banner;
      }
    } catch {}

    const catTitle = (dbCat?.seo_title || storeCat?.seoTitle || storeCat?.metaTitle || storeCat?.meta_title || "").trim();
    const catDesc = (dbCat?.meta_description || dbCat?.description || storeCat?.metaDescription || storeCat?.meta_description || storeCat?.description || "").trim();
    const collTitle = (collSeo?.metaTitle || collSeo?.meta_title || collSeo?.title || "").trim();
    const collDesc = (collSeo?.metaDescription || collSeo?.meta_description || "").trim();

    const customTitle = (custom?.seo_title || custom?.meta_title || "").trim();
    const customDesc = (custom?.meta_description || "").trim();
    const catNewer = dbCat && custom && parseTimestamp(dbCat.updated_at) > parseTimestamp(custom.updated_at);

    const title = catNewer
      ? catTitle || customTitle || collTitle || defaultMetaTitle || `${cat?.name || collName} Tiles & Slabs | Timex Ceramic`
      : customTitle || catTitle || collTitle || defaultMetaTitle || `${cat?.name || collName} Tiles & Slabs | Timex Ceramic`;

    const description = catNewer
      ? catDesc || customDesc || collDesc || defaultMetaDesc || `Discover curated ${cat?.name || collName} surface tiles from Timex Ceramic. Durable, elegant, zero-porosity vitrified slabs.`
      : customDesc || catDesc || collDesc || defaultMetaDesc || `Discover curated ${cat?.name || collName} surface tiles from Timex Ceramic. Durable, elegant, zero-porosity vitrified slabs.`;

    const bannerRaw =
      (custom?.og_image || "").trim() ||
      (dbCat?.og_image || dbCat?.banner || "").trim() ||
      (storeCat?.ogImage || storeCat?.banner || "").trim() ||
      (collSeo?.banner || collSeo?.image || "").trim() ||
      defaultBanner ||
      (staticCol?.banner || "");
    const bannerImg = toAbsoluteUrl(bannerRaw, siteUrl) || defaultOgImg;
    const twitterImg =
      toAbsoluteUrl((custom?.twitter_image || dbCat?.twitter_image || storeCat?.twitterImage || "").trim(), siteUrl) ||
      bannerImg;

    const focusKw = dbCat?.focus_keyword || storeCat?.focusKeyword || `${slug} tiles`;
    const keywords = parseKeywordsList(custom, [focusKw, `${slug} tiles`, "luxury tiles", "timex ceramic"]);

    const canonicalUrl =
      toAbsoluteUrl((custom?.canonical_url || dbCat?.canonical_url || storeCat?.canonicalUrl || "").trim(), siteUrl) ||
      `${siteUrl}${matchedCustomCat ? normPath : `/product-category/${slug}`}`;

    return {
      title,
      description,
      keywords,
      canonicalUrl,
      robots: {
        index: toBool(custom?.robots_index, toBool(storeCat?.robotsIndex, true)),
        follow: toBool(custom?.robots_follow, toBool(storeCat?.robotsFollow, true)),
      },
      openGraph: {
        title: (custom?.og_title || dbCat?.og_title || storeCat?.ogTitle || title).trim(),
        description: (custom?.og_description || dbCat?.og_description || storeCat?.ogDescription || description).trim(),
        url: canonicalUrl,
        siteName: settings.site_name,
        locale: "en_US",
        type: "website",
        images: [{ url: bannerImg, alt: cat?.name || collName }],
      },
      twitter: {
        card: ((custom?.twitter_card || dbCat?.twitter_card || storeCat?.twitterCard) as any) || "summary_large_image",
        title: (custom?.twitter_title || dbCat?.twitter_title || storeCat?.twitterTitle || title).trim(),
        description: (custom?.twitter_description || dbCat?.twitter_description || storeCat?.twitterDescription || description).trim(),
        images: [twitterImg],
      },
      schemaType: custom?.schema_type || dbCat?.schema_type || storeCat?.schemaType || "CollectionPage",
      schemaData: custom?.schema_data || dbCat?.schema_json || storeCat?.schemaJson,
    };
  }

  // 2. INDIVIDUAL PRODUCT PAGES (/product/:slug or /products/:slug)
  if (normPath.startsWith("/product/") || normPath.startsWith("/products/")) {
    const slug = normPath.replace(/^\/products?\//, "").replace(/\/$/, "");

    // Query live MySQL products row first
    const dbProds = await queryMysqlSafe(
      `SELECT id, slug, name, code, sku, description, images_json, category_name, is_active, meta_title, meta_description, keywords, updated_at
       FROM products
       WHERE LOWER(slug) = ? OR LOWER(id) = ? OR LOWER(code) = ? OR LOWER(sku) = ?
       LIMIT 1`,
      [slug, slug, slug, slug]
    );
    let prod: any = dbProds && dbProds.length > 0 ? dbProds[0] : null;
    if (prod) {
      prod = {
        ...prod,
        images: parseJsonSafe<string[]>(prod.images_json, []),
      };
    } else {
      const storeProducts = Array.isArray(store.products) ? store.products : [];
      prod =
        storeProducts.find(
          (p: any) =>
            (p.slug && p.slug.toLowerCase() === slug) ||
            (p.id && String(p.id).toLowerCase() === slug) ||
            (p.code && String(p.code).toLowerCase() === slug) ||
            (p.sku && String(p.sku).toLowerCase() === slug)
        ) ||
        MOCK_PRODUCTS.find(
          (p: any) =>
            (p.slug && p.slug.toLowerCase() === slug) ||
            (p.id && String(p.id).toLowerCase() === slug) ||
            (p.code && String(p.code).toLowerCase() === slug) ||
            (p.sku && String(p.sku).toLowerCase() === slug)
        ) ||
        null;
    }

    // If accessed via code/id or /products/:slug alias, also look up seo_metadata by canonical product slug
    if (!custom && prod?.slug) {
      const canonProdPath = `/product/${prod.slug.toLowerCase()}`;
      if (canonProdPath !== normPath) {
        custom = await findSeoOverride(canonProdPath, store);
      }
    }

    const rawProdImg =
      prod && Array.isArray(prod.images) && prod.images.length > 0 ? prod.images[0] : "";
    const prodImg = toAbsoluteUrl(rawProdImg, siteUrl) || defaultOgImg;
    const ogImg = toAbsoluteUrl((custom?.og_image || "").trim(), siteUrl) || prodImg;
    const twitterImg = toAbsoluteUrl((custom?.twitter_image || "").trim(), siteUrl) || ogImg;

    const prodTitle = (prod?.metaTitle || prod?.meta_title || prod?.seoTitle || "").trim();
    const prodDesc = (prod?.metaDescription || prod?.meta_description || prod?.description || "").trim();
    const customTitle = (custom?.seo_title || custom?.meta_title || "").trim();
    const customDesc = (custom?.meta_description || "").trim();

    const prodNewer =
      prod && custom && parseTimestamp(prod.updated_at) > parseTimestamp(custom.updated_at);

    const defaultProdTitle = prod?.name
      ? `${prod.name} | Timex Ceramic`
      : "Luxury Tile Surface | Timex Ceramic";
    const defaultProdDesc = prod?.name
      ? `Discover ${prod.name} luxury tile surfaces by Timex Ceramic.`
      : settings.default_meta_description;

    const title = prodNewer
      ? prodTitle || customTitle || defaultProdTitle
      : customTitle || prodTitle || defaultProdTitle;

    const description = prodNewer
      ? prodDesc || customDesc || defaultProdDesc
      : customDesc || prodDesc || defaultProdDesc;

    const fallbackKeywords = prod?.keywords
      ? String(prod.keywords)
          .split(",")
          .map((k: string) => k.trim())
          .filter(Boolean)
      : [prod?.name || "tiles", prod?.category_name || prod?.category || "tiles", "timex ceramic"];

    const keywords = parseKeywordsList(custom, fallbackKeywords);
    const canonicalUrl =
      toAbsoluteUrl((custom?.canonical_url || "").trim(), siteUrl) ||
      `${siteUrl}/product/${prod?.slug || slug}`;

    const isActiveProd = prod
      ? prod.status !== "Inactive" && prod.is_active !== false && prod.is_active !== 0 && prod.isActive !== false
      : true;

    return {
      title,
      description,
      keywords,
      canonicalUrl,
      robots: {
        index: toBool(custom?.robots_index, isActiveProd),
        follow: toBool(custom?.robots_follow, true),
      },
      openGraph: {
        title: (custom?.og_title || title).trim(),
        description: (custom?.og_description || description).trim(),
        url: canonicalUrl,
        siteName: settings.site_name,
        locale: "en_US",
        type: "website",
        images: [{ url: ogImg, alt: prod?.name || title }],
      },
      twitter: {
        card: (custom?.twitter_card as any) || "summary_large_image",
        title: (custom?.twitter_title || title).trim(),
        description: (custom?.twitter_description || description).trim(),
        images: [twitterImg],
      },
      schemaType: custom?.schema_type || "Product",
      schemaData: custom?.schema_data,
    };
  }

  // 3. BLOG POST PAGES (/blogs/:slug or /blog/:slug)
  if (normPath.startsWith("/blogs/") || normPath.startsWith("/blog/")) {
    const slug = normPath.replace(/^\/blogs?\//, "").replace(/\/$/, "");

    const dbBlogs = await queryMysqlSafe(
      `SELECT id, slug, title, category, cover_image, excerpt, tags_json, status, meta_title, meta_description, keywords, updated_at
       FROM blogs
       WHERE LOWER(slug) = ? OR LOWER(id) = ?
       LIMIT 1`,
      [slug, slug]
    );
    let blog: any = dbBlogs && dbBlogs.length > 0 ? dbBlogs[0] : null;
    if (blog) {
      blog = {
        ...blog,
        coverImage: blog.cover_image,
        tags: parseJsonSafe<string[]>(blog.tags_json, []),
      };
    } else {
      const storeBlogs = Array.isArray(store.blogs) ? store.blogs : [];
      blog =
        storeBlogs.find(
          (b: any) =>
            (b.slug && b.slug.toLowerCase() === slug) ||
            (b.id && String(b.id).toLowerCase() === slug)
        ) ||
        BLOG_POSTS.find(
          (b: any) =>
            (b.slug && b.slug.toLowerCase() === slug) ||
            (b.id && String(b.id).toLowerCase() === slug)
        ) ||
        null;
    }

    const cover = toAbsoluteUrl(blog?.coverImage || blog?.cover_image, siteUrl) || defaultOgImg;
    const ogImg = toAbsoluteUrl((custom?.og_image || "").trim(), siteUrl) || cover;
    const twitterImg = toAbsoluteUrl((custom?.twitter_image || "").trim(), siteUrl) || ogImg;

    const blogTitle = (blog?.metaTitle || blog?.meta_title || blog?.seoTitle || "").trim();
    const blogDesc = (blog?.metaDescription || blog?.meta_description || blog?.excerpt || "").trim();
    const customTitle = (custom?.seo_title || custom?.meta_title || "").trim();
    const customDesc = (custom?.meta_description || "").trim();

    const blogNewer =
      blog &&
      custom &&
      parseTimestamp(blog.updated_at || blog.updatedAt) > parseTimestamp(custom.updated_at);

    const fallbackTitle = blog?.title ? `${blog.title} | Timex Ceramic Blog` : "Timex Ceramic Design Blog";
    const title = blogNewer
      ? blogTitle || customTitle || fallbackTitle
      : customTitle || blogTitle || fallbackTitle;
    const description = blogNewer
      ? blogDesc || customDesc || settings.default_meta_description
      : customDesc || blogDesc || settings.default_meta_description;

    const keywords = parseKeywordsList(
      custom,
      Array.isArray(blog?.tags) && blog.tags.length > 0
        ? blog.tags
        : [blog?.category || "TILES", "Timex Ceramic"]
    );
    const canonicalUrl =
      normalizeBlogCanonicalUrl((custom?.canonical_url || "").trim(), siteUrl) ||
      `${siteUrl}/blog/${blog?.slug || slug}`;

    return {
      title,
      description,
      keywords,
      canonicalUrl,
      robots: {
        index: toBool(custom?.robots_index, blog?.status !== "Draft"),
        follow: toBool(custom?.robots_follow, true),
      },
      openGraph: {
        title: (custom?.og_title || title).trim(),
        description: (custom?.og_description || description).trim(),
        url: canonicalUrl,
        siteName: settings.site_name,
        locale: "en_US",
        type: "article",
        images: [{ url: ogImg, alt: blog?.title || title }],
      },
      twitter: {
        card: (custom?.twitter_card as any) || "summary_large_image",
        title: (custom?.twitter_title || title).trim(),
        description: (custom?.twitter_description || description).trim(),
        images: [twitterImg],
      },
      schemaType: custom?.schema_type || "Article",
      schemaData: custom?.schema_data,
    };
  }

  // 4. CMS PAGES, SPACES, COLORS, FILTER ROUTES, AND STATIC PAGES
  const cleanSlug = normPath.replace(/^\//, "");

  // 4a. Check MySQL/store pages table
  const pageLookupPaths = [normPath, normPath === "/" ? "/" : `${normPath}/`];
  let altColorSlug = "";
  if (normPath.startsWith("/color/")) {
    altColorSlug = normPath.slice("/color/".length).replace(/\/$/, "");
    pageLookupPaths.push(`/${altColorSlug}-color-tiles`);
    pageLookupPaths.push(`/${altColorSlug}-color`);
  } else if ((cleanSlug.endsWith("-color-tiles") || cleanSlug.endsWith("-color")) && !cleanSlug.includes("/")) {
    altColorSlug = cleanSlug.replace(/-color-tiles$/, "").replace(/-color$/, "");
    pageLookupPaths.push(`/color/${altColorSlug}`);
    if (cleanSlug.endsWith("-color-tiles")) {
      pageLookupPaths.push(`/${altColorSlug}-color`);
    } else {
      pageLookupPaths.push(`/${altColorSlug}-color-tiles`);
    }
  } else if (!cleanSlug.includes("/") && (cleanSlug.endsWith("-finish-tiles") || cleanSlug.endsWith("-shape-tiles"))) {
    pageLookupPaths.push(`/${cleanSlug.replace(/-tiles$/, "")}`);
  } else if (!cleanSlug.includes("/") && (cleanSlug.endsWith("-finish") || cleanSlug.endsWith("-shape"))) {
    pageLookupPaths.push(`/${cleanSlug}-tiles`);
  }
  const pathPlaceholders = pageLookupPaths.map(() => "?").join(", ");
  const dbPages = await queryMysqlSafe(
    `SELECT id, title, slug, path, template, status, meta_title, meta_description, content_json, is_trashed, updated_at
     FROM pages
     WHERE (is_trashed = FALSE OR is_trashed IS NULL)
       AND (LOWER(path) IN (${pathPlaceholders}) OR LOWER(slug) = ?)
     LIMIT 1`,
    [...pageLookupPaths, cleanSlug || "home"]
  );
  const dbPage = dbPages && dbPages.length > 0 ? dbPages[0] : null;
  const storePages = Array.isArray(store.pages) ? store.pages : [];
  const storePage = storePages.find(
    (p: any) =>
      p &&
      !p.is_trashed &&
      (pageLookupPaths.includes(normalizePath(p?.path)) ||
        (p?.slug && normalizePath(p.slug) === normPath))
  );
  const page = dbPage || storePage;
  const pageTitle = (page?.metaTitle || page?.meta_title || page?.seo_title || "").trim();
  const pageDesc = (page?.metaDescription || page?.meta_description || "").trim();

  // Also check alternate color seo_metadata override if missing for exact path
  if (!custom && altColorSlug) {
    const altPath = normPath.startsWith("/color/") ? `/${altColorSlug}-color-tiles` : `/color/${altColorSlug}`;
    custom = await findSeoOverride(altPath, store);
  }

  // 4b. Check MySQL/store spaces table (single segment routes like /bathroom-tiles)
  let space: any = null;
  if (normPath !== "/" && !cleanSlug.includes("/")) {
    const dbSpaces = await queryMysqlSafe(
      "SELECT * FROM spaces WHERE LOWER(slug) = ? OR LOWER(id) = ? LIMIT 1",
      [cleanSlug, cleanSlug]
    );
    if (dbSpaces && dbSpaces.length > 0) {
      space = dbSpaces[0];
    } else {
      const spaceList =
        Array.isArray(store.tiles_by_space) && store.tiles_by_space.length > 0
          ? store.tiles_by_space
          : Array.isArray(store.custom_spaces)
            ? store.custom_spaces
            : defaultSpaces;
      space =
        spaceList.find(
          (s: any) =>
            (s.slug && s.slug.toLowerCase() === cleanSlug) ||
            (s.id && String(s.id).toLowerCase() === cleanSlug)
        ) || null;
    }
  }
  const spaceTitle = (
    space?.seo_title ||
    space?.seoTitle ||
    space?.meta_title ||
    space?.metaTitle ||
    (space?.name ? `${space.name} | Timex Ceramic` : "")
  ).trim();
  const spaceDesc = (space?.meta_description || space?.metaDescription || space?.description || "").trim();

  // 4c. Check /color/:slug or navigation filter landing routes (/:slug)
  let dynamicRouteTitle = "";
  let dynamicRouteDesc = "";
  if (normPath.startsWith("/color/")) {
    const colorSlug = normPath.slice("/color/".length).replace(/\/$/, "");
    const dbColors = await queryMysqlSafe(
      "SELECT name, slug FROM colors WHERE LOWER(slug) = ? LIMIT 1",
      [colorSlug]
    );
    const storeColors = Array.isArray(store.colors) && store.colors.length > 0 ? store.colors : defaultColors;
    const colorRow =
      (dbColors && dbColors[0]) ||
      storeColors.find((c: any) => c.slug && c.slug.toLowerCase() === colorSlug);
    const colorName = colorRow?.name
      ? colorRow.name
      : colorSlug
          .split("-")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
    dynamicRouteTitle = `${colorName} Color Tiles | Premium Ceramic Collection | Timex Ceramic`;
    dynamicRouteDesc = `Explore Timex Ceramic's exclusive ${colorName} tile collection. High-durability vitrified porcelain slabs and designer wall surfaces.`;
  } else if (normPath !== "/" && !cleanSlug.includes("/") && !space) {
    const filterInfo = getFilterRouteInfo(cleanSlug);
    if (filterInfo && filterInfo.group.id !== "space") {
      dynamicRouteTitle = filterInfo.pageTitle.includes("Timex Ceramic")
        ? filterInfo.pageTitle
        : `${filterInfo.pageTitle} | Timex Ceramic`;
      dynamicRouteDesc = filterInfo.pageDescription;
    }
  }

  // 4d. Well-known static page sensible defaults
  let defaultStaticTitle = fallbackOverrides?.title || "";
  let defaultStaticDesc = fallbackOverrides?.description || settings.default_meta_description;

  if (!defaultStaticTitle) {
    if (normPath === "/") {
      defaultStaticTitle = "Timex Ceramic | International Premium Tiles & Ceramics";
      defaultStaticDesc =
        "Experience luxury surfaces with Timex Ceramic. Explore premium floor tiles, vitrified slabs, bathware, and interactive visualizers for luxury spaces.";
    } else if (normPath === "/about") {
      defaultStaticTitle = "About Us | Timex Ceramic Luxury Surfaces";
      defaultStaticDesc =
        "Learn about the 22+ year legacy of Timex Ceramic, a pioneer in premium imported wall and floor tiles in India.";
    } else if (normPath === "/contact") {
      defaultStaticTitle = "Contact Us & Mumbai Experience Centre | Timex Ceramic";
      defaultStaticDesc =
        "Visit our Mumbai Experience Centre or connect with our luxury surface consultants for bespoke tile selections.";
    } else if (normPath === "/book-a-showroom-visit") {
      defaultStaticTitle = "Book a Showroom Visit | Timex Ceramic Mumbai Experience Centre";
      defaultStaticDesc =
        "Plan your visit to Timex Ceramic Mumbai showroom. Experience the world of designer tiles, imported collections, and personalized assistance from tile experts.";
    } else if (normPath === "/products") {
      defaultStaticTitle = "Explore All Ceramic & Vitrified Tiles | Timex Ceramic";
      defaultStaticDesc =
        "Explore over 500+ premium vitrified tiles, porcelain slabs, and designer surfaces.";
    } else if (normPath === "/collections") {
      defaultStaticTitle = "Curated Design Collections | Timex Ceramic";
      defaultStaticDesc =
        "Explore curated tile collections inspired by Italian artistry, natural textures, and modern architecture.";
    } else if (normPath === "/world-of-tiles") {
      defaultStaticTitle = "World of Tiles | Timex Ceramic";
      defaultStaticDesc =
        "Explore 500+ architectural tile surfaces across curated collections, spaces, and formats.";
    } else if (normPath === "/inspiration") {
      defaultStaticTitle = "Tile Inspiration – Ideas to Transform Your Spaces | Timex Ceramic";
      defaultStaticDesc =
        "Architectural inspiration for living spaces, wet lounges, and luxury facades.";
    } else if (normPath === "/watch-and-choose") {
      defaultStaticTitle =
        "Watch and Choose | Tile Videos, Design Ideas & Inspiration – Timex Ceramic";
      defaultStaticDesc =
        "Explore tile videos, product highlights, design tips, trends and real-space inspiration through YouTube Shorts and Instagram Reels at Timex Ceramic.";
    } else if (normPath === "/calculator") {
      defaultStaticTitle = "Precision Tile & Box Calculator | Timex Ceramic";
      defaultStaticDesc =
        "Calculate tiles, boxes, wastage allowance, and adhesive requirements for any room dimension.";
    } else if (normPath === "/catalogue-maker") {
      defaultStaticTitle = "Custom PDF Tile Catalogue Builder | Timex Ceramic";
      defaultStaticDesc =
        "Curate tailored product specifications into branded client PDF presentations.";
    } else if (normPath === "/projects") {
      defaultStaticTitle = "Commercial & Residential Tile Case Studies | Timex Ceramic";
      defaultStaticDesc =
        "Case studies across luxury villas, corporate towers, and boutique hotels.";
    } else if (normPath === "/blog" || normPath === "/blogs") {
      defaultStaticTitle = "Design & Architecture Journal | Timex Ceramic";
      defaultStaticDesc =
        "Insights on ceramic engineering, Italian tile styling, and modern surface architectures.";
    } else if (normPath === "/spaces") {
      defaultStaticTitle = "Tile Applications by Space & Environment | Timex Ceramic";
      defaultStaticDesc =
        "Browse designer surfaces tailored for bathrooms, kitchens, living rooms, bedrooms, and outdoor elevations.";
    } else if (normPath === "/visualiser") {
      defaultStaticTitle = "AI 3D Room Visualiser | Timex Ceramic";
      defaultStaticDesc =
        "Experience virtual tile placement in 3D realistic interior and exterior room sets.";
    } else if (normPath === "/dealer-portal") {
      defaultStaticTitle = "Authorized Dealer & Stockist Portal | Timex Ceramic";
      defaultStaticDesc =
        "Distributor onboarding, dealer inventory resources, and B2B pricing catalogs.";
    } else if (normPath === "/architect-portal") {
      defaultStaticTitle = "Architects & Specifiers Resource Portal | Timex Ceramic";
      defaultStaticDesc =
        "Technical specifications, CAD/BIM downloads, and commercial procurement for specifiers.";
    } else if (normPath === "/downloads") {
      defaultStaticTitle = "Technical Downloads & Certifications | Timex Ceramic";
      defaultStaticDesc =
        "Download technical data sheets, ISO test certificates, and full collection catalogs.";
    } else if (normPath === "/compare") {
      defaultStaticTitle = "Tile Specifications Comparison Tool | Timex Ceramic";
      defaultStaticDesc =
        "Compare technical specifications, dimensions, finishes, and applications side-by-side.";
    } else if (normPath === "/wishlist") {
      defaultStaticTitle = "Saved Luxury Surfaces & Moodboard | Timex Ceramic";
      defaultStaticDesc =
        "Review saved finishes and generate enquiry proposals for your architectural project.";
    } else if (normPath === "/applications") {
      defaultStaticTitle = "Tile Applications by Space | Timex Ceramic";
      defaultStaticDesc =
        "Discover recommended tiles for residential, commercial, and industrial installations.";
    } else if (normPath === "/sitemap") {
      defaultStaticTitle = "HTML Sitemap – Timex Ceramic";
      defaultStaticDesc =
        "Navigate all pages, designer tile collections, spatial concepts, and architectural design tools across Timex Ceramic.";
    } else if (normPath === "/disclaimer") {
      defaultStaticTitle = "Disclaimer | Timex Ceramic";
      defaultStaticDesc =
        "Important legal notice, limitation of liability, and website terms of use for Timex Ceramic.";
    } else if (normPath === "/privacy-policy") {
      defaultStaticTitle = "Privacy Policy | Timex Ceramic";
      defaultStaticDesc =
        "Read the Privacy Policy of Timex Ceramic explaining how we collect, use, store, share, and protect personal and business information.";
    } else {
      const formattedSlug = cleanSlug.replace(/-/g, " ");
      const capitalised = formattedSlug.charAt(0).toUpperCase() + formattedSlug.slice(1);
      defaultStaticTitle = `${capitalised} | Timex Ceramic`;
    }
  }

  const customTitle = (custom?.seo_title || custom?.meta_title || "").trim();
  const customDesc = (custom?.meta_description || "").trim();
  const spaceNewer =
    space &&
    custom &&
    parseTimestamp(space.updated_at || space.updatedAt) > parseTimestamp(custom.updated_at);
  const pageNewer =
    page &&
    custom &&
    parseTimestamp(page.updated_at || page.updatedAt) > parseTimestamp(custom.updated_at);

  const title = spaceNewer
    ? spaceTitle || customTitle || pageTitle || dynamicRouteTitle || defaultStaticTitle
    : pageNewer
      ? pageTitle || customTitle || spaceTitle || dynamicRouteTitle || defaultStaticTitle
      : customTitle || pageTitle || spaceTitle || dynamicRouteTitle || defaultStaticTitle;

  const description = spaceNewer
    ? spaceDesc || customDesc || pageDesc || dynamicRouteDesc || defaultStaticDesc
    : pageNewer
      ? pageDesc || customDesc || spaceDesc || dynamicRouteDesc || defaultStaticDesc
      : customDesc || pageDesc || spaceDesc || dynamicRouteDesc || defaultStaticDesc;

  const fallbackKw = fallbackOverrides?.keywords || [
    "premium tiles",
    "luxury ceramics",
    "vitrified tiles",
    "timex ceramic",
  ];
  const keywords = parseKeywordsList(custom, fallbackKw);

  const rawCanonicalOverride = (
    custom?.canonical_url ||
    space?.canonical_url ||
    space?.canonicalUrl ||
    fallbackOverrides?.canonicalUrl ||
    ""
  ).trim();
  const canonicalUrl =
    (normPath === "/blog" || normPath === "/blogs"
      ? normalizeBlogCanonicalUrl(rawCanonicalOverride, siteUrl)
      : toAbsoluteUrl(rawCanonicalOverride, siteUrl)) ||
    `${siteUrl}${normPath === "/" ? "" : normPath === "/blogs" ? "/blog" : normPath}`;

  const rawOgImg =
    (custom?.og_image || "").trim() ||
    (space?.og_image || space?.ogImage || space?.image || "").trim() ||
    (fallbackOverrides?.ogImage || "").trim();
  const ogImg = toAbsoluteUrl(rawOgImg, siteUrl) || defaultOgImg;
  const twitterImg =
    toAbsoluteUrl((custom?.twitter_image || fallbackOverrides?.twitterImage || "").trim(), siteUrl) ||
    ogImg;

  return {
    title,
    description,
    keywords,
    canonicalUrl,
    robots: {
      index: toBool(
        custom?.robots_index,
        toBool(space?.robots_index ?? space?.robotsIndex, settings.default_robots_index)
      ),
      follow: toBool(
        custom?.robots_follow,
        toBool(space?.robots_follow ?? space?.robotsFollow, settings.default_robots_follow)
      ),
    },
    openGraph: {
      title: (custom?.og_title || space?.og_title || space?.ogTitle || title).trim(),
      description: (custom?.og_description || space?.og_description || space?.ogDescription || description).trim(),
      url: canonicalUrl,
      siteName: settings.site_name,
      locale: "en_US",
      type: "website",
      images: [{ url: ogImg, alt: title }],
    },
    twitter: {
      card: (custom?.twitter_card as any) || "summary_large_image",
      title: (custom?.twitter_title || title).trim(),
      description: (custom?.twitter_description || description).trim(),
      images: [twitterImg],
    },
    schemaType: custom?.schema_type || space?.schema_type || space?.schemaType || page?.schema_type || page?.schemaType,
    schemaData: custom?.schema_data || space?.schema_data || space?.schemaData || page?.schema_data || page?.schemaData,
  };
}
