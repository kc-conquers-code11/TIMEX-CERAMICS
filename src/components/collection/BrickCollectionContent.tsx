"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { FaqItem } from "@/data/collectionSeoData";

interface BrickCollectionContentProps {
  faqs?: FaqItem[];
}

export const BRICK_DEFAULT_FAQS: FaqItem[] = [
  {
    id: "faq-brick-1",
    question: "01. What are brick wall tiles?",
    answer: "Brick wall tiles are decorative surface coverings that capture the timeless character of exposed brickwork. Available in a variety of colours, textures, formats and finishes, they bring architectural depth, warmth and individuality to contemporary and traditional spaces.",
  },
  {
    id: "faq-brick-2",
    question: "02. What is the difference between brick tiles and traditional bricks?",
    answer: "Traditional bricks are primarily masonry units, while brick tiles are designed as surface coverings. Brick tiles recreate the aesthetic appeal of brickwork without requiring the construction of a conventional brick wall, offering greater flexibility in interior and architectural design.",
  },
  {
    id: "faq-brick-3",
    question: "03. What types of designer brick tiles are available?",
    answer: "Designer brick tiles come in a variety of styles, including rustic brick-effect tiles, contemporary brick tiles, textured finishes, glazed surfaces and elongated brick formats. Each offers a distinctive visual expression suited to different architectural styles and material palettes.",
  },
  {
    id: "faq-brick-4",
    question: "04. Where can brick wall tiles be used?",
    answer: "Brick wall tiles are ideal for living room feature walls, entrance foyers, kitchen backsplashes, dining spaces, cafés, restaurants, boutique hotels and retail interiors. Selected exterior-grade brick tiles can also be used for façades, balconies and architectural elevations.",
  },
  {
    id: "faq-brick-5",
    question: "05. Are brick tiles suitable for modern and luxury interiors?",
    answer: "Absolutely. Brick tiles extend beyond traditional rustic aesthetics. Refined textures, contemporary colours, distinctive proportions and creative laying patterns make them an expressive choice for modern, minimalist, industrial and luxury interiors.",
  },
  {
    id: "faq-brick-6",
    question: "06. Can brick tiles be used for exterior walls and building elevations?",
    answer: "Yes, brick cladding tiles specifically rated for exterior applications can be used on façades, entrance walls, balconies and architectural elevations. Product specifications, weather exposure, water absorption and appropriate installation systems should be considered before selection.",
  },
  {
    id: "faq-brick-7",
    question: "07. Are brick tiles suitable for kitchens and bathrooms?",
    answer: "Suitable brick tiles can be used for kitchen backsplashes, breakfast counters, bathroom feature walls and vanity areas. The surface finish, moisture resistance and maintenance requirements should be considered when selecting tiles for these applications.",
  },
  {
    id: "faq-brick-8",
    question: "08. What are the different laying patterns for brick tiles?",
    answer: "Brick tiles offer multiple design possibilities through traditional staggered, horizontal stacked, vertical stacked and herringbone layouts, depending on their proportions. Each arrangement creates a different visual rhythm and can significantly influence the architectural character of a space.",
  },
  {
    id: "faq-brick-9",
    question: "09. How does grout colour influence the appearance of brick tiles?",
    answer: "Grout plays an important role in the overall design. Matching grout creates a subtle, unified appearance, while contrasting grout highlights individual tile proportions and laying patterns. The right combination can transform a simple brick surface into a distinctive design feature.",
  },
  {
    id: "faq-brick-10",
    question: "10. How can brick tiles be combined with other materials?",
    answer: "Brick tiles pair beautifully with natural wood, marble, stone, concrete-inspired surfaces and metallic accents. Combining different materials and textures creates visual contrast, depth and a more layered architectural experience.",
  },
  {
    id: "faq-brick-11",
    question: "11. Are brick wall tiles easy to maintain?",
    answer: "Maintenance depends on the tile material, surface finish and application. Glazed and smoother surfaces are generally easier to clean, while heavily textured finishes may require additional attention. Regular cleaning with suitable, non-abrasive products helps preserve the appearance of the tiles.",
  },
  {
    id: "faq-brick-12",
    question: "12. How much do premium imported brick tiles cost in India?",
    answer: "The price of imported brick tiles varies according to their country of origin, material, dimensions, surface finish and manufacturing technique. Contact Timex Ceramic or your nearest authorised dealer for collection-specific pricing and product availability.",
  },
  {
    id: "faq-brick-13",
    question: "13. What makes Timex Ceramic's imported brick tile collection distinctive?",
    answer: "Timex Ceramic focuses on carefully curated international tile collections that bring distinctive formats, expressive textures and global design sensibilities to Indian interiors. With an emphasis on design innovation and architectural versatility, our collections offer creative surface solutions for residential, commercial and hospitality projects.",
  },
  {
    id: "faq-brick-14",
    question: "14. Where can I buy premium imported brick wall tiles in India?",
    answer: "Timex Ceramic offers premium imported brick wall tiles through its extensive dealer and distributor network across India. Explore our collections at the Timex Ceramic Experience Centre in Mumbai or connect with our team to locate your nearest authorised dealer.",
  },
  {
    id: "faq-brick-15",
    question: "15. How can architects, interior designers and developers source brick tiles from Timex Ceramic?",
    answer: "Architects, interior designers and developers can explore our curated brick tile collections through our website, Mumbai Experience Centre and pan-India dealer network. Connect with our team for product specifications, design selection, availability and project-related enquiries.",
  },
];

