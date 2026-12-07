/**
 * JelajahKu wordmark + icon, reused in the Navbar and Footer.
 * Markup ported directly from the Stitch "jelajahku_logo" export so the
 * icon shape and colors stay pixel-accurate to the design.
 */
function Logo({ height = 45 }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 180 44"
      fill="none"
      height={height}
      role="img"
      aria-label="JelajahKu"
    >
      <rect x="2" y="4" width="36" height="36" rx="10" fill="#0284C7" />
      <path
        d="M12 26L28 14M28 14L23 28M28 14L16 20"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="28" cy="14" r="2.5" fill="#F97316" />
      <text
        x="48"
        y="29"
        fontFamily="'Plus Jakarta Sans', sans-serif"
        fontWeight="800"
        fontSize="22"
        fill="#0F172A"
        letterSpacing="-0.5px"
      >
        Jelajah<tspan fill="#0284C7">Ku</tspan>
      </text>
    </svg>
  );
}

export default Logo;
