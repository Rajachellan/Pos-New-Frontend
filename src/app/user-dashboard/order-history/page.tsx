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
  FiFilter,
  FiArrowRight,
  FiTrendingUp,
  FiTag,
  FiLayers,
  FiChevronDown,
  FiChevronUp,
  FiChevronLeft,
  FiChevronRight,
  FiLock,
} from "react-icons/fi";
import { MdTableRestaurant, MdDateRange } from "react-icons/md";
import { useAuth } from "@/src/app/context/AuthContext";
import { getActiveBranchReceiptInfo, generateThermalReceiptHtml } from "../../utils/receiptBranding";
import { getCached, setCached, getSelectedBranchKey } from "../../services/posCache";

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

interface Summary {
  totalOrders: number;
  totalRevenue: number | null;
  activeCount: number;
  cancelledCount: number;
  canViewFinances?: boolean;
  todayRevenue?: number;
  yesterdayRevenue?: number;
  thisMonthRevenue?: number;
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
  const { canViewFinances } = useAuth();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const initialBranchKey = getSelectedBranchKey();
  const initialCachedHistory = getCached<{ orders: Order[]; summary: Summary }>(`orders:history:${initialBranchKey}`);

  const [orders, setOrders] = useState<Order[]>(() => initialCachedHistory?.orders || []);
  const [summary, setSummary] = useState<Summary>(() => initialCachedHistory?.summary || {
    totalOrders: 0,
    totalRevenue: 0,
    activeCount: 0,
    cancelledCount: 0,
    todayRevenue: 0,
    yesterdayRevenue: 0,
    thisMonthRevenue: 0,
  });
  const [loading, setLoading] = useState(() => !initialCachedHistory);
  const [selectedStatus, setSelectedStatus] = useState<string>(tabParam ? tabParam.toUpperCase() : "ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Item & Category Sales Filter States
  const [menuCatalog, setMenuCatalog] = useState<MenuLookupItem[]>(() => getCached<MenuLookupItem[]>("menus") || []);
  const [selectedItemCategory, setSelectedItemCategory] = useState<string>("ALL");
  const [selectedItemName, setSelectedItemName] = useState<string>("ALL");
  const [itemFilterQuery, setItemFilterQuery] = useState<string>("");
  const deferredItemFilterQuery = useDeferredValue(itemFilterQuery);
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
    try {
      setIsCancelling(true);
      await api.post("/cancel/order", {
        orderId: cancellingOrder._id,
        tableId: cancellingOrder.tableId?._id,
        reason: cancelReason || "Cancelled from Order History",
      });

      setCancellingOrder(null);
      setCancelReason("Cancelled from Order History");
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

  useEffect(() => {
    fetchOrders();
    // Ensure menu catalog is loaded so we can map sold items to categories (e.g. BIRIYANI, MEALS, etc.)
    if (menuCatalog.length === 0) {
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
  }, [selectedStatus, deferredSearchQuery, selectedItemCategory, selectedItemName, deferredItemFilterQuery, pageSize]);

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

  // Single-pass status counts
  const statusCounts = useMemo(() => {
    let completed = 0;
    let active = 0;
    let cancelled = 0;
    for (const o of orders) {
      if (o.status === "COMPLETED") completed++;
      else if (o.status === "CANCELLED") cancelled++;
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
    if (selectedStatus === "ACTIVE") {
      return orders.filter((o) => ["PENDING", "ORDERED", "PREPARING", "READY"].includes(o.status));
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

  // Filtered items inside breakdown (respects selectedItemCategory + itemFilterQuery)
  const matchingItemBreakdown = useMemo(() => {
    const qNorm = normalizeFoodText(deferredItemFilterQuery);
    return itemBreakdown.filter((it) => {
      if (selectedItemCategory !== "ALL" && it.category !== selectedItemCategory) return false;
      if (selectedItemName !== "ALL" && it.name.toLowerCase() !== selectedItemName.toLowerCase()) return false;
      if (qNorm && !it.normalizedName.includes(qNorm) && !normalizeFoodText(it.category).includes(qNorm)) {
        return false;
      }
      return true;
    });
  }, [itemBreakdown, selectedItemCategory, selectedItemName, deferredItemFilterQuery]);

  // Helper to check if a single OrderItem matches the active item/category filter
  const isItemMatchingActiveFilter = (itemName: string): boolean => {
    const qNorm = normalizeFoodText(deferredItemFilterQuery);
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

  const hasActiveItemFilter =
    selectedItemCategory !== "ALL" ||
    selectedItemName !== "ALL" ||
    deferredItemFilterQuery.trim() !== "";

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
      // Item / Category filter
      if (hasActiveItemFilter) {
        const hasMatchingItem = (order.items || []).some((it) => isItemMatchingActiveFilter(it.name));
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
            normalizeFoodText(item.name).includes(qNorm)
        )
      );
    });
  }, [
    statusFilteredOrders,
    deferredSearchQuery,
    hasActiveItemFilter,
    selectedItemCategory,
    selectedItemName,
    deferredItemFilterQuery,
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
    setItemFilterQuery("");
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <FiCheckCircle className="text-xs" /> Completed
          </span>
        );
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
            <FiClock className="text-xs" /> Unsettled / Pending
          </span>
        );
      case "PREPARING":
      case "ORDERED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <FiClock className="text-xs animate-spin" style={{ animationDuration: "3s" }} /> In Kitchen
          </span>
        );
      case "READY":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <FiCheckCircle className="text-xs" /> Served / Ready
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
            <FiAlertCircle className="text-xs" /> Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <FiClock className="text-xs" /> {status}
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
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <FaHistory className="text-[#e02424]" /> Order History & Transactions
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            View detailed receipts, past orders, and sales performance across tables.
          </p>
        </div>

        <button
          onClick={() => fetchOrders()}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-100 transition shadow-xs w-fit"
        >
          <FiRefreshCw className={loading ? "animate-spin" : ""} /> Refresh Feed
        </button>
      </div>

      {/* Quick Period Revenue Highlights (Today, Yesterday, This Month) */}
      {canViewFinances() && (
        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-xs mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-700">
            <FiTrendingUp className="text-[#e02424] text-base" />
            <span>Quick Revenue Glance:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Today Pill */}
            <button
              onClick={() => applyPreset("TODAY")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                datePreset === "TODAY"
                  ? "bg-emerald-500 text-white border-emerald-600 shadow-xs"
                  : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
              }`}
              title="Click to view Today's orders"
            >
              <span>Today:</span>
              <span className="font-extrabold">₹{(summary.todayRevenue || 0).toFixed(2)}</span>
            </button>

            {/* Yesterday Pill */}
            <button
              onClick={() => applyPreset("YESTERDAY")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                datePreset === "YESTERDAY"
                  ? "bg-blue-600 text-white border-blue-700 shadow-xs"
                  : "bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100"
              }`}
              title="Click to view Yesterday's orders"
            >
              <span>Yesterday:</span>
              <span className="font-extrabold">₹{(summary.yesterdayRevenue || 0).toFixed(2)}</span>
            </button>

            {/* This Month Pill */}
            <button
              onClick={() => applyPreset("THIS_MONTH")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                datePreset === "THIS_MONTH"
                  ? "bg-purple-600 text-white border-purple-700 shadow-xs"
                  : "bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100"
              }`}
              title="Click to view This Month's orders"
            >
              <span>This Month:</span>
              <span className="font-extrabold">₹{(summary.thisMonthRevenue || 0).toFixed(2)}</span>
            </button>
          </div>
        </div>
      )}

      {/* Date Filter & Range Selector Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs mb-6 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Preset Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mr-1 flex items-center gap-1">
              <FiCalendar className="text-[#e02424]" /> Date:
            </span>

            {[
              { key: "ALL", label: "All Time" },
              { key: "TODAY", label: "Today" },
              { key: "YESTERDAY", label: "Yesterday" },
              { key: "THIS_MONTH", label: "This Month" },
              { key: "SPECIFIC_DATE", label: "Particular Date" },
              { key: "SPECIFIC_MONTH", label: "Particular Month" },
              { key: "CUSTOM_RANGE", label: "Date Range (From - To)" },
            ].map((p) => (
              <button
                key={p.key}
                onClick={() => {
                  if (p.key === "SPECIFIC_DATE" || p.key === "SPECIFIC_MONTH" || p.key === "CUSTOM_RANGE") {
                    setDatePreset(p.key as DatePreset);
                  } else {
                    applyPreset(p.key as DatePreset);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  datePreset === p.key
                    ? "bg-[#e02424] text-white shadow-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Active Range Indicator & Clear Button */}
          {activeDateRange.startDate && (
            <div className="flex items-center gap-2 self-start lg:self-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <FiFilter className="text-amber-600" />
                Active: {activeDateRange.label}
              </span>
              <button
                onClick={handleClearDateFilter}
                className="text-xs text-gray-500 hover:text-[#e02424] font-semibold underline transition cursor-pointer"
              >
                Reset to All Time
              </button>
            </div>
          )}
        </div>

        {/* Dynamic Inputs when Particular Date is selected */}
        {datePreset === "SPECIFIC_DATE" && (
          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-gray-700">Select Date:</span>
            <input
              type="date"
              value={specificDate}
              onChange={(e) => handleApplySpecificDate(e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
            />
            <button
              onClick={() => handleApplySpecificDate(specificDate)}
              className="px-3 py-1.5 bg-[#e02424] text-white rounded-lg text-xs font-bold hover:bg-[#c81e1e] transition shadow-2xs"
            >
              Apply Date
            </button>
          </div>
        )}

        {/* Dynamic Inputs when Particular Month is selected */}
        {datePreset === "SPECIFIC_MONTH" && (
          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-gray-700">Select Month:</span>
            <input
              type="month"
              value={specificMonth}
              onChange={(e) => handleApplySpecificMonth(e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
            />
            <button
              onClick={() => handleApplySpecificMonth(specificMonth)}
              className="px-3 py-1.5 bg-[#e02424] text-white rounded-lg text-xs font-bold hover:bg-[#c81e1e] transition shadow-2xs"
            >
              Apply Month
            </button>
          </div>
        )}

        {/* Dynamic Inputs when Date Range (From - To) is selected */}
        {datePreset === "CUSTOM_RANGE" && (
          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-gray-700">From Date:</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
            />
            <span className="text-xs font-semibold text-gray-700 flex items-center gap-1">
              <FiArrowRight className="text-gray-400" /> To Date:
            </span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
            />
            <button
              onClick={handleApplyCustomRange}
              className="px-4 py-1.5 bg-[#e02424] text-white rounded-lg text-xs font-bold hover:bg-[#c81e1e] transition shadow-2xs"
            >
              Filter Range
            </button>
            <button
              onClick={handleClearDateFilter}
              className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-semibold hover:bg-gray-200 transition"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Analytics Metric Cards for Selected Date Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {canViewFinances() && summary.totalRevenue !== null ? (
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                Sales Revenue
                {activeDateRange.label && (
                  <span className="ml-1 text-[10px] text-[#e02424] font-bold lowercase">
                    ({activeDateRange.label})
                  </span>
                )}
              </p>
              <h3 className="text-2xl font-extrabold text-gray-900 mt-1">₹{(summary.totalRevenue || 0).toFixed(2)}</h3>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#fdf2f2] text-[#e02424] flex items-center justify-center text-xl font-bold">
              <FiDollarSign />
            </div>
          </div>
        ) : (
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                Completed Orders
                {activeDateRange.label && (
                  <span className="ml-1 text-[10px] text-emerald-600 font-bold lowercase">
                    ({activeDateRange.label})
                  </span>
                )}
              </p>
              <h3 className="text-2xl font-extrabold text-emerald-600 mt-1">
                {orders.filter((o) => o.status === "COMPLETED").length}
              </h3>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl font-bold">
              <FiCheckCircle />
            </div>
          </div>
        )}

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Total Orders
              {activeDateRange.label && (
                <span className="ml-1 text-[10px] text-blue-600 font-bold lowercase">
                  ({activeDateRange.label})
                </span>
              )}
            </p>
            <h3 className="text-2xl font-extrabold text-gray-900 mt-1">{summary.totalOrders}</h3>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl font-bold">
            <FiShoppingBag />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Active / In Kitchen</p>
            <h3 className="text-2xl font-extrabold text-gray-900 mt-1">{summary.activeCount}</h3>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl font-bold">
            <FiClock />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Cancelled Orders</p>
            <h3 className="text-2xl font-extrabold text-gray-900 mt-1">{summary.cancelledCount}</h3>
          </div>
          <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center text-xl font-bold">
            <FiAlertCircle />
          </div>
        </div>
      </div>

      {/* ITEM-WISE & CATEGORY-WISE SALES FILTER PANEL */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs mb-5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-red-50 text-[#e02424] shrink-0">
              <FiTag size={15} />
            </span>
            <div>
              <h3 className="text-xs sm:text-sm font-black text-gray-900 tracking-tight">
                Filter by Item / Category Sold
              </h3>
              <p className="text-[11px] text-gray-500">
                Check how many Biriyani, Meals, Starters or any specific dish were sold
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Item Keyword Filter (e.g. Biriyani / Chicken / Coffee) */}
            <div className="relative flex-1 sm:flex-none sm:w-52">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
              <input
                type="text"
                value={itemFilterQuery}
                onChange={(e) => setItemFilterQuery(e.target.value)}
                placeholder="Filter item (e.g. Biriyani)..."
                className="w-full pl-8 pr-7 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
              />
              {itemFilterQuery && (
                <button
                  type="button"
                  onClick={() => setItemFilterQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <FiX size={13} />
                </button>
              )}
            </div>

            {/* Exact Dish Dropdown */}
            <select
              value={selectedItemName}
              onChange={(e) => setSelectedItemName(e.target.value)}
              className="px-2.5 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-semibold text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424] max-w-[200px] cursor-pointer"
            >
              <option value="ALL">All Dishes ({itemBreakdown.length})</option>
              {itemBreakdown
                .filter((it) => selectedItemCategory === "ALL" || it.category === selectedItemCategory)
                .map((it) => (
                  <option key={it.name} value={it.name}>
                    {it.name} ({it.qtySold} sold)
                  </option>
                ))}
            </select>

            {/* Toggle Full Item Breakdown Table */}
            <button
              type="button"
              onClick={() => setShowItemBreakdownTable((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                showItemBreakdownTable
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <FiLayers size={13} />
              <span>Item Sales Report ({matchingItemBreakdown.length})</span>
              {showItemBreakdownTable ? <FiChevronUp size={13} /> : <FiChevronDown size={13} />}
            </button>

            {hasActiveItemFilter && (
              <button
                type="button"
                onClick={clearItemFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-[#e02424] border border-red-200 hover:bg-red-100 text-xs font-bold transition cursor-pointer whitespace-nowrap"
              >
                <FiX size={12} /> Clear Item Filter
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills (Dynamically shows sold categories like BIRIYANI, MEALS, STARTERS) */}
        {soldCategories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => {
                setSelectedItemCategory("ALL");
                setSelectedItemName("ALL");
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                selectedItemCategory === "ALL"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              All Categories
            </button>
            {soldCategories.map((c) => {
              const isSelected = selectedItemCategory === c.category;
              return (
                <button
                  key={c.category}
                  type="button"
                  onClick={() => {
                    setSelectedItemCategory(isSelected ? "ALL" : c.category);
                    setSelectedItemName("ALL");
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? "bg-[#e02424] text-white shadow-xs"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  <span>{c.category}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isSelected ? "bg-white/25 text-white" : "bg-white text-gray-700 border border-gray-200"
                    }`}
                  >
                    {c.qtySold}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active Item Filter Live Sales Banner */}
        {hasActiveItemFilter && (
          <div className="rounded-xl bg-gradient-to-r from-red-50 via-amber-50/70 to-emerald-50 border border-red-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-1 rounded-lg bg-[#e02424] text-white text-xs font-black uppercase tracking-wider">
                {selectedItemName !== "ALL"
                  ? selectedItemName
                  : itemFilterQuery.trim()
                  ? `Search: "${itemFilterQuery.trim()}"`
                  : selectedItemCategory}
              </span>
              <span className="text-xs font-bold text-gray-700">
                <strong className="text-base font-black text-gray-900">{activeItemFilterSummary.totalQty}</strong>{" "}
                {activeItemFilterSummary.totalQty === 1 ? "Unit" : "Units"} Sold
              </span>
              <span className="text-gray-300">•</span>
              <span className="text-xs font-bold text-gray-700">
                <strong className="text-gray-900">{filteredOrders.length}</strong>{" "}
                {filteredOrders.length === 1 ? "Order" : "Orders"}
              </span>
              {canViewFinances() && (
                <>
                  <span className="text-gray-300">•</span>
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                    Item Sales: <strong className="font-black">₹{activeItemFilterSummary.totalRev.toFixed(2)}</strong>
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] font-semibold text-gray-500">
              {activeItemFilterSummary.uniqueDishes} matching {activeItemFilterSummary.uniqueDishes === 1 ? "dish" : "dishes"} ({activeDateRange.label})
            </span>
          </div>
        )}

        {/* Quick Clickable Top Sold Items Chips (Top 10 matching items) */}
        {matchingItemBreakdown.length > 0 && !showItemBreakdownTable && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 mr-1">
              Top Sold:
            </span>
            {matchingItemBreakdown.slice(0, 10).map((it) => {
              const isPicked = selectedItemName.toLowerCase() === it.name.toLowerCase();
              return (
                <button
                  key={it.name}
                  type="button"
                  onClick={() => setSelectedItemName(isPicked ? "ALL" : it.name)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    isPicked
                      ? "bg-[#e02424] text-white border-[#e02424] shadow-xs"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:border-red-300 hover:bg-red-50/40"
                  }`}
                >
                  <span className="truncate max-w-[160px]">{it.name}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                      isPicked ? "bg-white/25 text-white" : "bg-white text-[#e02424] border border-red-100"
                    }`}
                  >
                    ×{it.qtySold}
                  </span>
                  {canViewFinances() && (
                    <span className={`text-[10px] font-bold ${isPicked ? "text-red-100" : "text-gray-400"}`}>
                      ₹{it.revenue.toFixed(0)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Expandable Full Item-Wise Sales Breakdown Table */}
        {showItemBreakdownTable && (
          <div className="pt-2 border-t border-gray-100 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-gray-700">
                Complete Item-Wise Sales Breakdown ({matchingItemBreakdown.length} dishes)
              </span>
              <div className="flex items-center gap-1 text-[11px]">
                <span className="text-gray-400 font-semibold mr-1">Sort by:</span>
                <button
                  type="button"
                  onClick={() => setItemSortBy("qty")}
                  className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                    itemSortBy === "qty" ? "bg-slate-900 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  Qty Sold
                </button>
                {canViewFinances() && (
                  <button
                    type="button"
                    onClick={() => setItemSortBy("revenue")}
                    className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                      itemSortBy === "revenue" ? "bg-slate-900 text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    Revenue (₹)
                  </button>
                )}
              </div>
            </div>

            {matchingItemBreakdown.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center">No sold items match this filter.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto rounded-xl border border-gray-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-[10px] font-bold uppercase text-gray-500 sticky top-0 border-b border-gray-200">
                    <tr>
                      <th className="py-2 px-3">Dish Name</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-right">Qty Sold</th>
                      <th className="py-2 px-3 text-right">Orders</th>
                      {canViewFinances() && <th className="py-2 px-3 text-right">Item Sales (₹)</th>}
                      <th className="py-2 px-3 text-right">Filter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {matchingItemBreakdown.map((it) => {
                      const isPicked = selectedItemName.toLowerCase() === it.name.toLowerCase();
                      return (
                        <tr
                          key={it.name}
                          onClick={() => setSelectedItemName(isPicked ? "ALL" : it.name)}
                          className={`cursor-pointer transition ${
                            isPicked ? "bg-red-50/70" : "hover:bg-gray-50"
                          }`}
                        >
                          <td className="py-2 px-3 font-bold text-gray-900">{it.name}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600 uppercase">
                              {it.category}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-black text-[#e02424] tabular-nums">
                            {it.qtySold}
                          </td>
                          <td className="py-2 px-3 text-right font-semibold text-gray-600 tabular-nums">
                            {it.ordersCount}
                          </td>
                          {canViewFinances() && (
                            <td className="py-2 px-3 text-right font-extrabold text-gray-900 tabular-nums">
                              ₹{it.revenue.toFixed(2)}
                            </td>
                          )}
                          <td className="py-2 px-3 text-right">
                            <span className="text-[10px] font-bold text-[#e02424] underline">
                              {isPicked ? "Selected" : "View Orders"}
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
      </div>

      {/* Controls & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { key: "ALL", label: "All Orders", count: statusCounts.ALL },
            { key: "COMPLETED", label: "Completed", count: statusCounts.COMPLETED },
            { key: "ACTIVE", label: "Unsettled / Active", count: statusCounts.ACTIVE },
            { key: "CANCELLED", label: "Cancelled", count: statusCounts.CANCELLED },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedStatus(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                selectedStatus === tab.key
                  ? "bg-[#e02424] text-white shadow-xs"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  selectedStatus === tab.key
                    ? "bg-white/25 text-white"
                    : "bg-gray-200 text-gray-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <FiSearch className="absolute left-3 top-3 text-gray-400 text-sm" />
          <input
            type="text"
            placeholder="Search Order ID, Table #, Item..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
          />
        </div>
      </div>

      {/* Main Table / Data Grid */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400">
            <FiRefreshCw className="animate-spin text-2xl mx-auto mb-2 text-[#e02424]" />
            <p className="text-sm font-medium">Loading order records...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <FiShoppingBag className="text-3xl mx-auto mb-2 text-gray-300" />
            <p className="text-sm font-semibold text-gray-600">No orders found for the selected criteria.</p>
            <p className="text-xs text-gray-400 mt-1">
              {activeDateRange.startDate
                ? `No orders matching "${activeDateRange.label}". Try picking another date or resetting.`
                : "Try clearing your search query or switching tabs."}
            </p>
            {activeDateRange.startDate && (
              <button
                onClick={handleClearDateFilter}
                className="mt-3 px-3 py-1.5 bg-[#e02424] text-white rounded-lg text-xs font-semibold hover:bg-[#c81e1e] transition shadow-xs"
              >
                Reset to All Time
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-600 uppercase text-[10px] font-bold border-b border-gray-200 tracking-wider">
                <tr>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Table / Area</th>
                  <th className="py-3 px-4">Items Summary</th>
                  <th className="py-3 px-4">Total Bill</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50/80 transition">
                    <td className="py-3 px-4 font-mono font-bold text-gray-900">
                      {order.orderNumber || `#${order._id.slice(-6).toUpperCase()}`}
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      <div className="flex items-center gap-1">
                        <FiCalendar className="text-gray-400 text-xs" />
                        {new Date(order.createdAt).toLocaleDateString()}
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 font-bold text-gray-800 bg-gray-100 px-2 py-1 rounded-md whitespace-nowrap">
                        <MdTableRestaurant className="text-[#e02424]" />
                        {order.orderType === "TAKEAWAY"
                          ? "Takeaway"
                          : `Table #${order.tableId?.tableNumber || "N/A"}`}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-700 max-w-xs">
                      <div className="flex flex-wrap gap-1">
                        {(order.items || []).slice(0, 4).map((i, idx) => {
                          const highlighted = hasActiveItemFilter && isItemMatchingActiveFilter(i.name);
                          return (
                            <span
                              key={idx}
                              className={`inline-block px-1.5 py-0.5 rounded text-[11px] leading-tight ${
                                highlighted
                                  ? "bg-red-100 text-[#e02424] font-black border border-red-200"
                                  : "text-gray-700"
                              }`}
                            >
                              {i.name} (×{i.quantity})
                            </span>
                          );
                        })}
                        {(order.items || []).length > 4 && (
                          <span className="text-[10px] text-gray-400 font-bold self-center">
                            +{order.items.length - 4} more
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {(order.items || []).reduce((acc, curr) => acc + (curr.quantity || 1), 0)} items total
                      </div>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-gray-900 text-sm tabular-nums">
                      ₹{(order.totalAmount || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      {order.paymentMethod ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                          {order.paymentMethod}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-bold uppercase">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(order.status)}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {["PENDING", "ORDERED", "PREPARING", "READY"].includes(order.status) && (
                          <>
                            <button
                              onClick={() => {
                                setSettlingOrder(order);
                                setSettleMethod("CASH");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition shadow-2xs whitespace-nowrap cursor-pointer"
                              title="Settle Order & Free Table"
                            >
                              Settle & Free
                            </button>
                            {order.billPrinted ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px] whitespace-nowrap"
                                title="Bill already printed — cannot cancel"
                              >
                                <FiLock size={10} /> Billed
                              </span>
                            ) : (
                              <button
                                onClick={() => {
                                  setCancellingOrder(order);
                                  setCancelReason("Cancelled from Order History");
                                }}
                                className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-[10px] transition whitespace-nowrap cursor-pointer"
                                title="Cancel Order"
                              >
                                Cancel
                              </button>
                            )}
                          </>
                        )}
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-1.5 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition cursor-pointer"
                          title="View Details"
                        >
                          <FiEye className="text-sm" />
                        </button>
                        <button
                          onClick={() => handlePrintReceipt(order)}
                          className="p-1.5 rounded-lg bg-[#fdf2f2] text-[#e02424] hover:bg-[#fde8e8] transition cursor-pointer"
                          title="Print Receipt"
                        >
                          <FiPrinter className="text-sm" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Fast Pagination Bar */}
            {filteredOrders.length > pageSize && (
              <div className="px-4 py-3 border-t border-gray-200 bg-gray-50/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-gray-600">
                  <span>
                    Showing{" "}
                    <strong className="text-gray-900">
                      {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredOrders.length)}
                    </strong>{" "}
                    of <strong className="text-gray-900">{filteredOrders.length}</strong> orders
                  </span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="ml-2 px-2 py-1 bg-white border border-gray-300 rounded-lg text-xs font-semibold cursor-pointer"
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
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-300 text-gray-700 font-bold hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                  >
                    <FiChevronLeft size={13} /> Prev
                  </button>
                  <span className="px-2.5 py-1 font-bold text-gray-700">
                    Page {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-300 text-gray-700 font-bold hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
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
                  <span>Table Number:</span>
                  <span className="font-bold text-gray-900">Table #{selectedOrder.tableId?.tableNumber || "N/A"}</span>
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
                  <span className="text-xl font-extrabold text-[#e02424]">₹{(selectedOrder.totalAmount || 0).toFixed(2)}</span>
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
                    {!selectedOrder.billPrinted && (
                      <button
                        onClick={() => {
                          setCancellingOrder(selectedOrder);
                          setCancelReason("Cancelled from Order History");
                        }}
                        className="py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <FiAlertCircle /> Cancel
                      </button>
                    )}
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
                <div className="flex items-center gap-3 mt-4">
                  <button
                    onClick={() => handlePrintReceipt(selectedOrder)}
                    className="flex-1 py-2.5 bg-[#e02424] text-white rounded-xl text-xs font-bold hover:bg-[#c81e1e] transition flex items-center justify-center gap-2 shadow-sm"
                  >
                    <FiPrinter /> Print Receipt
                  </button>
                  <button
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition"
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
                  <span className="text-2xl font-black text-gray-900">
                    ₹{(settlingOrder.totalAmount || 0).toFixed(2)}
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
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 font-medium">
                  ⚠️ This will cancel the order, mark table as AVAILABLE, and permanently record it as <span className="font-bold text-red-700">CANCELLED</span> in Order History.
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1.5">
                    Cancellation Reason (Optional):
                  </label>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Customer changed mind, wrong punch, etc."
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setCancellingOrder(null)}
                  disabled={isCancelling}
                  className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition"
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={isCancelling}
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {isCancelling ? (
                    <>
                      <FiRefreshCw className="animate-spin text-sm" /> Cancelling...
                    </>
                  ) : (
                    "Yes, Cancel Order"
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
        <div className="p-8 text-center text-gray-500 font-medium">
          Loading Orders & History...
        </div>
      }
    >
      <OrderHistoryContent />
    </Suspense>
  );
}
