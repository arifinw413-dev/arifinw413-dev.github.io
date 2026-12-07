/** 4 minutes ago -> "4m ago". `now` is injectable for tests. */
export function formatRelative(timestamp, now = Date.now()) {
  const sec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (sec < 30) return 'just now';
  if (sec < 3600) return `${Math.max(1, Math.round(sec / 60))}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}
