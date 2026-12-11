import api from "./api";

/**
 * High-Speed 2-Tier POS Client Cache (L1 In-Memory + L2 localStorage)
 * - 0ms synchronous hydration across page navigations and browser reloads
 * - Automatic organization scoping (multi-tenant safe)
 * - In-flight request deduplication
 * - Background prefetcher for core POS data (menus, categories, branches, areas, tables)
 */

interface CacheEnvelope<T> {
  data: T;
  ts: number;
}

const STORAGE_PREFIX = "pos_cache_v2:";
const memoryCache = new Map<string, CacheEnvelope<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();
let lastPrefetchAt = 0;

function getOrgScope(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const raw = localStorage.getItem("UserData");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.organizationId) return String(parsed.organizationId);
      if (parsed?.userId) return String(parsed.userId);
    }
  } catch {}
  return "default";
}

function buildScopedKey(key: string): string {
  return `${STORAGE_PREFIX}${getOrgScope()}:${key}`;
}

export function getSelectedBranchKey(): string {
  if (typeof window === "undefined") return "ALL";
  const b = localStorage.getItem("pos_selected_branch");
  if (!b || b === "b1" || b === "ALL" || b === "all") return "ALL";
  return b;
}

/**
 * Synchronous read from L1 memory (or L2 localStorage on cold page reload).
 * Returns null if missing or expired (when maxAgeMs is provided).
 */
export function getCached<T>(key: string, maxAgeMs?: number): T | null {
  if (typeof window === "undefined") return null;
  const scoped = buildScopedKey(key);

  const mem = memoryCache.get(scoped) as CacheEnvelope<T> | undefined;
  if (mem) {
    if (!maxAgeMs || Date.now() - mem.ts <= maxAgeMs) {
      return mem.data;
    }
  }

  try {
    const raw = localStorage.getItem(scoped);
    if (raw) {
      const parsed = JSON.parse(raw) as CacheEnvelope<T>;
      if (parsed && typeof parsed.ts === "number" && parsed.data !== undefined) {
        if (!maxAgeMs || Date.now() - parsed.ts <= maxAgeMs) {
          memoryCache.set(scoped, parsed);
          return parsed.data;
        }
      }
    }
  } catch {}

  return null;
}

/**
 * Check if a cache entry is still fresh (within ttlMs).
 */
export function isCacheFresh(key: string, ttlMs: number): boolean {
  if (typeof window === "undefined") return false;
  const scoped = buildScopedKey(key);
  const mem = memoryCache.get(scoped);
  if (mem && Date.now() - mem.ts <= ttlMs) {
    return true;
  }
  try {
    const raw = localStorage.getItem(scoped);
    if (raw) {
      const parsed = JSON.parse(raw) as CacheEnvelope<unknown>;
      if (parsed && typeof parsed.ts === "number" && Date.now() - parsed.ts <= ttlMs) {
        memoryCache.set(scoped, parsed);
        return true;
      }
    }
  } catch {}
  return false;
}

/**
 * Write to both L1 memory and L2 localStorage (non-throwing if quota exceeded).
 */
export function setCached<T>(key: string, data: T, persist = true): void {
  if (typeof window === "undefined") return;
  const scoped = buildScopedKey(key);
  const env: CacheEnvelope<T> = { data, ts: Date.now() };
  memoryCache.set(scoped, env);

  if (persist) {
    try {
      localStorage.setItem(scoped, JSON.stringify(env));
    } catch {
      // If localStorage is full, evict old pos_cache_v2 keys and retry once
      try {
        const toRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(STORAGE_PREFIX) && k !== scoped) {
            toRemove.push(k);
          }
        }
        toRemove.slice(0, Math.ceil(toRemove.length / 2)).forEach((k) => localStorage.removeItem(k));
        localStorage.setItem(scoped, JSON.stringify(env));
      } catch {}
    }
  }
}

/**
 * Invalidate cache entries matching a prefix (e.g. "menus", "tables", "branches").
 */
export function invalidatePosCache(prefix?: string): void {
  if (typeof window === "undefined") return;
  const orgPrefix = prefix ? buildScopedKey(prefix) : STORAGE_PREFIX;

  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(orgPrefix)) {
      memoryCache.delete(key);
    }
  }

  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(orgPrefix)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

