import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  isExcludedRoute,
  isStaticAssetExtension,
  existsInPublicDirectory,
  resolveRequestOriginInfo,
  validateFrontendRoute,
  matchActiveCustomRedirect,
  isColorSlugValid,
  notifyBackendAsync,
} from "@/lib/redirectEngine";

function withPathnameHeader(request: NextRequest, pathname: string) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const cleanPathExact = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  const cleanPathLower = cleanPathExact.toLowerCase();

  // Only inspect GET / HEAD frontend navigation/page requests
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    return withPathnameHeader(request, pathname);
  }

  // Exclusions: API, backend routes, admin routes, Next.js internals, metadata, uploads, existing public assets
  if (isExcludedRoute(cleanPathLower) || existsInPublicDirectory(cleanPathExact)) {
    return withPathnameHeader(request, pathname);
  }

  // Homepage always serves normally (Priority 1)
  if (cleanPathLower === "/") {
    return withPathnameHeader(request, pathname);
  }

  // Legacy /blogs and /blogs/:slug -> /blog and /blog/:slug (301) if not already handled by next.config.ts
  if (cleanPathLower === "/blogs") {
    const { origin } = resolveRequestOriginInfo(request);
    const destination = new URL("/blog", origin);
    destination.search = request.nextUrl.search;
    return NextResponse.redirect(destination, 301);
  }

  const blogsRouteMatch = cleanPathExact.match(/^\/blogs\/(.+)$/i);
  if (blogsRouteMatch) {
    const targetBlogSlug = blogsRouteMatch[1];
    const targetBlogPath = `/blog/${targetBlogSlug}`;
    const isValidBlog = await validateFrontendRoute(targetBlogPath);
    if (isValidBlog === false) {
      const customMatch = await matchActiveCustomRedirect(request, cleanPathLower);
      if (customMatch) {
        notifyBackendAsync(`/api/v1/seo/redirects/${encodeURIComponent(customMatch.rule.id)}/hit`);
        return NextResponse.redirect(customMatch.targetUrl, customMatch.status);
      }
      const { homepageUrl } = resolveRequestOriginInfo(request);
      return NextResponse.redirect(homepageUrl, 301);
    }
    const { origin } = resolveRequestOriginInfo(request);
    const destination = new URL(targetBlogPath, origin);
    destination.search = request.nextUrl.search;
    return NextResponse.redirect(destination, 301);
  }

  // Priority 1: If a valid content page exists, serve it normally
  if (!isStaticAssetExtension(cleanPathLower)) {
    // Handle valid legacy /color/:slug redirect to /:slug-color-tiles
    const colorRouteMatch = cleanPathExact.match(/^\/color\/([^/]+)$/i);
    if (colorRouteMatch) {
      const cleanColorSlug = colorRouteMatch[1]
        .toLowerCase()
        .replace(/-color(?:-tiles)?$/, "");
      if (cleanColorSlug && (await isColorSlugValid(cleanColorSlug))) {
        const { origin } = resolveRequestOriginInfo(request);
        const destination = new URL(`/${cleanColorSlug}-color-tiles`, origin);
        destination.search = request.nextUrl.search;
        return NextResponse.redirect(destination, 301);
      }
    }

    const isValidPage = await validateFrontendRoute(cleanPathExact);
    if (isValidPage === true || isValidPage === null) {
      return withPathnameHeader(request, pathname);
    }

    // Valid legacy /*-finish|shape|color alias -> /*-tiles (if target taxonomy is valid)
    const legacyTaxonomyMatch = cleanPathLower.match(/^\/([a-z0-9-]+-(?:finish|shape|color))$/i);
    if (legacyTaxonomyMatch) {
      const targetTaxonomyPath = `/${legacyTaxonomyMatch[1].toLowerCase()}-tiles`;
      const isTargetValid = await validateFrontendRoute(targetTaxonomyPath);
      if (isTargetValid === true) {
        const customOverride = await matchActiveCustomRedirect(request, cleanPathLower);
        if (customOverride) {
          notifyBackendAsync(`/api/v1/seo/redirects/${encodeURIComponent(customOverride.rule.id)}/hit`);
          return NextResponse.redirect(customOverride.targetUrl, customOverride.status);
        }
        const { origin } = resolveRequestOriginInfo(request);
        const destination = new URL(targetTaxonomyPath, origin);
        destination.search = request.nextUrl.search;
        return NextResponse.redirect(destination, 301);
      }
    }
  }

  // Priority 2: If an active custom redirect exists in Admin SEO Engine, execute it (301 or 302)
  const customRedirect = await matchActiveCustomRedirect(request, cleanPathLower);
  if (customRedirect) {
    notifyBackendAsync(`/api/v1/seo/redirects/${encodeURIComponent(customRedirect.rule.id)}/hit`);
    return NextResponse.redirect(customRedirect.targetUrl, customRedirect.status);
  }

  // Exclude non-existent static assets (images, CSS, JS, fonts, PDFs without custom redirect, etc.) from 404 homepage redirect
  if (isStaticAssetExtension(cleanPathLower)) {
    return withPathnameHeader(request, pathname);
  }

  // Priority 3: Global 404 Redirect to Homepage (HTTP 301 Permanent Redirect)
  const isPrefetch =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";
  if (!isPrefetch) {
    notifyBackendAsync("/api/v1/seo/404-log", {
      url: cleanPathLower,
      referrer: request.headers.get("referer") || "Direct",
      user_agent: request.headers.get("user-agent") || "Server Proxy",
    });
  }

  const { homepageUrl } = resolveRequestOriginInfo(request);
  return NextResponse.redirect(homepageUrl, 301);
}

export const config = {
  matcher: [
    "/((?!api(?:/|$)|v1(?:/|$)|admin(?:/|$)|_next/|_vercel/|__nextjs|uploads/|images/|catalogue/|catalogues/|favicon|sitemap\\.xml|robots\\.txt|llms\\.txt|manifest\\.webmanifest|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|css|js|mjs|woff2?|ttf|otf|eot|mp4|webm|mp3|wav)$).*)",
  ],
};
