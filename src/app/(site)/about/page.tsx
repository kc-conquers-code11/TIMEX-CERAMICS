import React from "react";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  Building2,
  Compass,
  Globe,
  Layers,
  Map,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getSeoMetadata, buildPageMetadata } from "@/services/seo";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoMetadata("/about");
  return buildPageMetadata(seo);
}

const EXCLUSIVE_COLLECTIONS = [
  {
    name: "Brick Tiles",
    description:
      "Add an industrial, rustic or contemporary character to feature walls and selected exterior applications.",
    href: "/product-category/brick",
  },
  {
    name: "Marble Tiles",
    description:
      "Bring the visual elegance of marble-inspired surfaces to sophisticated interiors.",
    href: "/product-category/marble",
  },
  {
    name: "Wooden Tiles",
    description:
      "Introduce the warmth of wood-inspired textures with the practical characteristics of suitable ceramic or porcelain products.",
    href: "/product-category/wooden",
  },
  {
    name: "Moroccan Tiles",
    description:
      "Explore decorative motifs, expressive colours and intricate patterns.",
    href: "/product-category/moroccan",
  },
  {
    name: "Mosaic Tiles",
    description:
      "Create detailed visual accents and distinctive decorative surfaces.",
    href: "/product-category/mosaic",
  },
  {
    name: "Hexagon Tiles",
    description:
      "Add geometric rhythm and contemporary character to walls and floors.",
    href: "/product-category/hexagon",
  },
  {
    name: "Terrazzo Tiles",
    description:
      "Bring speckled patterns and modern architectural appeal to interior spaces.",
    href: "/product-category/terrazzo",
  },
  {
    name: "Stone Tiles",
    description:
      "Explore natural stone-inspired textures and understated, earthy aesthetics.",
    href: "/product-category/stone",
  },
  {
    name: "Subway Tiles",
    description:
      "Discover a versatile classic for kitchens, bathrooms and contemporary interiors.",
    href: "/product-category/subway",
  },
  {
    name: "Metallic and Texture Tiles",
    description:
      "Introduce depth, tactile detail and distinctive surface effects.",
    href: "/product-category/metallic",
  },
  {
    name: "Fabric, Tropical, Boutique, Octagonal, Colorful, White, Highlighter, Modular and French Frames Collections",
    description:
      "Explore further options for expressive, coordinated and design-led spaces.",
    href: "/collections",
  },
];

const WHY_CHOOSE_FEATURES = [
  {
    number: "01",
    icon: Globe,
    title: "Curated International Designs",
    description:
      "Discover tile collections influenced by international design trends, with distinctive patterns, textures, shapes and finishes.",
  },
  {
    number: "02",
    icon: Layers,
    title: "Diverse Ceramic and Porcelain Collections",
    description:
      "Explore options for different spaces, design preferences and project requirements through our extensive wall and floor tile range.",
  },
  {
    number: "03",
    icon: Building2,
    title: "Solutions for Residential and Commercial Projects",
    description:
      "Find inspiration for homes, apartments, hospitality interiors, retail environments and selected commercial applications.",
  },
  {
    number: "04",
    icon: MapPin,
    title: "A Mumbai-Based Experience Centre",
    description:
      "Visit our Vile Parle East location to explore our collections and discuss your tile requirements with our team.",
  },
  {
    number: "05",
    icon: Map,
    title: "Pan-India Dealer Network",
    description:
      "Our dealer and distribution network supports access to Timex Ceramic collections across India. Contact us to confirm product availability and supply arrangements for your location.",
  },
  {
    number: "06",
    icon: ShieldCheck,
    title: "Design and Functionality",
    description:
      "We believe that a well-chosen tile should complement the intended design while meeting the practical demands of its application. Our team can help you explore relevant options based on your project's requirements.",
  },
];

