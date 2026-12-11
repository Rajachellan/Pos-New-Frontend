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
  // Auto-collapse sidebar on POS Menu screen so small POS screens get maximum space for items & cart
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  useEffect(() => {
    if (pathname?.startsWith("/user-dashboard/menus")) {
      setSidebarCollapsed(true);
    }
  }, [pathname]);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/user/login");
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
      <main className="w-screen h-screen overflow-hidden bg-slate-950 text-slate-100 antialiased select-none">
        {children}
      </main>
    );
  }

  return (
    <section className="flex min-h-screen bg-slate-50/60 relative">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />
      <div className="flex-1 flex flex-col min-w-0 w-full overflow-x-clip">
        <Navbar
          onToggleMobileMenu={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />
        <main className="flex-1 flex flex-col min-w-0 min-h-0 w-full">{children}</main>
      </div>
    </section>
  );
}
