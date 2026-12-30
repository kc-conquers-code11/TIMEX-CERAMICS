import { getStoreData, queryMysqlSafe, normalizePath } from "@/services/seo";
import { getFilterRouteInfo, NAVIGATION_FILTER_GROUPS } from "@/data/navigationFilters";

export interface ResolvedTaxonomyPage {
  status: "found" | "deleted" | "not_found";
  sectionKey?: string;
  filterKey?: string;
  filterValue?: string;
  primaryGroupId?: string;
  pageTitle?: string;
  pageDescription?: string;
  pageEyebrow?: string;
  bodyContent?: string;
  pagePath?: string;
  slug?: string;
  hexCode?: string;
}

const SECTION_META: Record<string, { filterKey: string; groupId: string; eyebrow: string }> = {
  "tiles-from": { filterKey: "origin", groupId: "tiles-from", eyebrow: "ORIGIN ARCHIVE" },
  material: { filterKey: "material", groupId: "material", eyebrow: "MATERIAL ENGINEERING" },
  finish: { filterKey: "finish", groupId: "finish", eyebrow: "SURFACE FINISH" },
  shape: { filterKey: "shape", groupId: "shape", eyebrow: "GEOMETRIC ARCHITECTURE" },
  size: { filterKey: "size", groupId: "size", eyebrow: "FORMAT DIMENSIONS" },
  uses: { filterKey: "application", groupId: "application", eyebrow: "APPLICATION & USAGE" },
  space: { filterKey: "space", groupId: "space", eyebrow: "SPATIAL DESIGN" },
  color: { filterKey: "color", groupId: "color", eyebrow: "CHROMATIC PALETTE" },
};

function parseJsonObjectSafe(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function getDeletedMapAsync(store: any): Promise<Record<string, string[]>> {
  const merged: Record<string, string[]> = {};
  const fromStore =
    store && store.deleted_taxonomy_pages && typeof store.deleted_taxonomy_pages === "object"
      ? store.deleted_taxonomy_pages
      : {};
  for (const [k, arr] of Object.entries(fromStore)) {
    if (Array.isArray(arr)) merged[k] = [...arr];
  }

  const dbSettingRows = await queryMysqlSafe(
    "SELECT setting_value FROM site_settings WHERE setting_key = 'taxonomy_deleted_pages' LIMIT 1"
  );
  if (dbSettingRows && dbSettingRows[0]?.setting_value) {
    const parsed = parseJsonObjectSafe(dbSettingRows[0].setting_value);
    for (const [k, arr] of Object.entries(parsed)) {
      if (Array.isArray(arr)) {
        merged[k] = Array.from(new Set([...(merged[k] || []), ...arr]));
      }
    }
  }
  return merged;
}

async function findActiveColorRecord(targetColorSlug: string, store: any) {
  const cleanTarget = targetColorSlug.toLowerCase().trim();
  if (!cleanTarget) return null;
  const dbColors = await queryMysqlSafe(
    `SELECT id, name, slug, hex, is_active
     FROM colors
     WHERE (is_active IS NULL OR is_active = TRUE)
       AND (LOWER(slug) = ? OR LOWER(REPLACE(name, ' ', '-')) = ?)
     LIMIT 1`,
    [cleanTarget, cleanTarget]
  );
  const storeColors: any[] = Array.isArray(store?.colors) ? store.colors : [];
  const matchedStoreColor = storeColors.find((c) => {
    if (!c || c.isActive === false) return false;
    const cSlug = String(c.slug || c.name || "")
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/-color-tiles$/, "")
      .replace(/-color$/, "");
    return cSlug === cleanTarget;
  });
  return (dbColors && dbColors[0]) || matchedStoreColor || null;
}

