import React from "react";
import Image from "next/image";

export type OriginBadgeSize = "sm" | "md" | "lg";

const ORIGIN_BADGE_SIZE_CLASSES: Record<OriginBadgeSize, string> = {
  sm: "w-[48px] sm:w-[54px] h-auto aspect-[2/1]",
  md: "w-[56px] sm:w-[64px] md:w-[72px] h-auto aspect-[2/1]",
  lg: "w-[76px] sm:w-[90px] md:w-[100px] h-auto aspect-[2/1]",
};

export interface OriginBadgeArtworkProps {
  src: string;
  alt: string;
  title: string;
  ariaLabel: string;
  size?: OriginBadgeSize;
  className?: string;
  usePlainImg?: boolean;
}

/**
 * Shared rectangular origin badge image renderer preserving 2:1 proportions across Spain and Italy logos.
 */
export function OriginBadgeArtwork({
  src,
  alt,
  title,
  ariaLabel,
  size = "md",
  className = "",
  usePlainImg = false,
}: OriginBadgeArtworkProps) {
  const sizeClass = ORIGIN_BADGE_SIZE_CLASSES[size];

  return (
    <div
      className={`pointer-events-none select-none drop-shadow-md transition-all duration-200 ${className}`}
      title={title}
      aria-label={ariaLabel}
    >
      {usePlainImg ? (
        <img
          src={src}
          alt={alt}
          width={100}
          height={50}
          crossOrigin="anonymous"
          className={`${sizeClass} object-contain block`}
        />
      ) : (
        <Image
          src={src}
          alt={alt}
          width={100}
          height={50}
          priority={size === "lg"}
          className={`${sizeClass} object-contain block`}
        />
      )}
    </div>
  );
}

interface TileOfSpainBadgeProps {
  size?: OriginBadgeSize;
  className?: string;
  inline?: boolean;
  usePlainImg?: boolean;
}

export function TileOfSpainBadge({
  size = "md",
  className = "",
  inline = false,
  usePlainImg = false,
}: TileOfSpainBadgeProps) {
  const positionClass = inline ? "" : "absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-20";

  return (
    <OriginBadgeArtwork
      src="/images/tile-of-spain.png"
      alt="Tile of Spain"
      title="Tile of Spain"
      ariaLabel="Tile of Spain Badge"
      size={size}
      usePlainImg={usePlainImg}
      className={`${positionClass} ${className}`.trim()}
    />
  );
}
