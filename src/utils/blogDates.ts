export interface ParsedBlogDate {
  ms: number;
  ymd: string;
  year: number;
  monthIndex: number;
  hasTime: boolean;
}

export interface BlogPublishedDateInfo {
  ms: number;
  year: number;
  monthIndex: number;
  key: string;
  label: string;
}

export interface BlogMonthYearGroup<T> {
  key: string;
  label: string;
  year: number;
  monthIndex: number;
  posts: T[];
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTH_LOOKUP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function formatUtcYmd(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseBlogDateValue(raw: unknown): ParsedBlogDate | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const d = new Date(raw);
    return {
      ms: raw,
      ymd: formatUtcYmd(raw),
      year: d.getUTCFullYear(),
      monthIndex: d.getUTCMonth(),
      hasTime: true,
    };
  }
  if (raw instanceof Date) {
    const ms = raw.getTime();
    if (Number.isNaN(ms)) return null;
    return {
      ms,
      ymd: formatUtcYmd(ms),
      year: raw.getUTCFullYear(),
      monthIndex: raw.getUTCMonth(),
      hasTime: true,
    };
  }

  const str = String(raw).trim();
  if (!str) return null;

  // Date-only ISO string (YYYY-MM-DD)
  const isoDateMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const monthIndex = Number(isoDateMatch[2]) - 1;
    const day = Number(isoDateMatch[3]);
    if (monthIndex >= 0 && monthIndex <= 11 && day >= 1 && day <= 31) {
      const ms = Date.UTC(year, monthIndex, day);
      if (!Number.isNaN(ms)) {
        return { ms, ymd: formatUtcYmd(ms), year, monthIndex, hasTime: false };
      }
    }
  }

  // Year-month string (YYYY-MM)
  const isoMonthMatch = /^(\d{4})-(\d{1,2})$/.exec(str);
  if (isoMonthMatch) {
    const year = Number(isoMonthMatch[1]);
    const monthIndex = Number(isoMonthMatch[2]) - 1;
    if (monthIndex >= 0 && monthIndex <= 11) {
      const ms = Date.UTC(year, monthIndex, 1);
      return { ms, ymd: formatUtcYmd(ms), year, monthIndex, hasTime: false };
    }
  }

  // Human-readable "Month YYYY" string (e.g. "May 2026", "March 2025")
  const monthYearMatch = /^([A-Za-z]+),?\s+(\d{4})$/.exec(str);
  if (monthYearMatch) {
    const monthIndex = MONTH_LOOKUP[monthYearMatch[1].toLowerCase()];
    const year = Number(monthYearMatch[2]);
    if (monthIndex !== undefined && year >= 1900 && year <= 9999) {
      const ms = Date.UTC(year, monthIndex, 1);
      return { ms, ymd: formatUtcYmd(ms), year, monthIndex, hasTime: false };
    }
  }

  // Slash or hyphen numeric dates (DD/MM/YYYY or MM/DD/YYYY)
  const numericMatch = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(str);
  if (numericMatch) {
    const a = Number(numericMatch[1]);
    const b = Number(numericMatch[2]);
    const year = Number(numericMatch[3]);
    const isDayFirst = a > 12;
    const monthIndex = (isDayFirst ? b : a) - 1;
    const day = isDayFirst ? a : b;
    if (monthIndex >= 0 && monthIndex <= 11 && day >= 1 && day <= 31) {
      const ms = Date.UTC(year, monthIndex, day);
      if (!Number.isNaN(ms)) {
        return { ms, ymd: formatUtcYmd(ms), year, monthIndex, hasTime: false };
      }
    }
  }

  // Explicit timestamp with clock time (ISO timestamps etc.)
  const hasTime = /\d{1,2}:\d{2}/.test(str);
  if (hasTime) {
    const ms = Date.parse(str);
    if (!Number.isNaN(ms)) {
      const d = new Date(ms);
      return {
        ms,
        ymd: formatUtcYmd(ms),
        year: d.getUTCFullYear(),
        monthIndex: d.getUTCMonth(),
        hasTime: true,
      };
    }
  }

  // Human-readable date strings without clock time (e.g. "Sep 23, 2026", "April 28, 2024")
  const namedDateMatch = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(str);
  if (namedDateMatch) {
    const monthIndex = MONTH_LOOKUP[namedDateMatch[1].toLowerCase()];
    const day = Number(namedDateMatch[2]);
    const year = Number(namedDateMatch[3]);
    if (monthIndex !== undefined && day >= 1 && day <= 31 && year >= 1900 && year <= 9999) {
      const ms = Date.UTC(year, monthIndex, day);
      return { ms, ymd: formatUtcYmd(ms), year, monthIndex, hasTime: false };
    }
  }

  const dayFirstNamedMatch = /^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/.exec(str);
  if (dayFirstNamedMatch) {
    const day = Number(dayFirstNamedMatch[1]);
    const monthIndex = MONTH_LOOKUP[dayFirstNamedMatch[2].toLowerCase()];
    const year = Number(dayFirstNamedMatch[3]);
    if (monthIndex !== undefined && day >= 1 && day <= 31 && year >= 1900 && year <= 9999) {
      const ms = Date.UTC(year, monthIndex, day);
      return { ms, ymd: formatUtcYmd(ms), year, monthIndex, hasTime: false };
    }
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const monthIndex = parsed.getMonth();
    const day = parsed.getDate();
    const ms = Date.UTC(year, monthIndex, day);
    return { ms, ymd: formatUtcYmd(ms), year, monthIndex, hasTime: false };
  }

  return null;
}

