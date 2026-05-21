type LogoProps = {
  className?: string;
  title?: string;
};

// Pokéball mark. Vector geometry — circles + a mid-band stripe — so it stays
// crisp at any size without anti-aliasing artifacts from pixel-stepping.
// Decorative by default; the brand text next to it carries the accessible name.
export function Logo({ className, title }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      role={title ? "img" : "presentation"}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={className}
    >
      <defs>
        <clipPath id="pokeball-interior">
          <circle cx="50" cy="50" r="42" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="42" fill="#FFFFFF" />
      <rect
        x="0"
        y="0"
        width="100"
        height="50"
        fill="#E13E3E"
        clipPath="url(#pokeball-interior)"
      />
      <rect
        x="0"
        y="47"
        width="100"
        height="6"
        fill="#0F0F0F"
        clipPath="url(#pokeball-interior)"
      />
      <circle cx="50" cy="50" r="45" fill="none" stroke="#0F0F0F" strokeWidth="6" />
      <circle cx="50" cy="50" r="13" fill="#0F0F0F" />
      <circle cx="50" cy="50" r="7" fill="#FFFFFF" />
    </svg>
  );
}
