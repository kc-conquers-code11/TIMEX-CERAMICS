import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  // 301 redirect legacy /blogs and /blogs/:slug URLs to /blog and /blog/:slug
  if (cleanPath.toLowerCase() === "/blogs") {
    const destination = new URL("/blog", request.url);
    destination.search = request.nextUrl.search;
    return NextResponse.redirect(destination, 301);
  }

  const blogsRouteMatch = cleanPath.match(/^\/blogs\/(.+)$/i);
  if (blogsRouteMatch) {
    const destination = new URL(`/blog/${blogsRouteMatch[1]}`, request.url);
    destination.search = request.nextUrl.search;
    return NextResponse.redirect(destination, 301);
  }

  // 301 redirect legacy /color/:slug URLs to /:slug-color-tiles
  const colorRouteMatch = cleanPath.match(/^\/color\/([^/]+)$/i);
  if (colorRouteMatch) {
    const cleanColorSlug = colorRouteMatch[1]
      .toLowerCase()
      .replace(/-color(?:-tiles)?$/, "");
    if (cleanColorSlug) {
      const destination = new URL(`/${cleanColorSlug}-color-tiles`, request.url);
      destination.search = request.nextUrl.search;
      return NextResponse.redirect(destination, 301);
    }
  }

  // 301 redirect legacy /*-finish, /*-shape, /*-color category URLs to /*-tiles
  const legacyTaxonomyMatch = cleanPath.match(/^\/([a-z0-9-]+-(?:finish|shape|color))$/i);
  if (legacyTaxonomyMatch) {
    const destination = new URL(`/${legacyTaxonomyMatch[1].toLowerCase()}-tiles`, request.url);
    destination.search = request.nextUrl.search;
    return NextResponse.redirect(destination, 301);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    "/((?!api/|_next/|v1/|admin/|uploads/|images/|catalogue/|favicon|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|css|js|pdf|woff2?)$).*)",
  ],
};