function getFirstParsedBlogDate(post: Record<string, unknown>, fields: string[]): ParsedBlogDate | null {
  for (const field of fields) {
    const parsed = parseBlogDateValue(post?.[field]);
    if (parsed) return parsed;
  }
  return null;
}

/**
 * Resolve the authoritative published date & month-year metadata for a blog post.
 * Never overrides an explicit published date with creation/last-modified timestamps.
 */
export function getBlogPublishedDateInfo(post: unknown): BlogPublishedDateInfo | null {
  if (!post || typeof post !== "object") return null;
  const record = post as Record<string, unknown>;

  const explicitPub = getFirstParsedBlogDate(record, [
    "publishedAt",
    "published_at",
    "publishDate",
    "publish_date",
    "publishedDate",
    "published_date",
  ]);
  const postDate = getFirstParsedBlogDate(record, ["postDate", "post_date", "date"]);

  let chosen: ParsedBlogDate | null = null;
  if (explicitPub && postDate) {
    if (!postDate.hasTime && explicitPub.ymd === postDate.ymd) {
      chosen = {
        ...postDate,
        ms: explicitPub.ms,
      };
    } else {
      chosen = postDate;
    }
  } else if (explicitPub) {
    chosen = explicitPub;
  } else if (postDate) {
    chosen = postDate;
  } else {
    chosen = getFirstParsedBlogDate(record, ["createdAt", "created_at"]);
  }

  if (!chosen) return null;
  const key = `${chosen.year}-${String(chosen.monthIndex + 1).padStart(2, "0")}`;
  const label = `${MONTH_NAMES[chosen.monthIndex]} ${chosen.year}`;
  return {
    ms: chosen.ms,
    year: chosen.year,
    monthIndex: chosen.monthIndex,
    key,
    label,
  };
}

export function getBlogPublishedTimestamp(post: unknown): number {
  return getBlogPublishedDateInfo(post)?.ms ?? 0;
}

export function sortBlogsByPublishedDateDesc<T>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => getBlogPublishedTimestamp(b) - getBlogPublishedTimestamp(a));
}

export function isPublishedBlogPost(post: unknown): boolean {
  if (!post || typeof post !== "object") return false;
  const rec = post as Record<string, unknown>;
  const st = String(rec.status || "Published").toLowerCase().trim();
  if (st === "draft" || st !== "published") return false;
  if (rec.is_trashed || rec.isTrashed) return false;
  if (rec.isActive === false || rec.is_active === false) return false;
  return true;
}

export function filterAndSortPublishedBlogs<T>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  return sortBlogsByPublishedDateDesc(items.filter((item) => isPublishedBlogPost(item)));
}

export function groupBlogsByMonthYear<T>(items: T[]): BlogMonthYearGroup<T>[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const sorted = sortBlogsByPublishedDateDesc(items);
  const groupMap = new Map<string, BlogMonthYearGroup<T>>();

  for (const post of sorted) {
    const info = getBlogPublishedDateInfo(post);
    const key = info ? info.key : "undated";
    const label = info ? info.label : "More Articles";
    const year = info ? info.year : 0;
    const monthIndex = info ? info.monthIndex : -1;

    let group = groupMap.get(key);
    if (!group) {
      group = { key, label, year, monthIndex, posts: [] };
      groupMap.set(key, group);
    }
    group.posts.push(post);
  }

  return Array.from(groupMap.values()).sort((a, b) => {
    const aScore = a.year > 0 ? a.year * 12 + a.monthIndex : -1;
    const bScore = b.year > 0 ? b.year * 12 + b.monthIndex : -1;
    return bScore - aScore;
  });
}
