import { BLOG_POSTS, BlogPost } from "@/data/blogs";
import { sortBlogsByPublishedDateDesc } from "@/utils/blogDates";

export interface BlogFilterInput {
  search?: string;
  category?: string;
  status?: string;
  includeTrashed?: boolean;
  includeDrafts?: boolean;
}

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s\W-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getStoredBlogs(): any[] {
  if (typeof window === "undefined") {
    try {
      const fs = eval("require")("fs");
      const path = eval("require")("path");
      const isServerless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
      const storePath = (isServerless && fs.existsSync("/tmp/data/store.json"))
        ? "/tmp/data/store.json"
        : path.resolve(process.cwd(), "server/data/store.json");
      if (fs.existsSync(storePath)) {
        const content = fs.readFileSync(storePath, "utf8");
        const data = JSON.parse(content);
        if (Array.isArray(data.blogs) && data.blogs.length > 0) {
          return data.blogs;
        }
      }
    } catch (e) {
      console.warn("Could not read store.json in getStoredBlogs:", e);
    }
  }
  return BLOG_POSTS;
}

export async function getBlogs(filters?: BlogFilterInput): Promise<any[]> {
  const blogs = getStoredBlogs();
  const requestedStatus = filters?.status ? filters.status.toLowerCase().trim() : "";
  const allowDrafts = Boolean(filters?.includeDrafts) || requestedStatus === "all" || requestedStatus === "draft";

  let result = blogs.filter((b) => {
    if (!filters?.includeTrashed && (b.is_trashed || b.isTrashed)) return false;
    if (!allowDrafts) {
      const st = String(b.status || "Published").toLowerCase().trim();
      if (st === "draft" || b.isActive === false || b.is_active === false) return false;
    }
    return true;
  });

  if (filters) {
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      result = result.filter(
        (b) =>
          b.title?.toLowerCase().includes(q) ||
          b.subtitle?.toLowerCase().includes(q) ||
          b.excerpt?.toLowerCase().includes(q) ||
          b.category?.toLowerCase().includes(q) ||
          b.slug?.toLowerCase().includes(q)
      );
    }
    if (filters.category && filters.category !== "ALL") {
      const cat = filters.category.toLowerCase().trim();
      result = result.filter((b) => b.category?.toLowerCase().trim() === cat);
    }
    if (filters.status && filters.status !== "ALL") {
      const st = filters.status.toLowerCase().trim();
      result = result.filter((b) => (b.status || "Published").toLowerCase().trim() === st);
    }
  }

  return sortBlogsByPublishedDateDesc(result);
}

export async function getBlogBySlug(
  slug: string,
  includeTrashedOrOpts: boolean | { includeTrashed?: boolean; includeDrafts?: boolean } = false
): Promise<any | null> {
  const opts =
    typeof includeTrashedOrOpts === "boolean"
      ? { includeTrashed: includeTrashedOrOpts, includeDrafts: false }
      : includeTrashedOrOpts || {};
  const norm = (slug || "").toString().toLowerCase().trim();
  if (!norm) return null;

  const blogs = getStoredBlogs();
  const found = blogs.find(
    (b) =>
      b.slug?.toLowerCase().trim() === norm ||
      b.id?.toLowerCase().trim() === norm
  );

  if (!found) return null;
  if (!opts.includeTrashed && (found.is_trashed || found.isTrashed)) return null;
  if (!opts.includeDrafts) {
    const st = String(found.status || "Published").toLowerCase().trim();
    if (st === "draft" || found.isActive === false || found.is_active === false) return null;
  }
  return found;
}
