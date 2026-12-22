"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import api, { getJwtExpirationMs, isJwtExpired } from "@/src/app/services/api";
import { clearAllPosCache, prefetchPosCoreData } from "@/src/app/services/posCache";
import { disconnectSocket } from "@/src/app/services/socket";
import { clearReceiptBrandingCache } from "@/src/app/utils/receiptBranding";

export interface UserAuthData {
  userId: string;
  name: string;
  email: string;
  username?: string;
  userRole?: string;
  systemRole: "SUPER_ADMIN" | "ORGANIZATION_USER";
  organizationRole?: "OWNER" | "ADMIN" | "MANAGER" | "STAFF" | null;
  organizationId?: string | null;
  organizationName?: string | null;
  branchId?: string | null;
  branchName?: string | null;
  isBranchLocked?: boolean;
  isAdmin?: boolean;
  isManager?: boolean;
  isStaff?: boolean;
  canViewFinances?: boolean;
  permissions?: string[];
}

interface AuthContextType {
  user: UserAuthData | null;
  token: string | null;
  loading: boolean;
  systemRole: "SUPER_ADMIN" | "ORGANIZATION_USER" | null;
  organizationRole: "OWNER" | "ADMIN" | "MANAGER" | "STAFF" | null;
  organizationId: string | null;
  organizationName: string | null;
  branchId: string | null;
  permissions: string[];
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (perms: string[]) => boolean;
  hasAllPermissions: (perms: string[]) => boolean;
  isSuperAdmin: () => boolean;
  isOrganizationOwner: () => boolean;
  isAdmin: () => boolean;
  isManager: () => boolean;
  isStaff: () => boolean;
  canViewFinances: () => boolean;
  refreshAuthUser: () => Promise<void>;
  loginUser: (data: any) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserAuthData | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const isLoggingOutRef = useRef(false);

  const performLogout = useCallback(
    (expiredReason?: string, skipBroadcast = false) => {
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;

      clearAllPosCache();
      clearReceiptBrandingCache();
      disconnectSocket();

      if (typeof window !== "undefined") {
        localStorage.removeItem("Token");
        localStorage.removeItem("UserData");
        localStorage.removeItem("pos_selected_branch");
        if (expiredReason) {
          sessionStorage.setItem("pos_session_expired_msg", expiredReason);
        } else {
          sessionStorage.removeItem("pos_session_expired_msg");
        }
        // Notify other open tabs immediately
        if (!skipBroadcast) {
          try {
            localStorage.setItem(
              "pos_logout_event",
              JSON.stringify({ at: Date.now(), reason: expiredReason || "" })
            );
          } catch {}
        }
      }

      setUser(null);
      setToken(null);
      setLoading(false);

      const targetUrl = expiredReason ? "/user/login?expired=1" : "/user/login";

      if (typeof window !== "undefined") {
        const isAlreadyOnLogin = window.location.pathname.startsWith("/user/login");
        if (!isAlreadyOnLogin || (expiredReason && !window.location.search.includes("expired=1"))) {
          // Hard redirect clears stale memory/chunk state and guarantees immediate redirect
          window.location.replace(targetUrl);
        }
      } else {
        router.replace(targetUrl);
      }

      setTimeout(() => {
        isLoggingOutRef.current = false;
      }, 1500);
    },
    [router]
  );