/**
 * Clear ALL cached POS data (call on logout or org switch).
 */
export function clearAllPosCache(): void {
  memoryCache.clear();
  inflightRequests.clear();
  lastPrefetchAt = 0;
  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith(STORAGE_PREFIX) ||
          k === "pos_cached_menus_v1" ||
          k === "pos_cached_categories_v1")
      ) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

/**
 * Deduplicated GET request + automatic L1/L2 cache update.
 */
export async function fetchAndCache<T>(
  cacheKey: string,
  url: string,
  options?: {
    extract?: (resData: any) => T;
    persist?: boolean;
    skipIfFreshMs?: number;
  }
): Promise<T | null> {
  if (options?.skipIfFreshMs && isCacheFresh(cacheKey, options.skipIfFreshMs)) {
    return getCached<T>(cacheKey);
  }

  const inflightKey = `${getOrgScope()}:${url}`;
  if (inflightRequests.has(inflightKey)) {
    return inflightRequests.get(inflightKey) as Promise<T | null>;
  }

  const reqPromise = api
    .get(url)
    .then((res) => {
      const extracted: T = options?.extract ? options.extract(res.data) : res.data?.data;
      if (extracted !== undefined && extracted !== null) {
        setCached(cacheKey, extracted, options?.persist !== false);
      }
      return extracted ?? null;
    })
    .finally(() => {
      inflightRequests.delete(inflightKey);
    });

  inflightRequests.set(inflightKey, reqPromise);
  return reqPromise;
}

/**
 * Quietly warm up all core POS data in parallel right after login / dashboard mount.
 * Ensures navigating to Tables, POS Menu, Menu Management, Takeaway, etc. is instant (0ms).
 */
export function prefetchPosCoreData(force = false): void {
  if (typeof window === "undefined") return;
  const token = localStorage.getItem("Token");
  if (!token) return;

  const now = Date.now();
  if (!force && now - lastPrefetchAt < 30 * 1000) return;
  lastPrefetchAt = now;

  const branchKey = getSelectedBranchKey();
  const branchQuery = branchKey !== "ALL" ? `?branchId=${branchKey}` : "";

  // Fire all core fetches concurrently in the background (non-blocking)
  Promise.allSettled([
    fetchAndCache("menus", "/get/menus", { skipIfFreshMs: 60 * 1000 }),
    fetchAndCache("categories", "/get/categories", { skipIfFreshMs: 60 * 1000 }),
    fetchAndCache("branches:role", "/get/branch/role", { skipIfFreshMs: 60 * 1000 }),
    fetchAndCache(`areas:${branchKey}`, `/get/area/branch${branchQuery}`, { skipIfFreshMs: 30 * 1000 }),
    fetchAndCache(`tables:${branchKey}`, `/get/tables/branch${branchQuery}`, { skipIfFreshMs: 10 * 1000 }),
    fetchAndCache(`orders:history:${branchKey}`, `/orders/history${branchQuery}`, {
      skipIfFreshMs: 45 * 1000,
      extract: (resData) =>
        resData?.success
          ? { orders: Array.isArray(resData.data) ? resData.data : [], summary: resData.summary }
          : null,
    }),
  ]).catch(() => {});
}

// Auto-invalidate relevant cache namespaces whenever any API mutation succeeds
if (typeof window !== "undefined") {
  window.addEventListener("pos_api_mutated", ((e: CustomEvent<{ url?: string }>) => {
    const url = (e.detail?.url || "").toLowerCase();
    if (url.includes("/menu") || url.includes("/category")) {
      invalidatePosCache("menus");
      invalidatePosCache("categories");
    } else if (
      url.includes("/cart") ||
      url.includes("/order") ||
      url.includes("/quantity") ||
      url.includes("/gst") ||
      url.includes("/tables") ||
      url.includes("/takeaway") ||
      url.includes("/kitchen")
    ) {
      invalidatePosCache("tables:");
      invalidatePosCache("kitchen:");
      invalidatePosCache("takeaway:");
      invalidatePosCache("orders:");
    } else if (url.includes("/area")) {
      invalidatePosCache("areas:");
      invalidatePosCache("tables:");
    } else if (url.includes("/branch")) {
      invalidatePosCache("branches");
    } else if (url.includes("/room")) {
      invalidatePosCache("rooms:");
    }
  }) as EventListener);
}
