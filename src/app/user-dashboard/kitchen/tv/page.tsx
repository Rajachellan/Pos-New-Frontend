"use client";

import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { AxiosError } from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiClock,
  FiRefreshCw,
  FiMaximize,
  FiMinimize,
  FiVolume2,
  FiVolumeX,
  FiAlertTriangle,
  FiCheckCircle,
  FiPlay,
  FiCheck,
  FiWifi,
  FiWifiOff,
  FiChevronRight,
  FiChevronDown,
  FiInfo,
  FiShoppingBag,
} from "react-icons/fi";
import Link from "next/link";
import { RiFireFill, RiFireLine, RiRestaurantLine } from "react-icons/ri";
import { MdMeetingRoom, MdRoomService } from "react-icons/md";
import { FaUtensils, FaBell, FaCheckDouble, FaBullhorn } from "react-icons/fa6";
import api from "../../../services/api";
import { getCached, setCached } from "../../../services/posCache";
import {
  getSocket,
  joinBranchRoom,
  leaveBranchRoom,
} from "../../../services/socket";
import {
  playNewOrderChime,
  initAudioContext,
} from "../../../services/sound";

export type KitchenStatus = "NEW" | "PREPARING" | "READY" | "SERVED";

export interface KitchenItem {
  _id?: string;
  menuId?: string | { _id: string; name: string };
  name: string;
  price?: number;
  quantity: number;
  isManual?: boolean;
  kitchenStatus?: KitchenStatus;
  notes?: string;
}

export interface KdsOrder {
  _id: string;
  orderNumber?: string;
  orderType?: "DINE-IN" | "TAKEAWAY" | "DELIVERY" | "ROOM SERVICE" | "ROOM-SERVICE";
  tableId?: {
    _id: string;
    tableNumber: string;
    areaName?: {
      _id?: string;
      areaName?: string;
      branchName?: {
        _id?: string;
        branchName?: string;
      };
    };
  } | string;
  roomNumber?: string;
  items: KitchenItem[];
  totalAmount?: number;
  notes?: string;
  status: string;
  kitchenStatus: KitchenStatus;
  branchId?: string;
  startedAt?: string;
  readyAt?: string;
  servedAt?: string;
  createdAt: string;
}

interface BranchInfo {
  _id: string;
  branchName: string;
  branchCode?: string;
}

