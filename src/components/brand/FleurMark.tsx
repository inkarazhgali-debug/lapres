interface FleurMarkProps {
  size?: number;
}

/**
 * The L'Après fleur-de-lis on a 100×100 grid. The same path is used by
 * public/fleur-tile.svg (background tile) and public/favicon.svg.
 */
export const FLEUR_PATH =
  "M50 6C56 14 62 24 61 36C60 46 55 53 53 60H47C45 53 40 46 39 36C38 24 44 14 50 6Z" +
  "M55 60C57 46 64 32 76 27C85 23 93 30 90 40C88 47 80 49 77 44C75 40 79 37 82 39C80 34 73 35 68 40C63 45 61 52 61 60Z" +
  "M45 60C43 46 36 32 24 27C15 23 7 30 10 40C12 47 20 49 23 44C25 40 21 37 18 39C20 34 27 35 32 40C37 45 39 52 39 60Z" +
  "M33 60H67V67H33Z" +
  "M46 67H54L52 80L50 86L48 80Z" +
  "M56 67C62 67 70 71 74 80C69 78 64 77 59 78C58 74 57 70 56 67Z" +
  "M44 67C38 67 30 71 26 80C31 78 36 77 41 78C42 74 43 70 44 67Z";

/**
 * Gold fleur-de-lis brand mark.
 * Renders an inline SVG at the requested size (default 48px).
 * Color is always gold (#C9A84C) per the L'Après design system.
 */
export default function FleurMark({ size = 48 }: FleurMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-label="L'Après fleur-de-lis"
      role="img"
    >
      <path fill="#C9A84C" transform="translate(0 4)" d={FLEUR_PATH} />
    </svg>
  );
}
