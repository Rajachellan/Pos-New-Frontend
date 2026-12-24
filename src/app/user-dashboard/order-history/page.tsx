"use client";

import React, { useState, useEffect, useMemo, Suspense, useDeferredValue } from "react";
import { useSearchParams } from "next/navigation";
import api from "../../services/api";
import { motion, AnimatePresence } from "framer-motion";
import { FaHistory, FaMoneyBillWave, FaCreditCard, FaQrcode } from "react-icons/fa";
import {
  FiSearch,
  FiPrinter,
  FiEye,
  FiDollarSign,
  FiCheckCircle,
  FiClock,
  FiAlertCircle,
  FiX,
  FiRefreshCw,
  FiCalendar,
  FiShoppingBag,
  FiArrowRight,
  FiLayers,
  FiChevronDown,
  FiChevronUp,
  FiChevronLeft,
  FiChevronRight,
  FiLock,
  FiTrash2,
} from "react-icons/fi";
import { MdTableRestaurant } from "react-icons/md";
import { useAuth } from "@/src/app/context/AuthContext";
import { getActiveBranchReceiptInfo, generateThermalReceiptHtml } from "../../utils/receiptBranding";
import { getCached, setCached, invalidatePosCache, getSelectedBranchKey } from "../../services/posCache";

interface OrderItem {
  _id: string;
  name: string;
  price: number;
  quantity: number;
}

interface TableInfo {
  _id: string;
  tableNumber: string | number;
}

interface Order {
  _id: string;
  orderNumber?: string;
  orderType?: string;
  tableId?: TableInfo;
  items: OrderItem[];
  subtotal?: number;
  gstAmount?: number;
  totalAmount: number;
  paymentMethod?: string;
  paidAt?: string;
  status: "PENDING" | "ORDERED" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
  billPrinted?: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface MenuLookupItem {
  _id: string;
  name: string;
  category?: string;
  price?: number;
}

// Normalize common spelling variants (e.g. biryani / biriyani) so item search always matches
function normalizeFoodText(str: string): string {
  return (str || "")
    .toLowerCase()
    .trim()
    .replace(/biriyani/g, "biryani")
    .replace(/briyani/g, "biryani")
    .replace(/\s+/g, " ");
}

function formatINR(value: number | null | undefined, decimals = 2): string {
  const num = Number(value || 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function formatTableLabel(order: { orderType?: string; tableId?: TableInfo }): string {
  if (order.orderType === "TAKEAWAY") return "Takeaway";
  const raw = order.tableId?.tableNumber;
  if (raw === undefined || raw === null || String(raw).trim() === "") return "Walk-in";
  const cleaned = String(raw).trim().replace(/^#/, "").replace(/^T[\s-]*/i, "T");
  return /^T\d/i.test(cleaned) ? `Table ${cleaned.toUpperCase()}` : `Table ${cleaned}`;
}

interface Summary {
  totalOrders: number;
  completedCount?: number;
  totalRevenue: number | null;
  activeCount: number;
  cancelledCount: number;
  canViewFinances?: boolean;
  todayRevenue?: number;
  yesterdayRevenue?: number;
  thisMonthRevenue?: number;
  returnedOrders?: number;
  isTruncated?: boolean;
}

function isOrderSettled(order: Order): boolean {
  if (!order || order.status === "CANCELLED") return false;
  if (order.status === "COMPLETED") return true;
  if (order.paidAt) return true;
  const pm = (order.paymentMethod || "").trim().toUpperCase();
  return pm === "CASH" || pm === "CARD" || pm === "UPI" || pm === "CHEQUE";
}

type DatePreset =
  | "ALL"
  | "TODAY"
  | "YESTERDAY"
  | "THIS_MONTH"
  | "SPECIFIC_DATE"
  | "SPECIFIC_MONTH"
  | "CUSTOM_RANGE";

const getLocalDateString = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getLocalMonthString = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const calculateDateRange = (
  preset: DatePreset,
  customFrom: string,
  customTo: string,
  specificDate: string,
  specificMonth: string
): { startDate?: string; endDate?: string; label: string } => {
  const now = new Date();

  switch (preset) {
    case "TODAY": {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      const dateLabel = now.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        label: `Today (${dateLabel})`,
      };
    }
    case "YESTERDAY": {
      const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const start = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 0, 0, 0, 0);
      const end = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 23, 59, 59, 999);
      const dateLabel = y.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        label: `Yesterday (${dateLabel})`,
      };
    }
    case "THIS_MONTH": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      const monthLabel = now.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        label: `This Month (${monthLabel})`,
      };
    }
    case "SPECIFIC_DATE": {
      if (!specificDate) return { label: "Pick a Date" };
      const [year, month, day] = specificDate.split("-").map(Number);
      const start = new Date(year, month - 1, day, 0, 0, 0, 0);
      const end = new Date(year, month - 1, day, 23, 59, 59, 999);
      const dateLabel = start.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        label: `Date: ${dateLabel}`,
      };
    }
    case "SPECIFIC_MONTH": {
      if (!specificMonth) return { label: "Pick a Month" };
      const [year, month] = specificMonth.split("-").map(Number);
      const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
      const end = new Date(year, month, 0, 23, 59, 59, 999);
      const monthLabel = start.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        label: `Month: ${monthLabel}`,
      };
    }
    case "CUSTOM_RANGE": {
      if (!customFrom || !customTo) return { label: "Custom Date Range" };
      const [sY, sM, sD] = customFrom.split("-").map(Number);
      const start = new Date(sY, sM - 1, sD, 0, 0, 0, 0);
      const [eY, eM, eD] = customTo.split("-").map(Number);
      const end = new Date(eY, eM - 1, eD, 23, 59, 59, 999);
      const fromLabel = start.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const toLabel = end.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        label: `${fromLabel} - ${toLabel}`,
      };
    }
    case "ALL":
    default:
      return {
        label: "All Time",
      };
  }
};

