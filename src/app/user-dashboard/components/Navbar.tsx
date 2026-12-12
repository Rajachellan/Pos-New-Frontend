"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import api from "../../services/api";
import { AxiosError } from "axios";
import { useAuth } from "@/src/app/context/AuthContext";
import { getCached, setCached } from "@/src/app/services/posCache";
import {
  FiMenu,
  FiSearch,
  FiBell,
  FiChevronDown,
  FiMapPin,
  FiCheck,
  FiLock,
  FiLayers,
} from "react-icons/fi";
import { RiShieldCheckLine } from "react-icons/ri";

// Isolated clock component so 1-second ticks do NOT re-render the entire Navbar
const NavbarLiveClock = React.memo(function NavbarLiveClock() {
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const datePart = now.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const timePart = now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      setCurrentTime(`${datePart}\n${timePart}`);
    };

    updateClock();
    const interval = setInterval(updateClock, 15000); // Displays HH:MM, so 15s tick is plenty
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="hidden lg:block text-right border-l border-slate-200 pl-4 py-0.5 shrink-0">
      <div className="text-xs font-bold text-slate-800 leading-snug tabular-nums">
        {currentTime.split("\n")[0] || "Oct 3, 2026"}
      </div>
      <div className="text-xs font-medium text-slate-600 leading-tight tabular-nums">
        {currentTime.split("\n")[1] || "02:51 PM"}
      </div>
    </div>
  );
});

interface BranchData {
  _id: string;
  branchName: string;
  branchCode: string;
  address?: string;
}

interface UserData {
  _id: string;
  name: string;
  email: string;
  role?: any;
  systemRole?: string;
  organizationRole?: string;
  branch?: any;
  isBranchLocked?: boolean;
  isAdmin?: boolean;
  isManager?: boolean;
  canViewFinances?: boolean;
}

interface NavbarProps {
  onToggleMobileMenu?: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebarCollapse?: () => void;
}

