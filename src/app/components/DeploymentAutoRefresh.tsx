"use client";

import React, { useEffect, useRef, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";

const POLL_INTERVAL_MS = 30 * 1000;
const RETRY_AFTER_ERROR_MS = 8 * 1000;
const MIN_CHECK_GAP_MS = 5 * 1000;
const RELOAD_LOOP_GUARD_MS = 30 * 1000;
const STORAGE_RELOADED_KEY = "pos_auto_reloaded_version";
const STORAGE_CHUNK_RELOAD_KEY = "pos_chunk_reload_at";
const STORAGE_BROADCAST_KEY = "pos_deployed_version";

async function clearBrowserCaches() {
  try {
    if (typeof window !== "undefined" && "caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Ignore CacheStorage restrictions
  }
}

export default function DeploymentAutoRefresh() {
  const [isUpdating, setIsUpdating] = useState(false);
  const initialVersionRef = useRef<string | null>(null);
  const lastCheckAtRef = useRef<number>(0);
  const reloadingRef = useRef<boolean>(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let isMounted = true;

    const triggerAutoReload = async (targetVersion: string, skipBroadcast = false) => {
      if (reloadingRef.current) return;

      // Prevent infinite reload loops for the same deployment version
      try {
        const raw = sessionStorage.getItem(STORAGE_RELOADED_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (
            parsed?.version === targetVersion &&
            Date.now() - Number(parsed?.at || 0) < RELOAD_LOOP_GUARD_MS
          ) {
            initialVersionRef.current = targetVersion;
            return;
          }
        }
        sessionStorage.setItem(
          STORAGE_RELOADED_KEY,
          JSON.stringify({ version: targetVersion, at: Date.now() })
        );
      } catch {}

      reloadingRef.current = true;
      if (isMounted) setIsUpdating(true);

      if (!skipBroadcast) {
        try {
          localStorage.setItem(
            STORAGE_BROADCAST_KEY,
            JSON.stringify({ version: targetVersion, at: Date.now() })
          );
        } catch {}
      }

      await clearBrowserCaches();

      setTimeout(() => {
        window.location.reload();
      }, 900);
    };

    const fetchServerVersion = async (): Promise<string | null> => {
      const res = await fetch(`/api/app-version?t=${Date.now()}`, {
        method: "GET",
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
      });
      if (!res.ok) return null;
      const data = await res.json();
      return typeof data?.version === "string" && data.version.trim()
        ? data.version.trim()
        : null;
    };

    const checkForUpdate = async (force = false) => {
      if (reloadingRef.current) return;
      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_CHECK_GAP_MS) return;
      lastCheckAtRef.current = now;

      try {
        const latestVersion = await fetchServerVersion();
        if (!isMounted || !latestVersion) return;

        if (!initialVersionRef.current) {
          initialVersionRef.current = latestVersion;
          return;
        }

        if (latestVersion !== initialVersionRef.current) {
          await triggerAutoReload(latestVersion);
        }
      } catch {
        // Server may be restarting mid-deployment: retry quickly once it comes back
        if (isMounted && !reloadingRef.current && !retryTimerRef.current) {
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            checkForUpdate(true);
          }, RETRY_AFTER_ERROR_MS);
        }
      }
    };

    // Establish baseline version immediately on mount
    checkForUpdate(true);

    // Periodic check every 30s (lightweight local JSON route, zero backend/DB load)
    const interval = setInterval(() => {
      checkForUpdate(false);
    }, POLL_INTERVAL_MS);

    const handleWakeCheck = () => {
      if (document.visibilityState === "visible") {
        checkForUpdate(false);
      }
    };

    const handleOnline = () => {
      checkForUpdate(true);
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_BROADCAST_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (
            parsed?.version &&
            initialVersionRef.current &&
            parsed.version !== initialVersionRef.current
          ) {
            triggerAutoReload(parsed.version, true);
          }
        } catch {}
      }
    };

    // Auto-recover immediately if Next.js tries to load an outdated JS chunk after a deploy
    const handleChunkFailure = (message: string) => {
      const m = String(message || "");
      const isChunkError =
        m.includes("ChunkLoadError") ||
        m.includes("Loading chunk") ||
        m.includes("Failed to fetch dynamically imported module") ||
        m.includes("Importing a module script failed");
      if (!isChunkError || reloadingRef.current) return;

      try {
        const lastReloadAt = Number(sessionStorage.getItem(STORAGE_CHUNK_RELOAD_KEY) || "0");
        if (Date.now() - lastReloadAt < RELOAD_LOOP_GUARD_MS) return;
        sessionStorage.setItem(STORAGE_CHUNK_RELOAD_KEY, String(Date.now()));
      } catch {}

      reloadingRef.current = true;
      if (isMounted) setIsUpdating(true);
      clearBrowserCaches().finally(() => {
        setTimeout(() => {
          window.location.reload();
        }, 600);
      });
    };

    const handleWindowError = (event: ErrorEvent) => {
      handleChunkFailure(event?.message || event?.error?.message || "");
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event?.reason;
      handleChunkFailure(
        typeof reason === "string" ? reason : reason?.message || reason?.name || ""
      );
    };

    document.addEventListener("visibilitychange", handleWakeCheck);
    window.addEventListener("focus", handleWakeCheck);
    window.addEventListener("online", handleOnline);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("error", handleWindowError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      isMounted = false;
      clearInterval(interval);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      document.removeEventListener("visibilitychange", handleWakeCheck);
      window.removeEventListener("focus", handleWakeCheck);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("error", handleWindowError);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  if (!isUpdating) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-[13px] font-semibold text-white shadow-xl border border-slate-700">
      <FiRefreshCw size={15} className="animate-spin text-emerald-400 shrink-0" />
      <span>New update deployed — refreshing...</span>
    </div>
  );
}
