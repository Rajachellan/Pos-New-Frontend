"use client";

import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { AxiosError } from "axios";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  FiRefreshCw,
  FiMaximize,
  FiMinimize,
  FiVolume2,
  FiVolumeX,
  FiCheckCircle,
  FiChevronDown,
  FiCheck,
  FiMapPin,
  FiArrowLeft,
  FiShoppingBag,
} from "react-icons/fi";
import { FaUtensils, FaBell, FaBullhorn } from "react-icons/fa6";
import { RiFireFill, RiFireLine, RiRestaurantLine } from "react-icons/ri";
import { MdMeetingRoom } from "react-icons/md";
import api from "../../../services/api";
import { getCached, setCached } from "../../../services/posCache";
import { getSocket, joinBranchRoom, leaveBranchRoom } from "../../../services/socket";
import { playNewOrderChime, initAudioContext } from "../../../services/sound";

export type KitchenStatus = "NEW" | "PREPARING" | "READY" | "SERVED";

export interface CustomerOrder {
  _id: string;
  orderNumber?: string;
  orderType?: string;
  tableId?: {
    _id: string;
    tableNumber: string;
    areaName?: {
      areaName?: string;
      branchName?: {
        _id?: string;
        branchName?: string;
      };
    };
  } | string;
  roomNumber?: string;
  status: string;
  kitchenStatus: KitchenStatus;
  branchId?: string;
  readyAt?: string;
  createdAt: string;
}

export interface BranchInfo {
  _id: string;
  branchName: string;
  branchCode?: string;
}

