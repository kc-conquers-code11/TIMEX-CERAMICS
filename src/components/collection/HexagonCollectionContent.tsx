"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { FaqItem } from "@/data/collectionSeoData";

interface HexagonCollectionContentProps {
  faqs?: FaqItem[];
}

export const HEXAGON_DEFAULT_FAQS: FaqItem[] = [
  {
    id: "faq-hex-1",
    question: "01. What are hexagon tiles?",
    answer: "Hexagon tiles are six-sided tiles that create distinctive geometric compositions on walls and floors. Their interlocking shape introduces visual rhythm, movement and architectural character, offering a creative alternative to conventional square and rectangular tiles.",
  },
  {
    id: "faq-hex-2",
    question: "02. What types of designer hexagon tiles are available?",
    answer: "Designer hexagon tiles are available in a variety of styles, including geometric patterns, marble-inspired graphics, decorative motifs, cotto-inspired textures, monochromatic finishes and colourful designs. Each style offers a different visual expression for contemporary and traditional interiors.",
  },
  {
    id: "faq-hex-3",
    question: "03. Where can hexagon tiles be used?",
    answer: "Hexagon tiles can be used for bathroom walls and floors, kitchen backsplashes, living room feature walls, entrance foyers, dining spaces, cafés, restaurants and boutique hotels. Selected products are also suitable for balconies, terraces and outdoor applications.",
  },
  {
    id: "faq-hex-4",
    question: "04. Are hexagon tiles suitable for both walls and floors?",
    answer: "Yes, many hexagon tiles are designed for both wall and floor applications. However, suitability depends on the individual tile's technical specifications, surface finish, slip resistance and intended usage.",
  },
  {
    id: "faq-hex-5",
    question: "05. Are hexagon tiles suitable for modern and luxury interiors?",
    answer: "Absolutely. The distinctive six-sided geometry, sophisticated colour palettes and expressive surface graphics make hexagon tiles ideal for modern, minimalist, eclectic and luxury interiors. Marble-inspired designs and refined geometric patterns can create particularly striking architectural statements.",
  },
  {
    id: "faq-hex-6",
    question: "06. Can different colours and patterns of hexagon tiles be combined?",
    answer: "Yes, one of the most distinctive advantages of hexagon tiles is their ability to create personalised compositions. Compatible colours, patterns and textures can be combined to create tonal gradations, artistic arrangements, monochromatic surfaces or bold geometric expressions.",
  },
  {
    id: "faq-hex-7",
    question: "07. Can hexagon tiles be used to create decorative tile rugs?",
    answer: "Yes, patterned hexagon tiles are an excellent choice for creating decorative tile rugs. They can visually define dining areas, entrance foyers, living spaces and hospitality interiors while adding an artistic focal point to the flooring.",
  },
  {
    id: "faq-hex-8",
    question: "08. Are hexagon tiles suitable for bathrooms and kitchens?",
    answer: "Hexagon tiles are a versatile choice for bathroom feature walls, vanity backdrops, kitchen backsplashes and suitable flooring applications. Their geometric format adds character to functional spaces. Appropriate moisture resistance, slip resistance and maintenance requirements should be considered during selection.",
  },
  {
    id: "faq-hex-9",
    question: "09. Can hexagon tiles be used for balconies, terraces and outdoor spaces?",
    answer: "Selected hexagon tiles specifically rated for outdoor applications can be used in balconies, courtyards, terraces and other outdoor spaces. Product suitability, weather resistance, slip resistance and installation requirements should be verified before selection.",
  },
  {
    id: "faq-hex-10",
    question: "10. How can hexagon tiles be combined with other flooring materials?",
    answer: "Hexagon tiles can create distinctive geometric transitions when combined with wood-look tiles, marble, stone or concrete-inspired flooring. Their unconventional edges allow for creative transitions between materials, helping define different functional zones within open-plan spaces. Appropriate installation and transition detailing are essential.",
  },
  {
    id: "faq-hex-11",
    question: "11. How does grout colour influence the appearance of hexagon tiles?",
    answer: "Matching grout creates a more continuous and understated surface, while contrasting grout emphasises the six-sided geometry. For patterned hexagon tiles, carefully selected grout can enhance the continuity of graphics without interrupting the overall design.",
  },
  {
    id: "faq-hex-12",
    question: "12. Are hexagon tiles difficult to install or maintain?",
    answer: "Hexagon tiles require precise planning, alignment and cutting to achieve a well-balanced geometric layout. Professional installation is recommended, particularly for intricate patterns and material transitions. Maintenance depends primarily on the tile material, surface finish and grout selection.",
  },
  {
    id: "faq-hex-13",
    question: "13. How much do premium imported hexagon tiles cost in India?",
    answer: "The price of imported hexagon tiles varies depending on their country of origin, dimensions, material, surface finish, design complexity and manufacturing technique. Contact Timex Ceramic or your nearest authorised dealer for collection-specific pricing and availability.",
  },
  {
    id: "faq-hex-14",
    question: "14. What makes Timex Ceramic's Hexagon Collection distinctive?",
    answer: "Timex Ceramic's Hexagon Collection brings together carefully curated international designs that explore geometry, colour, texture and artistic expression. From the expressive colour combinations of Hex Fika to the intricate decorative patterns of Veracruz Hexagon, our collections offer distinctive design possibilities for walls and floors.\n\nWith over 25 years of expertise in imported designer tiles, Timex Ceramic brings global design sensibilities to Indian architecture and interiors.",
  },
  {
    id: "faq-hex-15",
    question: "15. Where can I buy premium imported hexagon tiles in India?",
    answer: "Timex Ceramic offers a curated collection of premium imported hexagon tiles through its extensive dealer and distributor network across India.\n\nArchitects, interior designers, developers and homeowners can explore our collections at the Timex Ceramic Experience Centre in Mumbai or connect with our team to locate their nearest authorised dealer for product selection, availability and project enquiries.",
  },
];

