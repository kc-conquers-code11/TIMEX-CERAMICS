import fs from "fs";
import path from "path";

function loadEnvFilesOnce(): void {
  const g = globalThis as any;
  if (g.__timexPagesEnvLoaded) return;
  g.__timexPagesEnvLoaded = true;
  try {
    const dotenv = eval("require")("dotenv");
    for (const file of [".env.production", ".env.local", ".env"]) {
      const fullPath = path.resolve(process.cwd(), file);
      if (fs.existsSync(fullPath)) {
        dotenv.config({ path: fullPath, quiet: true });
      }
    }
  } catch {}
}

let _mysqlFailTs = 0;

async function queryPagesMysql(sql: string, params: any[] = []): Promise<any[] | null> {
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
  if (!g.__timexSeoMysqlPool && _mysqlFailTs && Date.now() - _mysqlFailTs < 15000) {
    return null;
  }

  try {
    let pool = g.__timexSeoMysqlPool;
    if (!pool) {
      const mysql = eval("require")("mysql2/promise");
      let host = process.env.MYSQL_HOST || process.env.DB_HOST || "localhost";
      let user = process.env.MYSQL_USER || process.env.DB_USER || "root";
      let password = process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || "";
      let database = process.env.MYSQL_DATABASE || process.env.DB_NAME || "timex_ceramic";
      let port = parseInt(process.env.MYSQL_PORT || process.env.DB_PORT || "3306", 10);
      let ssl: any = undefined;

      if (process.env.DATABASE_URL) {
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
      } else if (process.env.MYSQL_SSL === "true") {
        ssl = { rejectUnauthorized: false };
      }

      pool = mysql.createPool({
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
      g.__timexSeoMysqlPool = pool;
    }

    const [rows] = await pool.query(sql, params);
    return Array.isArray(rows) ? rows : [];
  } catch {
    _mysqlFailTs = Date.now();
    return null;
  }
}

function normalizeRoutePath(p: string): string {
  const clean = String(p || "").trim().toLowerCase().replace(/\/+$/, "");
  if (!clean) return "/";
  return clean.startsWith("/") ? clean : `/${clean}`;
}

export async function isPublicPageDraftOrTrashed(pathname: string): Promise<boolean> {
  const norm = normalizeRoutePath(pathname);
  // Protect the homepage root route from ever being blocked
  if (norm === "/" || norm.startsWith("/admin")) {
    return false;
  }

  try {
    const dbRows = await queryPagesMysql(
      "SELECT path, status, is_trashed FROM pages WHERE LOWER(path) = ? OR LOWER(path) = ? LIMIT 1",
      [norm, `${norm}/`]
    );
    if (dbRows && dbRows.length > 0) {
      const row = dbRows[0];
      if (Boolean(row.is_trashed) || String(row.status || "Published").trim().toLowerCase() === "draft") {
        return true;
      }
      return false;
    }
  } catch {}

  try {
    const storePath =
      Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME) && fs.existsSync("/tmp/data/store.json")
        ? "/tmp/data/store.json"
        : path.resolve(process.cwd(), "server/data/store.json");
    if (fs.existsSync(storePath)) {
      const store = JSON.parse(fs.readFileSync(storePath, "utf8"));
      const pages = Array.isArray(store?.pages) ? store.pages : [];
      const match = pages.find((p: any) => normalizeRoutePath(p?.path || "") === norm);
      if (match) {
        return Boolean(match.is_trashed) || String(match.status || "Published").trim().toLowerCase() === "draft";
      }
    }
  } catch {}

  return false;
}

export async function getPublishedWatchAndChooseVideos(fallbackVideos: any[]): Promise<any[]> {
  try {
    const dbRows = await queryPagesMysql(
      "SELECT * FROM videos ORDER BY display_order ASC"
    );
    if (dbRows && dbRows.length > 0) {
      return dbRows
        .filter((r: any) => !Boolean(r.is_trashed) && String(r.status || "published").toLowerCase().trim() === "published")
        .map((r: any) => {
          let categories: string[] = [];
          try {
            categories = typeof r.categories_json === "string" ? JSON.parse(r.categories_json) : Array.isArray(r.categories_json) ? r.categories_json : [];
          } catch {}
          return {
            id: r.id,
            order: Number(r.display_order) || 1,
            platform: r.platform,
            postType: r.post_type || "Short",
            url: r.url,
            videoId: r.video_id,
            shortcode: r.shortcode,
            categories,
            thumbnail: r.thumbnail,
            hqThumbnail: r.hq_thumbnail || r.thumbnail,
            embedUrl: r.embed_url,
            status: r.status || "published",
          };
        });
    }
  } catch {}

  try {
    const storePath =
      Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME) && fs.existsSync("/tmp/data/store.json")
        ? "/tmp/data/store.json"
        : path.resolve(process.cwd(), "server/data/store.json");
    if (fs.existsSync(storePath)) {
      const store = JSON.parse(fs.readFileSync(storePath, "utf8"));
      if (Array.isArray(store?.videos)) {
        return store.videos
          .filter((v: any) => !v.is_trashed && String(v.status || "published").toLowerCase().trim() === "published")
          .sort((a: any, b: any) => (Number(a.order) || 0) - (Number(b.order) || 0));
      }
    }
  } catch {}

  return fallbackVideos;
}
