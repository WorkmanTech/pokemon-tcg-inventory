type LogoProps = {
  className?: string;
  title?: string;
};

// Pixel-art Pokéball. 16×16 grid of 1×1 rects with shape-rendering="crispEdges"
// so edges stay sharp at any size. Decorative by default — the brand text next
// to it carries the accessible name.
export function Logo({ className, title }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      role={title ? "img" : "presentation"}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={className}
    >
      <g fill="#C8232C">
        <rect x="5" y="1" width="6" height="1" />
        <rect x="3" y="2" width="10" height="1" />
        <rect x="2" y="3" width="3" height="1" />
        <rect x="8" y="3" width="6" height="1" />
        <rect x="2" y="4" width="2" height="1" />
        <rect x="9" y="4" width="5" height="1" />
        <rect x="1" y="5" width="3" height="1" />
        <rect x="9" y="5" width="6" height="1" />
        <rect x="1" y="6" width="4" height="1" />
        <rect x="8" y="6" width="7" height="1" />
        <rect x="1" y="7" width="14" height="1" />
        <rect x="1" y="8" width="14" height="1" />
      </g>
      <g fill="#E96075">
        <rect x="5" y="3" width="3" height="1" />
        <rect x="4" y="4" width="1" height="1" />
        <rect x="8" y="4" width="1" height="1" />
        <rect x="4" y="5" width="1" height="1" />
        <rect x="8" y="5" width="1" height="1" />
        <rect x="5" y="6" width="3" height="1" />
      </g>
      <g fill="#FFFFFF">
        <rect x="5" y="4" width="3" height="1" />
        <rect x="5" y="5" width="3" height="1" />
        <rect x="1" y="10" width="5" height="1" />
        <rect x="9" y="10" width="6" height="1" />
        <rect x="1" y="11" width="4" height="1" />
        <rect x="6" y="11" width="3" height="1" />
        <rect x="10" y="11" width="4" height="1" />
        <rect x="1" y="12" width="4" height="1" />
        <rect x="6" y="12" width="3" height="1" />
        <rect x="10" y="12" width="4" height="1" />
        <rect x="1" y="13" width="5" height="1" />
        <rect x="9" y="13" width="4" height="1" />
        <rect x="2" y="14" width="9" height="1" />
      </g>
      <g fill="#9A9A9A">
        <rect x="14" y="11" width="1" height="1" />
        <rect x="14" y="12" width="1" height="1" />
        <rect x="13" y="13" width="2" height="1" />
        <rect x="11" y="14" width="3" height="1" />
      </g>
      <g fill="#0F0F0F">
        <rect x="5" y="0" width="6" height="1" />
        <rect x="3" y="1" width="2" height="1" />
        <rect x="11" y="1" width="2" height="1" />
        <rect x="2" y="2" width="1" height="1" />
        <rect x="13" y="2" width="1" height="1" />
        <rect x="1" y="3" width="1" height="1" />
        <rect x="14" y="3" width="1" height="1" />
        <rect x="1" y="4" width="1" height="1" />
        <rect x="14" y="4" width="1" height="1" />
        <rect x="0" y="5" width="1" height="1" />
        <rect x="15" y="5" width="1" height="1" />
        <rect x="0" y="6" width="1" height="1" />
        <rect x="15" y="6" width="1" height="1" />
        <rect x="0" y="7" width="1" height="1" />
        <rect x="15" y="7" width="1" height="1" />
        <rect x="0" y="8" width="1" height="1" />
        <rect x="15" y="8" width="1" height="1" />
        <rect x="0" y="9" width="16" height="1" />
        <rect x="0" y="10" width="1" height="1" />
        <rect x="6" y="10" width="3" height="1" />
        <rect x="15" y="10" width="1" height="1" />
        <rect x="0" y="11" width="1" height="1" />
        <rect x="5" y="11" width="1" height="1" />
        <rect x="9" y="11" width="1" height="1" />
        <rect x="15" y="11" width="1" height="1" />
        <rect x="0" y="12" width="1" height="1" />
        <rect x="5" y="12" width="1" height="1" />
        <rect x="9" y="12" width="1" height="1" />
        <rect x="15" y="12" width="1" height="1" />
        <rect x="0" y="13" width="1" height="1" />
        <rect x="6" y="13" width="3" height="1" />
        <rect x="15" y="13" width="1" height="1" />
        <rect x="1" y="14" width="1" height="1" />
        <rect x="14" y="14" width="1" height="1" />
        <rect x="3" y="15" width="10" height="1" />
      </g>
    </svg>
  );
}
