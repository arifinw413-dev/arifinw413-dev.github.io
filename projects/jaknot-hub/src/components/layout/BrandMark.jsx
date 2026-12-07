/** Self-contained logo (the Stitch logo is a remote image that may expire). */
export default function BrandMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#2563eb" />
      <path d="M10 8h12v3h-4.5v9a4 4 0 0 1-4 4H10v-3h2.5a1 1 0 0 0 1-1v-9H10z" fill="#fff" />
    </svg>
  );
}