function OrderHistoryContent() {
  const { canViewFinances, isAdmin, isSuperAdmin } = useAuth();
  const canDeleteOrders = isAdmin() || isSuperAdmin();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalOrders: 0,
    totalRevenue: 0,
    activeCount: 0,
    cancelledCount: 0,
    todayRevenue: 0,
    yesterdayRevenue: 0,
    thisMonthRevenue: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedStatus, setSelectedStatus] = useState<string>(tabParam ? tabParam.toUpperCase() : "ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Item & Category Sales Filter States
  const [menuCatalog, setMenuCatalog] = useState<MenuLookupItem[]>([]);
  const [selectedItemCategory, setSelectedItemCategory] = useState<string>("ALL");
  const [selectedItemName, setSelectedItemName] = useState<string>("ALL");
  const [showItemBreakdownTable, setShowItemBreakdownTable] = useState<boolean>(false);
  const [itemSortBy, setItemSortBy] = useState<"qty" | "revenue">("qty");

  // Client-side pagination for instant rendering even with 500+ orders
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Date Filtering States
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [specificDate, setSpecificDate] = useState<string>(getLocalDateString());
  const [specificMonth, setSpecificMonth] = useState<string>(getLocalMonthString());
  const [customFrom, setCustomFrom] = useState<string>(getLocalDateString());
  const [customTo, setCustomTo] = useState<string>(getLocalDateString());

  // Settlement & Cancellation Dialog States
  const [settlingOrder, setSettlingOrder] = useState<Order | null>(null);
  const [settleMethod, setSettleMethod] = useState<"CASH" | "UPI" | "CARD">("CASH");
  const [settleWithPrint, setSettleWithPrint] = useState<boolean>(true);
  const [isSettling, setIsSettling] = useState<boolean>(false);

  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState<string>("Cancelled from Order History");
  const [isCancelling, setIsCancelling] = useState<boolean>(false);

  // Admin Soft-Delete Dialog State
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Active filter range sent to server
  const [activeDateRange, setActiveDateRange] = useState<{
    startDate?: string;
    endDate?: string;
    label: string;
  }>({ label: "All Time" });

  useEffect(() => {
    if (tabParam) {
      setSelectedStatus(tabParam.toUpperCase());
    }
  }, [tabParam]);

  const fetchOrders = async (range?: { startDate?: string; endDate?: string }) => {
    const branchKey = getSelectedBranchKey();
    const targetRange = range !== undefined ? range : activeDateRange;
    const isDefaultAllTime = !targetRange?.startDate && !targetRange?.endDate;
    const hasCached = isDefaultAllTime && Boolean(getCached(`orders:history:${branchKey}`));

    try {
      if (!hasCached) setLoading(true);
      const params = new URLSearchParams();

      if (branchKey !== "ALL") {
        params.append("branchId", branchKey);
      }

      if (targetRange?.startDate) params.append("startDate", targetRange.startDate);
      if (targetRange?.endDate) params.append("endDate", targetRange.endDate);
      if (isDefaultAllTime) params.append("limit", "200");

      const queryString = params.toString() ? `?${params.toString()}` : "";
      const res = await api.get(`/orders/history${queryString}`);

      if (res.data.success) {
        setOrders(res.data.data);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
        if (isDefaultAllTime) {
          // Persist latest 150 orders in localStorage for 0ms instant hydration across reloads
          setCached(
            `orders:history:${branchKey}`,
            {
              orders: Array.isArray(res.data.data) ? res.data.data.slice(0, 150) : [],
              summary: res.data.summary || summary,
            },
            true
          );
        }
      }
    } catch (err) {
      console.error("Failed to fetch order history:", err);
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const range = calculateDateRange(preset, customFrom, customTo, specificDate, specificMonth);
    setActiveDateRange(range);
    fetchOrders(range);
  };

  const handleApplyCustomRange = () => {
    if (!customFrom || !customTo) return;
    const range = calculateDateRange("CUSTOM_RANGE", customFrom, customTo, specificDate, specificMonth);
    setActiveDateRange(range);
    fetchOrders(range);
  };

  const handleApplySpecificDate = (dateVal: string) => {
    setSpecificDate(dateVal);
    const range = calculateDateRange("SPECIFIC_DATE", customFrom, customTo, dateVal, specificMonth);
    setActiveDateRange(range);
    fetchOrders(range);
  };

  const handleApplySpecificMonth = (monthVal: string) => {
    setSpecificMonth(monthVal);
    const range = calculateDateRange("SPECIFIC_MONTH", customFrom, customTo, specificDate, monthVal);
    setActiveDateRange(range);
    fetchOrders(range);
  };

  const handleClearDateFilter = () => {
    applyPreset("ALL");
  };

  const handleConfirmSettle = async () => {
    if (!settlingOrder) return;
    try {
      setIsSettling(true);
      await api.post("/pay/order", {
        orderId: settlingOrder._id,
        tableId: settlingOrder.tableId?._id,
        paymentMethod: settleMethod,
      });

      if (settleWithPrint) {
        await handlePrintReceipt({
          ...settlingOrder,
          paymentMethod: settleMethod,
          status: "COMPLETED",
        });
      }

      setSettlingOrder(null);
      if (selectedOrder && selectedOrder._id === settlingOrder._id) {
        setSelectedOrder(null);
      }
      await fetchOrders();
    } catch (err: any) {
      console.error("Failed to settle order:", err);
      alert(err.response?.data?.message || "Failed to settle order");
    } finally {
      setIsSettling(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingOrder) return;
    const trimmedReason = cancelReason.trim();
    if (trimmedReason.length < 3) {
      alert("Please enter a valid cancellation reason (at least 3 characters).");
      return;
    }
    try {
      setIsCancelling(true);
      await api.post("/cancel/order", {
        orderId: cancellingOrder._id,
        tableId: cancellingOrder.tableId?._id,
        reason: trimmedReason,
      });

      setCancellingOrder(null);
      setCancelReason("");
      if (selectedOrder && selectedOrder._id === cancellingOrder._id) {
        setSelectedOrder(null);
      }
      await fetchOrders();
    } catch (err: any) {
      console.error("Failed to cancel order:", err);
      alert(err.response?.data?.message || "Failed to cancel order");
    } finally {
      setIsCancelling(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingOrder || !canDeleteOrders) return;
    const targetId = deletingOrder._id;
    try {
      setIsDeleting(true);
      await api.delete(`/orders/${targetId}`);

      // Instantly remove from visible UI while remaining archived in MongoDB
      setOrders((prev) => prev.filter((o) => o._id !== targetId));
      invalidatePosCache("orders:history:");
      setDeletingOrder(null);
      if (selectedOrder && selectedOrder._id === targetId) {
        setSelectedOrder(null);
      }
      await fetchOrders();
    } catch (err: any) {
      console.error("Failed to delete order:", err);
      alert(err.response?.data?.message || "Failed to delete order");
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    // Hydrate cached history & menu catalog client-side to prevent SSR hydration mismatch
    const branchKey = getSelectedBranchKey();
    const cachedHistory = getCached<{ orders: Order[]; summary: Summary }>(`orders:history:${branchKey}`);
    if (cachedHistory) {
      setOrders(cachedHistory.orders || []);
      if (cachedHistory.summary) setSummary(cachedHistory.summary);
      setLoading(false);
    }

    const cachedMenus = getCached<MenuLookupItem[]>("menus");
    if (cachedMenus && cachedMenus.length > 0) {
      setMenuCatalog(cachedMenus);
    } else {
      api
        .get("/get/menus")
        .then((res) => {
          if (Array.isArray(res.data?.data)) {
            setMenuCatalog(res.data.data);
            setCached("menus", res.data.data);
          }
        })
        .catch(() => {});
    }

    fetchOrders();

    const handleBranchChange = () => {
      fetchOrders();
    };
    window.addEventListener("pos_branch_changed", handleBranchChange);
    return () => {
      window.removeEventListener("pos_branch_changed", handleBranchChange);
    };
  }, []);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedStatus, deferredSearchQuery, selectedItemCategory, selectedItemName, pageSize]);

  // Fast O(1) dish name -> category lookup from menu catalog
  const dishCategoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of menuCatalog) {
      if (m.name && m.category) {
        const cat = m.category.trim().toUpperCase();
        map.set(m.name.trim().toLowerCase(), cat);
        map.set(normalizeFoodText(m.name), cat);
      }
    }
    return map;
  }, [menuCatalog]);

  const resolveItemCategory = (itemName: string): string => {
    const lower = (itemName || "").trim().toLowerCase();
    const norm = normalizeFoodText(itemName);
    const exact = dishCategoryMap.get(lower) || dishCategoryMap.get(norm);
    if (exact) return exact;
    if (norm.includes("biryani")) return "BIRIYANI";
    if (norm.includes("meal")) return "MEALS";
    if (norm.includes("fried rice")) return "FRIED RICES";
    if (norm.includes("noodle")) return "NOODLES";
    if (norm.includes("soup")) return "SOUPS";
    if (norm.includes("tea") || norm.includes("coffee") || norm.includes("juice") || norm.includes("shake")) return "CAFE & BEVERAGES";
    return "OTHER ITEMS";
  };

  // Single-pass status counts (recognizes pre-paid Takeaway orders as settled)
  const statusCounts = useMemo(() => {
    let completed = 0;
    let active = 0;
    let cancelled = 0;
    for (const o of orders) {
      if (o.status === "CANCELLED") cancelled++;
      else if (isOrderSettled(o)) completed++;
      else if (o.status === "PENDING" || o.status === "ORDERED" || o.status === "PREPARING" || o.status === "READY") active++;
    }
    return {
      ALL: orders.length,
      COMPLETED: completed,
      ACTIVE: active,
      CANCELLED: cancelled,
    };
  }, [orders]);

  // Orders matching selected Status tab (used as base for item-wise sales breakdown)
  const statusFilteredOrders = useMemo(() => {
    if (selectedStatus === "ALL") return orders;
    if (selectedStatus === "COMPLETED") {
      return orders.filter((o) => isOrderSettled(o));
    }
    if (selectedStatus === "ACTIVE") {
      return orders.filter((o) => !isOrderSettled(o) && ["PENDING", "ORDERED", "PREPARING", "READY"].includes(o.status));
    }
    return orders.filter((o) => o.status === selectedStatus);
  }, [orders, selectedStatus]);

  // Compute Item-Wise & Category-Wise Sales Breakdown in a single O(N) pass!
  const { itemBreakdown, soldCategories } = useMemo(() => {
    const itemMap = new Map<
      string,
      {
        name: string;
        normalizedName: string;
        category: string;
        qtySold: number;
        revenue: number;
        orderIds: Set<string>;
      }
    >();
    const catStatsMap = new Map<string, { category: string; qtySold: number; revenue: number }>();

    for (const order of statusFilteredOrders) {
      // Exclude cancelled orders from sales metrics when viewing "ALL"
      if (selectedStatus === "ALL" && order.status === "CANCELLED") continue;
      for (const it of order.items || []) {
        const rawName = (it.name || "").trim();
        if (!rawName) continue;
        const key = rawName.toLowerCase();
        const qty = Number(it.quantity) || 1;
        const rev = (Number(it.price) || 0) * qty;
        const cat = resolveItemCategory(rawName);

        const existing = itemMap.get(key);
        if (existing) {
          existing.qtySold += qty;
          existing.revenue += rev;
          existing.orderIds.add(order._id);
        } else {
          itemMap.set(key, {
            name: rawName,
            normalizedName: normalizeFoodText(rawName),
            category: cat,
            qtySold: qty,
            revenue: rev,
            orderIds: new Set([order._id]),
          });
        }

        const cStat = catStatsMap.get(cat);
        if (cStat) {
          cStat.qtySold += qty;
          cStat.revenue += rev;
        } else {
          catStatsMap.set(cat, { category: cat, qtySold: qty, revenue: rev });
        }
      }
    }

    const itemsArr = Array.from(itemMap.values()).map((entry) => ({
      name: entry.name,
      normalizedName: entry.normalizedName,
      category: entry.category,
      qtySold: entry.qtySold,
      revenue: entry.revenue,
      ordersCount: entry.orderIds.size,
    }));

    itemsArr.sort((a, b) =>
      itemSortBy === "revenue" ? b.revenue - a.revenue : b.qtySold - a.qtySold
    );

    const catsArr = Array.from(catStatsMap.values()).sort((a, b) => b.qtySold - a.qtySold);

    return { itemBreakdown: itemsArr, soldCategories: catsArr };
  }, [statusFilteredOrders, selectedStatus, dishCategoryMap, itemSortBy]);

  // Filtered items inside breakdown (respects selectedItemCategory, selectedItemName & searchQuery)
  const matchingItemBreakdown = useMemo(() => {
    const qNorm = normalizeFoodText(deferredSearchQuery);
    return itemBreakdown.filter((it) => {
      if (selectedItemCategory !== "ALL" && it.category !== selectedItemCategory) return false;
      if (selectedItemName !== "ALL" && it.name.toLowerCase() !== selectedItemName.toLowerCase()) return false;
      if (qNorm && !it.normalizedName.includes(qNorm) && !normalizeFoodText(it.category).includes(qNorm)) {
        return false;
      }
      return true;
    });
  }, [itemBreakdown, selectedItemCategory, selectedItemName, deferredSearchQuery]);

  // Helper to check if a single OrderItem matches the active item/category/search filter
  const isItemMatchingActiveFilter = (itemName: string): boolean => {
    const qNorm = normalizeFoodText(deferredSearchQuery);
    if (selectedItemCategory !== "ALL" && resolveItemCategory(itemName) !== selectedItemCategory) {
      return false;
    }
    if (selectedItemName !== "ALL" && itemName.trim().toLowerCase() !== selectedItemName.toLowerCase()) {
      return false;
    }
    if (qNorm) {
      const itemNorm = normalizeFoodText(itemName);
      const catNorm = normalizeFoodText(resolveItemCategory(itemName));
      if (!itemNorm.includes(qNorm) && !catNorm.includes(qNorm)) {
        return false;
      }
    }
    return true;
  };

  const hasExplicitItemFilter = selectedItemCategory !== "ALL" || selectedItemName !== "ALL";
  const searchMatchesItem =
    deferredSearchQuery.trim().length >= 2 &&
    !deferredSearchQuery.trim().startsWith("#") &&
    matchingItemBreakdown.length > 0;
  const hasActiveItemFilter = hasExplicitItemFilter || searchMatchesItem;

  // Summary metrics for active item/category filter
  const activeItemFilterSummary = useMemo(() => {
    let totalQty = 0;
    let totalRev = 0;
    for (const it of matchingItemBreakdown) {
      totalQty += it.qtySold;
      totalRev += it.revenue;
    }
    return {
      totalQty,
      totalRev,
      uniqueDishes: matchingItemBreakdown.length,
    };
  }, [matchingItemBreakdown]);

  // Filter orders based on status, item/category filter, & search query
  const filteredOrders = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const qNorm = normalizeFoodText(deferredSearchQuery);

    return statusFilteredOrders.filter((order) => {
      // Explicit Category / Dish dropdown filter
      if (hasExplicitItemFilter) {
        const hasMatchingItem = (order.items || []).some((it) => {
          if (selectedItemCategory !== "ALL" && resolveItemCategory(it.name) !== selectedItemCategory) {
            return false;
          }
          if (selectedItemName !== "ALL" && it.name.trim().toLowerCase() !== selectedItemName.toLowerCase()) {
            return false;
          }
          return true;
        });
        if (!hasMatchingItem) return false;
      }

      if (!q) return true;

      const tableNum = order.tableId?.tableNumber ? String(order.tableId.tableNumber) : "";
      const orderNum = order.orderNumber || "";
      return (
        order._id.toLowerCase().includes(q) ||
        orderNum.toLowerCase().includes(q) ||
        tableNum.toLowerCase().includes(q) ||
        (order.items || []).some(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            normalizeFoodText(item.name).includes(qNorm) ||
            normalizeFoodText(resolveItemCategory(item.name)).includes(qNorm)
        )
      );
    });
  }, [
    statusFilteredOrders,
    deferredSearchQuery,
    hasExplicitItemFilter,
    selectedItemCategory,
    selectedItemName,
    dishCategoryMap,
  ]);

  // Paginated slice of filteredOrders so DOM stays ultra-light
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  const clearItemFilters = () => {
    setSelectedItemCategory("ALL");
    setSelectedItemName("ALL");
    setSearchQuery("");
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Completed
          </span>
        );
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Unsettled
          </span>
        );
      case "PREPARING":
      case "ORDERED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            In Kitchen
          </span>
        );
      case "READY":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-50 text-violet-700 border border-violet-200/80 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            Ready
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            {status}
          </span>
        );
    }
  };

  const handlePrintReceipt = async (order: Order) => {
    const printWindow = window.open("", "_blank", "width=380,height=650");
    if (!printWindow) return;

    try {
      const receiptInfo = await getActiveBranchReceiptInfo();
      const rawToken = order.orderNumber?.replace(/\D/g, "") || "65";
      const tokenNumber = rawToken.length > 3 ? rawToken.slice(-3) : rawToken || "65";

      const html = generateThermalReceiptHtml({
        receiptInfo,
        orderNumber: order.orderNumber || `#${order._id.slice(-6).toUpperCase()}`,
        tokenNumber,
        orderType: (order.orderType as any) || (order.tableId ? "Dine-In" : "Takeaway"),
        tableNumber: order.tableId?.tableNumber,
        customerName: "",
        cashierName: "biller",
        dateStr: new Date(order.createdAt).toLocaleString("en-IN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        items: order.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price,
        })),
        subtotal: order.subtotal || order.totalAmount || 0,
        gstAmount: order.gstAmount || 0,
        roundOff: Math.round(((order.totalAmount || 0) - (order.subtotal || 0) - (order.gstAmount || 0)) * 100) / 100,
        grandTotal: order.totalAmount || 0,
        paymentMethod: order.paymentMethod,
      });

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
    } catch (err) {
      console.error("Failed to generate receipt", err);
    }
  };

  return (
    <div className="p-4 sm:p-6 bg-slate-50/80 min-h-screen font-sans text-slate-800 space-y-4">
      {/* Compact Header + Inline Quick Revenue Pills */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 text-[#e02424] flex items-center justify-center shrink-0">
            <FaHistory className="text-base" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Order History
              </h1>
              {activeDateRange.startDate && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  {activeDateRange.label}
                  <button
                    type="button"
                    onClick={handleClearDateFilter}
                    className="ml-0.5 hover:text-red-600 cursor-pointer"
                    title="Reset date filter"
                  >
                    <FiX size={12} />
                  </button>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate">
              Track bills, unsettled tables, receipts, and item-wise sales
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canViewFinances() && (
            <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200/80 shadow-2xs">
              <button
                type="button"
                onClick={() => applyPreset("TODAY")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                  datePreset === "TODAY"
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                }`}
                title="Filter to Today's orders"
              >
                <span className={datePreset === "TODAY" ? "text-emerald-100" : "text-slate-400"}>Today</span>
                <span className="font-bold tabular-nums">{formatINR(summary.todayRevenue)}</span>
              </button>

              <span className="h-4 w-px bg-slate-200" />

              <button
                type="button"
                onClick={() => applyPreset("YESTERDAY")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                  datePreset === "YESTERDAY"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                }`}
                title="Filter to Yesterday's orders"
              >
                <span className={datePreset === "YESTERDAY" ? "text-blue-100" : "text-slate-400"}>Yesterday</span>
                <span className="font-bold tabular-nums">{formatINR(summary.yesterdayRevenue)}</span>
              </button>

              <span className="h-4 w-px bg-slate-200" />

              <button
                type="button"
                onClick={() => applyPreset("THIS_MONTH")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                  datePreset === "THIS_MONTH"
                    ? "bg-violet-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                }`}
                title="Filter to This Month's orders"
              >
                <span className={datePreset === "THIS_MONTH" ? "text-violet-100" : "text-slate-400"}>This Month</span>
                <span className="font-bold tabular-nums">{formatINR(summary.thisMonthRevenue)}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => fetchOrders()}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition shadow-2xs cursor-pointer whitespace-nowrap"
          >
            <FiRefreshCw className={`text-xs ${loading ? "animate-spin text-[#e02424]" : "text-slate-500"}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Crisp 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {canViewFinances() && summary.totalRevenue !== null ? (
          <div className="bg-white px-4 py-3.5 rounded-xl border border-slate-200/80 shadow-2xs flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
                Sales Revenue
              </p>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums truncate">
                {formatINR(summary.totalRevenue)}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">{activeDateRange.label}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-red-50 text-[#e02424] flex items-center justify-center text-lg shrink-0">
              <FiDollarSign />
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setSelectedStatus("COMPLETED")}
            className="bg-white px-4 py-3.5 rounded-xl border border-slate-200/80 shadow-2xs flex items-center justify-between gap-2 text-left hover:border-emerald-300 transition cursor-pointer"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
                Completed
              </p>
              <h3 className="text-lg sm:text-xl font-extrabold text-emerald-600 mt-0.5 tabular-nums">
                {(summary.completedCount ?? statusCounts.COMPLETED).toLocaleString("en-IN")}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">{activeDateRange.label}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg shrink-0">
              <FiCheckCircle />
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => setSelectedStatus("ALL")}
          className={`bg-white px-4 py-3.5 rounded-xl border shadow-2xs flex items-center justify-between gap-2 text-left transition cursor-pointer ${
            selectedStatus === "ALL" ? "border-blue-300 ring-1 ring-blue-100" : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              Total Orders
            </p>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {(summary.totalOrders || 0).toLocaleString("en-IN")}
            </h3>
            <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">
              {(summary.completedCount ?? statusCounts.COMPLETED).toLocaleString("en-IN")} settled
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg shrink-0">
            <FiShoppingBag />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus("ACTIVE")}
          className={`bg-white px-4 py-3.5 rounded-xl border shadow-2xs flex items-center justify-between gap-2 text-left transition cursor-pointer ${
            selectedStatus === "ACTIVE"
              ? "border-amber-400 ring-1 ring-amber-200"
              : summary.activeCount > 0
              ? "border-amber-200 hover:border-amber-300"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              Unsettled / Active
            </p>
            <h3 className="text-lg sm:text-xl font-extrabold text-amber-600 mt-0.5 tabular-nums">
              {(summary.activeCount || 0).toLocaleString("en-IN")}
            </h3>
            <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">
              {summary.activeCount > 0 ? "Pending settlement" : "All bills settled"}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg shrink-0">
            <FiClock />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus("CANCELLED")}
          className={`bg-white px-4 py-3.5 rounded-xl border shadow-2xs flex items-center justify-between gap-2 text-left transition cursor-pointer ${
            selectedStatus === "CANCELLED"
              ? "border-rose-300 ring-1 ring-rose-100"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              Cancelled
            </p>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {(summary.cancelledCount || 0).toLocaleString("en-IN")}
            </h3>
            <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">Voided orders</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-lg shrink-0">
            <FiAlertCircle />
          </div>
        </button>
      </div>

      {/* Unified Orders & Filter Container */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Toolbar Row 1: Date Presets & Status Tabs */}
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Segmented Date Presets */}
          <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl overflow-x-auto scrollbar-none w-fit max-w-full">
            {[
              { key: "ALL", label: "All Time" },
              { key: "TODAY", label: "Today" },
              { key: "YESTERDAY", label: "Yesterday" },
              { key: "THIS_MONTH", label: "This Month" },
              { key: "SPECIFIC_DATE", label: "Date" },
              { key: "SPECIFIC_MONTH", label: "Month" },
              { key: "CUSTOM_RANGE", label: "Range" },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  if (p.key === "SPECIFIC_DATE" || p.key === "SPECIFIC_MONTH" || p.key === "CUSTOM_RANGE") {
                    setDatePreset(p.key as DatePreset);
                  } else {
                    applyPreset(p.key as DatePreset);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  datePreset === p.key
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
            {[
              { key: "ALL", label: "All", count: statusCounts.ALL },
              { key: "COMPLETED", label: "Completed", count: statusCounts.COMPLETED },
              { key: "ACTIVE", label: "Unsettled", count: statusCounts.ACTIVE },
              { key: "CANCELLED", label: "Cancelled", count: statusCounts.CANCELLED },
            ].map((tab) => {
              const isActive = selectedStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedStatus(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? "bg-[#e02424] text-white shadow-2xs"
                      : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums leading-none ${
                      isActive
                        ? "bg-white/25 text-white"
                        : "bg-white text-slate-700 border border-slate-200/70"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Date Picker Sub-bar (only when Date / Month / Range picked) */}
        {(datePreset === "SPECIFIC_DATE" || datePreset === "SPECIFIC_MONTH" || datePreset === "CUSTOM_RANGE") && (
          <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-100 flex flex-wrap items-center gap-2.5">
            <FiCalendar className="text-[#e02424] text-sm shrink-0" />
            {datePreset === "SPECIFIC_DATE" && (
              <>
                <span className="text-xs font-semibold text-slate-600">Select Date:</span>
                <input
                  type="date"
                  value={specificDate}
                  onChange={(e) => handleApplySpecificDate(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                />
                <button
                  type="button"
                  onClick={() => handleApplySpecificDate(specificDate)}
                  className="px-3 py-1 bg-[#e02424] text-white rounded-lg text-xs font-semibold hover:bg-[#c81e1e] transition cursor-pointer"
                >
                  Apply
                </button>
              </>
            )}

            {datePreset === "SPECIFIC_MONTH" && (
              <>
                <span className="text-xs font-semibold text-slate-600">Select Month:</span>
                <input
                  type="month"
                  value={specificMonth}
                  onChange={(e) => handleApplySpecificMonth(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                />
                <button
                  type="button"
                  onClick={() => handleApplySpecificMonth(specificMonth)}
                  className="px-3 py-1 bg-[#e02424] text-white rounded-lg text-xs font-semibold hover:bg-[#c81e1e] transition cursor-pointer"
                >
                  Apply
                </button>
              </>
            )}

            {datePreset === "CUSTOM_RANGE" && (
              <>
                <span className="text-xs font-semibold text-slate-600">From:</span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                />
                <FiArrowRight className="text-slate-400 text-xs" />
                <span className="text-xs font-semibold text-slate-600">To:</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                />
                <button
                  type="button"
                  onClick={handleApplyCustomRange}
                  className="px-3 py-1 bg-[#e02424] text-white rounded-lg text-xs font-semibold hover:bg-[#c81e1e] transition cursor-pointer"
                >
                  Apply Range
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleClearDateFilter}
              className="ml-auto text-xs font-semibold text-slate-500 hover:text-[#e02424] cursor-pointer"
            >
              Reset
            </button>
          </div>
        )}

        {/* Toolbar Row 2: Unified Search + Category Filter + Dish Filter + Item Sales Report */}
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/40 flex flex-col lg:flex-row lg:items-center gap-2.5">
          {/* Unified Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
            <input
              type="text"
              placeholder="Search order #, table, or dish (e.g. Biriyani, Meals)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <FiX size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Category Dropdown */}
            <select
              value={selectedItemCategory}
              onChange={(e) => {
                setSelectedItemCategory(e.target.value);
                setSelectedItemName("ALL");
              }}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] max-w-[190px] cursor-pointer"
              aria-label="Filter by category"
            >
              <option value="ALL">All Categories ({soldCategories.length})</option>
              {soldCategories.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category} ({c.qtySold} sold)
                </option>
              ))}
            </select>

            {/* Exact Dish Dropdown */}
            <select
              value={selectedItemName}
              onChange={(e) => setSelectedItemName(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] max-w-[210px] cursor-pointer"
              aria-label="Filter by dish"
            >
              <option value="ALL">All Dishes ({itemBreakdown.length})</option>
              {itemBreakdown
                .filter((it) => selectedItemCategory === "ALL" || it.category === selectedItemCategory)
                .map((it) => (
                  <option key={it.name} value={it.name}>
                    {it.name} (×{it.qtySold})
                  </option>
                ))}
            </select>

            {/* Toggle Full Item Sales Breakdown */}
            <button
              type="button"
              onClick={() => setShowItemBreakdownTable((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
                showItemBreakdownTable
                  ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <FiLayers size={13} />
              <span>Item Sales ({matchingItemBreakdown.length})</span>
              {showItemBreakdownTable ? <FiChevronUp size={13} /> : <FiChevronDown size={13} />}
            </button>

            {(hasExplicitItemFilter || searchQuery.trim() !== "") && (
              <button
                type="button"
                onClick={clearItemFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-50 text-[#e02424] border border-red-200 hover:bg-red-100 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
              >
                <FiX size={13} /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Sleek Active Item / Category Sales Summary Strip (only visible when filtering an item or category) */}
        {hasActiveItemFilter && (
          <div className="px-4 py-2.5 bg-red-50/60 border-b border-red-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-[#e02424] text-white text-[11px] font-bold">
                {selectedItemName !== "ALL"
                  ? selectedItemName
                  : selectedItemCategory !== "ALL"
                  ? selectedItemCategory
                  : `"${searchQuery.trim()}"`}
              </span>
              <span className="text-slate-700 font-medium">
                <strong className="font-extrabold text-slate-900 tabular-nums">
                  {activeItemFilterSummary.totalQty.toLocaleString("en-IN")}
                </strong>{" "}
                {activeItemFilterSummary.totalQty === 1 ? "unit" : "units"} sold
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-slate-700 font-medium">
                <strong className="font-bold text-slate-900 tabular-nums">{filteredOrders.length}</strong>{" "}
                {filteredOrders.length === 1 ? "order" : "orders"}
              </span>
              {canViewFinances() && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="text-emerald-800 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md tabular-nums">
                    Item Sales: <strong>{formatINR(activeItemFilterSummary.totalRev)}</strong>
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] text-slate-500 font-medium">
              {activeItemFilterSummary.uniqueDishes}{" "}
              {activeItemFilterSummary.uniqueDishes === 1 ? "dish" : "dishes"} ({activeDateRange.label})
            </span>
          </div>
        )}

        {/* Expandable Item-Wise Sales Report Panel */}
        {showItemBreakdownTable && (
          <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Item-Wise Sales Breakdown
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  ({matchingItemBreakdown.length} dishes — click any dish to filter orders)
                </span>
              </div>
              <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 text-[11px]">
                <button
                  type="button"
                  onClick={() => setItemSortBy("qty")}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition ${
                    itemSortBy === "qty" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Top Qty
                </button>
                {canViewFinances() && (
                  <button
                    type="button"
                    onClick={() => setItemSortBy("revenue")}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition ${
                      itemSortBy === "revenue" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Top Revenue
                  </button>
                )}
              </div>
            </div>

            {matchingItemBreakdown.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No sold items match this filter.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 whitespace-nowrap">Dish Name</th>
                      <th className="py-2 px-3 whitespace-nowrap">Category</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Qty Sold</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Orders</th>
                      {canViewFinances() && (
                        <th className="py-2 px-3 text-right whitespace-nowrap">Item Sales</th>
                      )}
                      <th className="py-2 px-3 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {matchingItemBreakdown.map((it) => {
                      const isPicked = selectedItemName.toLowerCase() === it.name.toLowerCase();
                      return (
                        <tr
                          key={it.name}
                          onClick={() => setSelectedItemName(isPicked ? "ALL" : it.name)}
                          className={`cursor-pointer transition ${
                            isPicked ? "bg-red-50/70" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="py-2 px-3 font-semibold text-slate-900">{it.name}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 uppercase whitespace-nowrap">
                              {it.category}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-[#e02424] tabular-nums whitespace-nowrap">
                            {it.qtySold}
                          </td>
                          <td className="py-2 px-3 text-right font-medium text-slate-600 tabular-nums whitespace-nowrap">
                            {it.ordersCount}
                          </td>
                          {canViewFinances() && (
                            <td className="py-2 px-3 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatINR(it.revenue)}
                            </td>
                          )}
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <span className="text-[11px] font-semibold text-[#e02424]">
                              {isPicked ? "Selected" : "Filter →"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Main Orders Table */}
        {loading ? (
          <div className="p-14 text-center text-slate-400">
            <FiRefreshCw className="animate-spin text-2xl mx-auto mb-2.5 text-[#e02424]" />
            <p className="text-sm font-medium text-slate-600">Loading order records...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-14 text-center text-slate-400">
            <FiShoppingBag className="text-3xl mx-auto mb-2.5 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">No orders found</p>
            <p className="text-xs text-slate-500 mt-1">
              {activeDateRange.startDate
                ? `No orders matching "${activeDateRange.label}". Try another date or reset filters.`
                : "Try clearing your search, category filter, or switching status tabs."}
            </p>
            {(activeDateRange.startDate || hasExplicitItemFilter || searchQuery.trim() !== "") && (
              <div className="flex items-center justify-center gap-2 mt-4">
                {activeDateRange.startDate && (
                  <button
                    type="button"
                    onClick={handleClearDateFilter}
                    className="px-3 py-1.5 bg-[#e02424] text-white rounded-lg text-xs font-semibold hover:bg-[#c81e1e] transition cursor-pointer"
                  >
                    Reset Date
                  </button>
                )}
                {(hasExplicitItemFilter || searchQuery.trim() !== "") && (
                  <button
                    type="button"
                    onClick={clearItemFilters}
                    className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition cursor-pointer"
                  >
                    Clear Search & Filters
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/90 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200/80 tracking-wider">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">Order ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date & Time</th>
                  <th className="py-3 px-4 whitespace-nowrap">Table</th>
                  <th className="py-3 px-4 whitespace-nowrap">Items</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Method</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedOrders.map((order) => {
                  const totalItemCount = (order.items || []).reduce((acc, curr) => acc + (curr.quantity || 1), 0);
                  const created = new Date(order.createdAt);
                  return (
                    <tr key={order._id} className="cv-row hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-900 text-xs">
                          {order.orderNumber || `#${order._id.slice(-6).toUpperCase()}`}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-700 text-xs">
                          {created.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {created.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 bg-slate-100/90 border border-slate-200/70 px-2.5 py-1 rounded-lg text-[11px]">
                          <MdTableRestaurant className="text-[#e02424] text-xs shrink-0" />
                          {formatTableLabel(order)}
                        </span>
                      </td>

                      <td className="py-3 px-4 min-w-[220px] max-w-[340px]">
                        <div className="flex flex-wrap items-center gap-1">
                          {(order.items || []).slice(0, 3).map((i, idx) => {
                            const highlighted = hasActiveItemFilter && isItemMatchingActiveFilter(i.name);
                            return (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] leading-snug max-w-[200px] ${
                                  highlighted
                                    ? "bg-red-50 text-[#e02424] font-semibold border border-red-200"
                                    : "bg-slate-100/80 text-slate-700 font-medium border border-slate-200/60"
                                }`}
                                title={`${i.name} ×${i.quantity}`}
                              >
                                <span className="truncate">{i.name}</span>
                                <span className={`shrink-0 font-bold ${highlighted ? "text-[#e02424]" : "text-slate-500"}`}>
                                  ×{i.quantity}
                                </span>
                              </span>
                            );
                          })}
                          {(order.items || []).length > 3 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-semibold whitespace-nowrap">
                              +{order.items.length - 3} more
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium mt-1">
                          {totalItemCount} {totalItemCount === 1 ? "item" : "items"}
                        </div>
                        {order.status === "CANCELLED" && order.notes && (
                          <div
                            className="text-[10px] text-rose-600 font-medium mt-0.5 truncate max-w-[300px]"
                            title={order.notes}
                          >
                            {order.notes}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-bold text-slate-900 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                        {formatINR(order.totalAmount)}
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {order.paymentMethod ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 uppercase tracking-wide">
                            {order.paymentMethod}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-300 font-medium">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {isOrderSettled(order) && order.status !== "COMPLETED" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Paid
                          </span>
                        ) : (
                          getStatusBadge(order.status)
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isOrderSettled(order) && ["PENDING", "ORDERED", "PREPARING", "READY"].includes(order.status) && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSettlingOrder(order);
                                  setSettleMethod("CASH");
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] transition shadow-2xs whitespace-nowrap cursor-pointer"
                                title="Settle Order & Free Table"
                              >
                                Settle
                              </button>
                              {order.billPrinted && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[10px] whitespace-nowrap"
                                  title="Bill already printed — cancelling requires a reason"
                                >
                                  <FiLock size={10} /> Billed
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setCancellingOrder(order);
                                  setCancelReason("");
                                }}
                                className="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-[11px] transition whitespace-nowrap cursor-pointer"
                                title={order.billPrinted ? "Cancel printed bill (reason required)" : "Cancel Order"}
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition cursor-pointer"
                            title="View Details"
                          >
                            <FiEye className="text-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintReceipt(order)}
                            className="p-1.5 rounded-lg bg-red-50 text-[#e02424] hover:bg-red-100 transition cursor-pointer"
                            title="Print Receipt"
                          >
                            <FiPrinter className="text-sm" />
                          </button>
                          {canDeleteOrders && (
                            <button
                              type="button"
                              onClick={() => setDeletingOrder(order)}
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-700 transition cursor-pointer"
                              title="Delete from Order History (Admin)"
                            >
                              <FiTrash2 className="text-sm" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Fast Pagination Bar */}
            {filteredOrders.length > pageSize && (
              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-600">
                  <span>
                    Showing{" "}
                    <strong className="text-slate-900 tabular-nums">
                      {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredOrders.length)}
                    </strong>{" "}
                    of <strong className="text-slate-900 tabular-nums">{filteredOrders.length}</strong> orders
                  </span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="ml-2 px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <FiChevronLeft size={13} /> Prev
                  </button>
                  <span className="px-2.5 py-1 font-semibold text-slate-600 tabular-nums">
                    Page {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    Next <FiChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Details Invoice Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-gray-100"
            >
              <button
                onClick={() => setSelectedOrder(null)}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
              >
                <FiX className="text-lg" />
              </button>

              <div className="text-center pb-4 border-b border-gray-100">
                <span className="w-10 h-10 rounded-full bg-[#fdf2f2] text-[#e02424] inline-flex items-center justify-center font-bold text-xl mb-2">
                  <FiShoppingBag />
                </span>
                <h3 className="text-lg font-bold text-gray-900">Order Invoice Details</h3>
                <p className="text-xs text-gray-500">Order ID: {selectedOrder.orderNumber || `#${selectedOrder._id}`}</p>
                {selectedOrder.status === "CANCELLED" && (
                  <div className="mt-3 bg-red-50 border border-red-200 rounded-xl p-2.5 text-center">
                    <span className="text-xs font-bold text-red-700 flex items-center justify-center gap-1.5">
                      <FiAlertCircle className="text-sm" /> Cancelled Order
                    </span>
                    <p className="text-[11px] text-red-600 mt-0.5">
                      {selectedOrder.notes || "This order was cancelled without payment collected."}
                    </p>
                  </div>
                )}
              </div>

              <div className="py-4 space-y-3">
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Table:</span>
                  <span className="font-bold text-gray-900">{formatTableLabel(selectedOrder)}</span>
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Order Time:</span>
                  <span className="font-semibold text-gray-900">{new Date(selectedOrder.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Status:</span>
                  <span>{getStatusBadge(selectedOrder.status)}</span>
                </div>
                {selectedOrder.paymentMethod && (
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>Payment Method:</span>
                    <span className="font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 uppercase">
                      {selectedOrder.paymentMethod} (PAID)
                    </span>
                  </div>
                )}

                {/* Items Breakdown */}
                <div className="mt-4 pt-3 border-t border-gray-100">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Ordered Items</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {selectedOrder.items.map((item) => (
                      <div key={item._id || item.name} className="flex justify-between text-xs items-center bg-gray-50 p-2 rounded-lg">
                        <div>
                          <p className="font-semibold text-gray-800">{item.name}</p>
                          <p className="text-[10px] text-gray-500">₹{item.price.toFixed(2)} x {item.quantity}</p>
                        </div>
                        <span className="font-bold text-gray-900">₹{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-200 flex justify-between items-center">
                  <span className="text-sm font-bold text-gray-800">Grand Total:</span>
                  <span className="text-xl font-extrabold text-[#e02424] tabular-nums">{formatINR(selectedOrder.totalAmount)}</span>
                </div>
              </div>

              {["PENDING", "ORDERED", "PREPARING", "READY"].includes(selectedOrder.status) ? (
                <div className="flex flex-col gap-2 mt-4 pt-3 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSettlingOrder(selectedOrder);
                        setSettleMethod("CASH");
                      }}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <FiCheckCircle /> Settle & Free Table
                    </button>
                    <button
                      onClick={() => {
                        setCancellingOrder(selectedOrder);
                        setCancelReason("");
                      }}
                      className="py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <FiAlertCircle /> Cancel
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handlePrintReceipt(selectedOrder)}
                      className="flex-1 py-2 bg-[#fdf2f2] text-[#e02424] hover:bg-[#fde8e8] border border-red-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2"
                    >
                      <FiPrinter /> Print Receipt
                    </button>
                    <button
                      onClick={() => setSelectedOrder(null)}
                      className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 mt-4">
                  <button
                    onClick={() => handlePrintReceipt(selectedOrder)}
                    className="flex-1 py-2.5 bg-[#e02424] text-white rounded-xl text-xs font-bold hover:bg-[#c81e1e] transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <FiPrinter /> Print Receipt
                  </button>
                  {canDeleteOrders && (
                    <button
                      type="button"
                      onClick={() => setDeletingOrder(selectedOrder)}
                      className="px-3.5 py-2.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold hover:bg-rose-100 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      title="Delete from Order History"
                    >
                      <FiTrash2 size={13} /> Delete
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Settle Order Modal */}
      <AnimatePresence>
        {settlingOrder && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-gray-100"
            >
              <button
                onClick={() => setSettlingOrder(null)}
                disabled={isSettling}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
              >
                <FiX className="text-lg" />
              </button>

              <div className="text-center pb-4 border-b border-gray-100">
                <span className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 inline-flex items-center justify-center font-bold text-2xl mb-2">
                  <FiDollarSign />
                </span>
                <h3 className="text-lg font-bold text-gray-900">Settle Order & Free Table</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Order {settlingOrder.orderNumber || `#${settlingOrder._id.slice(-6).toUpperCase()}`}
                  {settlingOrder.tableId?.tableNumber ? ` • Table #${settlingOrder.tableId.tableNumber}` : ""}
                </p>
              </div>

              <div className="py-4 space-y-4">
                {/* Bill Amount */}
                <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-600">Total Settlement Bill:</span>
                  <span className="text-2xl font-black text-gray-900 tabular-nums">
                    {formatINR(settlingOrder.totalAmount)}
                  </span>
                </div>

                {/* Payment Method Selector */}
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-2">
                    Select Payment Method:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "CASH", label: "Cash", icon: <FaMoneyBillWave className="text-emerald-600 text-base" /> },
                      { id: "UPI", label: "UPI / QR", icon: <FaQrcode className="text-blue-600 text-base" /> },
                      { id: "CARD", label: "Card", icon: <FaCreditCard className="text-purple-600 text-base" /> },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSettleMethod(m.id as any)}
                        className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition ${
                          settleMethod === m.id
                            ? "border-[#e02424] bg-red-50/50 shadow-xs"
                            : "border-gray-200 bg-white hover:bg-gray-50 text-gray-600"
                        }`}
                      >
                        <span className="mb-1">{m.icon}</span>
                        <span className="text-xs font-bold text-gray-800">{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Print Receipt Option */}
                <label className="flex items-center gap-2 cursor-pointer bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <input
                    type="checkbox"
                    checked={settleWithPrint}
                    onChange={(e) => setSettleWithPrint(e.target.checked)}
                    className="rounded text-[#e02424] focus:ring-[#e02424] h-4 w-4"
                  />
                  <span className="text-xs font-medium text-gray-700">
                    Print thermal receipt upon settlement
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setSettlingOrder(null)}
                  disabled={isSettling}
                  className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSettle}
                  disabled={isSettling}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {isSettling ? (
                    <>
                      <FiRefreshCw className="animate-spin text-sm" /> Settling...
                    </>
                  ) : (
                    <>
                      <FiCheckCircle className="text-sm" /> Confirm Payment & Settle
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cancel Order Modal */}
      <AnimatePresence>
        {cancellingOrder && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-gray-100"
            >
              <button
                onClick={() => setCancellingOrder(null)}
                disabled={isCancelling}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
              >
                <FiX className="text-lg" />
              </button>

              <div className="text-center pb-4 border-b border-gray-100">
                <span className="w-12 h-12 rounded-full bg-red-100 text-red-600 inline-flex items-center justify-center font-bold text-2xl mb-2">
                  <FiAlertCircle />
                </span>
                <h3 className="text-lg font-bold text-gray-900">Cancel Order</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Order {cancellingOrder.orderNumber || `#${cancellingOrder._id.slice(-6).toUpperCase()}`}
                  {cancellingOrder.tableId?.tableNumber ? ` • Table #${cancellingOrder.tableId.tableNumber}` : ""}
                </p>
              </div>

              <div className="py-4 space-y-3">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 font-medium">
                  {cancellingOrder.billPrinted
                    ? "⚠️ This bill was already printed. Enter a mandatory cancellation reason — it will be permanently logged in Order History and the table will be freed."
                    : "⚠️ This will cancel the order, mark the table as AVAILABLE, and permanently record it as CANCELLED in Order History."}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Quick Reasons
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Wrong bill punched",
                      "Customer cancelled order",
                      "Duplicate bill",
                      "Table shifted / merged",
                      "Customer walked out",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCancelReason(preset)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                          cancelReason === preset
                            ? "bg-red-50 text-[#e02424] border-red-300"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-800 block mb-1.5">
                    Cancellation Reason <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Enter exact reason for cancelling this bill (required)..."
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                    autoFocus
                  />
                  {cancelReason.trim().length > 0 && cancelReason.trim().length < 3 && (
                    <p className="text-[11px] text-red-600 font-semibold mt-1">
                      Please enter at least 3 characters.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCancellingOrder(null);
                    setCancelReason("");
                  }}
                  disabled={isCancelling}
                  className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition cursor-pointer"
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={isCancelling || cancelReason.trim().length < 3}
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isCancelling ? (
                    <>
                      <FiRefreshCw className="animate-spin text-sm" /> Cancelling...
                    </>
                  ) : (
                    "Confirm Cancel Bill"
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Admin Soft-Delete Order Modal */}
      <AnimatePresence>
        {deletingOrder && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-gray-100"
            >
              <button
                type="button"
                onClick={() => setDeletingOrder(null)}
                disabled={isDeleting}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <FiX className="text-lg" />
              </button>

              <div className="text-center pb-4 border-b border-gray-100">
                <span className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 inline-flex items-center justify-center font-bold text-xl mb-2">
                  <FiTrash2 />
                </span>
                <h3 className="text-lg font-bold text-gray-900">Delete Order from History?</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Order {deletingOrder.orderNumber || `#${deletingOrder._id.slice(-6).toUpperCase()}`} •{" "}
                  {formatTableLabel(deletingOrder)} • {formatINR(deletingOrder.totalAmount)}
                </p>
              </div>

              <div className="py-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 font-medium leading-relaxed">
                  This order will be removed from Order History and active reports, while staying safely archived in the database.
                </div>
              </div>

              <div className="flex items-center gap-3 mt-1">
                <button
                  type="button"
                  onClick={() => setDeletingOrder(null)}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isDeleting ? (
                    <>
                      <FiRefreshCw className="animate-spin text-sm" /> Deleting...
                    </>
                  ) : (
                    <>
                      <FiTrash2 size={13} /> Delete Order
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function OrderHistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-500 font-sans font-medium">
          Loading Order History...
        </div>
      }
    >
      <OrderHistoryContent />
    </Suspense>
  );
}