export function BrickCollectionContent({ faqs }: BrickCollectionContentProps) {
  const displayFaqs =
    faqs && faqs.length === 15 && faqs[0]?.question?.startsWith("01.")
      ? faqs
      : BRICK_DEFAULT_FAQS;
  const [openFaqIndices, setOpenFaqIndices] = useState<Set<number>>(new Set([0]));

  const toggleFaq = (idx: number) => {
    setOpenFaqIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  return (
    <section className="w-full mt-16 md:mt-24 border-t border-[#DED9D0] bg-[#EDEAE4] py-16 md:py-24 relative overflow-hidden">
      <div className="max-w-5xl mx-auto px-6 md:px-10 text-[#333333]">
        {/* H1 Heading */}
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#101B38] leading-tight tracking-tight mb-6">
          Brick Wall Tiles – Timeless Character, Contemporary Expression
        </h1>

        {/* Introductory Paragraphs */}
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Rediscover the architectural charm of brick through a refined collection of imported designer brick wall tiles at Timex Ceramic. From earthy textures and rustic expressions to contemporary finishes, our collection brings depth, warmth and individuality to thoughtfully designed spaces.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          More than a surface finish, brick tiles introduce rhythm, dimension and material character, transforming everyday walls into distinctive architectural features.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Explore our premium brick wall tiles in Mumbai and discover design possibilities for residential, commercial and hospitality spaces across India.
        </p>

        {/* Section: Designer Brick Tiles for Every Architectural Style */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Designer Brick Tiles for Every Architectural Style
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          The beauty of brick tiles lies in their versatility. Their distinctive proportions, surface textures and tonal variations allow designers to create spaces that range from understated minimalism to bold architectural expressions.
        </p>

        <ul className="space-y-2.5 my-4 pl-5 list-disc text-sm md:text-base text-[#333333]/90 leading-relaxed">
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Rustic Brick Tiles:</strong> Earthy tones and natural textures that evoke the timeless appeal of traditional brickwork.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Contemporary Brick Tiles:</strong> Refined finishes and understated colours for modern architectural spaces.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Textured Brick Tiles:</strong> Expressive surfaces that introduce visual depth, dimension and tactile character.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Decorative Brick Tiles:</strong> Distinctive designs that bring personality and individuality to feature walls.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Brick-Effect Cladding Tiles:</strong> Architectural surfaces that capture the character of exposed brickwork.
          </li>
        </ul>

        {/* Section: One Format. Multiple Design Possibilities. */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          One Format. Multiple Design Possibilities.
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          The visual identity of brick tiles extends beyond their colour and texture. The way they are laid can completely transform the character of a space.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Experiment with traditional staggered layouts, horizontal stacking, vertical arrangements and herringbone patterns to create different architectural expressions.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Complementary grout creates a seamless appearance, while contrasting grout highlights the geometry and individuality of each tile.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Pair brick surfaces with natural wood, marble, concrete, metal or stone-inspired finishes to create layered, material-rich interiors.
        </p>

        {/* Section: Brick Wall Tiles for Residential and Commercial Spaces */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Brick Wall Tiles for Residential and Commercial Spaces
        </h2>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Living Rooms &amp; Feature Walls
        </h3>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Introduce warmth and architectural character through statement walls, entrance foyers, television backdrops and accent surfaces. Brick textures create a striking contrast against contemporary furniture and refined interior materials.
        </p>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Kitchens &amp; Dining Spaces
        </h3>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Create distinctive kitchen backsplashes, breakfast counters and dining area feature walls. From warm, earthy palettes to contemporary neutrals, brick tiles complement a variety of interior styles.
        </p>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Cafés, Restaurants &amp; Hospitality Spaces
        </h3>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Bring a memorable visual identity to restaurants, cafés, boutique hotels, bars and retail environments. The interplay of texture, colour and lighting creates inviting spaces with a distinctive personality.
        </p>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Exterior Walls &amp; Architectural Elevations
        </h3>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Selected brick cladding tiles offer an expressive surface solution for façades, entrance walls, balconies and architectural elevations.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          For exterior applications, particularly in Mumbai&apos;s coastal climate, product suitability, weather exposure and installation specifications should be considered before selection.
        </p>

        {/* Section: Imported Brick Tiles – Beyond the Ordinary */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Imported Brick Tiles – Beyond the Ordinary
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          At Timex Ceramic, international sourcing goes beyond simply importing tiles. It is about discovering distinctive materials, innovative finishes and design possibilities that bring a fresh perspective to Indian architecture and interiors.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          With over 25 years of expertise and a carefully curated portfolio of international tile collections sourced from Spain, Italy and China, Timex Ceramic brings global design sensibilities to the Indian market.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Our brick tile collection reflects an appreciation for material authenticity, architectural detailing and timeless design.
        </p>

        {/* Section: Why Choose Timex Ceramic? */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Why Choose Timex Ceramic?
        </h2>

        <ul className="space-y-2.5 my-4 pl-5 list-disc text-sm md:text-base text-[#333333]/90 leading-relaxed">
          <li className="pl-1">
            Over 25 years of expertise in imported designer tiles.
          </li>
          <li className="pl-1">
            Carefully curated international collections.
          </li>
          <li className="pl-1">
            A portfolio of over 600 designs across 20+ product categories.
          </li>
          <li className="pl-1">
            Distinctive formats, textures and surface finishes.
          </li>
          <li className="pl-1">
            Design inspiration for residential, commercial and hospitality projects.
          </li>
          <li className="pl-1">
            A dedicated Experience Centre in Mumbai.
          </li>
          <li className="pl-1">
            An extensive pan-India dealer and distributor network.
          </li>
        </ul>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mt-4 mb-8 md:mb-10">
          Whether you are an architect, interior designer, developer or homeowner, discover surfaces that complement your design vision and bring individuality to every project.
        </p>

        {/* Section: Discover Our Brick Tile Collection */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Discover Our Brick Tile Collection
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Explore premium imported brick tiles at the Timex Ceramic Experience Centre in Mumbai or connect with our dealer network across India.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Discover distinctive textures, explore creative laying possibilities and find the right surface for your next architectural project.
        </p>

        <p className="text-sm md:text-base font-semibold text-[#101B38] pt-2 mb-4">
          Not just imported. Handpicked.
        </p>

        <p className="text-sm md:text-base font-semibold text-[#101B38] mb-10 md:mb-14">
          <a href="/collections">Explore Collection</a>
          {" | "}
          <a href="/collections">Visit Our Experience Centre</a>
          {" | "}
          Find a Dealer
          {" | "}
          <a href="/contact">Enquire Now</a>
        </p>

        {/* Horizontal Divider */}
        <hr className="border-[#DED9D0] my-10 md:my-14" />

        {/* FAQ Section */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mb-8">
          Frequently Asked Questions About Brick Tiles
        </h2>

        <div className="space-y-3">
          {displayFaqs.map((faq, idx) => {
            const isOpen = openFaqIndices.has(idx);
            return (
              <div
                key={faq.id || `faq-brick-${idx + 1}`}
                className="bg-[#FCFBF8] border border-[#DED9D0] rounded-[2px] overflow-hidden transition-all duration-300 shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between space-x-4 cursor-pointer focus:outline-none"
                  aria-expanded={isOpen}
                >
                  <h3 className="font-serif text-base font-bold text-[#101B38]">
                    {faq.question}
                  </h3>
                  <ChevronDown
                    className={`w-4 h-4 text-[#101B38] transition-transform duration-300 flex-shrink-0 ${isOpen ? "rotate-180" : ""
                      }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-6 pb-5 pt-2 text-xs md:text-sm text-[#333333]/80 font-light leading-relaxed border-t border-[#EDEAE4] bg-[#F7F5F0]">
                    <p>{faq.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

