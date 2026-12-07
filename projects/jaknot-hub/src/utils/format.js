/** Formatting helpers. Currency is Indonesian Rupiah with "." thousands separators. */

const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export function formatNumber(value) {
  const n = Math.round(Number(value) || 0);
  return `${n < 0 ? '-' : ''}${group(Math.abs(n))}`;
}

/** 289000 -> "Rp 289.000" (compact: "Rp289.000") */
export function formatRupiah(value, { compact = false, signed = false } = {}) {
  const n = Math.round(Number(value) || 0);
  const sign = n < 0 ? '-' : signed && n > 0 ? '+' : '';
  return `${sign}Rp${compact ? '' : ' '}${group(Math.abs(n))}`;
}

/** 8450000 -> "Rp8.45M", 950000 -> "Rp950K" */
export function formatRupiahShort(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  const trim = (x) => String(Number(x.toFixed(2)));
  if (abs >= 1e9) return `Rp${trim(n / 1e9)}B`;
  if (abs >= 1e6) return `Rp${trim(n / 1e6)}M`;
  if (abs >= 1e3) return `Rp${trim(n / 1e3)}K`;
  return `Rp${Math.round(n)}`;
}

export function formatPercent(value, digits = 1) {
  return `${(Number(value) || 0).toFixed(digits)}%`;
}

export function classNames(...parts) {
  return parts.filter(Boolean).join(' ');
}

/** Counts follow the design reference: 14820 -> "14,820". */
export function formatCount(value) {
  return Math.round(Number(value) || 0).toLocaleString('en-US');
}

export function getGreeting(hour = new Date().getHours()) {
  if (hour < 11) return 'Good morning';
  if (hour < 15) return 'Good afternoon';
  if (hour < 19) return 'Good evening';
  return 'Good night';
}