export default function CustomerTvDisplayPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [branches, setBranches] = useState<BranchInfo[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [branch, setBranch] = useState<BranchInfo | null>(null);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);

  useEffect(() => {
    if (!branchDropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (!(e.target as Element)?.closest?.("[data-branch-dropdown]")) {
        setBranchDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBranchDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [branchDropdownOpen]);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [isVoiceAnnounceEnabled, setIsVoiceAnnounceEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState<string | null>(null);
  const [newlyReadyIds, setNewlyReadyIds] = useState<Record<string, boolean>>({});
  const announcedOrderIdsRef = useRef<Set<string>>(new Set());

  // Voice announcement helper using SpeechSynthesis API
  const announceOrder = useCallback((tokenText: string, locationText: string) => {
    if (typeof window === "undefined") return;
    
    // Play chime sound first
    if (!isSoundMuted) {
      playNewOrderChime();
    }

    // Speech announcement if enabled
    if (isVoiceAnnounceEnabled && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel(); // clear previous queue
        const phrase = `Order number ${tokenText}, ${locationText}, is now ready for pickup at the counter!`;
        const utterance = new SpeechSynthesisUtterance(phrase);
        utterance.rate = 0.95;
        utterance.pitch = 1.05;
        utterance.volume = 1;
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        console.warn("[TTS] Speech synthesis error:", err);
      }
    }
  }, [isSoundMuted, isVoiceAnnounceEnabled]);

  // 2. Fetch Branches & Context
  const fetchBranchContext = useCallback(async () => {
    try {
      const res = await api.get("/get/branch/role");
      const branchList: BranchInfo[] = res.data?.data || [];
      setBranches(branchList);

      const savedBranch = typeof window !== "undefined" ? localStorage.getItem("pos_tv_branch") : null;
      if (savedBranch && savedBranch !== "ALL") {
        const found = branchList.find((b) => b._id === savedBranch);
        if (found) {
          setBranch(found);
          setSelectedBranchId(found._id);
          return found._id;
        }
      }
      setSelectedBranchId("ALL");
      setBranch(null);
      return "ALL";
    } catch (err) {
      console.warn("Could not load branches:", err);
    }
    return "ALL";
  }, []);

  // 3. Fetch Orders
  const fetchKitchenOrders = useCallback(async (branchId?: string) => {
    try {
      const targetBranch = branchId !== undefined ? branchId : selectedBranchId;
      const url = targetBranch && targetBranch !== "ALL"
        ? `/kitchen/orders?branchId=${targetBranch}`
        : "/kitchen/orders";
      const res = await api.get(url);
      const rawOrders: CustomerOrder[] = res.data?.data || [];

      const normalized = rawOrders.map((o) => {
        let kStatus: KitchenStatus = "NEW";
        if (o.kitchenStatus) {
          kStatus = o.kitchenStatus;
        } else if (o.status === "PREPARING") {
          kStatus = "PREPARING";
        } else if (o.status === "READY") {
          kStatus = "READY";
        } else {
          kStatus = "NEW";
        }

        // Format clean token
        let token = o.orderNumber || `#${o._id.slice(-4).toUpperCase()}`;

        return {
          ...o,
          orderNumber: token,
          kitchenStatus: kStatus,
        };
      });

      // Filter active orders (not served/completed)
      const active = normalized.filter(
        (o) => o.kitchenStatus !== "SERVED" && o.status !== "COMPLETED"
      );

      // Check for newly ready orders to announce
      active.forEach((order) => {
        if (order.kitchenStatus === "READY" && !announcedOrderIdsRef.current.has(order._id)) {
          announcedOrderIdsRef.current.add(order._id);
          const tokenClean = (order.orderNumber || "").replace("#", "");
          const locClean = typeof order.tableId === "object" && order.tableId?.tableNumber
            ? `Table ${order.tableId.tableNumber}`
            : order.roomNumber
            ? `Room ${order.roomNumber}`
            : order.orderType || "Takeaway";
          
          setActiveAnnouncement(`Order #${tokenClean} (${locClean}) is READY FOR PICKUP!`);
          announceOrder(tokenClean, locClean);
          setNewlyReadyIds((prev) => ({ ...prev, [order._id]: true }));
          setTimeout(() => {
            setNewlyReadyIds((prev) => {
              if (!prev[order._id]) return prev;
              const next = { ...prev };
              delete next[order._id];
              return next;
            });
          }, 12000);
          setTimeout(() => setActiveAnnouncement(null), 8000);
        }
      });

      setOrders(active);
      setCached(`kitchen:${targetBranch || "ALL"}`, active);
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      console.error("Error loading customer orders:", axiosError.message);
    } finally {
      setLoading(false);
    }
  }, [selectedBranchId, announceOrder]);

  // Initial mount: Instant cache hydration + parallel fetch (zero sequential waterfall)
  useEffect(() => {
    let isMounted = true;
    const savedBranch =
      typeof window !== "undefined" ? localStorage.getItem("pos_tv_branch") || "ALL" : "ALL";
    const initialBranch = savedBranch === "b1" ? "ALL" : savedBranch;

    const cachedBranches = getCached<BranchInfo[]>("branches:role");
    if (cachedBranches && cachedBranches.length > 0) {
      setBranches(cachedBranches);
      if (initialBranch !== "ALL") {
        const found = cachedBranches.find((b) => b._id === initialBranch);
        if (found) {
          setBranch(found);
          setSelectedBranchId(found._id);
        }
      }
    }

    const cachedOrders = getCached<CustomerOrder[]>(`kitchen:${initialBranch}`);
    if (cachedOrders && cachedOrders.length > 0) {
      setOrders(cachedOrders);
      setLoading(false);
    }

    Promise.allSettled([fetchBranchContext(), fetchKitchenOrders(initialBranch)]).then(([branchResult]) => {
      if (!isMounted) return;
      if (branchResult.status === "fulfilled" && branchResult.value && branchResult.value !== initialBranch) {
        fetchKitchenOrders(branchResult.value);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [fetchBranchContext, fetchKitchenOrders]);

  // 4. Socket.IO Real-time Events
  useEffect(() => {
    const socket = getSocket();

    const handleConnect = () => {
      setIsConnected(true);
      if (selectedBranchId && selectedBranchId !== "ALL") {
        joinBranchRoom(selectedBranchId);
      } else {
        socket.emit("join_branch", { branchId: "ALL" });
      }
      fetchKitchenOrders(selectedBranchId);
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    if (socket.connected) {
      setIsConnected(true);
      if (selectedBranchId && selectedBranchId !== "ALL") {
        joinBranchRoom(selectedBranchId);
      } else {
        socket.emit("join_branch", { branchId: "ALL" });
      }
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    const handleKotReceived = () => {
      fetchKitchenOrders(selectedBranchId);
    };

    const handleOrderUpdated = (data: any) => {
      console.log("[Customer TV] Order updated:", data);
      fetchKitchenOrders(selectedBranchId);
    };

    socket.on("kot_received", handleKotReceived);
    socket.on("order_updated", handleOrderUpdated);

    // Smart fallback poll: 25s when Socket.IO is live, 5s only if disconnected
    let tickCount = 0;
    const pollTimer = setInterval(() => {
      tickCount += 1;
      if (!socket.connected || tickCount % 5 === 0) {
        fetchKitchenOrders(selectedBranchId);
      }
    }, 5000);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("kot_received", handleKotReceived);
      socket.off("order_updated", handleOrderUpdated);
      clearInterval(pollTimer);
      if (selectedBranchId && selectedBranchId !== "ALL") {
        leaveBranchRoom(selectedBranchId);
      }
    };
  }, [selectedBranchId, fetchKitchenOrders]);

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Split into PREPARING vs READY
  // Preparing includes NEW (queue) and PREPARING
  const preparingOrders = useMemo(() => {
    return orders.filter(
      (o) => o.kitchenStatus === "NEW" || o.kitchenStatus === "PREPARING" || o.status === "ORDERED" || o.status === "PENDING" || o.status === "PREPARING"
    );
  }, [orders]);

  const readyOrders = useMemo(() => {
    return orders.filter((o) => o.kitchenStatus === "READY" || o.status === "READY");
  }, [orders]);

  function getOrderBadgeLabel(order: CustomerOrder) {
    if (order.orderNumber) {
      return order.orderNumber.replace("#", "");
    }
    return order._id.slice(-4).toUpperCase();
  }

  function getOrderSubtext(order: CustomerOrder) {
    if (typeof order.tableId === "object" && order.tableId?.tableNumber) {
      return `Table ${order.tableId.tableNumber}`;
    }
    if (order.roomNumber) {
      return `Room ${order.roomNumber}`;
    }
    return order.orderType || "Dine-In";
  }

  function getOrderIcon(order: CustomerOrder, size = 13) {
    if (typeof order.tableId === "object" && order.tableId?.tableNumber) {
      return <RiRestaurantLine size={size} className="shrink-0" />;
    }
    if (order.roomNumber) {
      return <MdMeetingRoom size={size} className="shrink-0" />;
    }
    return <FiShoppingBag size={size} className="shrink-0" />;
  }

  return (
    <div className="h-screen w-screen bg-slate-100 text-slate-900 flex flex-col select-none font-sans overflow-hidden">
      {/* ============================================================== */}
      {/* 1. RICH BRAND RED-TO-ORANGE GRADIENT HEADER                    */}
      {/* ============================================================== */}
      <header className="flex-none bg-gradient-to-r from-[#9b1c1c] via-[#e02424] to-[#ea580c] text-white px-5 xl:px-6 shadow-md z-30">
        <div className="h-[80px] xl:h-[86px] flex items-center justify-between gap-4">
          {/* Left: Back, White Logo, Title & Outlet Switcher */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/user-dashboard/kitchen"
              className="h-8 w-8 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white transition flex items-center justify-center shrink-0"
              title="Return to Kitchen KDS"
            >
              <FiArrowLeft size={15} />
            </Link>

            <div className="w-11 h-11 rounded-xl bg-white text-[#e02424] flex items-center justify-center shadow-sm shrink-0">
              <FaUtensils size={20} />
            </div>

            <div className="min-w-0">
              <h1 className="text-[20px] xl:text-[24px] font-bold text-white leading-tight whitespace-nowrap tracking-tight">
                ORDER STATUS DISPLAY
              </h1>
              <div className="flex items-center gap-2 mt-1">
                {/* Outlet selector */}
                <div className="relative" data-branch-dropdown>
                  <button
                    type="button"
                    onClick={() => setBranchDropdownOpen(!branchDropdownOpen)}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase text-white bg-white/15 hover:bg-white/25 px-2.5 py-0.5 rounded-lg border border-white/25 transition cursor-pointer"
                  >
                    <FiMapPin size={12} />
                    <span className="max-w-[200px] truncate">
                      {selectedBranchId === "ALL" ? "ALL OUTLETS" : branch?.branchName || "OUTLET"}
                    </span>
                    <FiChevronDown size={12} className={branchDropdownOpen ? "rotate-180 transition-transform" : "transition-transform"} />
                  </button>

                  {branchDropdownOpen && (
                    <div className="absolute left-0 top-full mt-2 w-60 bg-white border border-slate-200 rounded-xl p-1.5 shadow-xl z-50 text-slate-900">
                      <p className="text-[12px] font-semibold text-slate-500 uppercase px-2.5 py-1.5">
                        Switch Display Outlet
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBranchId("ALL");
                          setBranch(null);
                          localStorage.setItem("pos_tv_branch", "ALL");
                          setBranchDropdownOpen(false);
                          fetchKitchenOrders("ALL");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-[13px] font-semibold transition flex items-center justify-between cursor-pointer ${
                          selectedBranchId === "ALL" ? "bg-[#fdf2f2] text-[#e02424]" : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span>All Outlets</span>
                        {selectedBranchId === "ALL" && <FiCheck size={14} />}
                      </button>
                      {branches.map((b) => (
                        <button
                          key={b._id}
                          type="button"
                          onClick={() => {
                            setSelectedBranchId(b._id);
                            setBranch(b);
                            localStorage.setItem("pos_tv_branch", b._id);
                            setBranchDropdownOpen(false);
                            fetchKitchenOrders(b._id);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-[13px] font-semibold transition flex items-center justify-between cursor-pointer ${
                            selectedBranchId === b._id ? "bg-[#fdf2f2] text-[#e02424]" : "text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span className="truncate">{b.branchName}</span>
                          {selectedBranchId === b._id && <FiCheck size={14} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <span className="text-white/40">•</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                    isConnected
                      ? "bg-emerald-500/25 text-white border-emerald-200/40"
                      : "bg-slate-950/35 text-amber-100 border-white/25"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-emerald-300" : "bg-amber-300"}`} />
                  LIVE TV
                </span>
              </div>
            </div>
          </div>

          {/* Center: Large Distance-Readable Live Clock & Date (Isolated so 1s ticks never re-render the TV board) */}
          <CustomerTvClock />

          {/* Right: Small Quiet Header Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Voice Announcement Toggle */}
            <button
              onClick={() => setIsVoiceAnnounceEnabled((v) => !v)}
              className={`h-8 px-2.5 rounded-lg border text-[12px] font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                isVoiceAnnounceEnabled
                  ? "bg-white/20 border-white/30 text-white hover:bg-white/30"
                  : "bg-black/15 border-white/20 text-white/70 hover:bg-white/15"
              }`}
              title={isVoiceAnnounceEnabled ? "Voice Announce: ON" : "Voice Announce: OFF"}
            >
              <FaBullhorn size={12} />
              <span className="hidden sm:inline">{isVoiceAnnounceEnabled ? "Voice On" : "Voice Off"}</span>
            </button>

            {/* Sound Chime Toggle */}
            <button
              onClick={() => {
                initAudioContext();
                setIsSoundMuted((m) => !m);
              }}
              className={`h-8 w-8 rounded-lg border transition flex items-center justify-center cursor-pointer ${
                isSoundMuted
                  ? "bg-black/15 border-white/20 text-white/70 hover:bg-white/15"
                  : "bg-white/20 border-white/30 text-white hover:bg-white/30"
              }`}
              title={isSoundMuted ? "Unmute Sound" : "Mute Sound"}
            >
              {isSoundMuted ? <FiVolumeX size={14} /> : <FiVolume2 size={14} />}
            </button>

            {/* Manual Refresh */}
            <button
              onClick={() => fetchKitchenOrders()}
              className="h-8 w-8 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white transition flex items-center justify-center cursor-pointer"
              title="Refresh Orders"
            >
              <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>

            {/* Switch to Chef KDS View */}
            <Link
              href="/user-dashboard/kitchen/tv"
              className="hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold text-[12px] border border-white/25 transition cursor-pointer whitespace-nowrap"
            >
              <RiFireLine size={13} />
              <span>Chef KDS</span>
            </Link>

            {/* Fullscreen TV Mode */}
            <button
              onClick={toggleFullscreen}
              className="h-8 px-2.5 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white font-semibold text-[12px] transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isFullscreen ? <FiMinimize size={13} /> : <FiMaximize size={13} />}
              <span>{isFullscreen ? "EXIT" : "FULLSCREEN"}</span>
            </button>
          </div>
        </div>

        {/* Global Floating Banner for Newly Called Orders */}
        <AnimatePresence>
          {activeAnnouncement && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="mb-3 bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-base xl:text-lg flex items-center justify-between shadow-md border border-emerald-400/40"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FaBell className="text-white text-lg shrink-0" />
                <span className="truncate">📢 {activeAnnouncement}</span>
              </div>
              <span className="text-[12px] font-semibold bg-white/20 px-3 py-1 rounded-full uppercase text-white shrink-0">
                Collect at Counter
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ============================================================== */}
      {/* 2. ASYMMETRIC SPLIT: PREPARING (38%) vs READY FOR PICKUP (62%) */}
      {/* ============================================================== */}
      <main className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[38fr_62fr] overflow-hidden">
        {/* ============================================================ */}
        {/* LEFT PANEL (38%): PREPARING — SOFT BLUE PANEL                */}
        {/* ============================================================ */}
        <section className="flex flex-col min-h-0 p-4 xl:p-6 bg-gradient-to-b from-blue-50 via-[#eff6ff] to-slate-50 border-b md:border-b-0 md:border-r border-blue-200/80 overflow-hidden">
          {/* Panel Header */}
          <div className="flex-none flex items-center justify-between pb-3.5 xl:pb-4 border-b border-blue-200/70 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 xl:w-12 xl:h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <RiFireFill size={24} className="animate-tv-flame" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[20px] xl:text-[24px] font-bold uppercase text-blue-900 leading-tight">
                  PREPARING
                </h2>
                <p className="text-[12px] xl:text-[13px] font-semibold text-blue-700/80 mt-0.5 truncate">
                  Your food is being cooked with care
                </p>
              </div>
            </div>

            <span className="min-w-[48px] h-10 px-3 rounded-xl bg-blue-600 text-white font-bold text-[20px] xl:text-[22px] tabular-nums flex items-center justify-center shadow-xs shrink-0">
              {preparingOrders.length.toString().padStart(2, "0")}
            </span>
          </div>

          {/* Compact White Tiles (4 per row) */}
          <div className="flex-1 min-h-0 overflow-y-auto pt-4 scrollbar-none">
            {preparingOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10">
                <div className="w-16 h-16 rounded-2xl bg-white border border-blue-200 text-blue-500 flex items-center justify-center shadow-xs mb-3">
                  <RiRestaurantLine size={32} />
                </div>
                <p className="text-[17px] font-bold text-slate-800">
                  All Kitchen Orders Clear
                </p>
                <p className="text-[13px] font-normal text-slate-500 mt-1">
                  New orders will show up here automatically
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 xl:gap-3 items-start">
                <AnimatePresence>
                  {preparingOrders.map((order) => {
                    const token = getOrderBadgeLabel(order);
                    const subtext = getOrderSubtext(order);

                    return (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{ duration: 0.2 }}
                        key={order._id}
                        className="cv-card rounded-xl border border-blue-200/80 bg-white px-2 py-3 xl:px-2.5 xl:py-3.5 min-h-[86px] xl:min-h-[96px] flex flex-col items-center justify-center text-center shadow-xs"
                      >
                        <div className="text-[22px] xl:text-[28px] min-[1800px]:text-[32px] font-bold tabular-nums text-slate-900 leading-none">
                          {token}
                        </div>
                        <div className="mt-2 inline-flex items-center justify-center gap-1 text-[11px] xl:text-[12px] font-semibold uppercase text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full max-w-full">
                          {getOrderIcon(order, 11)}
                          <span className="truncate">{subtext}</span>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </section>

        {/* ============================================================ */}
        {/* RIGHT PANEL (62%): READY FOR PICKUP + LOCAL PHOTO SLIDESHOW  */}
        {/* ============================================================ */}
        <section className="flex flex-col min-h-0 p-4 xl:p-6 bg-white overflow-hidden">
          {/* Panel Header */}
          <div className="flex-none flex items-center justify-between pb-3.5 xl:pb-4 border-b border-slate-200 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 xl:w-12 xl:h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white flex items-center justify-center shadow-sm shrink-0">
                <FiCheckCircle size={24} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[20px] xl:text-[24px] font-bold uppercase text-emerald-800 leading-tight">
                  READY FOR PICKUP
                </h2>
                <p className="text-[12px] xl:text-[13px] font-semibold text-slate-500 mt-0.5 truncate">
                  Please collect your order at the counter
                </p>
              </div>
            </div>

            <span className="min-w-[48px] h-10 px-3 rounded-xl bg-emerald-600 text-white font-bold text-[20px] xl:text-[22px] tabular-nums flex items-center justify-center shadow-xs shrink-0">
              {readyOrders.length.toString().padStart(2, "0")}
            </span>
          </div>

          {/* Ready Content Area */}
          {readyOrders.length === 0 ? (
            /* NOTHING READY: Large photo slideshow fills Ready area with dark overlay & existing empty message */
            <div className="flex-1 min-h-0 pt-4 flex flex-col">
              <TvFoodSlideshow mode="hero">
                <div className="flex flex-col items-center justify-center text-center px-6 max-w-xl">
                  <div className="w-16 h-16 xl:w-20 xl:h-20 rounded-2xl bg-emerald-500/25 border border-emerald-300/40 backdrop-blur-xs text-emerald-300 flex items-center justify-center mb-4 shadow-lg">
                    <FiCheckCircle size={38} />
                  </div>
                  <p className="text-[26px] xl:text-[34px] font-bold text-white leading-tight drop-shadow-sm">
                    No Orders Currently Ready
                  </p>
                  <p className="text-[15px] xl:text-[18px] font-normal text-white/85 mt-2">
                    Freshly prepared orders will flash here
                  </p>
                </div>
              </TvFoodSlideshow>
            </div>
          ) : (
            /* ORDERS READY: Large green gradient tiles take priority; slideshow shrinks to slim banner */
            <div className="flex-1 min-h-0 flex flex-col pt-4 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none pb-2">
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 xl:gap-4 items-start">
                  <AnimatePresence>
                    {readyOrders.map((order) => {
                      const token = getOrderBadgeLabel(order);
                      const subtext = getOrderSubtext(order);
                      const isNewlyReady = !!newlyReadyIds[order._id];

                      return (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.92, y: 8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.92 }}
                          transition={{ duration: 0.24 }}
                          key={order._id}
                          className={`cv-card rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white px-4 py-5 xl:px-5 xl:py-7 flex flex-col items-center justify-center text-center border border-emerald-400/40 ${
                            isNewlyReady ? "animate-tv-ready-glow" : "shadow-md"
                          }`}
                        >
                          <div className="inline-flex items-center gap-1.5 text-[12px] xl:text-[13px] font-bold uppercase text-emerald-50 bg-white/15 px-3 py-0.5 rounded-full">
                            <FiCheckCircle size={14} />
                            <span>READY NOW</span>
                          </div>

                          {/* Giant 5-metre readable White Token Number */}
                          <div className="text-[48px] xl:text-[60px] min-[1800px]:text-[72px] font-bold tabular-nums text-white my-2.5 leading-none drop-shadow-xs">
                            {token}
                          </div>

                          <div className="inline-flex items-center justify-center gap-1.5 text-[13px] xl:text-[15px] font-semibold uppercase text-white bg-black/15 border border-white/20 px-3.5 py-1 rounded-full max-w-full">
                            {getOrderIcon(order, 14)}
                            <span className="truncate">{subtext}</span>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>

              {/* Slim Food Photo Slideshow Banner */}
              <div className="flex-none pt-3">
                <TvFoodSlideshow mode="banner" />
              </div>
            </div>
          )}
        </section>
      </main>

      {/* ============================================================== */}
      {/* 3. SLIM DARK FOOTER BAR WITH ICONS                             */}
      {/* ============================================================== */}
      <footer className="flex-none bg-slate-900 text-slate-200 border-t border-slate-800 px-6 min-h-[44px] py-2 text-[12px] xl:text-[13px] font-semibold flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <div className="flex items-center gap-2 text-sky-300">
          <RiFireFill size={15} className="shrink-0" />
          <span>Status updates in real-time as chefs prepare your meal</span>
        </div>
        <div className="flex items-center gap-2 text-emerald-300">
          <FiCheckCircle size={15} className="shrink-0" />
          <span>When your number appears in GREEN, kindly collect your tray at the pickup counter</span>
        </div>
      </footer>
    </div>
  );
}

// ====================================================================
// ISOLATED LIVE CLOCK (Prevents 1-second re-renders of the entire TV)
// ====================================================================
const CustomerTvClock = React.memo(function CustomerTvClock() {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const d = new Date(now);
  const timeFormatted = d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  const dateFormatted = d.toLocaleDateString([], {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="hidden md:flex flex-col items-center shrink-0">
      <div className="text-[30px] xl:text-[36px] font-bold tabular-nums text-white leading-none drop-shadow-xs">
        {timeFormatted}
      </div>
      <div className="text-[12px] font-semibold text-white/85 mt-1">
        {dateFormatted}
      </div>
    </div>
  );
});

// ====================================================================
// ISOLATED LOCAL FOOD PHOTO SLIDESHOW (public/tv-images/)
// - Soft fade every 6 seconds
// - Memoized so it never slows down or reloads order data
// - Graceful culinary icon background if folder is empty or image fails
// ====================================================================
interface TvFoodSlideshowProps {
  mode: "hero" | "banner";
  children?: React.ReactNode;
}

const TvFoodSlideshow = React.memo(function TvFoodSlideshow({
  mode,
  children,
}: TvFoodSlideshowProps) {
  const [images, setImages] = useState<string[]>([]);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);

  // Load local image list once from public/tv-images/
  useEffect(() => {
    let active = true;
    fetch("/api/tv-images", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { images: [] }))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.images)
          ? data.images.filter((src: unknown): src is string => typeof src === "string" && src.startsWith("/tv-images/"))
          : [];
        setImages(list);
      })
      .catch(() => {
        if (active) setImages([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const validImages = useMemo(
    () => images.filter((src) => !failedUrls[src]),
    [images, failedUrls]
  );

  // Soft fade timer every 6 seconds
  useEffect(() => {
    if (validImages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % validImages.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [validImages.length]);

  const safeIndex = validImages.length > 0 ? currentIndex % validImages.length : 0;
  const activeImage = validImages[safeIndex] || null;

  // Gently preload next local image
  useEffect(() => {
    if (validImages.length <= 1) return;
    const nextUrl = validImages[(safeIndex + 1) % validImages.length];
    if (nextUrl && typeof window !== "undefined") {
      const preload = new window.Image();
      preload.src = nextUrl;
    }
  }, [validImages, safeIndex]);

  const handleImageError = useCallback((src: string) => {
    setFailedUrls((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  }, []);

  const isHero = mode === "hero";

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-[#3b1212] to-[#7c2d12] ${
        isHero ? "flex-1 min-h-0 w-full" : "h-[84px] xl:h-[104px] w-full border border-slate-200 shadow-xs"
      }`}
    >
      {/* Decorative Culinary Icon Background (shown when folder is empty or underneath fade) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-12 -right-12 w-56 h-56 rounded-full bg-[#e02424]/25 blur-2xl" />
        <div className="absolute -bottom-14 -left-10 w-64 h-64 rounded-full bg-orange-500/20 blur-2xl" />
        <div className="absolute inset-0 flex items-center justify-around opacity-[0.11] text-white">
          <FaUtensils size={isHero ? 110 : 52} className="-rotate-12" />
          <RiRestaurantLine size={isHero ? 130 : 58} />
          <RiFireFill size={isHero ? 110 : 52} className="rotate-12" />
          {!isHero && <FiShoppingBag size={48} className="-rotate-6" />}
        </div>
      </div>

      {/* Local Photo Crossfade */}
      <AnimatePresence mode="sync">
        {activeImage && (
          <motion.img
            key={activeImage}
            src={activeImage}
            alt="Kitchen Showcase"
            onError={() => handleImageError(activeImage)}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.0, ease: "easeInOut" }}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
      </AnimatePresence>

      {/* Contrast Overlay */}
      <div
        className={
          isHero
            ? "absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/55 to-slate-900/45 flex flex-col items-center justify-center p-6"
            : "absolute inset-0 bg-gradient-to-r from-slate-950/35 via-transparent to-slate-950/35 flex items-end justify-center p-3"
        }
      >
        {isHero ? children : null}

        {/* Subtle Slide Indicators when multiple photos exist */}
        {validImages.length > 1 && (
          <div
            className={
              isHero
                ? "absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5"
                : "flex items-center gap-1.5"
            }
          >
            {validImages.map((src, idx) => (
              <span
                key={src}
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  idx === safeIndex ? "w-6 bg-white" : "w-1.5 bg-white/45"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