export async function resolveTaxonomyPageServerAsync(
  slugOrPath: string
): Promise<ResolvedTaxonomyPage> {
  const normPath = normalizePath(slugOrPath);
  const cleanSlug = normPath.replace(/^\//, "").toLowerCase();
  const store = getStoreData() || {};
  const deletedMap = await getDeletedMapAsync(store);

  const isColorRoute = normPath.startsWith("/color/");
  const isColorLikeRoute =
    isColorRoute || cleanSlug.endsWith("-color-tiles") || cleanSlug.endsWith("-color");
  const strippedColorSlug = isColorRoute
    ? normPath.slice("/color/".length)
    : cleanSlug.replace(/-color-tiles$/, "").replace(/-color$/, "");

  // Check if explicitly deleted in any taxonomy section
  let markedDeleted = false;
  for (const [secKey, list] of Object.entries(deletedMap)) {
    const set = new Set((list || []).map((v) => String(v).toLowerCase().trim()));
    if (
      set.has(cleanSlug) ||
      set.has(normPath) ||
      set.has(cleanSlug.replace(/-tiles$/, "")) ||
      set.has(`/${cleanSlug.replace(/-tiles$/, "")}`) ||
      (secKey === "color" &&
        (set.has(strippedColorSlug) ||
          set.has(`${strippedColorSlug}-color-tiles`) ||
          set.has(`${strippedColorSlug}-color`) ||
          set.has(`/color/${strippedColorSlug}`) ||
          set.has(`/${strippedColorSlug}-color-tiles`) ||
          set.has(`/${strippedColorSlug}-color`)))
    ) {
      markedDeleted = true;
      break;
    }
  }

  if (markedDeleted) {
    // If Admin actively restored/added this color in Colors Manager, do not let a stale deletion marker 404 it
    const activeColorOverride = isColorLikeRoute
      ? await findActiveColorRecord(strippedColorSlug, store)
      : null;
    if (!activeColorOverride) {
      return { status: "deleted" };
    }
  }

  // Also check legacy deleted_spaces for space slugs
  if (Array.isArray(store.deleted_spaces)) {
    const delSpaces = new Set(store.deleted_spaces.map((s: any) => String(s).toLowerCase().trim()));
    if (delSpaces.has(cleanSlug)) {
      return { status: "deleted" };
    }
  }

  // Look up custom or edited taxonomy pages in MySQL + store.json
  const altPaths = [normPath];
  if (isColorRoute) {
    altPaths.push(`/${strippedColorSlug}-color-tiles`);
    altPaths.push(`/${strippedColorSlug}-color`);
  } else if (cleanSlug.endsWith("-color-tiles") || cleanSlug.endsWith("-color")) {
    altPaths.push(`/color/${strippedColorSlug}`);
    if (cleanSlug.endsWith("-color-tiles")) {
      altPaths.push(`/${strippedColorSlug}-color`);
    } else {
      altPaths.push(`/${strippedColorSlug}-color-tiles`);
    }
  } else if (cleanSlug.endsWith("-finish-tiles") || cleanSlug.endsWith("-shape-tiles")) {
    altPaths.push(`/${cleanSlug.replace(/-tiles$/, "")}`);
  } else if (cleanSlug.endsWith("-finish") || cleanSlug.endsWith("-shape")) {
    altPaths.push(`/${cleanSlug}-tiles`);
  }

  const dbRows = await queryMysqlSafe(
    `SELECT * FROM pages
     WHERE template LIKE 'taxonomy:%'
       AND (is_trashed = FALSE OR is_trashed IS NULL)
       AND (LOWER(path) IN (${altPaths.map(() => "?").join(", ")}) OR LOWER(slug) = ?)
     LIMIT 1`,
    [...altPaths, cleanSlug]
  );

  const storePages: any[] = Array.isArray(store.pages) ? store.pages : [];
  const storeMatch = storePages.find(
    (p) =>
      p &&
      !p.is_trashed &&
      typeof p.template === "string" &&
      p.template.startsWith("taxonomy:") &&
      (altPaths.includes(normalizePath(p.path)) ||
        (p.slug && String(p.slug).toLowerCase() === cleanSlug))
  );

  const matchedRow = (dbRows && dbRows[0]) || storeMatch || null;
  if (matchedRow) {
    const sectionKey = String(matchedRow.template || "").replace("taxonomy:", "");
    const statusLower = String(matchedRow.status || "published").toLowerCase();
    if (statusLower === "draft") {
      return { status: "deleted" };
    }
    const extra = parseJsonObjectSafe(matchedRow.content_json || matchedRow.contentJson);
    const secMeta = SECTION_META[sectionKey] || {
      filterKey: extra.filterKey || "category",
      groupId: sectionKey,
      eyebrow: "ARCHITECTURAL ARCHIVE",
    };

    return {
      status: "found",
      sectionKey,
      filterKey: extra.filterKey || secMeta.filterKey,
      filterValue: extra.filterValue || extra.name || matchedRow.title || cleanSlug,
      primaryGroupId: secMeta.groupId,
      pageTitle: extra.title || matchedRow.title || extra.name || cleanSlug,
      pageDescription:
        extra.description ||
        matchedRow.meta_description ||
        matchedRow.metaDescription ||
        "",
      pageEyebrow: extra.eyebrow || secMeta.eyebrow,
      bodyContent: extra.bodyContent || "",
      pagePath: matchedRow.path || normPath,
      slug: matchedRow.slug || cleanSlug,
      hexCode: extra.hexCode || "",
    };
  }

  // Fallback check: custom shapes / sizes added via taxonomies
  const customShapes: any[] = Array.isArray(store.custom_shapes) ? store.custom_shapes : [];
  for (const s of customShapes) {
    const nm = typeof s === "string" ? s : s?.name;
    if (!nm) continue;
    const slug = `${nm.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-")}-shape-tiles`;
    if (slug === cleanSlug) {
      return {
        status: "found",
        sectionKey: "shape",
        filterKey: "shape",
        filterValue: nm,
        primaryGroupId: "shape",
        pageTitle: `${nm} Shape Tiles`,
        pageDescription: `Explore precision-cut ${nm} architectural tiles crafted for contemporary walls and floors.`,
        pageEyebrow: "GEOMETRIC ARCHITECTURE",
        pagePath: `/${slug}`,
        slug,
      };
    }
  }

  // Fallback check: dynamic colors added via Admin Colors Manager (MySQL colors table + store.colors)
  if (isColorLikeRoute) {
    const targetColorSlug = strippedColorSlug.toLowerCase().trim();
    const matchedColor = await findActiveColorRecord(targetColorSlug, store);
    if (matchedColor && matchedColor.name) {
      const cName = String(matchedColor.name).trim();
      return {
        status: "found",
        sectionKey: "color",
        filterKey: "color",
        filterValue: cName,
        primaryGroupId: "color",
        pageTitle: `${cName} Color Tiles`,
        pageDescription: `Explore Timex Ceramic's curated ${cName} color tile collection engineered with Italian ceramic craftsmanship.`,
        pageEyebrow: "CHROMATIC PALETTE",
        pagePath: `/${targetColorSlug}-color-tiles`,
        slug: `${targetColorSlug}-color-tiles`,
        hexCode: matchedColor.hex || matchedColor.hexCode || "",
      };
    }
  }

  // Fallback check: static NAVIGATION_FILTER_GROUPS
  if (!isColorRoute) {
    const staticInfo = getFilterRouteInfo(cleanSlug);
    if (staticInfo) {
      const group = NAVIGATION_FILTER_GROUPS.find((g) => g.id === staticInfo.group.id);
      return {
        status: "found",
        sectionKey: staticInfo.group.id === "application" ? "uses" : staticInfo.group.id,
        filterKey: staticInfo.item.filterKey,
        filterValue: staticInfo.item.filterValue,
        primaryGroupId: group?.id || staticInfo.group.id,
        pageTitle: staticInfo.pageTitle,
        pageDescription: staticInfo.pageDescription,
        pageEyebrow: staticInfo.pageEyebrow,
        pagePath: normPath,
        slug: cleanSlug,
      };
    }
  }

  return { status: "not_found" };
}
