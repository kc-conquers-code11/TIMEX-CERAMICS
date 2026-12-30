import type { NextConfig } from "next";

const backendUrl = process.env.BACKEND_INTERNAL_URL || "http://localhost:5001";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  basePath: "",
  distDir: ".next",
  allowedDevOrigins: [
    "*.trycloudflare.com",
    "*.loca.lt",
    "*.ngrok-free.app",
    "*.ngrok.io",
    "localhost",
    "127.0.0.1",
  ],
  async redirects() {
    return [
      {
        source: "/blogs",
        destination: "/blog",
        statusCode: 301,
      },
      {
        source: "/blogs/:path*",
        destination: "/blog/:path*",
        statusCode: 301,
      },
      {
        source: "/products",
        destination: "/world-of-tiles",
        permanent: true,
      },
      {
        source: "/collections/:slug",
        destination: "/product-category/:slug",
        permanent: true,
      },
      {
        source: "/catalogues/:path*",
        destination: "/catalogue/:path*",
        permanent: true,
      },
      // Consolidated Space Categories 301 Redirects
      {
        source: "/living-room-tiles",
        destination: "/living-dining-room-tiles",
        permanent: true,
      },
      {
        source: "/dining-room-tiles",
        destination: "/living-dining-room-tiles",
        permanent: true,
      },
      {
        source: "/cafe-tiles",
        destination: "/cafe-restaurant-tiles",
        permanent: true,
      },
      {
        source: "/restaurant-tiles",
        destination: "/cafe-restaurant-tiles",
        permanent: true,
      },
      {
        source: "/commercial-tiles",
        destination: "/commercial-office-tiles",
        permanent: true,
      },
      {
        source: "/office-tiles",
        destination: "/commercial-office-tiles",
        permanent: true,
      },
      {
        source: "/elevation-tiles",
        destination: "/elevation-exterior-tiles",
        permanent: true,
      },
      {
        source: "/featured-wall-tiles",
        destination: "/elevation-exterior-tiles",
        permanent: true,
      },
      {
        source: "/hotel-tiles",
        destination: "/hotel-hospitality-tiles",
        permanent: true,
      },
      {
        source: "/outdoor-tiles",
        destination: "/outdoor-landscape-tiles",
        permanent: true,
      },
      {
        source: "/parking-tiles",
        destination: "/outdoor-landscape-tiles",
        permanent: true,
      },
      // Tiles by Finish 301 Redirects (*-finish -> *-finish-tiles)
      ...[
        "matt-finish",
        "glossy-finish",
        "rustic-finish",
        "textured-finish",
        "3d-finish",
        "metallic-finish",
        "hand-made-finish",
        "modern-finish",
        "contemporary-finish",
        "vintage-finish",
      ].map((slug) => ({
        source: `/${slug}`,
        destination: `/${slug}-tiles`,
        statusCode: 301,
      })),
      // Tiles by Shape 301 Redirects (*-shape -> *-shape-tiles)
      ...[
        "rectangle-shape",
        "square-shape",
        "hexagon-shape",
        "octagon-shape",
        "brick-shape",
        "modular-shape",
        "diamond-shape",
        "fishscal-shape",
        "kite-shape",
        "petal-shape",
        "chevron-shape",
        "geometric-shape",
        "gesigner-shape",
        "decorative-shape",
        "designer-shape",
        "picket-shape",
      ].map((slug) => ({
        source: `/${slug}`,
        destination: `/${slug}-tiles`,
        statusCode: 301,
      })),
      // Tiles by Colour 301 Redirects (*-color -> *-color-tiles)
      ...[
        "beige-color",
        "black-color",
        "blue-color",
        "brown-color",
        "colourful-color",
        "copper-color",
        "cotto-color",
        "dark-wenge-color",
        "gold-color",
        "green-color",
        "grey-color",
        "pink-color",
        "red-color",
        "silver-color",
        "white-color",
        "yellow-color",
        "orange-color",
        "soft-ivory-color",
      ].map((slug) => ({
        source: `/${slug}`,
        destination: `/${slug}-tiles`,
        statusCode: 301,
      })),
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendUrl}/api/v1/:path*`,
      },
      {
        source: "/v1/:path*",
        destination: `${backendUrl}/v1/:path*`,
      },
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/v1/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination:
          process.env.NODE_ENV === "development"
            ? "https://timexceramic.com/uploads/:path*"
            : `${backendUrl}/uploads/:path*`,
      },
      {
        source: "/catalogue/:path*",
        destination: `${backendUrl}/catalogue/:path*`,
      },
      {
        source: "/catalogues/:path*",
        destination: `${backendUrl}/catalogues/:path*`,
      },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "assets.mixkit.co",
      },
      {
        protocol: "https",
        hostname: "**.trycloudflare.com",
      },
      {
        protocol: "https",
        hostname: "www.timexceramic.com",
      },
      {
        protocol: "https",
        hostname: "timexceramic.com",
      },
    ],
  },
};

export default nextConfig;