export function HexagonCollectionContent({ faqs }: HexagonCollectionContentProps) {
  const displayFaqs =
    faqs && faqs.length === 15 && faqs[0]?.question?.startsWith("01.")
      ? faqs
      : HEXAGON_DEFAULT_FAQS;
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
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#101B38] leading-tight tracking-tight mb-4">
          Designer Hexagon Tiles - Geometry Beyond the Ordinary
        </h1>

        <p className="text-sm md:text-base font-semibold text-[#101B38] mb-4">
          Six sides. Endless expressions.
        </p>

        {/* Introductory Paragraphs */}
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Discover a new dimension of surface design with Timex Ceramic&apos;s curated collection of imported hexagon tiles. Moving beyond conventional square and rectangular formats, hexagonal tiles introduce a distinctive visual rhythm, architectural character and creative freedom to walls and floors.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          From understated monochromatic surfaces and earthy textures to intricate patterns, marble-inspired graphics and expressive colour combinations, our Hexagon Collection transforms geometry into a design statement.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Explore premium designer hexagon tiles at our Mumbai Experience Centre and through our extensive dealer network across India.
        </p>

        {/* Section 1: Hexagon Tiles - Where Geometry Meets Creativity */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Hexagon Tiles - Where Geometry Meets Creativity
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          The beauty of hexagonal tiles lies in their ability to create visually engaging compositions through a single distinctive shape. Their interlocking geometry allows patterns, colours and textures to flow across surfaces, creating a sense of movement and individuality.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Our curated collection explores diverse design expressions:
        </p>

        <ul className="space-y-2.5 my-4 pl-5 list-disc text-sm md:text-base text-[#333333]/90 leading-relaxed mb-8 md:mb-10">
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Geometric Hexagon Tiles:</strong>{" "}Intricate graphics and angular compositions that create striking visual depth and contemporary architectural expressions.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Patterned Hexagon Tiles:</strong>{" "}Decorative motifs and artistic graphics that bring individuality and character to walls and floors.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Marble-Inspired Hexagon Tiles:</strong>{" "}The timeless elegance of marble graphics reimagined through contemporary geometry.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Colourful Hexagon Tiles:</strong>{" "}Expressive colour palettes that encourage creative combinations, tonal transitions and personalised compositions.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Earthy &amp; Textured Hexagon Tiles:</strong>{" "}Warm cotto-inspired tones and natural surface expressions that complement organic and contemporary interiors.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Contemporary Graphic Hexagon Tiles:</strong>{" "}Continuous curved lines and interconnected patterns that introduce movement and fluidity within a geometric format.
          </li>
        </ul>

        {/* Section 2: One Shape. Endless Design Possibilities. */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          One Shape. Endless Design Possibilities.
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Hexagon tiles offer creative possibilities that extend far beyond conventional tile arrangements.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Combine contrasting colours to create bold compositions, experiment with tonal gradations for a softer visual transition, or introduce patterned tiles alongside understated surfaces for a balanced architectural expression.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Create honeycomb-inspired layouts, decorative tile rugs, geometric feature walls or seamless transitions between different surface materials.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          The choice of grout further enhances the design. Complementary grout allows patterns to flow naturally, while contrasting grout accentuates the distinctive six-sided geometry.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Whether used across an entire surface or as a carefully positioned design accent, hexagonal tiles offer the freedom to create truly individual spaces.
        </p>

        {/* Section 3: Discover Distinctive Hexagon Collections */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Discover Distinctive Hexagon Collections
        </h2>

        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] mt-6 mb-2">
          Hex Fika - Colour as an Expression
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          An expressive interplay of earthy tones, contemporary colours and distinctive surface graphics. Hex Fika encourages creative colour combinations, transforming walls into personalised geometric compositions.
        </p>

        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] mt-6 mb-2">
          Veracruz Hexagon - Artistry in Every Detail
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Intricate decorative patterns meet the distinctive hexagonal format, creating surfaces rich in character and visual detail. Veracruz Hexagon is an expressive choice for decorative tile rugs, patterned floors and statement walls.
        </p>

        {/* Section 4: Hexagon Tiles for Residential and Commercial Spaces */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Hexagon Tiles for Residential and Commercial Spaces
        </h2>

        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] mt-6 mb-2">
          Bathrooms &amp; Vanity Areas
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Create distinctive bathroom interiors with geometric feature walls, decorative vanity backdrops and patterned floors. Hexagon tiles introduce visual interest and architectural character, transforming functional spaces into thoughtfully designed retreats.
        </p>

        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] mt-6 mb-2">
          Kitchens &amp; Dining Spaces
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          From expressive kitchen backsplashes to decorative flooring, hexagonal tiles bring personality and rhythm to everyday spaces. Their distinctive geometry complements contemporary cabinetry, natural wood and refined countertop materials.
        </p>

        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] mt-6 mb-2">
          Living Rooms &amp; Feature Walls
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Introduce artistic compositions, colour combinations and geometric detailing through statement walls, entrance foyers and decorative surfaces. Hexagon tiles can also be used to create distinctive tile rugs that define specific areas within open-plan interiors.
        </p>

        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] mt-6 mb-2">
          Cafés, Restaurants &amp; Hospitality Spaces
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Create memorable interiors with expressive patterns, distinctive colours and unconventional formats. Designer hexagon tiles offer creative surface solutions for cafés, restaurants, boutique hotels, retail spaces and other design-led commercial environments.
        </p>

        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] mt-6 mb-2">
          Balconies, Terraces &amp; Outdoor Spaces
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Selected outdoor-suitable hexagon tiles can bring decorative character to balconies, courtyards, terraces and transitional spaces. Product suitability, slip resistance and installation requirements should be considered for the intended application.
        </p>

        {/* Section 5: Imported Hexagon Tiles - Global Design, Distinctive Expression */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Imported Hexagon Tiles - Global Design, Distinctive Expression
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          At Timex Ceramic, our approach to international sourcing goes beyond conventional surface design. We handpick collections that explore innovative formats, distinctive graphics, expressive textures and contemporary colour palettes.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Our Spanish hexagon tile collections reflect the creativity of European surface design, bringing together artistic expression, geometric precision and architectural versatility.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          With over 25 years of expertise in imported designer tiles, Timex Ceramic brings global design perspectives to residential, commercial and hospitality projects across India.
        </p>

        {/* Section 6: Why Choose Timex Ceramic? */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Why Choose Timex Ceramic?
        </h2>

        <ul className="space-y-2.5 my-4 pl-5 list-disc text-sm md:text-base text-[#333333]/90 leading-relaxed">
          <li className="pl-1">
            Over 25 years of expertise in imported designer tiles.
          </li>
          <li className="pl-1">
            Carefully curated international tile collections.
          </li>
          <li className="pl-1">
            A portfolio of over 600 designs across 20+ product categories.
          </li>
          <li className="pl-1">
            Distinctive geometric formats, patterns and surface finishes.
          </li>
          <li className="pl-1">
            Creative design possibilities for walls and floors.
          </li>
          <li className="pl-1">
            A dedicated Experience Centre in Mumbai.
          </li>
          <li className="pl-1">
            An extensive pan-India dealer and distributor network.
          </li>
        </ul>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mt-4 mb-8 md:mb-10">
          Whether you are an architect, interior designer, developer or homeowner, discover surfaces that encourage creativity and bring individuality to every architectural project.
        </p>

        {/* Section 7: Discover Our Hexagon Tile Collection */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Discover Our Hexagon Tile Collection
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Explore premium imported hexagon tiles at the Timex Ceramic Experience Centre in Mumbai or connect with our dealer network across India.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Discover expressive geometry, experiment with colour and pattern, and explore new possibilities in surface design.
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

        {/* Divider */}
        <div className="border-t border-[#DED9D0] my-8" />

        {/* FAQ Section */}
        <div className="pt-4">
          <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-[#101B38] tracking-tight mb-8">
            Frequently Asked Questions About Hexagon Tiles
          </h2>

          <div className="space-y-4">
            {displayFaqs.map((faq, index) => {
              const isOpen = openFaqIndices.has(index);

              // Render answer with interactive internal links where supplied
              const renderAnswer = (ans: string) => {
                if (ans.includes("Timex Ceramic Hexagon Tiles collection")) {
                  const parts = ans.split("Timex Ceramic Hexagon Tiles collection");
                  return (
                    <>
                      {parts[0]}
                      <Link
                        href="/product-category/hexagon/"
                        className="text-[#C95745] hover:underline font-medium"
                      >
                        Timex Ceramic Hexagon Tiles collection
                      </Link>
                      {parts[1]}
                    </>
                  );
                }
                if (ans.includes("Timex Ceramic Hexagon Tiles category page")) {
                  const parts = ans.split("Timex Ceramic Hexagon Tiles category page");
                  return (
                    <>
                      {parts[0]}
                      <Link
                        href="/product-category/hexagon/"
                        className="text-[#C95745] hover:underline font-medium"
                      >
                        Timex Ceramic Hexagon Tiles category page
                      </Link>
                      {parts[1]}
                    </>
                  );
                }
                return ans;
              };

              return (
                <div
                  key={faq.id || `faq-hex-${index + 1}`}
                  className="bg-[#FCFBF8] border border-[#DED9D0] rounded-xl overflow-hidden shadow-sm transition-all"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(index)}
                    aria-expanded={isOpen}
                    className="w-full text-left p-5 md:p-6 flex items-center justify-between gap-4 cursor-pointer hover:bg-white/60 transition-colors"
                  >
                    <h3 className="font-serif text-base sm:text-lg md:text-xl font-bold text-[#101B38] leading-snug">
                      {faq.question}
                    </h3>
                    <span
                      className={`p-1.5 rounded-full bg-[#EDEAE4] text-[#101B38] transition-transform duration-200 shrink-0 ${isOpen ? "rotate-180 text-[#C95745]" : ""
                        }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 md:px-6 md:pb-6 text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed border-t border-[#DED9D0]/50 pt-4 space-y-3">
                      {faq.answer.split("\n\n").map((paragraph, pIdx) => (
                        <p key={pIdx}>{renderAnswer(paragraph)}</p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
