/**
 * Full-screen tiled fleur-de-lis background overlay.
 * Fixed position, 8% opacity, pointer-events disabled so it never
 * intercepts clicks. z-index 0 keeps it behind all page content.
 */
export default function FleurBackground() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        backgroundImage: "url(/fleur-tile.svg)",
        backgroundRepeat: "repeat",
        backgroundSize: "100px 100px",
        opacity: 0.08,
        pointerEvents: "none",
        zIndex: 0,
      }}
    />
  );
}