const EUROPEAN_INFLUENCES = [
  {
    title: "Italian Tiles – Timeless Sophistication",
    eyebrow: "Italy",
    image: "/uploads/products/__YOKO-ORIGAMI-PEWTER_EDGE.webp",
    alt: "Italian-inspired marble ceramic slab surface at Timex Ceramic",
    paragraphs: [
      "Known for their influential design heritage, Italian tiles offer inspiration for interiors that value refined detailing, elegant surfaces and contemporary style.",
      "Explore our selection of Italian tiles in Mumbai for residential and commercial projects seeking a sophisticated, design-forward finish. From understated textures to striking decorative patterns, Italian-inspired surfaces can complement a wide variety of interior concepts.",
    ],
  },
  {
    title: "Spanish Tiles – Colour, Character and Creativity",
    eyebrow: "Spain",
    image: "/uploads/products/Amb-Zelij-Special-antic-azul-10x10.webp",
    alt: "Spanish-inspired expressive patterned ceramic tile designs",
    paragraphs: [
      "Spanish tile design offers a rich source of inspiration through expressive patterns, decorative details, distinctive colours and versatile surface styles.",
      "Discover Spanish tiles in Mumbai at Timex Ceramic and explore options for statement walls, stylish bathrooms, contemporary kitchens and thoughtfully designed living spaces.",
    ],
  },
  {
    title: "European Tiles for Contemporary Indian Spaces",
    eyebrow: "Europe & Global",
    image: "/uploads/products/Combo-Burdeos-AMB.webp",
    alt: "European-inspired glazed ceramic wall tiles in contemporary bathroom",
    paragraphs: [
      "European design influences offer architects and interior designers new ways to work with colour, texture, geometry and surface finishes.",
      "Our range of European tiles in India brings international design inspiration to projects across residential and commercial settings, helping create spaces that reflect individual taste while complementing modern Indian architecture.",
      "Availability and origin vary by collection. Our team can help you explore the relevant products for your project.",
    ],
  },
];

