"use client"

import React from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import {
  RiDashboardLine,
  RiRestaurantLine,
  RiFileList3Line,
  RiTv2Line,
  RiUserLine,
  RiSettings3Line,
  RiLogoutBoxLine,
  RiShieldCheckLine,
  RiTakeawayLine,
} from "react-icons/ri"
import { MdMeetingRoom, MdRestaurantMenu } from "react-icons/md"
import { PiMapPinSimpleAreaFill } from "react-icons/pi"
import { FaHistory } from "react-icons/fa"
import { SiJirasoftware } from "react-icons/si"
import { FiX, FiChevronLeft, FiChevronRight } from "react-icons/fi"
import { useAuth } from '@/src/app/context/AuthContext'

interface SidebarProps {
  mobileOpen?: boolean;
  setMobileOpen?: (open: boolean) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export default function Sidebar({ mobileOpen, setMobileOpen, collapsed = false, onToggleCollapse }: SidebarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, organizationName, isAdmin, isManager, isSuperAdmin, logout } = useAuth()

  const displayName = user?.name || user?.username || "Staff User"
  const userRoleDisplay = isSuperAdmin()
    ? "Super Admin"
    : isAdmin()
    ? "Admin"
    : isManager()
    ? "Manager"
    : "Staff"

  const roleColorBadge = isSuperAdmin()
    ? "bg-purple-950/80 text-purple-300 border-purple-800/50"
    : isAdmin()
    ? "bg-red-950/80 text-red-300 border-red-800/50"
    : isManager()
    ? "bg-amber-950/80 text-amber-300 border-amber-800/50"
    : "bg-slate-800 text-slate-300 border-slate-700/60"

  const operationalMenuItems = [
    {
      label: "Dashboard",
      href: "/user-dashboard",
      icon: RiDashboardLine,
    },
    {
      label: "Floors & Tables",
      href: "/user-dashboard/tables",
      icon: PiMapPinSimpleAreaFill,
    },
    {
      label: "Takeaway / Parcel",
      href: "/user-dashboard/takeaway",
      icon: RiTakeawayLine,
    },
    {
      label: "POS Menu",
      href: "/user-dashboard/menus",
      icon: RiRestaurantLine,
    },
    {
      label: "Live Kitchen (KDS)",
      href: "/user-dashboard/kitchen",
      icon: RiFileList3Line,
    },
    {
      label: "Kitchen Display TV",
      href: "/user-dashboard/kitchen/tv",
      icon: RiTv2Line,
    },
    {
      label: "Customer Calling TV",
      href: "/user-dashboard/kitchen/customer-tv",
      icon: RiTv2Line,
    },
    {
      label: "Hotel Rooms",
      href: "/user-dashboard/rooms",
      icon: MdMeetingRoom,
    },
    {
      label: "Order History",
      href: "/user-dashboard/order-history",
      icon: FaHistory,
    },
    {
      label: "Menu Management",
      href: "/user-dashboard/menu-management",
      icon: MdRestaurantMenu,
    },
    {
      label: "Settings",
      href: "/user-dashboard/settings",
      icon: RiSettings3Line,
    },
    {
      label: "Profile",
      href: "/user-dashboard/profile",
      icon: RiUserLine,
    },
  ]

