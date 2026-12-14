"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/src/app/context/AuthContext";
import { prefetchPosCoreData } from "@/src/app/services/posCache";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

export default function DashboardLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isTVMode =
    pathname === "/user-dashboard/kitchen/tv" ||
    pathname === "/user-dashboard/kitchen/customer-tv" ||
    pathname?.endsWith("/tv") ||
    pathname?.endsWith("/customer-tv");

  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  // Default collapsed (compact); only opens/closes when the user manually clicks the toggle
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(true);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        const hasExpiredMsg =
          typeof window !== "undefined" &&
          Boolean(sessionStorage.getItem("pos_session_expired_msg"));
        router.replace(hasExpiredMsg ? "/user/login?expired=1" : "/user/login");
      } else {
        // Quietly warm up menus, categories, branches, areas, and tables in background
        prefetchPosCoreData();
      }
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4">
        <div className="w-10 h-10 border-4 border-red-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Checking Authentication...
        </p>
      </div>
    );
  }

  if (isTVMode) {
    return (
      <main className="w-screen h-screen overflow-hidden bg-[#f8fafc] text-slate-900 font-sans antialiased select-none">
        {children}
      </main>
    );
  }

  const isFixedWorkspace = pathname?.startsWith("/user-dashboard/menus");

  return (
    <section className="flex h-screen w-full overflow-hidden bg-slate-50/80 relative font-sans">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        <Navbar
          onToggleMobileMenu={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />
        <main
          className={
            isFixedWorkspace
              ? "flex-1 min-h-0 min-w-0 w-full overflow-hidden flex flex-col"
              : "flex-1 min-h-0 min-w-0 w-full overflow-y-auto overflow-x-clip"
          }
        >
          {children}
        </main>
      </div>
    </section>
  );
}
