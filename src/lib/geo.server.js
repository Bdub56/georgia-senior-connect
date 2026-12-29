// Approximate location for an IP address, used by the visitor log.
// Results are cached per worker instance so a repeat visitor costs one lookup.
const cache = new Map();

export const ipLocation = async (ip) => {
  if (!ip) return "";
  if (cache.has(ip)) return cache.get(ip);

  let label = "";
  try {
    const res = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,region,country`,
      { signal: AbortSignal.timeout(4000) },
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.success !== false) {
        label = [data.city, data.region, data.country].filter(Boolean).join(", ");
      }
    }
  } catch {
    label = "";
  }

  cache.set(ip, label);
  return label;
};