  useEffect(() => {
    const savedToken = localStorage.getItem("Token");
    const savedUserData = localStorage.getItem("UserData");

    if (savedToken) {
      // Immediately auto-logout if stored JWT is already expired
      if (isJwtExpired(savedToken)) {
        performLogout("Your session has expired. Please sign in again.");
        return;
      }

      setToken(savedToken);
      if (savedUserData) {
        try {
          setUser(JSON.parse(savedUserData));
          // Provide instant render from cache while verifying with server
          setLoading(false);
        } catch (e) {
          console.error("Failed to parse cached user data", e);
        }
      }

      // Fetch fresh profile & permissions
      api.get("/user/get")
        .then((res) => {
          if (res.data?.success && res.data.data) {
            const d = res.data.data;
            const isAdminUser =
              d.systemRole === "SUPER_ADMIN" ||
              d.organizationRole === "OWNER" ||
              d.organizationRole === "ADMIN" ||
              d.userRole === "Admin";
            const isManagerUser = d.organizationRole === "MANAGER" || d.userRole === "Manager";
            const isStaffUser = !isAdminUser && !isManagerUser;
            const canViewFinancesVal = isAdminUser;
            const isStaffLocked = isStaffUser && !!(d.branch?._id || d.branch);
            const assignedBId = d.branch?._id || d.branch || null;
            if (isStaffLocked && assignedBId) {
              localStorage.setItem("pos_selected_branch", assignedBId);
            }

            const updatedUser: UserAuthData = {
              userId: d._id,
              name: d.name,
              email: d.email,
              username: d.username,
              systemRole: d.systemRole,
              organizationRole: d.organizationRole,
              organizationId: d.organization?._id || d.organization || null,
              organizationName: d.organization?.name || null,
              branchId: assignedBId,
              branchName: d.branch?.branchName || null,
              isBranchLocked: isStaffLocked,
              isAdmin: isAdminUser,
              isManager: isManagerUser,
              isStaff: isStaffUser,
              canViewFinances: canViewFinancesVal,
              permissions: d.permissions || [],
            };
            setUser(updatedUser);
            localStorage.setItem("UserData", JSON.stringify(updatedUser));
          }
        })
        .catch((err) => {
          // Force logout on any 401 unauthorized / expired token response
          if (err?.response?.status === 401) {
            performLogout("Your session has expired. Please sign in again.");
          }
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [performLogout]);

  // Listen for global 401/session-expired events from API interceptor AND cross-tab logout
  useEffect(() => {
    const handleSessionExpiredEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ reason?: string }>;
      performLogout(customEvent.detail?.reason || "Your session has expired. Please sign in again.");
    };

    const handleStorageChange = (e: StorageEvent) => {
      // If Token was removed, storage cleared, or another tab broadcast logout, log out immediately
      if (e.key === "pos_logout_event" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          performLogout(parsed?.reason || undefined, true);
        } catch {
          performLogout(undefined, true);
        }
        return;
      }
      if ((e.key === "Token" && !e.newValue) || e.key === null) {
        if (token || user) {
          performLogout(undefined, true);
        }
      }
    };

    window.addEventListener("pos_session_expired", handleSessionExpiredEvent);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("pos_session_expired", handleSessionExpiredEvent);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [performLogout, token, user]);

  // Proactive JWT expiration & server session watcher:
  // - Auto-logouts the exact moment JWT exp passes
  // - Re-checks every 15s and on tab wake/focus/online
  // - Periodically validates session with backend so server-side expiry/revocation also logs out when idle
  useEffect(() => {
    if (!token) return;

    let lastServerVerifyAt = Date.now();

    const checkExpiryNow = () => {
      const currentToken = localStorage.getItem("Token");
      if (!currentToken) {
        performLogout();
        return true;
      }
      if (isJwtExpired(currentToken)) {
        performLogout("Your session has expired. Please sign in again.");
        return true;
      }
      return false;
    };

    const verifySessionWithServer = () => {
      if (checkExpiryNow()) return;
      const now = Date.now();
      if (now - lastServerVerifyAt < 60 * 1000) return;
      lastServerVerifyAt = now;
      // api response interceptor automatically triggers logout on 401/403 suspended
      api.get("/user/get", { skipDedup: true } as any).catch(() => {});
    };

    if (checkExpiryNow()) return;

    let expiryTimer: ReturnType<typeof setTimeout> | null = null;
    const expMs = getJwtExpirationMs(token);
    if (expMs !== null) {
      const remainingMs = expMs - Date.now();
      // Only set exact timeout if within JS 32-bit setTimeout limit (~24.8 days)
      if (remainingMs > 0 && remainingMs <= 2147483000) {
        expiryTimer = setTimeout(() => {
          checkExpiryNow();
        }, Math.max(0, remainingMs - 4000));
      }
    }

    // Fast 15s local JWT check handles clock drift and system sleep/hibernate
    const localInterval = setInterval(checkExpiryNow, 15 * 1000);
    // Periodic 3-minute server verification catches server-side invalidation/suspension while idle
    const serverInterval = setInterval(verifySessionWithServer, 3 * 60 * 1000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        verifySessionWithServer();
      }
    };

    const handleOnline = () => {
      verifySessionWithServer();
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("online", handleOnline);

    return () => {
      if (expiryTimer) clearTimeout(expiryTimer);
      clearInterval(localInterval);
      clearInterval(serverInterval);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("online", handleOnline);
    };
  }, [token, pathname, performLogout]);

  const refreshAuthUser = async () => {
    try {
      const res = await api.get("/user/get");
      if (res.data?.success && res.data.data) {
        const d = res.data.data;
        const isAdminUser =
          d.systemRole === "SUPER_ADMIN" ||
          d.organizationRole === "OWNER" ||
          d.organizationRole === "ADMIN" ||
          d.userRole === "Admin" ||
          d.userRole === "Super-Admin";
        const isManagerUser = d.organizationRole === "MANAGER" || d.userRole === "Manager";
        const isStaffUser = !isAdminUser && !isManagerUser;
        const canViewFinancesVal = isAdminUser;
        const isStaffLocked = isStaffUser && !!(d.branch?._id || d.branch);
        const assignedBId = d.branch?._id || d.branch || null;

        const updatedUser: UserAuthData = {
          userId: d._id,
          name: d.name,
          email: d.email,
          username: d.username,
          systemRole: d.systemRole,
          organizationRole: d.organizationRole,
          organizationId: d.organization?._id || d.organization || null,
          organizationName: d.organization?.name || null,
          branchId: assignedBId,
          branchName: d.branch?.branchName || null,
          isBranchLocked: isStaffLocked,
          isAdmin: isAdminUser,
          isManager: isManagerUser,
          isStaff: isStaffUser,
          canViewFinances: canViewFinancesVal,
          permissions: d.permissions || [],
        };
        setUser(updatedUser);
        localStorage.setItem("UserData", JSON.stringify(updatedUser));
      }
    } catch (e) {
      console.error("Failed to refresh user profile", e);
    }
  };

  const loginUser = (data: any) => {
    disconnectSocket();
    localStorage.setItem("Token", data.token);

    const isAdminUser =
      data.systemRole === "SUPER_ADMIN" ||
      data.organizationRole === "OWNER" ||
      data.organizationRole === "ADMIN" ||
      data.userRole === "Admin" ||
      data.userRole === "Super-Admin";

    const isManagerUser = data.organizationRole === "MANAGER" || data.userRole === "Manager";
    const isStaffUser = !isAdminUser && !isManagerUser;
    const canViewFinancesVal = isAdminUser;
    const isStaffLocked = isStaffUser && !!data.branchId;

    // If staff user is bound to a branch, strictly lock pos_selected_branch
    if (isStaffLocked && data.branchId) {
      localStorage.setItem("pos_selected_branch", data.branchId);
    }

    const authData: UserAuthData = {
      userId: data.userId,
      name: data.userName,
      email: data.userEmail || "",
      systemRole: data.systemRole || (data.userRole === "Super-Admin" ? "SUPER_ADMIN" : "ORGANIZATION_USER"),
      organizationRole: data.organizationRole || (data.userRole === "Super-Admin" ? null : isManagerUser ? "MANAGER" : "STAFF"),
      organizationId: data.organizationId || null,
      organizationName: data.organizationName || null,
      branchId: data.branchId || null,
      branchName: data.branchName || null,
      isBranchLocked: isStaffLocked,
      isAdmin: isAdminUser,
      isManager: isManagerUser,
      isStaff: isStaffUser,
      canViewFinances: canViewFinancesVal,
      permissions: data.permissions || [],
    };
    setToken(data.token);
    setUser(authData);
    localStorage.setItem("UserData", JSON.stringify(authData));

    // Warm up core POS data immediately on login so pages open instantly
    prefetchPosCoreData(true);

    // Dynamic routing: Admin goes to Admin console, Manager and Staff go to POS user-dashboard
    if (authData.systemRole === "SUPER_ADMIN") {
      router.push("/super-admin/dashboard");
    } else if (authData.organizationRole === "OWNER" || authData.organizationRole === "ADMIN" || authData.isAdmin) {
      router.push("/admin-dashboard");
    } else {
      router.push("/user-dashboard");
    }
  };

  const logout = () => {
    performLogout();
  };

  const isSuperAdmin = () => user?.systemRole === "SUPER_ADMIN";
  const isOrganizationOwner = () => user?.organizationRole === "OWNER";
  const isAdmin = () => isSuperAdmin() || isOrganizationOwner() || user?.organizationRole === "ADMIN" || user?.userRole === "Admin" || !!user?.isAdmin;
  const isManager = () => user?.organizationRole === "MANAGER" || user?.userRole === "Manager" || !!user?.isManager;
  const isStaff = () => !isAdmin() && !isManager();
  // ONLY Admin (and SuperAdmin) can view financial data; Manager and Staff cannot!
  const canViewFinances = () => isAdmin();

  const hasPermission = (permission: string) => {
    if (!user) return false;
    if (user.systemRole === "SUPER_ADMIN") return true;
    if (user.organizationRole === "OWNER" || user.organizationRole === "ADMIN" || user.isAdmin) return true;
    if ((user.permissions || []).includes("*")) return true;

    // Manager role has built-in operational permissions
    if (user.organizationRole === "MANAGER" || user.isManager) {
      const managerAllowedPrefixes = [
        "table.", "food_menu.", "restaurant.", "cart.", "branch.view",
        "reservation.", "room.", "guest.", "checkin.", "checkout.",
        "housekeeping.", "dashboard.", "payment.view", "payment.create", "report.view",
        "user.view",
      ];
      if (managerAllowedPrefixes.some((pref) => permission.startsWith(pref) || permission === pref)) {
        return true;
      }
    }

    return (user.permissions || []).includes(permission);
  };

  const hasAnyPermission = (perms: string[]) => {
    if (!user) return false;
    if (user.systemRole === "SUPER_ADMIN" || user.organizationRole === "OWNER" || user.organizationRole === "ADMIN" || user.isAdmin) return true;
    return perms.some((p) => hasPermission(p));
  };

  const hasAllPermissions = (perms: string[]) => {
    if (!user) return false;
    if (user.systemRole === "SUPER_ADMIN" || user.organizationRole === "OWNER" || user.organizationRole === "ADMIN" || user.isAdmin) return true;
    return perms.every((p) => hasPermission(p));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        systemRole: user?.systemRole || null,
        organizationRole: user?.organizationRole || null,
        organizationId: user?.organizationId || null,
        organizationName: user?.organizationName || null,
        branchId: user?.branchId || null,
        permissions: user?.permissions || [],
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        isSuperAdmin,
        isOrganizationOwner,
        isAdmin,
        isManager,
        isStaff,
        canViewFinances,
        refreshAuthUser,
        loginUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
