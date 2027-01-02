"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { FaqItem } from "@/data/collectionSeoData";

interface MarbleCollectionContentProps {
  faqs?: FaqItem[];
}

export const MARBLE_DEFAULT_FAQS: FaqItem[] = [
  {
    id: "faq-marble-1",
    question: "1. What are marble look tiles?",
    answer: "Marble look tiles recreate the natural beauty of marble through distinctive veining, rich colour variations and refined surface detailing. At Timex Ceramic, our collection goes beyond conventional marble aesthetics, offering innovative formats, decorative patterns and contemporary finishes.",
  },
  {
    id: "faq-marble-2",
    question: "2. What types of marble look tiles does Timex Ceramic offer?",
    answer: "Timex Ceramic offers a diverse collection of marble look tiles in India, including classic marble designs, modular marble look tiles, decorative subway tiles, geometric patterns, small-format tiles and marble-inspired surfaces with metallic detailing.",
  },
  {
    id: "faq-marble-3",
    question: "3. What are modular marble look tiles?",
    answer: "Modular marble look tiles combine different coordinated tile sizes to create distinctive laying patterns and visually engaging surfaces. They offer greater design flexibility and bring architectural character to residential and commercial interiors.",
  },
  {
    id: "faq-marble-4",
    question: "4. What is the difference between natural marble and marble look tiles?",
    answer: "Natural marble is a quarried stone, while marble look tiles recreate its distinctive visual characteristics through advanced manufacturing techniques. Depending on the material and technical specifications, marble look tiles can offer easier maintenance, lower water absorption and greater versatility in formats and finishes.",
  },
  {
    id: "faq-marble-5",
    question: "5. Can marble look tiles be used for both walls and floors?",
    answer: "Yes. Timex Ceramic offers marble-inspired designer wall tiles and designer floor tiles suitable for various residential and commercial applications. The appropriate tile should be selected based on its finish, material and technical specifications.",
  },
  {
    id: "faq-marble-6",
    question: "6. Are marble look tiles suitable for bathrooms and kitchens?",
    answer: "Yes. Marble look tiles are an excellent choice for bathroom walls, powder rooms, kitchen backsplashes and other interior applications. Decorative subway tiles, geometric designs and coordinated marble finishes offer distinctive possibilities beyond traditional marble surfaces. Floor applications require suitable slip-resistance ratings.",
  },
  {
    id: "faq-marble-7",
    question: "7. Can marble look tiles be combined with other tile designs?",
    answer: "Absolutely. Marble look tiles pair beautifully with wood look tiles, metallic finish tiles, textured wall tiles and geometric tiles. Combining different colours, textures and formats creates layered, sophisticated interiors with a distinctive design identity.",
  },
  {
    id: "faq-marble-8",
    question: "8. Are marble look tiles suitable for hotels, restaurants and commercial spaces?",
    answer: "Yes. Selected marble look tiles are ideal for luxury hotels, restaurants, cafés, boutiques and premium commercial interiors. Their diverse formats, decorative patterns and refined finishes allow architects and interior designers to create memorable spaces while meeting project-specific technical requirements.",
  },
  {
    id: "faq-marble-9",
    question: "9. Does Timex Ceramic offer Italian and Spanish marble look tiles?",
    answer: "Yes. As a specialist in luxury imported tiles in India, Timex Ceramic curates distinctive Italian and Spanish tile collections that combine European design sensibilities, innovative formats and contemporary marble-inspired aesthetics.",
  },
  {
    id: "faq-marble-10",
    question: "10. How do you clean and maintain marble look tiles?",
    answer: "Regular cleaning with a soft cloth or mop and a suitable pH-neutral tile cleaner helps maintain the appearance of marble look tiles. Avoid abrasive cleaning products and follow the recommended care instructions for the specific surface finish, particularly metallic and decorative surfaces.",
  },
  {
    id: "faq-marble-11",
    question: "11. What makes Timex Ceramic's marble collection different?",
    answer: "Timex Ceramic reimagines marble beyond conventional surfaces. Our curated collection brings together modular formats, decorative subway tiles, geometric compositions, metallic accents and expressive colour palettes, offering architects and interior designers greater creative freedom.",
  },
  {
    id: "faq-marble-12",
    question: "12. Where can I buy premium imported marble look tiles in India?",
    answer: "Timex Ceramic offers premium imported marble look tiles through its extensive dealer and distributor network across India. Customers, architects and interior designers can also explore the exclusive collections at the Timex Ceramic Experience Centre in Mumbai.",
  },
];

