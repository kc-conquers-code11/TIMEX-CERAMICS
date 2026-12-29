"use client";

import { useEffect } from "react";

function resolveHomepageTarget(): string {
  if (typeof window === "undefined") return "https://www.timexceramic.com/";
  const host = window.location.hostname.toLowerCase();
  const isLocal =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    host.endsWith(".local") ||
    host.endsWith(".trycloudflare.com") ||
    host.endsWith(".loca.lt") ||
    host.endsWith(".ngrok-free.app") ||
    host.endsWith(".ngrok.io");
  return isLocal ? "/" : "https://www.timexceramic.com/";
}

export default function NotFound() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const currentPath = window.location.pathname || "/";
    if (
      currentPath.startsWith("/admin") ||
      currentPath.startsWith("/api") ||
      currentPath.startsWith("/v1")
    ) {
      return;
    }

    try {
      const payload = JSON.stringify({
        url: currentPath,
        referrer: document.referrer || "Direct",
        user_agent: navigator.userAgent || "Browser",
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          "/api/v1/seo/404-log",
          new Blob([payload], { type: "application/json" })
        );
      } else {
        fetch("/api/v1/seo/404-log", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {}

    const target = resolveHomepageTarget();
    if (currentPath !== "/") {
      window.location.replace(target);
    }
  }, []);

  return null;
}
