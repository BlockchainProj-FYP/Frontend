const cache = new Map();

export function getCached(key, fallback = null) {
  return cache.has(key) ? cache.get(key) : fallback;
}

export function setCached(key, val) {
  cache.set(key, val);
  return val;
}