export function MarbleCollectionContent({ faqs }: MarbleCollectionContentProps) {
  const displayFaqs =
    faqs && faqs.length === 12 && faqs[0]?.question === "1. What are marble look tiles?"
      ? faqs
      : MARBLE_DEFAULT_FAQS;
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
          Luxury Marble Look Tiles in India
        </h1>

        {/* Subheading */}
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] leading-snug tracking-tight mb-6">
          Timeless Marble. Contemporary Expressions.
        </h2>

        {/* Introductory Paragraphs */}
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          The timeless beauty of marble, reimagined through innovative formats, artistic patterns and refined finishes. Timex Ceramic&apos;s exclusive collection of marble look tiles in India brings together classical elegance and contemporary design, offering distinctive surfaces that go beyond conventional marble aesthetics.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          From intricate veining and expressive colour palettes to modular compositions, decorative subway formats and metallic detailing, our collection transforms the familiar beauty of marble into extraordinary design possibilities.
        </p>

        {/* Section 1: Discover Marble Beyond the Conventional */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Discover Marble Beyond the Conventional
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Our carefully curated collection explores marble through a variety of formats, finishes and design expressions.
        </p>

        <ul className="space-y-2.5 my-4 pl-5 list-disc text-sm md:text-base text-[#333333]/90 leading-relaxed">
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Classic Marble Look Tiles:</strong> Refined veining, natural colour variations and timeless surface aesthetics.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Modular Marble Look Tiles:</strong> Coordinated formats that create distinctive layouts and architectural depth.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Marble Subway Tiles:</strong> Contemporary small-format designs that reinterpret traditional marble aesthetics.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Metallic Marble Tiles:</strong> Sophisticated marble-inspired surfaces enhanced with striking metallic accents.
          </li>
          <li className="pl-1">
            <strong className="font-semibold text-[#101B38]">Decorative &amp; Geometric Marble Tiles:</strong> Artistic patterns and geometric compositions that bring individuality to interior spaces.
          </li>
        </ul>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mt-4 mb-8 md:mb-10">
          Whether you prefer understated elegance or bold architectural expressions, our collection offers versatile possibilities for creating distinctive interiors.
        </p>

        {/* Section 2: One Aesthetic. Endless Design Possibilities. */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          One Aesthetic. Endless Design Possibilities.
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          Marble is no longer defined by conventional formats or traditional applications. Explore contrasting colours, coordinated sizes, geometric patterns and creative laying combinations that bring a fresh perspective to marble-inspired interiors.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          From timeless whites and sophisticated beige tones to dramatic blacks, expressive greens and rich earthy reds, our collection allows architects and interior designers to explore marble as a versatile design element.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Discover the creative possibilities of modular tiles, decorative subway tiles, geometric tiles and metallic finish tiles, all inspired by the enduring beauty of marble.
        </p>

        {/* Section 3: Marble Look Tiles for Every Space */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Marble Look Tiles for Every Space
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Our collection of designer wall tiles and designer floor tiles brings refined aesthetics and distinctive character to residential and commercial interiors.
        </p>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Living Rooms &amp; Bedrooms
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Create sophisticated interiors with elegant marble-inspired flooring, distinctive modular layouts and statement walls.
        </p>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Bathrooms &amp; Powder Rooms
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Transform intimate spaces with expressive marble veining, decorative wall tiles and refined surface combinations.
        </p>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Kitchens &amp; Dining Spaces
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Introduce character through marble subway tiles, geometric patterns, decorative backsplashes and elegant flooring.
        </p>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#101B38] leading-snug mt-6 mb-2">
          Hotels, Restaurants &amp; Commercial Interiors
        </h3>
        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Create memorable hospitality and commercial spaces with distinctive marble-inspired surfaces, artistic compositions and luxurious metallic detailing.
        </p>

        {/* Section 4: European Design. Global Inspiration. */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          European Design. Global Inspiration.
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-4">
          As a specialist in luxury imported tiles in India, Timex Ceramic brings together carefully selected collections from leading international manufacturers.
        </p>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-8 md:mb-10">
          Our range of Italian and Spanish tiles reflects international design trends, innovative manufacturing techniques and refined European aesthetics. From timeless marble interpretations to contemporary decorative surfaces, every collection is curated to offer something distinctive to India&apos;s evolving luxury interior market.
        </p>

        {/* Section 5: Why Choose Timex Ceramic? */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Why Choose Timex Ceramic?
        </h2>

        <ul className="space-y-2.5 my-4 pl-5 list-disc text-sm md:text-base text-[#333333]/90 leading-relaxed mb-8 md:mb-10">
          <li className="pl-1">
            Over two decades of expertise in premium imported tiles in India.
          </li>
          <li className="pl-1">
            Carefully curated collections from leading international manufacturers.
          </li>
          <li className="pl-1">
            Distinctive Italian and Spanish tile designs.
          </li>
          <li className="pl-1">
            Innovative formats, finishes, colours and decorative combinations.
          </li>
          <li className="pl-1">
            Versatile surfaces for residential, hospitality and commercial interiors.
          </li>
          <li className="pl-1">
            An exclusive Experience Centre in Mumbai.
          </li>
          <li className="pl-1">
            An extensive dealer and distributor network across India.
          </li>
        </ul>

        {/* Section 6: Explore Our Marble Collection Across India */}
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#101B38] leading-snug tracking-tight mt-10 md:mt-14 mb-4 border-b border-[#DED9D0] pb-3">
          Explore Our Marble Collection Across India
        </h2>

        <p className="text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed mb-6">
          Discover marble beyond the conventional with Timex Ceramic. Explore our exclusive collection at our Experience Centre in Mumbai or connect with our extensive dealer network across India to find the perfect surfaces for your next design project.
        </p>

        <p className="text-base sm:text-lg font-serif font-bold text-[#101B38] mb-10 md:mb-14">
          Timex Ceramic – Crafting Luxury, Defining Elegance.
        </p>

        {/* FAQ Section */}
        <div className="pt-8 border-t border-[#DED9D0]">
          <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-[#101B38] tracking-tight mb-8">
            Frequently Asked Questions
          </h2>

          <div className="space-y-4">
            {displayFaqs.map((faq, index) => {
              const isOpen = openFaqIndices.has(index);

              // Render answer with interactive internal links where supplied
              const renderAnswer = (ans: string) => {
                if (ans.includes("Marble Tiles category page")) {
                  const parts = ans.split("Marble Tiles category page");
                  return (
                    <>
                      {parts[0]}
                      <Link
                        href="/product-category/marble"
                        className="text-[#C95745] hover:underline font-medium"
                      >
                        Marble Tiles category page
                      </Link>
                      {parts[1]}
                    </>
                  );
                }
                if (ans.includes("Timex Ceramic Marble Tiles page")) {
                  const parts = ans.split("Timex Ceramic Marble Tiles page");
                  return (
                    <>
                      {parts[0]}
                      <Link
                        href="/product-category/marble"
                        className="text-[#C95745] hover:underline font-medium"
                      >
                        Timex Ceramic Marble Tiles page
                      </Link>
                      {parts[1]}
                    </>
                  );
                }
                return ans;
              };

              return (
                <div
                  key={faq.id || `faq-marble-${index + 1}`}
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
                      className={`p-1.5 rounded-full bg-[#EDEAE4] text-[#101B38] transition-transform duration-200 shrink-0 ${
                        isOpen ? "rotate-180 text-[#C95745]" : ""
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 md:px-6 md:pb-6 text-sm md:text-base text-[#333333]/90 font-normal leading-relaxed border-t border-[#DED9D0]/50 pt-4">
                      <p>{renderAnswer(faq.answer)}</p>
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

