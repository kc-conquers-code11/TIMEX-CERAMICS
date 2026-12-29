import React from "react";
import {
  OriginBadgeArtwork,
  OriginBadgeSize,
  TileOfSpainBadge,
} from "./TileOfSpainBadge";

interface MadeInItalyBadgeProps {
  size?: OriginBadgeSize;
  className?: string;
  inline?: boolean;
  usePlainImg?: boolean;
}

export function MadeInItalyBadge({
  size = "md",
  className = "",
  inline = false,
  usePlainImg = false,
}: MadeInItalyBadgeProps) {
  const positionClass = inline ? "" : "absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-20";

  return (
    <OriginBadgeArtwork
      src="/images/made-in-italy.png"
      alt="Made in Italy"
      title="Made in Italy"
      ariaLabel="Made in Italy Badge"
      size={size}
      usePlainImg={usePlainImg}
      className={`${positionClass} ${className}`.trim()}
    />
  );
}

export interface ProductOriginBadgeFlags {
  showTileOfSpainBadge?: boolean;
  show_tile_of_spain_badge?: boolean;
  showMadeInItalyBadge?: boolean;
  show_made_in_italy_badge?: boolean;
}

interface ProductOriginBadgesProps {
  product?: ProductOriginBadgeFlags | null;
  size?: OriginBadgeSize;
  /** Positioning utility override (defaults to bottom-left corner matching Spain badge placement). */
  positionClassName?: string;
  className?: string;
  /** Render standard HTML <img> for canvas/PDF export pipelines (e.g. Catalogue Maker). */
  usePlainImg?: boolean;
}

/**
 * Displays Tile of Spain and/or Made in Italy origin badges side-by-side without overlapping.
 */
export function ProductOriginBadges({
  product,
  size = "md",
  positionClassName = "bottom-2.5 left-2.5 sm:bottom-3 sm:left-3",
  className = "",
  usePlainImg = false,
}: ProductOriginBadgesProps) {
  const showSpain = Boolean(
    product?.showTileOfSpainBadge || product?.show_tile_of_spain_badge
  );
  const showItaly = Boolean(
    product?.showMadeInItalyBadge || product?.show_made_in_italy_badge
  );

  if (!showSpain && !showItaly) return null;

  return (
    <div
      className={`absolute ${positionClassName} z-20 pointer-events-none select-none flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-[calc(100%-1.5rem)] ${className}`.trim()}
    >
      {showSpain && <TileOfSpainBadge size={size} inline usePlainImg={usePlainImg} />}
      {showItaly && <MadeInItalyBadge size={size} inline usePlainImg={usePlainImg} />}
    </div>
  );
}