export default function KitchenTvDisplayPage() {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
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
  const [needsSoundConsent, setNeedsSoundConsent] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [recentNotification, setRecentNotification] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Single global clock tick for all cards & header (updated every 1s)
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  // 1. Single Clock Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format header time & date
  const timeFormatted = useMemo(() => {
    const d = new Date(currentTime);
    return d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  }, [currentTime]);

  const dateFormatted = useMemo(() => {
    const d = new Date(currentTime);
    return d.toLocaleDateString([], {
      weekday: "long",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }, [currentTime]);

  // 2. Fetch Active Branch & User Context
  const fetchBranchContext = useCallback(async () => {
    try {
      const res = await api.get("/get/branch/role");
      const branchList: BranchInfo[] = res.data?.data || [];
      setBranches(branchList);

      const savedBranch = typeof window !== "undefined" ? localStorage.getItem("pos_selected_branch") : null;
      if (savedBranch && savedBranch !== "ALL") {
        const found = branchList.find((b) => b._id === savedBranch);
        if (found) {
          setBranch(found);
          setSelectedBranchId(found._id);
          return found._id;
        }
      }
      if (savedBranch === "ALL") {
        setBranch(null);
        setSelectedBranchId("ALL");
        return "ALL";
      }
      setSelectedBranchId("ALL");
      setBranch(null);
      return "ALL";
    } catch (err) {
      console.warn("Could not load branch context from API:", err);
    }
    return "ALL";
  }, []);

  // 3. Fetch Active Kitchen Orders
  const fetchKitchenOrders = useCallback(async (branchId?: string) => {
    try {
      setLoading(true);
      const targetBranch = branchId !== undefined ? branchId : selectedBranchId;
      const url = targetBranch && targetBranch !== "ALL"
        ? `/kitchen/orders?branchId=${targetBranch}`
        : "/kitchen/orders";
      const res = await api.get(url);
      const rawOrders: KdsOrder[] = res.data?.data || [];

      // Normalize statuses
      const normalized = rawOrders.map((o) => {
        let kStatus: KitchenStatus = "NEW";
        if (o.kitchenStatus) {
          kStatus = o.kitchenStatus;
        } else if (o.status === "PREPARING") {
          kStatus = "PREPARING";
        } else if (o.status === "READY") {
          kStatus = "READY";
        } else if (o.status === "ORDERED" || o.status === "PENDING") {
          kStatus = "NEW";
        }

        return {
          ...o,
          orderNumber: o.orderNumber || `#${o._id.slice(-4).toUpperCase()}`,
          orderType: o.orderType || "DINE-IN",
          kitchenStatus: kStatus,
        };
      });

      // Filter out any SERVED or COMPLETED
      const filtered = normalized.filter((o) => o.kitchenStatus !== "SERVED" && o.status !== "COMPLETED");
      setOrders(filtered);
      setCached(`kitchen:${targetBranch || "ALL"}`, filtered);
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      console.error("Error loading kitchen orders:", axiosError.message);
    } finally {
      setLoading(false);
    }
  }, [selectedBranchId]);

  // Initial Load: Instant cache hydration + parallel fetch (no sequential waterfall)
  useEffect(() => {
    let isMounted = true;
    const savedBranch =
      typeof window !== "undefined" ? localStorage.getItem("pos_selected_branch") || "ALL" : "ALL";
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

    const cachedOrders = getCached<KdsOrder[]>(`kitchen:${initialBranch}`);
    if (cachedOrders && cachedOrders.length > 0) {
      setOrders(cachedOrders);
      setLoading(false);
    }

    // Run both fetches concurrently instead of sequentially waiting for branches first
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

  // 4. Socket.IO Real-time Lifecycle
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

    // KOT Received event
    const handleKotReceived = (data: {
      orderId: string;
      branchId?: string;
      orderNumber?: string;
      orderType?: "DINE-IN" | "TAKEAWAY" | "DELIVERY" | "ROOM SERVICE" | "ROOM-SERVICE";
      tableNumber?: string;
      roomNumber?: string;
      items: KitchenItem[];
      notes?: string;
      status?: string;
      kitchenStatus?: KitchenStatus;
      createdAt?: string;
    }) => {
      console.log("[KDS Socket] KOT received:", data);

      // Play chime
      if (!isSoundMuted) {
        playNewOrderChime();
      }

      // Visual notification
      const label = data.orderType === "TAKEAWAY"
        ? "TAKEAWAY"
        : data.roomNumber
        ? `ROOM ${data.roomNumber}`
        : data.tableNumber && data.tableNumber !== "NA"
        ? `TABLE T${data.tableNumber}`
        : data.orderType || "NEW ORDER";
      setRecentNotification(`🔔 NEW KOT: ${data.orderNumber || "Order"} (${label})`);
      setTimeout(() => setRecentNotification(null), 6000);

      // Re-fetch orders immediately to ensure synchronized data
      fetchKitchenOrders(selectedBranchId);
    };

    // Order Updated event
    const handleOrderUpdated = (data: {
      orderId: string;
      branchId?: string;
      orderNumber?: string;
      orderType?: string;
      status: string;
      kitchenStatus?: KitchenStatus;
      startedAt?: string;
      readyAt?: string;
      servedAt?: string;
    }) => {
      console.log("[KDS Socket] Order updated:", data);

      if (data.status === "CANCELLED") {
        setRecentNotification(`⚠ Order #${(data.orderNumber || data.orderId || "").slice(-4).toUpperCase()} cancelled`);
        setTimeout(() => setRecentNotification(null), 5000);
      }

      // Refresh live orders across all three columns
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
  }, [selectedBranchId, fetchKitchenOrders, isSoundMuted]);

  // Audio Context Autoplay Consent Watcher
  useEffect(() => {
    const handleFirstUserInteraction = () => {
      const ctx = initAudioContext();
      if (ctx && ctx.state === "running") {
        setNeedsSoundConsent(false);
      }
    };

    window.addEventListener("click", handleFirstUserInteraction, { once: true });
    window.addEventListener("keydown", handleFirstUserInteraction, { once: true });

    return () => {
      window.removeEventListener("click", handleFirstUserInteraction);
      window.removeEventListener("keydown", handleFirstUserInteraction);
    };
  }, []);

  // Fullscreen Handler
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.warn("Fullscreen request error:", err);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch((err) => {
        console.warn("Exit fullscreen error:", err);
      });
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Status Action Transitions
  const handleAdvanceStatus = async (order: KdsOrder, targetStatus: KitchenStatus) => {
    try {
      setActionInProgress(order._id);
      initAudioContext(); // Ensure sound context is active

      await api.patch(`/kitchen/orders/${order._id}/status`, {
        status: targetStatus,
      });

      // Optimistic update
      setOrders((prev) => {
        if (targetStatus === "SERVED") {
          return prev.filter((o) => o._id !== order._id);
        }
        return prev.map((o) => {
          if (o._id === order._id) {
            return {
              ...o,
              status: targetStatus,
              kitchenStatus: targetStatus,
              startedAt: targetStatus === "PREPARING" ? new Date().toISOString() : o.startedAt,
              readyAt: targetStatus === "READY" ? new Date().toISOString() : o.readyAt,
            };
          }
          return o;
        });
      });
    } catch (err) {
      const axiosError = err as AxiosError<{ message?: string }>;
      alert(axiosError.response?.data?.message || "Failed to update order status");
    } finally {
      setActionInProgress(null);
    }
  };

  // Group orders into 3 KDS Columns
  const newOrders = useMemo(
    () => orders.filter((o) => o.kitchenStatus === "NEW"),
    [orders]
  );
  const prepOrders = useMemo(
    () => orders.filter((o) => o.kitchenStatus === "PREPARING"),
    [orders]
  );
  const readyOrders = useMemo(
    () => orders.filter((o) => o.kitchenStatus === "READY"),
    [orders]
  );

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-100 text-slate-900 font-sans select-none">
      {/* ============================================================== */}
      {/* 1. SLIM BRAND RED-TO-ORANGE GRADIENT HEADER (64px)             */}
      {/* ============================================================== */}
      <header className="flex-none bg-gradient-to-r from-[#9b1c1c] via-[#e02424] to-[#ea580c] text-white px-5 xl:px-6 shadow-md z-30">
        <div className="h-[64px] flex items-center justify-between gap-4">
          {/* Left: White Logo, Title & Outlet Switcher */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white text-[#e02424] flex items-center justify-center shadow-sm shrink-0">
              <FaUtensils size={16} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[18px] font-bold text-white leading-tight whitespace-nowrap tracking-tight">
                KITCHEN DISPLAY
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="relative" data-branch-dropdown>
                  <button
                    type="button"
                    onClick={() => setBranchDropdownOpen(!branchDropdownOpen)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase text-white bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-md border border-white/25 transition cursor-pointer"
                  >
                    <span className="max-w-[180px] truncate">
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
                          localStorage.setItem("pos_selected_branch", "ALL");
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
                            localStorage.setItem("pos_selected_branch", b._id);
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

                {/* Socket Status Indicator */}
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                    isConnected
                      ? "bg-emerald-500/25 text-white border-emerald-200/40"
                      : "bg-slate-950/35 text-amber-100 border-white/25"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isConnected ? "bg-emerald-300" : "bg-amber-300"
                    }`}
                  />
                  {isConnected ? "LIVE" : "RECONNECTING"}
                </span>
              </div>
            </div>
          </div>

          {/* Center: Crisp White Live Clock & Date */}
          <div className="flex flex-col items-center shrink-0">
            <div className="text-[22px] xl:text-[26px] font-bold tabular-nums text-white leading-none">
              {timeFormatted}
            </div>
            <div className="text-[11px] font-semibold text-white/85 mt-1">
              {dateFormatted}
            </div>
          </div>

          {/* Right: Compact Status Counts & Small Header Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Quick Metrics Pills */}
            <div className="hidden xl:flex items-center gap-1.5 mr-1">
              <span className="h-8 px-2.5 rounded-lg inline-flex items-center text-[12px] font-bold uppercase bg-amber-400/25 text-white border border-amber-200/40 tabular-nums">
                NEW: {newOrders.length.toString().padStart(2, "0")}
              </span>
              <span className="h-8 px-2.5 rounded-lg inline-flex items-center text-[12px] font-bold uppercase bg-sky-400/25 text-white border border-sky-200/40 tabular-nums">
                PREP: {prepOrders.length.toString().padStart(2, "0")}
              </span>
              <span className="h-8 px-2.5 rounded-lg inline-flex items-center text-[12px] font-bold uppercase bg-emerald-400/25 text-white border border-emerald-200/40 tabular-nums">
                READY: {readyOrders.length.toString().padStart(2, "0")}
              </span>
            </div>

            {/* Sound Toggle Button */}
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
              {isSoundMuted ? <FiVolumeX size={15} /> : <FiVolume2 size={15} />}
            </button>

            {/* Manual Sync / Refresh Button */}
            <button
              onClick={() => fetchKitchenOrders()}
              className="h-8 w-8 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white transition flex items-center justify-center cursor-pointer"
              title="Refresh Orders"
            >
              <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>

            {/* Customer Display Link */}
            <Link
              href="/user-dashboard/kitchen/customer-tv"
              className="h-8 px-2.5 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white font-semibold text-[12px] transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Open Customer Order Status Display"
            >
              <FaBullhorn size={12} />
              <span>CUSTOMER TV 📢</span>
            </Link>

            {/* Fullscreen Button */}
            <button
              onClick={toggleFullscreen}
              className="h-8 px-2.5 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white font-semibold text-[12px] transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isFullscreen ? <FiMinimize size={13} /> : <FiMaximize size={13} />}
              <span>{isFullscreen ? "EXIT TV" : "FULLSCREEN"}</span>
            </button>
          </div>
        </div>

        {/* Global Toast Banner for KOT Arrival */}
        <AnimatePresence>
          {recentNotification && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-2.5 bg-slate-900/90 text-white px-4 py-2 rounded-xl font-semibold text-[14px] flex items-center justify-between border border-white/15"
            >
              <div className="flex items-center gap-2">
                <FaBell size={14} className="text-amber-300" />
                <span>{recentNotification}</span>
              </div>
              <button
                onClick={() => setRecentNotification(null)}
                className="text-[12px] font-semibold uppercase bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-lg cursor-pointer"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ============================================================== */}
      {/* 2. THREE-COLUMN KDS BOARD (Speed & Clarity, No Photos)         */}
      {/* ============================================================== */}
      <main className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-4 p-4 overflow-hidden">
        {/* ---------------- COLUMN 1: NEW ORDERS ---------------- */}
        <KdsColumn
          title="NEW ORDERS"
          count={newOrders.length}
          headerBg="bg-amber-500"
          cardTopBorder="border-t-amber-500"
          qtySquareClass="bg-amber-100 text-amber-900 border-amber-200"
          emptyIconBg="bg-amber-100/80 text-amber-600 border-amber-200"
          columnIcon={<FaBell size={18} />}
          emptyIcon={<FaBell size={32} />}
          orders={newOrders}
          currentTime={currentTime}
          emptyText="No new orders in queue"
          actionInProgress={actionInProgress}
          onAction={(order) => handleAdvanceStatus(order, "PREPARING")}
          actionLabel="START PREPARING"
          actionColor="bg-amber-500 hover:bg-amber-600 text-white"
          columnType="NEW"
        />

        {/* ---------------- COLUMN 2: PREPARING ---------------- */}
        <KdsColumn
          title="PREPARING"
          count={prepOrders.length}
          headerBg="bg-blue-600"
          cardTopBorder="border-t-blue-600"
          qtySquareClass="bg-blue-100 text-blue-900 border-blue-200"
          emptyIconBg="bg-blue-100/80 text-blue-600 border-blue-200"
          columnIcon={<RiFireFill size={20} />}
          emptyIcon={<RiFireFill size={34} />}
          orders={prepOrders}
          currentTime={currentTime}
          emptyText="No orders currently preparing"
          actionInProgress={actionInProgress}
          onAction={(order) => handleAdvanceStatus(order, "READY")}
          actionLabel="MARK READY"
          actionColor="bg-blue-600 hover:bg-blue-700 text-white"
          columnType="PREPARING"
        />

        {/* ---------------- COLUMN 3: READY ---------------- */}
        <KdsColumn
          title="READY FOR PICKUP"
          count={readyOrders.length}
          headerBg="bg-emerald-600"
          cardTopBorder="border-t-emerald-600"
          qtySquareClass="bg-emerald-100 text-emerald-900 border-emerald-200"
          emptyIconBg="bg-emerald-100/80 text-emerald-600 border-emerald-200"
          columnIcon={<FiCheckCircle size={20} />}
          emptyIcon={<FiCheckCircle size={34} />}
          orders={readyOrders}
          currentTime={currentTime}
          emptyText="No orders ready"
          actionInProgress={actionInProgress}
          onAction={(order) => handleAdvanceStatus(order, "SERVED")}
          actionLabel="SERVED / DONE"
          actionColor="bg-emerald-600 hover:bg-emerald-700 text-white"
          columnType="READY"
        />
      </main>
    </div>
  );
}

// ====================================================================
// COLUMN CONTAINER COMPONENT
// ====================================================================
interface KdsColumnProps {
  title: string;
  count: number;
  headerBg: string;
  cardTopBorder: string;
  qtySquareClass: string;
  emptyIconBg: string;
  columnIcon: React.ReactNode;
  emptyIcon: React.ReactNode;
  orders: KdsOrder[];
  currentTime: number;
  emptyText: string;
  actionInProgress: string | null;
  onAction: (order: KdsOrder) => void;
  actionLabel: string;
  actionColor: string;
  columnType: KitchenStatus;
}

function KdsColumn({
  title,
  count,
  headerBg,
  cardTopBorder,
  qtySquareClass,
  emptyIconBg,
  columnIcon,
  emptyIcon,
  orders,
  currentTime,
  emptyText,
  actionInProgress,
  onAction,
  actionLabel,
  actionColor,
  columnType,
}: KdsColumnProps) {
  return (
    <section className="flex flex-col h-full min-h-0 bg-slate-200/55 rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      {/* Solid Colored Column Header with Icon & Large Count */}
      <div className={`flex-none h-[56px] px-4 ${headerBg} text-white flex items-center justify-between gap-2 shadow-xs`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
            {columnIcon}
          </div>
          <h2 className="text-[16px] xl:text-[17px] font-bold uppercase tracking-tight truncate">
            {title}
          </h2>
        </div>
        <span className="min-w-[44px] h-9 px-2.5 rounded-xl bg-white/20 border border-white/25 flex items-center justify-center font-bold text-[20px] xl:text-[22px] tabular-nums shrink-0">
          {count.toString().padStart(2, "0")}
        </span>
      </div>

      {/* Scrollable Cards Container (2 per row at 1920px, 1 on smaller screens) */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none p-3">
        {orders.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center mb-3 shadow-xs ${emptyIconBg}`}>
              {emptyIcon}
            </div>
            <p className="font-semibold text-[15px] text-slate-600">
              {emptyText}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[1900px]:grid-cols-2 gap-3 items-start">
            {orders.map((order) => (
              <KdsOrderCard
                key={order._id}
                order={order}
                currentTime={currentTime}
                columnType={columnType}
                cardTopBorder={cardTopBorder}
                qtySquareClass={qtySquareClass}
                actionInProgress={actionInProgress === order._id}
                onAction={() => onAction(order)}
                actionLabel={actionLabel}
                actionColor={actionColor}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// ====================================================================
// PREMIUM CHEF ORDER CARD (Fast Scanning, Clear Hierarchy)
// ====================================================================
interface KdsOrderCardProps {
  order: KdsOrder;
  currentTime: number;
  columnType: KitchenStatus;
  cardTopBorder: string;
  qtySquareClass: string;
  actionInProgress: boolean;
  onAction: () => void;
  actionLabel: string;
  actionColor: string;
}

function KdsOrderCard({
  order,
  currentTime,
  columnType,
  cardTopBorder,
  qtySquareClass,
  actionInProgress,
  onAction,
  actionLabel,
  actionColor,
}: KdsOrderCardProps) {
  // Elapsed time calculation
  const referenceTime = useMemo(() => {
    if (columnType === "PREPARING" && order.startedAt) {
      return new Date(order.startedAt).getTime();
    }
    if (columnType === "READY" && order.readyAt) {
      return new Date(order.readyAt).getTime();
    }
    return new Date(order.createdAt).getTime();
  }, [columnType, order.startedAt, order.readyAt, order.createdAt]);

  const elapsedSeconds = Math.max(0, Math.floor((currentTime - referenceTime) / 1000));
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const remainderSeconds = elapsedSeconds % 60;

  const timerString = `${elapsedMinutes.toString().padStart(2, "0")}:${remainderSeconds
    .toString()
    .padStart(2, "0")}`;

  // Delay Severity:
  // 0-10m: Normal
  // 10-15m: Warning
  // 15m+: Delayed
  const isDelayed = elapsedMinutes >= 15;
  const isWarning = elapsedMinutes >= 10 && !isDelayed;

  // Resolve Location Label & Icon Kind
  const locationInfo = useMemo(() => {
    if (order.orderType === "TAKEAWAY") {
      return { label: "TAKEAWAY", kind: "bag" as const };
    }
    if (order.orderType === "DELIVERY") {
      return { label: "DELIVERY", kind: "bag" as const };
    }
    if (order.roomNumber) {
      return { label: `ROOM ${order.roomNumber}`, kind: "room" as const };
    }
    if (order.orderType === "ROOM SERVICE" || order.orderType === "ROOM-SERVICE") {
      return { label: `ROOM ${order.roomNumber || "SRV"}`, kind: "room" as const };
    }
    if (order.tableId) {
      if (typeof order.tableId === "object" && order.tableId.tableNumber && order.tableId.tableNumber !== "NA") {
        return { label: `TABLE T${order.tableId.tableNumber}`, kind: "table" as const };
      }
      if (typeof order.tableId === "string") {
        return { label: `TABLE ${order.tableId.slice(-4).toUpperCase()}`, kind: "table" as const };
      }
    }
    return { label: "TABLE DINE-IN", kind: "table" as const };
  }, [order.roomNumber, order.orderType, order.tableId]);

  const orderTypeText = (order.orderType || "DINE-IN").trim();
  const hasDistinctOrderType =
    locationInfo.label.trim().toUpperCase() !== orderTypeText.toUpperCase();
  const timerLabel =
    columnType === "PREPARING"
      ? "PREP TIME"
      : columnType === "READY"
      ? "READY TIME"
      : "WAITING";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.16 }}
      className={`cv-card rounded-xl bg-white border border-t-[4px] ${cardTopBorder} ${
        isDelayed ? "border-red-200" : "border-slate-200"
      } p-4 flex flex-col shadow-xs`}
    >
      {/* Header: Large Token + Order Type (Left) | Timer Pill + Delayed Pill (Right) */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[24px] font-bold text-slate-900 leading-tight tabular-nums">
            {order.orderNumber || `#${order._id.slice(-4).toUpperCase()}`}
          </div>
          <div className="flex items-center gap-1.5 mt-1 min-w-0 text-[12px] font-semibold uppercase text-slate-600">
            {locationInfo.kind === "bag" ? (
              <FiShoppingBag size={13} className="text-slate-500 shrink-0" />
            ) : locationInfo.kind === "room" ? (
              <MdMeetingRoom size={14} className="text-slate-500 shrink-0" />
            ) : (
              <RiRestaurantLine size={13} className="text-slate-500 shrink-0" />
            )}
            <span className="truncate">{locationInfo.label}</span>
            {hasDistinctOrderType && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500 shrink-0">{orderTypeText}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {/* Timer in a Small Rounded Pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[13px] font-bold tabular-nums leading-none ${
              isDelayed
                ? "bg-red-50 text-[#e02424] border-red-200"
                : isWarning
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-slate-100 text-slate-700 border-slate-200"
            }`}
            title={timerLabel}
          >
            <FiClock size={12} className="shrink-0" />
            <span>{timerString}</span>
          </div>

          {/* Delayed / Warning Pill */}
          {isDelayed ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e02424] text-white text-[11px] font-bold uppercase leading-none">
              <FiAlertTriangle size={11} className="shrink-0" />
              <span>DELAYED</span>
            </span>
          ) : isWarning ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold uppercase leading-none">
              <FiAlertTriangle size={11} className="shrink-0" />
              <span>WARNING</span>
            </span>
          ) : (
            <span className="text-[11px] font-semibold uppercase text-slate-400 leading-none">
              {timerLabel}
            </span>
          )}
        </div>
      </div>

      {/* Divider 1 */}
      <div className="border-t border-slate-200/80 my-3" />

      {/* Items List (Quantities in Colored Squares + Full Dish Names) */}
      <div className="space-y-2">
        {order.items.map((item, idx) => (
          <div key={idx} className="flex items-start gap-2.5 text-[16px] leading-snug">
            <span
              className={`min-w-[32px] h-[28px] px-1.5 rounded-lg border font-bold text-[14px] tabular-nums inline-flex items-center justify-center shrink-0 ${qtySquareClass}`}
            >
              {item.quantity}x
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <span className="font-semibold text-slate-900 whitespace-normal break-words">
                {item.name}
              </span>
              {item.isManual && (
                <span className="ml-2 inline-block text-[11px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  MANUAL
                </span>
              )}
              {item.notes && (
                <p className="text-[12px] font-normal text-slate-500 mt-0.5 whitespace-normal break-words">
                  Note: {item.notes}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Order-level Notes / Special Instructions */}
      {order.notes && (
        <div className="mt-2.5 text-[12px] font-semibold text-amber-900 bg-amber-50 border border-amber-200/80 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5">
          <FiAlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={13} />
          <span className="whitespace-normal break-words">Note: {order.notes}</span>
        </div>
      )}

      {/* Divider 2 + Full-width 44px Action Button */}
      <div className="border-t border-slate-200/80 mt-3 pt-3">
        <button
          onClick={onAction}
          disabled={actionInProgress}
          className={`w-full h-[44px] px-4 rounded-xl font-bold text-[14px] uppercase transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer shadow-xs ${actionColor} ${
            actionInProgress ? "opacity-50 cursor-not-allowed" : ""
          }`}
        >
          {actionInProgress ? (
            <FiRefreshCw className="animate-spin" size={16} />
          ) : columnType === "NEW" ? (
            <FiPlay size={15} />
          ) : columnType === "PREPARING" ? (
            <FiCheckCircle size={16} />
          ) : (
            <FaCheckDouble size={15} />
          )}
          <span>{actionInProgress ? "PROCESSING..." : actionLabel}</span>
        </button>
      </div>
    </motion.div>
  );
}