export default function Navbar({ onToggleMobileMenu, sidebarCollapsed, onToggleSidebarCollapse }: NavbarProps) {
  const { user: authUser, isAdmin: checkIsAdmin, isManager: checkIsManager, organizationName } = useAuth();
  const [branches, setBranches] = useState<BranchData[]>(() => getCached<BranchData[]>("branches:role") || []);
  const [activeBranch, setActiveBranch] = useState<BranchData | null>(() => {
    const cachedBranches = getCached<BranchData[]>("branches:role") || [];
    if (typeof window === "undefined") return cachedBranches[0] || null;
    const saved = localStorage.getItem("pos_selected_branch");
    if (saved === "ALL") {
      return { _id: "ALL", branchName: "All Outlets (Consolidated)", branchCode: "ALL" };
    }
    if (saved) {
      return cachedBranches.find((b) => b._id === saved) || cachedBranches[0] || null;
    }
    return cachedBranches[0] || null;
  });
  const [branchOpen, setBranchOpen] = useState(false);
  const branchDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!branchOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (branchDropdownRef.current && !branchDropdownRef.current.contains(e.target as Node)) {
        setBranchOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBranchOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [branchOpen]);

  const isAdmin = checkIsAdmin();
  const isManager = checkIsManager();

  // Both Admin and Manager have multi-branch access; Staff is strictly locked to their assigned branch
  const canSwitchBranches = isAdmin || isManager;
  const isStaffLocked = !canSwitchBranches && (authUser?.isBranchLocked || !!authUser?.branchId);

  useEffect(() => {
    if (!authUser) return;
    let mounted = true;

    async function syncBranches() {
      try {
        const res = await api.get("/get/branch/role");
        if (!mounted) return;
        const list: BranchData[] = res.data.data || [];
        setBranches(list);
        setCached("branches:role", list);

        const prevBranchId = typeof window !== "undefined" ? localStorage.getItem("pos_selected_branch") : null;
        let savedBranchId = prevBranchId;
        if (savedBranchId === "b1") {
          localStorage.removeItem("pos_selected_branch");
          savedBranchId = null;
        }

        if (savedBranchId && savedBranchId !== "ALL" && !list.some((b: BranchData) => b._id === savedBranchId)) {
          savedBranchId = null;
          localStorage.removeItem("pos_selected_branch");
        }

        const adminOrManagerCheck = isAdmin || isManager;
        let chosen: BranchData | null = null;

        if (!adminOrManagerCheck && list.length > 0 && authUser?.branchId) {
          chosen = list.find((b: BranchData) => b._id === authUser.branchId) || list[0];
        } else {
          if (savedBranchId === "ALL") {
            chosen = { _id: "ALL", branchName: "All Outlets (Consolidated)", branchCode: "ALL" };
          } else if (savedBranchId) {
            chosen = list.find((b: BranchData) => b._id === savedBranchId) || null;
          }
          if (!chosen && list.length > 0) {
            chosen = list[0];
          }
        }

        if (chosen) {
          setActiveBranch(chosen);
          localStorage.setItem("pos_selected_branch", chosen._id);
          // Only broadcast pos_branch_changed if the selected branch ACTUALLY changed
          // (Prevents every mounted page from double-fetching its data!)
          if (prevBranchId !== chosen._id) {
            window.dispatchEvent(new CustomEvent("pos_branch_changed", { detail: chosen }));
          }
        }
      } catch (err) {
        console.error("Error fetching branches:", err);
        if (typeof window !== "undefined" && localStorage.getItem("pos_selected_branch") === "b1") {
          localStorage.removeItem("pos_selected_branch");
        }
      }
    }

    syncBranches();
    return () => {
      mounted = false;
    };
  }, [authUser?.userId, authUser?.branchId, isAdmin, isManager]);

  const displayName = authUser?.name || "Staff";
  const userInitial = displayName.charAt(0).toUpperCase();
  const displayRole = isAdmin ? "Admin" : isManager ? "Manager" : "Staff";

  return (
    <header className="sticky top-0 w-full min-h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-2 flex items-center justify-between gap-3 shadow-xs z-30 select-none shrink-0">
      {/* Left: Hamburger / Collapse Toggle + Active Outlet */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden min-h-10 min-w-10 flex items-center justify-center text-slate-700 hover:text-slate-900 rounded-xl hover:bg-slate-100 active:scale-95 transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
          title="Toggle Navigation"
          aria-label="Toggle Navigation"
        >
          <FiMenu size={20} />
        </button>

        {onToggleSidebarCollapse && (
          <button
            type="button"
            onClick={onToggleSidebarCollapse}
            className="hidden lg:inline-flex min-h-10 min-w-10 items-center justify-center text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 active:scale-95 transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
            title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            aria-label="Toggle Sidebar Width"
          >
            <FiMenu size={18} />
          </button>
        )}

        <div ref={branchDropdownRef} className="relative min-w-0">
          <div
            onClick={() => {
              if (canSwitchBranches && branches.length > 0) {
                setBranchOpen(!branchOpen);
              }
            }}
            className={`flex items-center gap-3 group min-w-0 ${canSwitchBranches && branches.length > 0 ? "cursor-pointer" : "cursor-default"}`}
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 leading-tight">
                {isAdmin ? "Active Outlet (Admin)" : isManager ? "Active Outlet (Manager)" : "Assigned Outlet"}
              </p>
              <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                <h3 className={`text-sm font-bold text-slate-900 leading-snug break-words transition ${canSwitchBranches && branches.length > 0 ? "group-hover:text-[#e02424]" : ""}`}>
                  {activeBranch?.branchName || "Main Outlet"}
                </h3>
                {canSwitchBranches && (
                  <FiChevronDown
                    size={15}
                    className={`text-slate-600 shrink-0 transition-transform ${
                      branchOpen ? "rotate-180" : ""
                    }`}
                  />
                )}
                {isStaffLocked && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                    <FiLock size={11} /> Assigned
                  </span>
                )}
              </div>
            </div>

            {/* Online Status Pill */}
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
              Online
            </span>
          </div>

          {/* Branch Dropdown for Admins and Managers */}
          {branchOpen && canSwitchBranches && (
            <div className="absolute left-0 top-full mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 z-50 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between px-2 py-1.5 mb-1">
                <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Switch Outlet / Branch
                </p>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${isAdmin ? "bg-red-50 text-[#e02424]" : "bg-blue-50 text-blue-700"}`}>
                  {isAdmin ? "Admin Access" : "Manager Access"}
                </span>
              </div>
              
              <div className="space-y-1">
                {/* All Outlets Option for Admin */}
                <button
                  type="button"
                  onClick={() => {
                    const allOption = {
                      _id: "ALL",
                      branchName: "All Outlets (Consolidated)",
                      branchCode: "ALL",
                    };
                    setActiveBranch(allOption);
                    setBranchOpen(false);
                    localStorage.setItem("pos_selected_branch", "ALL");
                    window.dispatchEvent(new CustomEvent("pos_branch_changed", { detail: allOption }));
                  }}
                  className={`w-full min-h-10 flex items-center justify-between p-3 rounded-xl text-left text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] ${
                    activeBranch?._id === "ALL"
                      ? "bg-[#fdf2f2] text-[#e02424]"
                      : "text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <FiLayers className="text-slate-600 shrink-0" size={16} />
                    <div>
                      <p className="font-bold">All Outlets</p>
                      <p className="text-xs font-normal text-slate-600">
                        Consolidated data across all branches
                      </p>
                    </div>
                  </div>
                  {activeBranch?._id === "ALL" && <FiCheck className="text-[#e02424] shrink-0" size={16} />}
                </button>

                <div className="border-t border-slate-100 my-1" />

                {branches.map((b) => {
                  const isCurrent = activeBranch?._id === b._id;
                  return (
                    <button
                      key={b._id}
                      type="button"
                      onClick={() => {
                        setActiveBranch(b);
                        setBranchOpen(false);
                        localStorage.setItem("pos_selected_branch", b._id);
                        window.dispatchEvent(new CustomEvent("pos_branch_changed", { detail: b }));
                      }}
                      className={`w-full min-h-10 flex items-center justify-between p-3 rounded-xl text-left text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] ${
                        isCurrent
                          ? "bg-[#fdf2f2] text-[#e02424]"
                          : "text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="leading-snug break-words">{b.branchName}</p>
                        <p className="text-xs font-medium text-slate-600">
                          {b.branchCode}
                        </p>
                      </div>
                      {isCurrent && <FiCheck className="text-[#e02424] shrink-0" size={16} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Admin Console Switch + Search (XL+) + Bell + Date/Time + Avatar */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Admin Console Switcher - Visible only to Admin users */}
        {isAdmin && (
          <Link
            href="/admin-dashboard"
            className="inline-flex items-center gap-2 min-h-10 px-3 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold transition shadow-xs border border-slate-700 active:scale-95 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
            title="Open Admin Management Console"
          >
            <RiShieldCheckLine className="text-red-400 shrink-0" size={16} />
            <span className="hidden md:inline">Admin Console</span>
            <span className="md:hidden">Admin</span>
          </Link>
        )}

        {/* Search Input (only shown on XL+ screens so small screens never crowd) */}
        <div className="relative hidden xl:block">
          <FiSearch
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            size={14}
          />
          <input
            type="text"
            placeholder="Search anything..."
            className="w-48 min-h-10 pl-9 pr-3 py-2 bg-slate-100 hover:bg-slate-200/60 focus:bg-white text-xs text-slate-800 placeholder-slate-500 rounded-xl border border-slate-200/80 focus:border-[#e02424] focus:outline-none focus:ring-2 focus:ring-[#e02424]/20 transition"
          />
        </div>

        {/* Notification Bell */}
        <button
          type="button"
          className="relative min-h-10 min-w-10 flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
          title="Notifications"
        >
          <FiBell size={18} />
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-[#e02424] text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-white leading-none">
            3
          </span>
        </button>

        {/* Date & Time (Isolated to avoid re-rendering Navbar) */}
        <NavbarLiveClock />

        {/* User Avatar Circle with Role Badge */}
        <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200 shrink-0">
          <div className="w-9 h-9 rounded-full bg-slate-900 border border-slate-700 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
            {userInitial}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-bold text-slate-900 leading-snug">{displayName}</p>
            <p className={`text-xs font-bold uppercase tracking-wide leading-tight ${isAdmin ? "text-[#e02424]" : isManager ? "text-amber-700" : "text-slate-600"}`}>
              {displayRole}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}