  const renderContent = (isMobile = false) => {
    const isRail = !isMobile && collapsed
    return (
    <div className="flex h-full flex-col justify-between select-none overflow-hidden">
      {/* Top Header & Admin Access Section (Fixed, not scrolling) */}
      <div className="flex flex-col gap-2.5 shrink-0 pb-1">
        {/* Brand Header */}
        <div className={`flex items-center ${isRail ? "justify-center" : "justify-between px-1"} pt-1`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-red-600 to-rose-500 shadow-md shadow-red-900/40"
              title={organizationName || "HOTEL POS"}
            >
              <SiJirasoftware className="text-white" size={20} />
            </div>
            {!isRail && (
              <div className="min-w-0">
                <h2 className="font-black text-sm tracking-wide text-white uppercase truncate">
                  {organizationName || "HOTEL POS"}
                </h2>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold tracking-wider uppercase border ${roleColorBadge}`}>
                    {userRoleDisplay}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">Terminal</span>
                </div>
              </div>
            )}
          </div>

          {/* Close button on mobile */}
          {isMobile && (
            <button
              onClick={() => setMobileOpen?.(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95 transition"
              aria-label="Close menu"
            >
              <FiX size={20} />
            </button>
          )}
        </div>

        {/* Quick Link to Admin Console (Visible to Admins and Managers) */}
        {(isAdmin() || isManager()) && (
          <div className={isRail ? "flex justify-center" : "px-0.5"}>
            <Link
              href="/admin-dashboard"
              title="Admin Console"
              onClick={() => {
                if (isMobile) setMobileOpen?.(false);
              }}
              className={`group flex items-center ${
                isRail
                  ? "justify-center p-2 rounded-xl bg-slate-900/90 border border-red-900/40 hover:border-red-600/70"
                  : "justify-between gap-2 rounded-xl bg-gradient-to-r from-slate-900/90 to-slate-800/80 p-2 border border-red-900/40 hover:border-red-600/70 hover:bg-slate-800/90"
              } transition shadow-sm`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 group-hover:bg-red-600 group-hover:text-white transition">
                  <RiShieldCheckLine size={15} />
                </div>
                {!isRail && (
                  <div className="min-w-0 truncate">
                    <p className="text-xs font-bold text-white group-hover:text-red-400 transition truncate leading-tight">
                      Admin Console
                    </p>
                    <p className="text-[9px] text-slate-400 truncate">Branches, Users, Roles</p>
                  </div>
                )}
              </div>
              {!isRail && (
                <span className="shrink-0 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30">
                  Manage
                </span>
              )}
            </Link>
          </div>
        )}

        <div className="border-b border-slate-800/80 my-0.5"></div>
      </div>

      {/* Navigation List - Sleek, scrollable without ugly scrollbar */}
      <nav className="flex-1 flex flex-col gap-0.5 sm:gap-1 overflow-y-auto scrollbar-none py-1">
        {operationalMenuItems.map((item) => {
          const Icon = item.icon
          const isActive =
            pathname === item.href ||
            (item.href !== "/user-dashboard" && pathname.startsWith(item.href))

          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              onClick={() => {
                if (isMobile) setMobileOpen?.(false);
              }}
              className={`group flex items-center ${
                isRail ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2"
              } rounded-xl text-xs font-semibold tracking-wide transition-all duration-150 ${
                isActive
                  ? "bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-950/40"
                  : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/90"
              }`}
            >
              <Icon
                size={18}
                className={`shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                  isActive ? "text-white" : "text-slate-400 group-hover:text-red-400"
                }`}
              />
              {!isRail && <span className="truncate">{item.label}</span>}
              {!isRail && isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white animate-pulse shrink-0" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* Bottom User Card, Collapse Toggle & Sign Out (Fixed at bottom) */}
      <div className="pt-2.5 border-t border-slate-800/80 space-y-1.5 shrink-0">
        {!isMobile && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isRail ? "Expand Sidebar" : "Collapse Sidebar for More Space"}
            className="w-full flex items-center justify-center gap-2 py-1.5 text-[11px] font-semibold text-slate-400 hover:text-white hover:bg-slate-800/90 rounded-xl transition cursor-pointer"
          >
            {isRail ? <FiChevronRight size={16} /> : (
              <>
                <FiChevronLeft size={15} />
                <span>Compact View</span>
              </>
            )}
          </button>
        )}

        <div
          onClick={() => {
            if (isMobile) setMobileOpen?.(false);
            router.push("/user-dashboard/profile");
          }}
          title={`${displayName} (${userRoleDisplay})`}
          className={`flex items-center ${isRail ? "justify-center p-1.5" : "justify-between p-2"} rounded-xl bg-slate-900/80 border border-slate-800 hover:bg-slate-800/90 transition cursor-pointer`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-red-600 to-rose-500 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
              {displayName.charAt(0).toUpperCase()}
            </div>
            {!isRail && (
              <div className="min-w-0 text-left">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  {displayName}
                </p>
                <p className="text-[10px] text-slate-400 truncate mt-0.5 capitalize">
                  {userRoleDisplay}
                </p>
              </div>
            )}
          </div>
          {!isRail && (
            <svg className="text-slate-400 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 18l6-6-6-6" />
            </svg>
          )}
        </div>

        <button
          onClick={logout}
          title="Sign Out"
          className="w-full flex items-center justify-center gap-2 py-1.5 text-xs font-semibold text-slate-400 hover:text-red-400 hover:bg-red-950/20 rounded-xl transition cursor-pointer"
        >
          <RiLogoutBoxLine size={15} className="shrink-0" />
          {!isRail && <span>Sign Out</span>}
        </button>
      </div>
    </div>
    )
  }

  return (
    <>
      {/* Desktop Persistent Sidebar (Collapsible for small POS screens) */}
      <aside
        className={`hidden lg:flex h-screen sticky left-0 top-0 flex-col justify-between bg-[#0b101b] border-r border-slate-800/80 ${
          collapsed ? "w-[68px] px-2 py-3" : "w-60 p-3.5"
        } text-white z-40 select-none flex-shrink-0 shadow-2xl overflow-hidden transition-all duration-200`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            onClick={() => setMobileOpen?.(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity duration-300"
          />

          {/* Drawer Panel */}
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] flex flex-col justify-between bg-[#0b101b] border-r border-slate-800/80 p-3.5 text-white z-50 animate-in slide-in-from-left duration-250 shadow-2xl overflow-hidden">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  )
}