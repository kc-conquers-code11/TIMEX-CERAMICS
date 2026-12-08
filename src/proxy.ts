import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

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