const SPACE_SOLUTIONS = [
  {
    title: "Designer Wall Tiles",
    eyebrow: "Wall Surfaces",
    image: "/uploads/products/SW-23-3_result.webp",
    alt: "Designer fluted and glossy ceramic wall tiles in modern interior",
    href: "/collections",
    paragraphs: [
      "Our designer wall tiles in India range includes decorative patterns, textured surfaces, contemporary finishes and distinctive designs that bring depth and personality to interiors.",
      "Use them to create feature walls, enhance bathroom interiors, introduce character to kitchen backsplashes or add visual interest to hospitality and retail environments.",
    ],
  },
  {
    title: "Designer Floor Tiles",
    eyebrow: "Floor Surfaces",
    image: "/uploads/products/Season-Green-dec-green-two-AMB.webp",
    alt: "Designer wood-look porcelain floor tiles in sunlit architectural room",
    href: "/spaces",
    paragraphs: [
      "Explore designer floor tiles in India that complement your preferred interior style, whether you are planning a modern residence, a sophisticated hospitality space or a contemporary commercial setting.",
      "From natural stone-inspired aesthetics and wood-look surfaces to geometric patterns and decorative designs, our collections offer multiple possibilities for creating visually cohesive interiors.",
      "Always select floor tiles according to the intended application, surface finish, slip resistance and expected traffic.",
    ],
  },
  {
    title: "Decorative Wall Tiles",
    eyebrow: "Statement Finishes",
    image: "/images/products/moroccan-1-ambience.webp",
    alt: "Decorative patterned ceramic wall tiles forming kitchen backsplash focal point",
    href: "/product-category/moroccan",
    paragraphs: [
      "The right wall finish can turn a simple surface into the focal point of a room. Our collection of decorative wall tiles in India includes artistic patterns, colourful designs, textured finishes and distinctive motifs for spaces that deserve an individual touch.",
      "Explore Moroccan, mosaic, highlighter, fabric-texture, metallic and other decorative tile styles to bring your design ideas to life.",
    ],
  },
  {
    title: "Exterior Wall Tiles in Mumbai",
    eyebrow: "Facades & Exteriors",
    image: "/uploads/products/Luxury-Pool-Terrace-at-Sunset.webp",
    alt: "Exterior architectural tile and natural stone facade around poolside villa",
    href: "/elevation-exterior-tiles",
    paragraphs: [
      "Exterior surfaces play an important role in defining a building's architectural character. Our range includes design options for projects seeking distinctive exterior wall finishes.",
      "Explore exterior wall tiles in Mumbai for residential facades and selected commercial applications, choosing products specifically suitable for outdoor exposure and the relevant installation conditions.",
      "Material suitability, weather resistance and installation requirements should always be checked for the selected product.",
    ],
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#333333]">
      {/* ===================================================================== */}
      {/* 1. ABOUT HERO SECTION                                                 */}
      {/* ===================================================================== */}
      <section className="relative bg-[#101B38] text-[#FCFBF8] overflow-hidden border-b border-[#DED9D0]">
        <div className="absolute inset-0">
          <Image
            src="/uploads/products/215-1.webp"
            alt="Timex Ceramic Architectural Tiles Entrance"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(105deg, rgba(16, 27, 56, 0.92) 0%, rgba(16, 27, 56, 0.80) 52%, rgba(16, 27, 56, 0.45) 100%)",
            }}
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-10 py-20 sm:py-24 lg:py-32">
          <div className="max-w-3xl space-y-6">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs tracking-[0.28em] text-[#C95745] font-semibold uppercase font-sans">
                About Timex Ceramic
              </span>
              <span className="w-10 h-[1px] bg-[#C95745]" />
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold text-[#FCFBF8] leading-[1.1] tracking-tight">
              About Timex Ceramic – Premium Imported Tiles in Mumbai, India
            </h1>

            <div className="w-16 h-[2px] bg-[#C95745]" />

            <p className="font-sans text-sm sm:text-base text-[#EDEAE4]/90 font-light leading-relaxed max-w-2xl">
              At Timex Ceramic, we believe that great design begins with the surfaces that shape a space. With a passion for distinctive aesthetics, thoughtful craftsmanship and enduring quality, we bring an inspiring world of premium imported tiles to architects, interior designers, builders, developers and homeowners across India.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/collections"
                className="bg-[#C95745] hover:bg-[#FCFBF8] text-[#FCFBF8] hover:text-[#101B38] px-6 py-3 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors inline-flex items-center gap-2"
              >
                <span>Explore Collections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/book-a-showroom-visit"
                className="bg-transparent border border-[#FCFBF8]/40 hover:border-[#FCFBF8] text-[#FCFBF8] hover:bg-[#FCFBF8]/10 px-6 py-3 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors inline-flex items-center gap-2"
              >
                <span>Book a Showroom Visit</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. DISCOVER TIMEX CERAMIC (IMAGE & TEXT)                              */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#F7F5F0] border-b border-[#EDEAE4]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                Craftsmanship &amp; Design
              </span>
              <span className="w-8 h-[1px] bg-[#C95745]" />
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#101B38] leading-tight tracking-tight">
              Discover the Art of Designer Imported Tiles
            </h2>

            <div className="space-y-4 text-sm sm:text-[15px] text-[#333333]/85 font-light leading-relaxed">
              <p>
                Recognised for our curated selection of designer imported tiles in Mumbai, Timex Ceramic offers an extensive collection of ceramic and porcelain wall and floor tiles that combine international design sensibilities with practical performance. From contemporary minimalism and natural stone-inspired finishes to intricate geometric patterns and decorative statement surfaces, our collections help transform everyday spaces into remarkable design experiences.
              </p>
              <p>
                As an established destination for imported tiles in India, we bring together distinctive designs influenced by global trends, helping you find the right surfaces for your vision, project requirements and preferred aesthetic.
              </p>
              <p>
                Whether you are designing a luxury residence, renovating an apartment, planning a hospitality project or creating an inviting commercial environment, Timex Ceramic offers tile solutions that bring character, functionality and sophistication to every space.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative aspect-[4/3] w-full rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-md group">
              <Image
                src="/uploads/products/CAPELLA_AMB-AMBER_GARNET_ZAFIRE_.webp"
                alt="Designer imported ceramic wall and marble surface interior"
                fill
                loading="eager"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="hidden sm:block absolute -bottom-3 -right-3 w-full h-full border border-[#101B38]/15 rounded-[2px] -z-10 pointer-events-none" />
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. OUR COLLECTIONS HIGHLIGHT (IMAGE GRID & TEXT)                      */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#EDEAE4] border-b border-[#DED9D0]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="order-2 lg:order-1 lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="relative aspect-square rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-sm group">
              <Image
                src="/uploads/products/4005_AMB.webp"
                alt="Marble-inspired imported tile slab"
                fill
                loading="eager"
                sizes="(max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="relative aspect-square rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-sm group sm:translate-y-4">
              <Image
                src="/uploads/products/Amb-zelij-special-rojo-antiguo.webp"
                alt="Warm wooden texture porcelain tile"
                fill
                loading="eager"
                sizes="(max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="relative aspect-square rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-sm group">
              <Image
                src="/uploads/products/9006-AMB-1.webp"
                alt="Artistic Moroccan pattern ceramic tiles"
                fill
                loading="eager"
                sizes="(max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="relative aspect-square rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-sm group sm:translate-y-4">
              <Image
                src="/uploads/products/9005-AMB-1.webp"
                alt="Natural textured stone finish ceramic tile"
                fill
                loading="eager"
                sizes="(max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-6 space-y-6">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                Curated Possibilities
              </span>
              <span className="w-8 h-[1px] bg-[#C95745]" />
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#101B38] leading-tight tracking-tight">
              Your Destination for Luxury Imported Tiles in India
            </h2>

            <div className="space-y-4 text-sm sm:text-[15px] text-[#333333]/85 font-light leading-relaxed">
              <p>
                At Timex Ceramic, we understand that tiles do more than cover walls and floors. They influence the mood, character and visual identity of an entire space.
              </p>
              <p>
                Our carefully selected collections feature a diverse range of colours, textures, patterns, shapes and finishes, giving you the freedom to create interiors that feel personal, expressive and timeless.
              </p>
              <p>
                From elegant marble-inspired surfaces and warm wooden textures to artistic Moroccan patterns, contemporary metallic finishes and distinctive mosaic designs, our range brings together multiple design possibilities under one roof.
              </p>
              <p>
                As a destination for luxury imported tiles in India, we focus on bringing design-led surfaces to projects that value individuality, visual appeal and quality. Our collection caters to different design preferences, from understated contemporary spaces to bold architectural statements.
              </p>
              <p>
                Explore our range of premium imported tiles in India and discover surfaces that complement your imagination while meeting the functional needs of your project.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href="/collections"
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#101B38] hover:text-[#C95745] border-b border-[#101B38]/30 hover:border-[#C95745] pb-1.5 transition-colors"
              >
                <span>Browse All Tile Collections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. OUR SHOWROOM (MUMBAI EXPERIENCE CENTRE)                            */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#F7F5F0] border-b border-[#EDEAE4]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                Vile Parle East, Mumbai
              </span>
              <span className="w-8 h-[1px] bg-[#C95745]" />
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#101B38] leading-tight tracking-tight">
              A Trusted Imported Tile Showroom in Mumbai
            </h2>

            <div className="space-y-4 text-sm sm:text-[15px] text-[#333333]/85 font-light leading-relaxed">
              <p>
                Located at Vile Parle East, Mumbai, Timex Ceramic provides a dedicated space to explore designer ceramic and porcelain tile collections.
              </p>
              <p>
                Our imported tile showroom in Mumbai brings together an extensive selection of international tile designs, helping homeowners, architects and interior designers compare styles, explore combinations and identify surfaces suited to their projects.
              </p>
              <p>
                From elegant living room floors and sophisticated bathroom walls to expressive kitchen backsplashes and striking feature walls, our collection offers inspiration for spaces of different sizes, styles and purposes.
              </p>
              <p>
                For professionals working on residential, retail, hospitality and other commercial interiors, we understand the importance of selecting tiles that balance aesthetics with application requirements.
              </p>
              <p>
                Whether you are searching for a statement-making accent tile or coordinated wall and floor finishes, Timex Ceramic helps you explore possibilities for your next design project.
              </p>
            </div>

            <div className="bg-[#FCFBF8] border border-[#DED9D0] rounded-[2px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#C95745] shrink-0 mt-0.5" />
                <div className="text-xs text-[#333333] leading-relaxed">
                  <span className="font-semibold text-[#101B38] block">Timex Ceramic Experience Centre</span>
                  <span>402, Pratik Avenue, Nehru Road, Vile Parle (E), Mumbai – 400 057</span>
                </div>
              </div>
              <Link
                href="/book-a-showroom-visit"
                className="bg-[#101B38] hover:bg-[#C95745] text-[#FCFBF8] px-4 py-2.5 rounded-[2px] text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap text-center"
              >
                Schedule Visit
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="relative aspect-[3/4] rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-md group">
              <Image
                src="uploads/products/STP-33.webp"
                alt="Sophisticated marble-inspired bathroom walls and floor tiles"
                fill
                loading="eager"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="relative aspect-[3/4] rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-md group sm:mt-8">
              <Image
                src="/uploads/products/Taipei-white-AMB.webp"
                alt="Expressive kitchen backsplash and architectural porcelain flooring"
                fill
                loading="eager"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. INTERNATIONAL DESIGN INSPIRATION (ITALY, SPAIN & BEYOND)           */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#101B38] text-[#FCFBF8] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="max-w-3xl space-y-4 mb-12 sm:mb-16">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                International Design Inspiration
              </span>
              <span className="w-8 h-[1px] bg-[#C95745]" />
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#FCFBF8] leading-tight tracking-tight">
              European-Inspired Tile Designs from Italy, Spain and Beyond
            </h2>

            <p className="font-sans text-sm sm:text-base text-[#EDEAE4]/85 font-light leading-relaxed">
              International design continues to shape the way modern spaces are imagined. At Timex Ceramic, our imported collections bring together distinctive design influences from countries including Italy, Spain, China and Turkey.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {EUROPEAN_INFLUENCES.map((item) => (
              <div
                key={item.title}
                className="bg-[#162345] border border-white/10 rounded-[2px] overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden group">
                  <Image
                    src={item.image}
                    alt={item.alt}
                    fill
                    loading="eager"
                    sizes="(max-width: 1024px) 100vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute top-4 left-4 bg-[#101B38]/90 text-[#FCFBF8] text-[10px] font-semibold uppercase tracking-widest px-3 py-1 rounded-[2px] border border-white/15">
                    {item.eyebrow}
                  </span>
                </div>

                <div className="p-6 sm:p-8 space-y-4 flex-1 flex flex-col">
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FCFBF8] leading-snug">
                    {item.title}
                  </h3>
                  <div className="w-10 h-[2px] bg-[#C95745]" />
                  <div className="space-y-3 text-xs sm:text-sm text-[#EDEAE4]/80 font-light leading-relaxed">
                    {item.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. TILES FOR EVERY SPACE                                              */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#F7F5F0] border-b border-[#EDEAE4]">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="max-w-3xl space-y-4 mb-12 sm:mb-16">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                Applications &amp; Finishes
              </span>
              <span className="w-8 h-[1px] bg-[#C95745]" />
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#101B38] leading-tight tracking-tight">
              Designer Ceramic and Porcelain Tiles for Every Space
            </h2>

            <div className="space-y-3 text-sm sm:text-[15px] text-[#333333]/85 font-light leading-relaxed">
              <p>
                Every space has different design priorities. A living room may call for understated elegance, a bathroom may benefit from carefully coordinated wall and floor finishes, while a commercial interior may need a distinctive visual identity.
              </p>
              <p>
                Timex Ceramic offers a diverse range of designer ceramic tiles in India, with collections suited to a variety of interior and architectural applications.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {SPACE_SOLUTIONS.map((space) => (
              <div
                key={space.title}
                className="bg-[#FCFBF8] border border-[#DED9D0] rounded-[2px] overflow-hidden shadow-xs flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden group">
                  <Image
                    src={space.image}
                    alt={space.alt}
                    fill
                    loading="eager"
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>

                <div className="p-6 sm:p-8 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-3">
                    <span className="text-[10px] tracking-[0.25em] text-[#C95745] font-semibold uppercase block">
                      {space.eyebrow}
                    </span>
                    <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug">
                      {space.title}
                    </h3>
                    <div className="space-y-3 text-xs sm:text-sm text-[#333333]/85 font-light leading-relaxed pt-1">
                      {space.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#EDEAE4]">
                    <Link
                      href={space.href}
                      className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#101B38] hover:text-[#C95745] transition-colors"
                    >
                      <span>Explore Range</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7. EXPLORE OUR EXCLUSIVE TILE COLLECTIONS                             */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#EDEAE4] border-b border-[#DED9D0]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                  Curated Surface Library
                </span>
                <span className="w-8 h-[1px] bg-[#C95745]" />
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#101B38] leading-tight tracking-tight">
                Explore Our Exclusive Tile Collections
              </h2>

              <p className="text-sm sm:text-base text-[#333333]/85 font-light leading-relaxed max-w-2xl">
                At Timex Ceramic, our collections are designed to inspire different moods, architectural styles and creative possibilities.
              </p>
            </div>

            <div className="lg:col-span-5 lg:text-right">
              <Link
                href="/collections"
                className="inline-flex items-center gap-2 bg-[#101B38] hover:bg-[#C95745] text-[#FCFBF8] px-6 py-3 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                <span>View All Collections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Visual Strip of Existing Collection Photos */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="relative aspect-[4/3] rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-xs group">
              <Image
                src="/uploads/products/210-3.webp"
                alt="Architectural brick tile wall installation"
                fill
                loading="eager"
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="relative aspect-[4/3] rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-xs group">
              <Image
                src="/uploads/products/Vestige-Brescia-AMB-2.webp"
                alt="Veined marble-look vitrified porcelain tile"
                fill
                loading="eager"
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="relative aspect-[4/3] rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-xs group">
              <Image
                src="/uploads/products/AMBIENTE-DELORMO-Adrien-1.webp"
                alt="Natural cleft stone finish tile"
                fill
                loading="eager"
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="relative aspect-[4/3] rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-xs group">
              <Image
                src="/uploads/products/Amb-Hexa-Veracruz-23x27.webp"
                alt="Decorative embossed and patterned tile backsplash"
                fill
                loading="eager"
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
          </div>

          {/* Complete Collection List */}
          <div className="bg-[#FCFBF8] border border-[#DED9D0] rounded-[2px] p-6 sm:p-10 shadow-xs space-y-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#C95745]">
              <Sparkles className="w-4 h-4" />
              <span>Discover:</span>
            </div>

            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5">
              {EXCLUSIVE_COLLECTIONS.map((col, idx) => (
                <li
                  key={col.name}
                  className={`border-b border-[#EDEAE4] pb-4 flex items-start justify-between gap-4 ${idx === EXCLUSIVE_COLLECTIONS.length - 1 ? "md:col-span-2" : ""
                    }`}
                >
                  <p className="text-xs sm:text-sm text-[#333333]/85 font-light leading-relaxed">
                    <Link
                      href={col.href}
                      className="font-serif text-base sm:text-lg font-bold text-[#101B38] hover:text-[#C95745] transition-colors"
                    >
                      {col.name}
                    </Link>
                    <span>: {col.description}</span>
                  </p>
                  <Link
                    href={col.href}
                    aria-label={`Explore ${col.name}`}
                    className="text-[#C95745] hover:text-[#101B38] shrink-0 mt-1 transition-colors"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </li>
              ))}
            </ul>

            <p className="text-xs sm:text-sm text-[#101B38] font-normal leading-relaxed pt-2">
              Each collection offers a different approach to surface design, making it easier to find tiles that complement your concept, materials palette and intended application.
            </p>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 8. SUPPORTING ARCHITECTS, INTERIOR DESIGNERS & PROJECT PROFESSIONALS  */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#F7F5F0] border-b border-[#EDEAE4]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6 relative">
            <div className="relative aspect-[4/3] w-full rounded-[2px] overflow-hidden border border-[#DED9D0] shadow-md group">
              <Image
                src="uploads/products/215-1.webp"
                alt="Architectural residential and commercial development featuring Timex Ceramic surfaces"
                fill
                loading="eager"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="hidden sm:block absolute -top-3 -left-3 w-full h-full border border-[#101B38]/15 rounded-[2px] -z-10 pointer-events-none" />
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                Trade &amp; Specification Partners
              </span>
              <span className="w-8 h-[1px] bg-[#C95745]" />
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#101B38] leading-tight tracking-tight">
              Supporting Architects, Interior Designers and Project Professionals
            </h2>

            <div className="space-y-4 text-sm sm:text-[15px] text-[#333333]/85 font-light leading-relaxed">
              <p>
                We recognise that choosing tiles for a project involves more than selecting an attractive design. It requires an understanding of application, aesthetics, dimensions, finishes and the overall vision for the space.
              </p>
              <p>
                Timex Ceramic works with architects, interior designers, builders and other project professionals to help them explore suitable tile options for residential and commercial developments.
              </p>
              <p>
                From luxury apartments and private residences to hospitality interiors, retail environments and other commercial spaces, our collections offer design possibilities for projects with different visual and functional requirements.
              </p>
              <p>
                Our broad range of styles helps professionals coordinate wall finishes, flooring and decorative surfaces while developing a consistent design language throughout a project.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/catalogue-maker"
                className="border border-[#101B38]/30 hover:border-[#101B38] text-[#101B38] px-5 py-3 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors inline-flex items-center gap-2"
              >
                <span>Custom PDF Catalogue Maker</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 9. WHY CHOOSE TIMEX CERAMIC?                                          */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-[#EDEAE4] border-b border-[#DED9D0]">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="text-center max-w-3xl mx-auto space-y-3 mb-12 sm:mb-16">
            <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase block">
              The Timex Advantage
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#101B38] tracking-tight">
              Why Choose Timex Ceramic?
            </h2>
            <div className="w-16 h-[2px] bg-[#C95745] mx-auto" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {WHY_CHOOSE_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="bg-[#FCFBF8] p-7 sm:p-8 rounded-[2px] border border-[#DED9D0] shadow-xs flex flex-col justify-between space-y-6 hover:border-[#101B38]/40 transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-12 h-12 rounded-[2px] bg-[#EDEAE4] text-[#101B38] flex items-center justify-center">
                        <Icon className="w-6 h-6 stroke-[1.5]" />
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#C95745] tracking-widest">
                        {feature.number}
                      </span>
                    </div>

                    <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] leading-snug">
                      {feature.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-[#333333]/80 font-light leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <div className="w-8 h-[2px] bg-[#C95745]" />
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 10. FINAL CTA – BRINGING YOUR DESIGN VISION TO LIFE                   */}
      {/* ===================================================================== */}
      <section className="relative bg-[#101B38] text-[#FCFBF8] overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src="/images/products/ascot-brick.jpg"
            alt="Timex Ceramic architectural wall and floor tile showroom inspiration"
            fill
            loading="eager"
            sizes="100vw"
            className="object-cover object-center opacity-20"
          />
          <div className="absolute inset-0 bg-[#101B38]/85" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-6 md:px-10 py-16 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center gap-3">
                <span className="text-[10px] sm:text-xs tracking-[0.25em] text-[#C95745] font-semibold uppercase font-sans">
                  Visit &amp; Connect
                </span>
                <span className="w-8 h-[1px] bg-[#C95745]" />
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#FCFBF8] leading-tight tracking-tight">
                Bringing Your Design Vision to Life
              </h2>

              <div className="space-y-4 text-sm sm:text-[15px] text-[#EDEAE4]/85 font-light leading-relaxed">
                <p>
                  At Timex Ceramic, every surface presents an opportunity to create something distinctive. A carefully chosen wall tile can introduce texture and depth. A thoughtfully selected floor can establish the atmosphere of a room. A decorative pattern can become the detail that makes an entire space memorable.
                </p>
                <p>
                  Our aim is to help you discover tile designs that reflect your vision, complement your architecture and support the way each space is used.
                </p>
                <p>
                  If you are looking for premium ceramic tiles in Mumbai, designer imported tiles or distinctive wall and floor finishes for a project anywhere in India, explore the Timex Ceramic collection.
                </p>
                <p>
                  Visit our experience centre in Vile Parle East, Mumbai, or contact our team to discuss your requirements.
                </p>
              </div>

              <p className="font-serif text-lg sm:text-xl italic text-[#FCFBF8] border-l-2 border-[#C95745] pl-4 py-1">
                Timex Ceramic – Discover surfaces that inspire extraordinary spaces.
              </p>
            </div>

            <div className="lg:col-span-5 bg-[#162345] border border-white/15 rounded-[2px] p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <span className="text-[10px] tracking-[0.25em] text-[#C95745] font-semibold uppercase block">
                  Mumbai Experience Centre
                </span>
                <h3 className="font-serif text-2xl font-bold text-[#FCFBF8]">
                  Plan Your Showroom Visit
                </h3>
              </div>

              <div className="space-y-4 text-xs sm:text-sm text-[#EDEAE4]/85 font-light">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#C95745] shrink-0 mt-1" />
                  <span>
                    402, Pratik Avenue, Opp. Shiv Sagar Restaurant, Nehru Road, Vile Parle (E), Mumbai – 400 057, India
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#C95745] shrink-0" />
                  <a href="tel:+912226122960" className="hover:text-[#C95745] transition-colors">
                    +91 - 22 - 2612 2960
                  </a>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <Link
                  href="/book-a-showroom-visit"
                  className="w-full bg-[#C95745] hover:bg-[#FCFBF8] text-[#FCFBF8] hover:text-[#101B38] py-3.5 px-5 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                >
                  <span>Book a Showroom Visit</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/contact"
                  className="w-full bg-transparent border border-white/25 hover:border-[#FCFBF8] text-[#FCFBF8] hover:bg-white/10 py-3.5 px-5 rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                >
                  <span>Contact Our Team</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
