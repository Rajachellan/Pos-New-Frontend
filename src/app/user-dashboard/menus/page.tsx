"use client"

import React, { useEffect, useState, useMemo, useCallback, Suspense, useRef, useDeferredValue } from 'react'
import api from '../../services/api'
import { getCached, setCached, isCacheFresh, getSelectedBranchKey, invalidatePosCache } from '../../services/posCache'
import { AxiosError } from "axios"
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FiSearch,
  FiX,
  FiPlus,
  FiMinus,
  FiTrash2,
  FiEdit2,
  FiPrinter,
  FiCheckCircle,
  FiAlertCircle,
  FiArrowLeft,
  FiArrowRight,
  FiClock,
  FiLayers,
  FiLock,
  FiShoppingBag,
} from "react-icons/fi"
import { RiFireLine } from "react-icons/ri"
import { useAuth } from '@/src/app/context/AuthContext'
import { sortTablesNaturally } from '../../utils/tableSort'
import { getActiveBranchReceiptInfo, BranchReceiptInfo, generateThermalReceiptHtml } from '../../utils/receiptBranding'

interface MenuItem {
  _id: string
  name: string
  price: number
  category?: string
  foodType?: string
  _isVeg?: boolean
}

// Global in-memory cache for instant zero-latency loading of menus & categories
let globalCachedMenus: MenuItem[] = []
const MENUS_CACHE_KEY = "pos_cached_menus_v1"

function getInitialCachedMenus(): MenuItem[] {
  if (globalCachedMenus.length > 0) return globalCachedMenus
  const unified = getCached<MenuItem[]>("menus")
  if (Array.isArray(unified) && unified.length > 0) {
    globalCachedMenus = unified.map((item) => ({ ...item, _isVeg: computeIsDishVeg(item) }))
    return globalCachedMenus
  }
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(MENUS_CACHE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) {
          globalCachedMenus = parsed.map((item: MenuItem) => ({ ...item, _isVeg: computeIsDishVeg(item) }))
          return globalCachedMenus
        }
      }
    } catch {}
  }
  return []
}

function recalcOptimisticCart(items: CartItem[], gstEnabled: boolean, serviceCharge = 0, prevCart: CartData): CartData {
  const subtotal = Math.round(
    items.reduce((sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0) * 100
  ) / 100
  const gstAmount = gstEnabled ? Math.round(subtotal * 0.05 * 100) / 100 : 0
  const totalAmount = Math.max(0, Math.round((subtotal + gstAmount + serviceCharge) * 100) / 100)
  return {
    ...prevCart,
    items,
    subtotal,
    gstEnabled,
    gstAmount,
    serviceCharge,
    totalAmount,
  }
}

// Fast detector for vegetarian dishes
function computeIsDishVeg(item: MenuItem): boolean {
  if (item._isVeg !== undefined) return item._isVeg
  if (item.foodType) {
    const ft = item.foodType.toUpperCase()
    if (ft === "VEG" || ft === "VEGETARIAN") return true
    if (ft === "NON_VEG" || ft === "NON-VEG" || ft === "NONVEG") return false
  }
  const text = `${item.name || ""} ${item.category || ""}`.toLowerCase()
  const nonVegKeywords = [
    "chicken", "mutton", "fish", "prawn", "egg", "non veg", "non-veg", "nonveg",
    "meat", "crab", "keema", "pork", "beef", "lamb", "duck", "liver", "boti", "spl meals"
  ]
  return !nonVegKeywords.some((kw) => text.includes(kw))
}

interface CartItem {
  _id?: string
  menuId?: string | { _id: string; name: string }
  name: string
  price: number
  quantity: number
  isManual?: boolean
  kitchenStatus?: string
}

interface TableInfo {
  _id: string
  tableNumber: string
  areaName?: {
    _id?: string
    areaName?: string
  }
  availabilityStatus?: string
}

interface CartData {
  _id?: string
  orderNumber?: string
  tableId?: string | TableInfo
  items: CartItem[]
  subtotal: number
  gstEnabled: boolean
  gstAmount: number
  serviceCharge: number
  totalAmount: number
  status: string
  paymentMethod?: string
  billPrinted?: boolean
  billPrintedAt?: string | null
}

const PosDishCard = React.memo(function PosDishCard({
  item,
  isVegDish,
  qty,
  inCart,
  itemId,
  isBillLocked,
  canOrder,
  canManageMenu,
  onAddItem,
  onUpdateQuantity,
  onCancelItemTarget,
  onEditMenuItem,
  onDeleteMenuItem,
}: {
  item: MenuItem;
  isVegDish: boolean;
  qty: number;
  inCart: CartItem | null;
  itemId: string;
  isBillLocked: boolean;
  canOrder: boolean;
  canManageMenu: boolean;
  onAddItem: (item: MenuItem) => void;
  onUpdateQuantity: (itemId: string, action: 'increase' | 'decrease', inCart?: CartItem) => void;
  onCancelItemTarget: (target: CartItem) => void;
  onEditMenuItem: (item: MenuItem) => void;
  onDeleteMenuItem: (item: MenuItem) => void;
}) {
  return (
    <div
      onClick={() => {
        if (canOrder && !inCart) {
          onAddItem(item)
        }
      }}
      className={`cv-card h-full rounded-xl p-3 transition-all flex flex-col justify-between gap-2.5 group relative select-none min-w-0 overflow-hidden font-sans focus-within:ring-2 focus-within:ring-[#e02424]/40 ${
        canOrder && qty > 0
          ? "bg-[#fdf2f2] border-2 border-[#e02424] shadow-sm cursor-default"
          : isVegDish
          ? `bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-emerald-500 ${canOrder ? "cursor-pointer" : "cursor-default"}`
          : `bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-red-400 ${canOrder ? "cursor-pointer" : "cursor-default"}`
      }`}
    >
      <div className="min-w-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span
              className={`w-3.5 h-3.5 rounded-[3px] border-2 flex items-center justify-center bg-white shrink-0 ${
                isVegDish ? "border-emerald-600" : "border-rose-700"
              }`}
              title={isVegDish ? "Pure Veg" : "Non-Veg"}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isVegDish ? "bg-emerald-600" : "bg-rose-700"}`} />
            </span>
            <p className="text-[12px] font-medium uppercase tracking-wide text-slate-500 leading-tight truncate">
              {item.category || "Special"}
            </p>
          </div>

          {canOrder && qty > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-bold bg-[#e02424] text-white shrink-0 whitespace-nowrap leading-none">
              <FiCheckCircle size={12} />
              <span>{qty}</span>
            </span>
          )}
        </div>

        <h3
          className={`text-[17px] font-bold leading-snug line-clamp-2 transition-colors break-words ${
            qty > 0 ? "text-slate-900 font-extrabold" : "text-slate-900 group-hover:text-slate-950"
          }`}
          title={item.name}
        >
          {item.name}
        </h3>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 min-w-0">
        <span className="text-[17px] font-bold text-slate-900 tracking-tight tabular-nums whitespace-nowrap">
          ₹{Number(item.price).toFixed(2)}
        </span>

        {canOrder && (qty > 0 ? (
          <div
            className="flex items-center bg-white rounded-xl p-0.5 border border-red-200 shadow-2xs shrink-0 min-h-[36px]"
            onClick={(e) => e.stopPropagation()}
          >
            {!isBillLocked && (
              <button
                type="button"
                onClick={() => {
                  if (inCart && inCart.quantity <= 1) {
                    onCancelItemTarget(inCart)
                  } else {
                    onUpdateQuantity(itemId, 'decrease', inCart || undefined)
                  }
                }}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg hover:bg-red-50 text-slate-700 hover:text-[#e02424] text-[14px] transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                title="Decrease or cancel dish"
              >
                <FiMinus size={14} />
              </button>
            )}
            <span className="min-w-6 px-1 text-center font-bold text-[#e02424] text-[14px] tabular-nums">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => onUpdateQuantity(itemId, 'increase', inCart || undefined)}
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg hover:bg-red-50 text-slate-700 hover:text-[#e02424] text-[14px] transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
              title="Increase quantity"
            >
              <FiPlus size={14} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onAddItem(item)
            }}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[14px] font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] focus-visible:ring-offset-1 ${
              isVegDish
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70 hover:bg-emerald-600 hover:text-white hover:border-emerald-600"
                : "bg-[#fdf2f2] text-[#e02424] border border-[#fde8e8] hover:bg-[#e02424] hover:text-white hover:border-[#e02424]"
            }`}
            title="Add to order"
          >
            <FiPlus size={15} />
            <span>Add</span>
          </button>
        ))}

        {!canOrder && canManageMenu && (
          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => onEditMenuItem(item)}
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
              title={`Edit ${item.name}`}
            >
              <FiEdit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => onDeleteMenuItem(item)}
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-[#fdf2f2] hover:border-red-200 text-slate-500 hover:text-[#e02424] flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
              title={`Delete ${item.name}`}
            >
              <FiTrash2 size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
})

export default function MenusPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs text-slate-500 font-bold">Loading POS Portal...</div>}>
      <MenusContent />
    </Suspense>
  )
}

function MenusContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tableId = searchParams.get("tableId")
  const { isAdmin } = useAuth()

  // Hydration-safe initial state (populated instantaneously on client mount from cache with zero SSR mismatch)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [explicitCategories, setExplicitCategories] = useState<string[]>([])
  const [table, setTable] = useState<TableInfo | null>(null)
  const [allTables, setAllTables] = useState<TableInfo[]>([])
  const [cart, setCart] = useState<CartData>({
    items: [],
    subtotal: 0,
    gstEnabled: true,
    gstAmount: 0,
    serviceCharge: 0,
    totalAmount: 0,
    status: "PENDING",
  })

  const [search, setSearch] = useState("")
  const deferredSearch = useDeferredValue(search)
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "non_veg" | "selected">("all")
  const [loading, setLoading] = useState(true)
  const lastFetchedCartTableRef = useRef<string>("")

  // Modals & small-screen order drawer
  const [showMobileCart, setShowMobileCart] = useState(false)
  const [showManualItemModal, setShowManualItemModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showBillModal, setShowBillModal] = useState(false)
  const [paymentSuccess, setPaymentSuccess] = useState(false)
  const [cancelItemTarget, setCancelItemTarget] = useState<CartItem | null>(null)
  const [showCancelBillConfirm, setShowCancelBillConfirm] = useState(false)
  const [cancelBillReason, setCancelBillReason] = useState("")
  const [isCancellingBill, setIsCancellingBill] = useState(false)

  // Admin Menu & Category Edit / Delete modals (only active in browse mode for Admin)
  const [editingMenuItem, setEditingMenuItem] = useState<MenuItem | null>(null)
  const [editDishName, setEditDishName] = useState("")
  const [editDishPrice, setEditDishPrice] = useState("")
  const [editDishCategory, setEditDishCategory] = useState("")
  const [editDishFoodType, setEditDishFoodType] = useState<"VEG" | "NON_VEG">("VEG")
  const [deletingMenuItem, setDeletingMenuItem] = useState<MenuItem | null>(null)

  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false)
  const [newCategoryInput, setNewCategoryInput] = useState("")
  const [editingCategoryTarget, setEditingCategoryTarget] = useState<string | null>(null)
  const [editCategoryInput, setEditCategoryInput] = useState("")
  const [deletingCategoryTarget, setDeletingCategoryTarget] = useState<{ name: string; count: number } | null>(null)
  const [savingAdminAction, setSavingAdminAction] = useState(false)
  const [adminToast, setAdminToast] = useState<string | null>(null)

  const showAdminToast = useCallback((msg: string) => {
    setAdminToast(msg)
    setTimeout(() => setAdminToast((curr) => (curr === msg ? null : curr)), 3200)
  }, [])

  // Post-Bill Anti-Theft Lock: once the bill is printed, individual items CANNOT be removed/reduced (full bill cancel requires a logged reason)
  const isBillLocked = Boolean(cart.billPrinted) || cart.status === "COMPLETED"

  // Manual Item Form
  const [manualName, setManualName] = useState("")
  const [manualPrice, setManualPrice] = useState("")
  const [submittingManual, setSubmittingManual] = useState(false)

  // Payment & KOT processing
  const [processingPayment, setProcessingPayment] = useState(false)
  const [sendingKot, setSendingKot] = useState(false)
  const [paidOrderData, setPaidOrderData] = useState<CartData | null>(null)
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null)

  // Safe table display number
  const tableDisplayNum = table?.tableNumber
    ? (table.tableNumber.toUpperCase().startsWith("T") ? table.tableNumber.toUpperCase() : `T${table.tableNumber}`)
    : (searchParams.get("tableNumber")
      ? (searchParams.get("tableNumber")!.toUpperCase().startsWith("T") ? searchParams.get("tableNumber")!.toUpperCase() : `T${searchParams.get("tableNumber")}`)
      : "T1")

  // Reliable navigation to Floors & Tables with fresh unsettled table sync
  const navigateToTables = (flashMsg?: string) => {
    invalidatePosCache("tables:")
    if (typeof window !== 'undefined' && flashMsg) {
      sessionStorage.setItem('pos_flash_message', flashMsg)
    }
    try {
      router.replace('/user-dashboard/tables')
    } catch (err) {
      console.error("Navigation error:", err)
    }
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.location.pathname.includes('/menus')) {
        window.location.href = '/user-dashboard/tables'
      }
    }, 120)
  }

  // Terminal & Hotel Settings (Logo, Brand Name, Address, etc.)
  const [terminalSettings, setTerminalSettings] = useState<{
    restaurantName?: string;
    tagline?: string;
    logoUrl?: string;
    phone?: string;
    address?: string;
    gstin?: string;
    fssaiLicense?: string;
    currencySymbol?: string;
  }>({
    restaurantName: "TANJAVOOR RESTAURANT",
    tagline: "Fine Dining & POS System",
    logoUrl: "",
    currencySymbol: "₹",
  });

  const [branchReceiptInfo, setBranchReceiptInfo] = useState<BranchReceiptInfo | null>(null);

  useEffect(() => {
    function loadBranding() {
      getActiveBranchReceiptInfo().then((info) => {
        setBranchReceiptInfo(info);
        if (info) {
          setTerminalSettings((prev) => ({
            ...prev,
            restaurantName: info.branchName || info.orgName || prev.restaurantName,
            logoUrl: info.logoUrl || prev.logoUrl,
            phone: info.phone || prev.phone,
            address: info.address || prev.address,
            gstin: info.gstin || prev.gstin,
            tagline: info.tagline || prev.tagline,
          }));
        }
      });
    }

    loadBranding();
    window.addEventListener("pos_branch_changed", loadBranding);
    return () => window.removeEventListener("pos_branch_changed", loadBranding);
  }, []);

  // Auto redirect countdown to Tables page after successful payment
  useEffect(() => {
    if (redirectCountdown === null) return
    if (redirectCountdown <= 0) {
      setRedirectCountdown(null)
      setPaymentSuccess(false)
      navigateToTables(`Payment recorded for Table ${tableDisplayNum}. Table is now free and available.`)
      return
    }
    const timer = setTimeout(() => {
      setRedirectCountdown((prev) => (prev !== null ? prev - 1 : null))
    }, 1000)
    return () => clearTimeout(timer)
  }, [redirectCountdown, tableDisplayNum])

  // Fetch Menu Items (Stale-While-Revalidate with Instant Local Persistence)
  async function fetchMenus() {
    try {
      const res = await api.get('/get/menus')
      const rawData = Array.isArray(res?.data?.data) ? res.data.data : []
      const processed: MenuItem[] = rawData.map((item: any) => ({
        ...item,
        _isVeg: computeIsDishVeg(item),
      }))
      globalCachedMenus = processed
      setCached("menus", processed)
      setMenuItems(processed)
    } catch (err) {
      console.error("Failed to load menus", err)
    }
  }

  // Fetch Explicit Categories (so newly created empty categories also appear)
  async function fetchCategoriesList() {
    try {
      const res = await api.get('/get/categories')
      const raw = Array.isArray(res?.data?.data) ? res.data.data : []
      setCached("categories", raw)
      setExplicitCategories(
        raw
          .map((c: any) => String(c?.name || "").trim().toUpperCase())
          .filter(Boolean)
      )
    } catch {}
  }

  // Fetch Tables
  async function fetchTables() {
    try {
      const branchKey = getSelectedBranchKey()
      const branchQuery = branchKey !== 'ALL' ? `?branchId=${branchKey}` : ''
      const res = await api.get(`/get/tables/branch${branchQuery}`)
      const list: TableInfo[] = Array.isArray(res?.data?.data) ? sortTablesNaturally<TableInfo>(res.data.data) : []
      setCached(`tables:${branchKey}`, list)
      setAllTables(list)
      if (tableId) {
        const found = list.find((t: TableInfo) => t._id === tableId)
        setTable(found || null)
      } else {
        setTable(null)
      }
    } catch (err) {
      console.error("Failed to load tables", err)
    }
  }

  // Fetch Cart for Table
  async function fetchCart(targetTableId: string) {
    if (!targetTableId) return
    lastFetchedCartTableRef.current = targetTableId
    try {
      const res = await api.get(`/get/cart/${targetTableId}`)
      if (res?.data?.data) {
        if (res.data.data.status === "COMPLETED") {
          const emptyCart: CartData = {
            tableId: targetTableId,
            items: [],
            subtotal: 0,
            gstEnabled: true,
            gstAmount: 0,
            serviceCharge: 0,
            totalAmount: 0,
            status: "PENDING",
          }
          setCart(emptyCart)
          setCached(`cart:${targetTableId}`, emptyCart, false)
        } else {
          setCart(res.data.data)
          setCached(`cart:${targetTableId}`, res.data.data, false)
        }
      }
    } catch (err) {
      console.error("Failed to load cart", err)
    }
  }

  // Initial load: hydration-safe instant cache load + background Stale-While-Revalidate
  useEffect(() => {
    const cachedMenus = getInitialCachedMenus()
    if (cachedMenus.length > 0) {
      setMenuItems(cachedMenus)
      setLoading(false)
    }

    const cachedCats = getCached<{ _id: string; name: string }[]>("categories")
    if (Array.isArray(cachedCats) && cachedCats.length > 0) {
      setExplicitCategories(
        cachedCats.map((c) => String(c?.name || "").trim().toUpperCase()).filter(Boolean)
      )
    }

    const branchKey = getSelectedBranchKey()
    const cachedTables = getCached<TableInfo[]>(`tables:${branchKey}`)
    if (Array.isArray(cachedTables) && cachedTables.length > 0) {
      const sorted = sortTablesNaturally<TableInfo>(cachedTables)
      setAllTables(sorted)
      if (tableId) {
        const matched = sorted.find((t) => t._id === tableId) || null
        setTable(matched)
      } else {
        setTable(null)
      }
    }

    if (tableId) {
      const cachedCart = getCached<CartData>(`cart:${tableId}`, 60 * 1000)
      if (cachedCart && cachedCart.status !== "COMPLETED") {
        setCart(cachedCart)
      }
    } else {
      setTable(null)
      setCart({
        items: [],
        subtotal: 0,
        gstEnabled: true,
        gstAmount: 0,
        serviceCharge: 0,
        totalAmount: 0,
        status: "PENDING",
      })
      lastFetchedCartTableRef.current = ""
      setDietFilter((prev) => (prev === "selected" ? "all" : prev))
    }

    async function init() {
      if (cachedMenus.length === 0) {
        setLoading(true)
      }
      const needsMenuFetch = cachedMenus.length === 0 || !isCacheFresh("menus", 2 * 60 * 1000)
      const menuPromise = needsMenuFetch ? fetchMenus() : Promise.resolve()
      const catPromise = !isCacheFresh("categories", 2 * 60 * 1000) ? fetchCategoriesList() : Promise.resolve()
      const tablePromise = fetchTables()
      const cartPromise = tableId ? fetchCart(tableId) : Promise.resolve()

      await Promise.allSettled([menuPromise, catPromise, tablePromise, cartPromise])
      setLoading(false)
    }
    init()

    const handleBranchChange = () => {
      fetchTables()
    }
    window.addEventListener('pos_branch_changed', handleBranchChange)
    return () => {
      window.removeEventListener('pos_branch_changed', handleBranchChange)
    }
  }, [tableId])

  // Active table ID
  const activeTableId = table?._id || tableId || ""
  const canManageMenu = !activeTableId && isAdmin()

  // Admin: Open Edit Dish modal
  const openEditMenuItem = useCallback((item: MenuItem) => {
    setEditingMenuItem(item)
    setEditDishName(item.name || "")
    setEditDishPrice(String(item.price ?? ""))
    setEditDishCategory((item.category || "").toUpperCase())
    const isVeg = item._isVeg !== undefined ? item._isVeg : computeIsDishVeg(item)
    setEditDishFoodType(isVeg ? "VEG" : "NON_VEG")
  }, [])

  const openDeleteMenuItem = useCallback((item: MenuItem) => {
    setDeletingMenuItem(item)
  }, [])

  // Admin: Save Dish Edit
  async function handleSaveDishEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingMenuItem) return
    const trimmedName = editDishName.trim()
    const parsedPrice = Number(editDishPrice)
    const trimmedCat = editDishCategory.trim().toUpperCase()
    if (!trimmedName || Number.isNaN(parsedPrice) || parsedPrice < 0 || !trimmedCat) return

    setSavingAdminAction(true)
    try {
      const res = await api.put(`/menu/${editingMenuItem._id}`, {
        name: trimmedName,
        price: parsedPrice,
        category: trimmedCat,
        foodType: editDishFoodType,
      })
      const updatedDoc = res?.data?.data
      setMenuItems((prev) => {
        const next = prev.map((m) =>
          m._id === editingMenuItem._id
            ? {
                ...m,
                name: updatedDoc?.name || trimmedName,
                price: updatedDoc?.price ?? parsedPrice,
                category: (updatedDoc?.category || trimmedCat).toUpperCase(),
                foodType: updatedDoc?.foodType || editDishFoodType,
                _isVeg: editDishFoodType === "VEG",
              }
            : m
        )
        globalCachedMenus = next
        setCached("menus", next)
        return next
      })
      if (!explicitCategories.includes(trimmedCat)) {
        setExplicitCategories((prev) => Array.from(new Set([...prev, trimmedCat])).sort())
      }
      setEditingMenuItem(null)
      showAdminToast(`Updated "${trimmedName}"`)
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>
      alert(axiosErr.response?.data?.message || "Failed to update menu item.")
    } finally {
      setSavingAdminAction(false)
    }
  }

  // Admin: Confirm Delete Dish
  async function handleConfirmDeleteDish() {
    if (!deletingMenuItem) return
    setSavingAdminAction(true)
    try {
      await api.delete(`/menu/${deletingMenuItem._id}`)
      const targetId = deletingMenuItem._id
      const targetName = deletingMenuItem.name
      setMenuItems((prev) => {
        const next = prev.filter((m) => m._id !== targetId)
        globalCachedMenus = next
        setCached("menus", next)
        return next
      })
      setDeletingMenuItem(null)
      showAdminToast(`Deleted "${targetName}"`)
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>
      alert(axiosErr.response?.data?.message || "Failed to delete menu item.")
    } finally {
      setSavingAdminAction(false)
    }
  }

  // Admin: Add New Category
  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = newCategoryInput.trim().toUpperCase()
    if (!trimmed) return
    setSavingAdminAction(true)
    try {
      await api.post('/add/category', { name: trimmed })
      setExplicitCategories((prev) => Array.from(new Set([...prev, trimmed])).sort())
      invalidatePosCache("categories")
      setNewCategoryInput("")
      setShowAddCategoryModal(false)
      showAdminToast(`Category "${trimmed}" added`)
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>
      alert(axiosErr.response?.data?.message || "Failed to add category.")
    } finally {
      setSavingAdminAction(false)
    }
  }

  // Admin: Rename Category (updates category + all dishes inside it)
  async function handleRenameCategory(e: React.FormEvent) {
    e.preventDefault()
    if (!editingCategoryTarget) return
    const oldUpper = editingCategoryTarget.trim().toUpperCase()
    const newUpper = editCategoryInput.trim().toUpperCase()
    if (!newUpper || newUpper === oldUpper) {
      setEditingCategoryTarget(null)
      return
    }
    setSavingAdminAction(true)
    try {
      await api.put(`/category/${encodeURIComponent(oldUpper)}`, { name: newUpper })
      setMenuItems((prev) => {
        const next = prev.map((m) =>
          (m.category || "").trim().toUpperCase() === oldUpper
            ? { ...m, category: newUpper }
            : m
        )
        globalCachedMenus = next
        setCached("menus", next)
        return next
      })
      setExplicitCategories((prev) =>
        Array.from(new Set(prev.map((c) => (c === oldUpper ? newUpper : c)))).sort()
      )
      if (selectedCategory.trim().toLowerCase() === oldUpper.toLowerCase()) {
        setSelectedCategory(newUpper.toLowerCase())
      }
      invalidatePosCache("categories")
      setEditingCategoryTarget(null)
      showAdminToast(`Category renamed to "${newUpper}"`)
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>
      alert(axiosErr.response?.data?.message || "Failed to rename category.")
    } finally {
      setSavingAdminAction(false)
    }
  }

  // Admin: Delete Category (either delete dishes too OR move dishes to GENERAL)
  async function handleConfirmDeleteCategory(deleteDishes: boolean) {
    if (!deletingCategoryTarget) return
    const targetUpper = deletingCategoryTarget.name.trim().toUpperCase()
    setSavingAdminAction(true)
    try {
      await api.delete(`/category/${encodeURIComponent(targetUpper)}?deleteDishes=${deleteDishes}`)
      setMenuItems((prev) => {
        const next = deleteDishes
          ? prev.filter((m) => (m.category || "").trim().toUpperCase() !== targetUpper)
          : prev.map((m) =>
              (m.category || "").trim().toUpperCase() === targetUpper
                ? { ...m, category: "GENERAL" }
                : m
            )
        globalCachedMenus = next
        setCached("menus", next)
        return next
      })
      setExplicitCategories((prev) => {
        const filtered = prev.filter((c) => c !== targetUpper)
        if (!deleteDishes && deletingCategoryTarget.count > 0 && !filtered.includes("GENERAL")) {
          filtered.push("GENERAL")
        }
        return filtered.sort()
      })
      if (selectedCategory.trim().toLowerCase() === targetUpper.toLowerCase()) {
        setSelectedCategory("all")
      }
      invalidatePosCache("categories")
      setDeletingCategoryTarget(null)
      showAdminToast(
        deleteDishes
          ? `Deleted category "${targetUpper}" and its dishes`
          : `Deleted category "${targetUpper}" (dishes moved to GENERAL)`
      )
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>
      alert(axiosErr.response?.data?.message || "Failed to delete category.")
    } finally {
      setSavingAdminAction(false)
    }
  }

  // When active table changes (skip duplicate fetch if init() already fetched this exact tableId)
  useEffect(() => {
    if (activeTableId && lastFetchedCartTableRef.current !== activeTableId) {
      const cachedCart = getCached<CartData>(`cart:${activeTableId}`, 60 * 1000)
      if (cachedCart && cachedCart.status !== "COMPLETED") {
        setCart(cachedCart)
      }
      fetchCart(activeTableId)
    }
  }, [activeTableId])

  // Single-pass computation for Categories, Category Counts, and Diet Totals (O(N) vs 5x loops)
  const { categories, categoryCounts, totalVegCount, totalNonVegCount } = useMemo(() => {
    const categoryMap = new Map<string, string>()
    const counts: Record<string, number> = {}
    let vegCount = 0
    let nonVegCount = 0

    explicitCategories.forEach((catName) => {
      const trimmed = catName.trim()
      if (trimmed) {
        const lowerKey = trimmed.toLowerCase()
        if (!categoryMap.has(lowerKey)) {
          categoryMap.set(lowerKey, trimmed.toUpperCase())
        }
      }
    })

    menuItems.forEach((item) => {
      const isVeg = item._isVeg !== undefined ? item._isVeg : computeIsDishVeg(item)
      if (isVeg) vegCount++
      else nonVegCount++

      if (item.category && item.category.trim()) {
        const trimmed = item.category.trim()
        const lowerKey = trimmed.toLowerCase()
        if (!categoryMap.has(lowerKey)) {
          categoryMap.set(lowerKey, trimmed.toUpperCase())
        }
        counts[lowerKey] = (counts[lowerKey] || 0) + 1
      }
    })

    return {
      categories: Array.from(categoryMap.values()).sort((a, b) => a.localeCompare(b)),
      categoryCounts: counts,
      totalVegCount: vegCount,
      totalNonVegCount: nonVegCount,
    }
  }, [menuItems, explicitCategories])

  // Helper to detect if a dish is Vegetarian or Non-Vegetarian
  function isDishVeg(item: MenuItem): boolean {
    return item._isVeg !== undefined ? item._isVeg : computeIsDishVeg(item)
  }

  // Fast indexed map of cart items for instant zero-latency O(1) lookups
  const cartItemsMap = useMemo(() => {
    const map = new Map<string, CartItem>()
    for (const item of cart.items) {
      const mId = typeof item.menuId === "object" ? item.menuId?._id : item.menuId
      if (mId) map.set(String(mId), item)
      if (item.name) map.set(item.name.trim().toLowerCase(), item)
      if (item._id) map.set(String(item._id), item)
    }
    return map
  }, [cart.items])

  // Helper to find if a menu item is already in the cart (instant O(1))
  const getCartItemInfo = (item: MenuItem): CartItem | null => {
    return cartItemsMap.get(item._id) || cartItemsMap.get(item.name.trim().toLowerCase()) || null
  }

  // Handle Category Selection with automatic Diet filter resolution (Instant response)
  const handleSelectCategory = (catName: string) => {
    const target = catName.trim().toLowerCase()
    setSelectedCategory(target)

    // If currently on "In Order", switch to "all" so category items show up
    if (dietFilter === "selected") {
      setDietFilter("all")
    }
  }

  // Filtered Menu Items (uses deferredSearch so typing never lags)
  const filteredMenuItems = useMemo(() => {
    const selectedCategoryTrimmed = selectedCategory.trim().toLowerCase()
    const searchTrimmed = deferredSearch.trim().toLowerCase()

    return menuItems.filter((item) => {
      const isVeg = isDishVeg(item)
      if (dietFilter === "veg" && !isVeg) return false
      if (dietFilter === "non_veg" && isVeg) return false
      if (dietFilter === "selected") {
        const inCart = cartItemsMap.has(item._id) || cartItemsMap.has(item.name.trim().toLowerCase())
        if (!inCart) return false
      }

      const itemCategoryTrimmed = item.category?.trim().toLowerCase() || ""

      const matchesCategory =
        selectedCategoryTrimmed === "all" ||
        itemCategoryTrimmed === selectedCategoryTrimmed

      const matchesSearch =
        searchTrimmed === "" ||
        item.name.toLowerCase().includes(searchTrimmed) ||
        itemCategoryTrimmed.includes(searchTrimmed)

      return matchesCategory && matchesSearch
    })
  }, [menuItems, selectedCategory, deferredSearch, dietFilter, cartItemsMap])

  // Partitioned lists for clean separate sections
  const vegDishes = useMemo(() => filteredMenuItems.filter((m) => isDishVeg(m)), [filteredMenuItems])
  const nonVegDishes = useMemo(() => filteredMenuItems.filter((m) => !isDishVeg(m)), [filteredMenuItems])

  // Add Item to Order (Instant 0ms Optimistic UI + background server sync)
  const handleAddItem = useCallback(async (menuItem: MenuItem) => {
    if (!activeTableId) {
      alert("Please select a dining table first.")
      return
    }

    setCart((prev) => {
      const existingIdx = prev.items.findIndex((it) => {
        const mId = typeof it.menuId === "object" ? it.menuId?._id : it.menuId
        return mId === menuItem._id
      })
      const nextItems =
        existingIdx >= 0
          ? prev.items.map((it, idx) =>
              idx === existingIdx ? { ...it, quantity: it.quantity + 1 } : it
            )
          : [
              ...prev.items,
              {
                _id: `opt_${menuItem._id}`,
                menuId: menuItem._id,
                name: menuItem.name,
                price: menuItem.price,
                quantity: 1,
                isManual: false,
                kitchenStatus: "NEW",
              },
            ]
      const updated = recalcOptimisticCart(nextItems, prev.gstEnabled, prev.serviceCharge, prev)
      setCached(`cart:${activeTableId}`, updated, false)
      return updated
    })

    try {
      const res = await api.post('/add/cart', {
        tableId: activeTableId,
        menuId: menuItem._id,
        quantity: 1,
      })
      if (res?.data?.data) {
        setCart(res.data.data)
        setCached(`cart:${activeTableId}`, res.data.data, false)
      }
    } catch (err) {
      console.error("Failed to add item to cart", err)
      fetchCart(activeTableId)
    }
  }, [activeTableId])

  // Add Manual Item
  async function handleAddManualItem(e: React.FormEvent) {
    e.preventDefault()
    if (!activeTableId) {
      alert("Please select a dining table first.")
      return
    }
    if (!manualName.trim() || !manualPrice) return

    setSubmittingManual(true)
    try {
      const res = await api.post('/add/cart', {
        tableId: activeTableId,
        isManual: true,
        name: manualName.trim(),
        price: Number(manualPrice),
        quantity: 1,
      })
      if (res?.data?.data) {
        setCart(res.data.data)
      }
      setManualName("")
      setManualPrice("")
      setShowManualItemModal(false)
    } catch (err) {
      console.error("Failed to add manual item", err)
    } finally {
      setSubmittingManual(false)
    }
  }

  // Update Item Quantity (Instant 0ms Optimistic UI + background server sync)
  const handleUpdateQuantity = useCallback(async (itemId: string, action: 'increase' | 'decrease', currentItem?: CartItem) => {
    if (!activeTableId) return

    // Enforce post-bill lock: never allow decreasing/removing items after bill is printed
    if (action === 'decrease' && isBillLocked) {
      alert("Bill has already been printed. Items cannot be reduced or removed after billing.")
      return
    }

    // If decreasing and quantity is 1, prompt user to cancel item or cancel whole bill
    if (action === 'decrease' && currentItem && currentItem.quantity <= 1) {
      setCancelItemTarget(currentItem)
      return
    }

    const delta = action === 'increase' ? 1 : -1
    const targetMenuId = typeof currentItem?.menuId === 'object' ? currentItem.menuId?._id : currentItem?.menuId
    const serverItemId = itemId.startsWith("opt_") && targetMenuId ? targetMenuId : itemId

    setCart((prev) => {
      const nextItems = prev.items
        .map((it) => {
          const mId = typeof it.menuId === 'object' ? it.menuId?._id : it.menuId
          if (it._id === itemId || (targetMenuId && mId === targetMenuId)) {
            const nextQty = it.quantity + delta
            return nextQty > 0 ? { ...it, quantity: nextQty } : null
          }
          return it
        })
        .filter(Boolean) as CartItem[]
      const updated = recalcOptimisticCart(nextItems, prev.gstEnabled, prev.serviceCharge, prev)
      setCached(`cart:${activeTableId}`, updated, false)
      return updated
    })

    try {
      const res = await api.post('/update/quantity', {
        tableId: activeTableId,
        itemId: serverItemId,
        action,
      })
      if (res?.data?.data) {
        setCart(res.data.data)
        setCached(`cart:${activeTableId}`, res.data.data, false)
      }
    } catch (err) {
      const axiosError = err as AxiosError<{ message?: string }>
      if (axiosError.response?.status === 403) {
        alert(axiosError.response.data?.message || "Bill is locked after printing.")
      }
      console.error("Failed to update quantity", err)
      fetchCart(activeTableId)
    }
  }, [activeTableId, isBillLocked])

  // Delete / Remove Item (Optimistic UI, blocked after bill print)
  async function handleDeleteItem(item: CartItem) {
    if (!activeTableId) return
    if (isBillLocked) {
      alert("Bill has already been printed. Items cannot be removed after printing the bill.")
      setCancelItemTarget(null)
      return
    }
    const targetMenuId = typeof item.menuId === 'object' ? item.menuId?._id : item.menuId
    setCancelItemTarget(null)

    setCart((prev) => {
      const nextItems = prev.items.filter((it) => {
        const mId = typeof it.menuId === 'object' ? it.menuId?._id : it.menuId
        if (item._id && it._id === item._id) return false
        if (targetMenuId && mId === targetMenuId) return false
        return true
      })
      const updated = recalcOptimisticCart(nextItems, prev.gstEnabled, prev.serviceCharge, prev)
      setCached(`cart:${activeTableId}`, updated, false)
      return updated
    })

    try {
      const res = await api.post('/remove/cart', {
        tableId: activeTableId,
        itemId: item._id?.startsWith("opt_") ? undefined : item._id,
        menuId: targetMenuId,
      })
      if (res?.data?.data) {
        setCart(res.data.data)
        setCached(`cart:${activeTableId}`, res.data.data, false)
      }
    } catch (err) {
      const axiosError = err as AxiosError<{ message?: string }>
      if (axiosError.response?.status === 403) {
        alert(axiosError.response.data?.message || "Items cannot be removed after printing the bill.")
      }
      console.error("Failed to remove item", err)
      fetchCart(activeTableId)
    }
  }

  // Cancel specific product
  async function handleCancelParticularProduct(targetItem: CartItem) {
    await handleDeleteItem(targetItem)
  }

  // Cancel Entire Bill for the active table (requires a logged reason — allowed even after bill print)
  async function handleCancelEntireBill() {
    if (!activeTableId) return
    const trimmedReason = cancelBillReason.trim()
    if (trimmedReason.length < 3) {
      alert("Please enter a valid cancellation reason (at least 3 characters).")
      return
    }

    setIsCancellingBill(true)
    try {
      await api.post('/cancel/order', {
        tableId: activeTableId,
        orderId: cart._id,
        reason: trimmedReason,
      })

      // Reset cart to empty state
      setCart({
        tableId: activeTableId,
        items: [],
        subtotal: 0,
        gstEnabled: true,
        gstAmount: 0,
        serviceCharge: 0,
        totalAmount: 0,
        status: "PENDING",
        billPrinted: false,
      })

      setCancelItemTarget(null)
      setShowCancelBillConfirm(false)
      setCancelBillReason("")
      navigateToTables(`Table ${tableDisplayNum} bill cancelled and table is now available.`)
    } catch (err) {
      console.error("Failed to cancel bill", err)
      const axiosError = err as AxiosError<{ message?: string }>
      alert(axiosError.response?.data?.message || "Failed to cancel bill. Please try again.")
    } finally {
      setIsCancellingBill(false)
    }
  }

  // Toggle GST (Optimistic UI, blocked after bill print)
  async function handleToggleGst() {
    if (!activeTableId) return
    if (isBillLocked) {
      alert("Bill has already been printed. GST cannot be changed after billing.")
      return
    }
    const nextGst = !cart.gstEnabled
    setCart((prev) => {
      const updated = recalcOptimisticCart(prev.items, nextGst, prev.serviceCharge, prev)
      setCached(`cart:${activeTableId}`, updated, false)
      return updated
    })
    try {
      const res = await api.post('/toggle/gst', {
        tableId: activeTableId,
        gstEnabled: nextGst,
      })
      if (res?.data?.data) {
        setCart(res.data.data)
        setCached(`cart:${activeTableId}`, res.data.data, false)
      }
    } catch (err) {
      console.error("Failed to toggle GST", err)
      fetchCart(activeTableId)
    }
  }

  // Send Order (KOT) & Redirect to Floors & Tables
  async function handleSendKot() {
    if (!activeTableId) return
    setSendingKot(true)
    try {
      const res = await api.post('/take/order', {
        tableId: activeTableId,
      })
      if (res?.data?.data) {
        setCart(res.data.data)
        // Refresh table status
        await fetchTables()
      }
      // Redirect to Floors & Tables as requested
      navigateToTables(`Order sent to Kitchen (KOT) for Table ${tableDisplayNum}!`)
    } catch (err) {
      console.error("Failed to send KOT", err)
      alert("Failed to send order to kitchen. Please try again.")
    } finally {
      setSendingKot(false)
    }
  }

  // Complete Payment (Cash, Card, UPI, Cheque)
  async function handleCompletePayment(paymentMethod: string) {
    if (!activeTableId) return
    setProcessingPayment(true)
    try {
      const res = await api.post('/pay/order', {
        tableId: activeTableId,
        paymentMethod,
      })
      if (res?.data?.data) {
        const completedOrder = res.data.data
        setPaidOrderData(completedOrder)

        // Directly print thermal receipt upon payment completion
        try {
          await handlePrintReceipt(completedOrder)
        } catch (err) {
          console.error("Auto print receipt error on payment", err)
        }

        // Reset current table cart so it's clean and available for next guests
        setCart({
          tableId: activeTableId,
          items: [],
          subtotal: 0,
          gstEnabled: true,
          gstAmount: 0,
          serviceCharge: 0,
          totalAmount: 0,
          status: "PENDING",
        })
        setShowPaymentModal(false)
        setPaymentSuccess(true)
        setRedirectCountdown(2) // 2-second snappy auto-redirect countdown
        await fetchTables()
      }
    } catch (err) {
      console.error("Failed to complete payment", err)
      const axiosError = err as AxiosError<{ message?: string }>
      alert(axiosError.response?.data?.message || "Failed to complete payment. Please try again.")
    } finally {
      setProcessingPayment(false)
    }
  }

  // Release table manually and redirect to floor plan (blocked after bill print)
  async function handleReleaseTable() {
    if (!activeTableId) return
    if (isBillLocked) {
      alert("Bill has already been printed. Please settle payment to release this table.")
      return
    }
    try {
      await api.post(`/tables/${activeTableId}/release`)
      navigateToTables(`Table ${tableDisplayNum} released and ready for next customer.`)
    } catch (err) {
      console.error("Failed to release table", err)
      const axiosError = err as AxiosError<{ message?: string }>
      alert(axiosError.response?.data?.message || "Failed to release table. Please try again.")
    }
  }

  const areaDisplayName = table?.areaName?.areaName || "Dining Area"
  const orderIdNumber = cart.orderNumber || (cart._id ? `#${cart._id.slice(-4).toUpperCase()}` : "#50")

  // High-Density Thermal Receipt Print Handler (TVS RP3160 Gold 80mm)
  const handlePrintReceipt = async (customReceipt?: CartData | null, redirectAfterPrint: boolean = true) => {
    const receipt = customReceipt || paidOrderData || cart
    if (!receipt || !receipt.items || receipt.items.length === 0) {
      alert("No order items available to print receipt.")
      return
    }

    const printWindow = window.open("", "_blank", "width=380,height=650")
    if (!printWindow) {
      window.print()
      if (redirectAfterPrint) {
        navigateToTables(`Bill printed for Table ${tableDisplayNum}.`)
      }
      return
    }

    // Automatically redirect to Floors & Tables once printing or saving as PDF is complete
    if (redirectAfterPrint) {
      let hasRedirected = false
      const triggerRedirect = () => {
        if (hasRedirected) return
        hasRedirected = true
        clearInterval(checkClosed)
        window.removeEventListener('message', handleMessage)
        navigateToTables(`Bill printed for Table ${tableDisplayNum}.`)
      }

      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type === 'POS_RECEIPT_PRINTED') {
          triggerRedirect()
        }
      }

      window.addEventListener('message', handleMessage)

      const checkClosed = setInterval(() => {
        try {
          if (!printWindow || printWindow.closed) {
            triggerRedirect()
          }
        } catch (e) {
          triggerRedirect()
        }
      }, 300)
    }

    try {
      const receiptInfo = branchReceiptInfo || (await getActiveBranchReceiptInfo())
      const rawOrderNo = receipt.orderNumber || orderIdNumber || "1"
      const rawToken = receipt.orderNumber?.replace(/\D/g, '') || orderIdNumber?.replace(/\D/g, '') || "65"
      const tokenNumber = rawToken.length > 3 ? rawToken.slice(-3) : rawToken || "65"

      const subtotalVal = receipt.subtotal || 0
      const gstVal = receipt.gstAmount || 0
      const totalVal = Math.ceil(receipt.totalAmount || (subtotalVal + gstVal))
      const roundOffVal = Math.round((totalVal - subtotalVal - gstVal) * 100) / 100

      const html = generateThermalReceiptHtml({
        receiptInfo,
        orderNumber: rawOrderNo,
        tokenNumber,
        orderType: "Dine-In",
        tableNumber: tableDisplayNum,
        customerName: "",
        cashierName: "biller",
        dateStr: new Date().toLocaleString("en-IN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        items: (receipt.items || []).map((it: any) => ({
          name: it.name,
          quantity: it.quantity,
          price: it.price,
        })),
        subtotal: subtotalVal,
        gstAmount: gstVal,
        gstRate: 5,
        roundOff: roundOffVal,
        grandTotal: totalVal,
        paymentMethod: receipt.paymentMethod,
      })

      printWindow.document.open()
      printWindow.document.write(html)
      printWindow.document.close()
    } catch (err) {
      console.error("Failed to generate thermal receipt", err)
      printWindow.close()
    }
  }

  const [isBilling, setIsBilling] = useState(false)

  // Direct Bill & Auto-Print Handler (Locks order immediately on backend + UI so items can NEVER be removed after billing!)
  const handleDirectBillAndPrint = async () => {
    if (!cart.items || cart.items.length === 0) {
      alert("No dishes in the ticket to bill.")
      return
    }

    setIsBilling(true)
    const lockedCart: CartData = { ...cart, billPrinted: true }
    setCart(lockedCart)
    if (activeTableId) {
      setCached(`cart:${activeTableId}`, lockedCart, false)
    }

    try {
      // 1. Persist billPrinted lock on backend FIRST so table is guaranteed OCCUPIED + Unsettled + Locked before returning to Floors & Tables
      if (activeTableId) {
        try {
          const res = await api.post('/bill/print', { tableId: activeTableId, orderId: cart._id })
          if (res?.data?.data) {
            setCart(res.data.data)
            setCached(`cart:${activeTableId}`, res.data.data, false)
          }
          invalidatePosCache("tables:")
        } catch (e) {
          console.warn("Failed to mark bill printed:", e)
        }

        if (hasPendingItems) {
          api.post('/take/order', { tableId: activeTableId }).catch(() => {})
        }
      }

      // 2. Launch thermal print dialog (redirects back to Floors & Tables once printed)
      handlePrintReceipt(lockedCart)
    } catch (err) {
      console.error("Failed to print bill", err)
      alert("Failed to print bill. Please try again.")
    } finally {
      setIsBilling(false)
    }
  }

  // Check if cart has pending items (NEW)
  const hasPendingItems =
    cart.items.length > 0 &&
    (cart.items.some((i) => i.kitchenStatus === "NEW" || !i.kitchenStatus) ||
      cart.status === "PENDING")

  // Stable callback so all 459 memoized PosDishCard components NEVER re-render unnecessarily
  const handleCancelItemTarget = useCallback((target: CartItem) => {
    if (isBillLocked) {
      alert("Bill has already been printed. Items cannot be removed after printing the bill.")
      return
    }
    setCancelItemTarget(target)
  }, [isBillLocked])

  // Render a dish card with selection state, badge and quick-stepper
  const renderDishCard = (item: MenuItem, isVegDish: boolean) => {
    const inCart = getCartItemInfo(item)
    const qty = inCart ? (inCart.quantity || 1) : 0
    const itemId = inCart?._id || (typeof inCart?.menuId === 'object' ? inCart?.menuId?._id : inCart?.menuId) || item._id

    return (
      <PosDishCard
        key={item._id}
        item={item}
        isVegDish={isVegDish}
        qty={qty}
        inCart={inCart}
        itemId={itemId}
        isBillLocked={isBillLocked}
        canOrder={Boolean(activeTableId)}
        canManageMenu={canManageMenu}
        onAddItem={handleAddItem}
        onUpdateQuantity={handleUpdateQuantity}
        onCancelItemTarget={handleCancelItemTarget}
        onEditMenuItem={openEditMenuItem}
        onDeleteMenuItem={openDeleteMenuItem}
      />
    )
  }

  const totalCartItemsQty = cart.items.reduce((acc, i) => acc + (i.quantity || 1), 0)

  return (
    <div className="flex-1 h-full max-h-full min-h-0 flex flex-col md:flex-row bg-slate-50 relative overflow-hidden w-full min-w-0 max-w-full font-sans">
      
      {/* 1. LEFT COLUMN: MENU */}
      <div className={`flex-1 flex flex-col min-h-0 min-w-0 h-full ${activeTableId ? "md:border-r border-slate-200" : ""} bg-white overflow-hidden`}>
        
        {/* Menu Header & Toolbar (Two Clear, Equal-Height Rows) */}
        <div className="px-4 py-3 border-b border-slate-200 space-y-3 shrink-0 min-w-0 w-full bg-white">
          {/* Row 1: Title + Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
            <h2 className="text-[22px] font-bold text-slate-900 tracking-tight flex items-center gap-2 shrink-0">
              <span className="w-9 h-9 bg-[#fdf2f2] border border-[#fde8e8] rounded-xl text-[#e02424] flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 11V9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2"/><path d="M3 11v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M7 11v4"/><path d="M11 11v4"/><path d="M15 11v4"/><path d="M19 11v4"/><path d="M5 7V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2"/><path d="M2 19h20"/>
                </svg>
              </span>
              <span>Menu</span>
            </h2>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => navigateToTables()}
                className="min-h-10 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 transition flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 shadow-2xs cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                title="Return to Floors & Tables"
              >
                <FiArrowLeft size={14} className="shrink-0" />
                <span>Floors & Tables</span>
              </button>

              <Link
                href="/user-dashboard/menu-management"
                className="min-h-10 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-[#e02424] transition flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 shadow-2xs whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
              >
                <FiPlus size={14} className="text-[#e02424] shrink-0" />
                <span>Add / Manage Dishes</span>
              </Link>

              {activeTableId && (
                <button
                  type="button"
                  onClick={() => setShowManualItemModal(true)}
                  className="min-h-10 px-3 py-2 text-xs font-bold uppercase tracking-wide text-[#e02424] bg-[#fdf2f2] border border-[#fde8e8] hover:bg-[#fde8e8] transition-colors flex items-center gap-1.5 cursor-pointer rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                >
                  <FiPlus size={14} className="shrink-0" />
                  <span>Manual Item</span>
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Search Bar + Diet Filters (Equal Heights, Neatly Wrapping) */}
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            {/* Search Bar */}
            <div className="relative group flex-1 min-w-[200px]">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500 group-focus-within:text-[#e02424] transition-colors">
                <FiSearch size={16} />
              </div>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu items..."
                className="block w-full min-h-10 pl-9 pr-9 py-2 border border-slate-200 rounded-xl bg-slate-50 placeholder-slate-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#e02424]/30 focus:border-[#e02424] transition-all text-sm font-medium text-slate-900"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  title="Clear search"
                >
                  <FiX size={16} />
                </button>
              )}
            </div>

            {/* Diet Segmented Switch */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 shrink-0 max-w-full">
              <button
                type="button"
                onClick={() => setDietFilter("all")}
                className={`min-h-8 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] ${
                  dietFilter === "all"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All ({menuItems.length})
              </button>

              <button
                type="button"
                onClick={() => setDietFilter("veg")}
                className={`min-h-8 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  dietFilter === "veg"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-emerald-700 hover:bg-emerald-50"
                }`}
              >
                <span className="w-3 h-3 rounded-[2px] border border-current flex items-center justify-center shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                </span>
                <span>Veg ({totalVegCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setDietFilter("non_veg")}
                className={`min-h-8 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 ${
                  dietFilter === "non_veg"
                    ? "bg-rose-700 text-white shadow-xs"
                    : "text-rose-700 hover:bg-rose-50"
                }`}
              >
                <span className="w-3 h-3 rounded-[2px] border border-current flex items-center justify-center shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                </span>
                <span>Non-Veg ({totalNonVegCount})</span>
              </button>

              {activeTableId && (
                <button
                  type="button"
                  onClick={() => setDietFilter("selected")}
                  className={`min-h-8 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] ${
                    dietFilter === "selected"
                      ? "bg-[#e02424] text-white shadow-xs"
                      : "text-slate-700 hover:text-[#e02424] hover:bg-red-50"
                  }`}
                >
                  <FiCheckCircle size={13} className={`shrink-0 ${dietFilter === "selected" ? "text-white" : "text-[#e02424]"}`} />
                  <span>In Order ({cart.items.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile/Small-Tablet Horizontal Category Strip (< md) */}
          <div className="flex md:hidden items-center gap-2 overflow-x-auto scrollbar-none pb-1">
            <button
              type="button"
              onClick={() => handleSelectCategory("all")}
              className={`min-h-10 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory.trim().toLowerCase() === "all"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              All ({menuItems.length})
            </button>
            {categories.map((cat) => {
              const normalized = cat.trim().toLowerCase()
              const count = categoryCounts[normalized] || 0
              const isSelected = selectedCategory.trim().toLowerCase() === normalized
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`min-h-10 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? "bg-[#e02424] text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {cat} ({count})
                </button>
              )
            })}
          </div>
        </div>

        {/* Menu Body: Left Categories Column (md+) + Right Dishes Grid */}
        <div className="flex-1 flex flex-row min-h-0 min-w-0 overflow-hidden">
          
          {/* 🏷️ CATEGORIES SIDEBAR ON THE LEFT (Static, ~260px, Full Names at 14px, Right-Aligned Counts) */}
          <div className="hidden md:flex md:w-[244px] min-[1440px]:w-[260px] shrink-0 border-r border-slate-200 bg-slate-50/80 flex-col h-full min-h-0 overflow-hidden select-none">
            <div className="px-3 py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-2 shrink-0">
              <span className="text-[14px] font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <FiLayers className="text-[#e02424] shrink-0" size={15} />
                <span>Categories</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {canManageMenu && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewCategoryInput("")
                      setShowAddCategoryModal(true)
                    }}
                    className="w-7 h-7 rounded-lg bg-[#fdf2f2] hover:bg-[#e02424] text-[#e02424] hover:text-white border border-[#fde8e8] flex items-center justify-center transition cursor-pointer"
                    title="Add new category"
                  >
                    <FiPlus size={14} />
                  </button>
                )}
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0 tabular-nums">
                  {categories.length + 1}
                </span>
              </div>
            </div>

            {/* Scrollable category list (scrollbar hidden, scrolling preserved) */}
            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none p-2 space-y-1">
              <button
                type="button"
                onClick={() => handleSelectCategory("all")}
                className={`w-full min-h-10 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[14px] font-bold uppercase tracking-wide transition cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] ${
                  selectedCategory.trim().toLowerCase() === "all"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                <span className="leading-snug whitespace-normal break-words">All Categories</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold shrink-0 tabular-nums ${
                    selectedCategory.trim().toLowerCase() === "all"
                      ? "bg-white/20 text-white"
                      : "bg-slate-200/90 text-slate-700"
                  }`}
                >
                  {menuItems.length}
                </span>
              </button>

              {categories.map((cat) => {
                const normalized = cat.trim().toLowerCase()
                const count = categoryCounts[normalized] || 0
                const isSelected = selectedCategory.trim().toLowerCase() === normalized

                return (
                  <div
                    key={cat}
                    className={`group w-full min-h-10 flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-[14px] font-semibold uppercase tracking-wide transition text-left ${
                      isSelected
                        ? "bg-[#e02424] text-white shadow-xs"
                        : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectCategory(cat)}
                      className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none"
                    >
                      <span className="leading-snug whitespace-normal break-words block" title={cat}>
                        {cat}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {canManageMenu && (
                        <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingCategoryTarget(cat)
                              setEditCategoryInput(cat)
                            }}
                            className={`w-6 h-6 rounded-md flex items-center justify-center transition cursor-pointer ${
                              isSelected
                                ? "hover:bg-white/25 text-white"
                                : "hover:bg-white text-slate-500 hover:text-slate-900"
                            }`}
                            title={`Rename ${cat}`}
                          >
                            <FiEdit2 size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeletingCategoryTarget({ name: cat, count })
                            }}
                            className={`w-6 h-6 rounded-md flex items-center justify-center transition cursor-pointer ${
                              isSelected
                                ? "hover:bg-white/25 text-white"
                                : "hover:bg-red-50 text-slate-500 hover:text-[#e02424]"
                            }`}
                            title={`Delete ${cat}`}
                          >
                            <FiTrash2 size={12} />
                          </button>
                        </div>
                      )}
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-bold shrink-0 tabular-nums ${
                          isSelected
                            ? "bg-white/25 text-white"
                            : "bg-slate-200/90 text-slate-700"
                        }`}
                      >
                        {count}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 🍽️ RIGHT: Dishes Grid (ONLY this pane scrolls) */}
          <div className="flex-1 min-h-0 h-full overflow-y-auto p-4 pb-24 md:pb-6 bg-slate-50/60 space-y-6 min-w-0">
            {/* Active Category Banner (if filtered) */}
            {selectedCategory.trim().toLowerCase() !== "all" && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-xl border border-slate-200 text-xs shadow-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-slate-600 font-semibold">Category:</span>
                  <span className="uppercase text-[#e02424] font-bold break-words">{selectedCategory}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#fdf2f2] text-[#e02424] font-bold border border-[#fde8e8] shrink-0">
                    {filteredMenuItems.length} dishes
                  </span>
                  {dietFilter !== "all" && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold uppercase border border-slate-200">
                      Filter: {dietFilter.replace("_", " ")}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all")
                    if (dietFilter === "selected") setDietFilter("all")
                  }}
                  className="min-h-8 px-2 text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer hover:underline shrink-0"
                >
                  <FiX size={14} /> View All Dishes
                </button>
              </div>
            )}

            {/* Menu Items Grid with Separate Veg & Non-Veg Sections */}
            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-36 rounded-xl bg-white border border-slate-200 p-4 animate-pulse flex flex-col justify-between" />
                ))}
              </div>
            ) : filteredMenuItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-slate-600 bg-white rounded-2xl border border-slate-200 p-6 text-center">
                <p className="font-bold tracking-tight text-slate-800 text-sm">
                  {dietFilter === "selected"
                    ? "No items selected in this order yet"
                    : selectedCategory.trim().toLowerCase() !== "all"
                    ? `No ${dietFilter === "veg" ? "Vegetarian " : dietFilter === "non_veg" ? "Non-Vegetarian " : ""}dishes found in ${selectedCategory.toUpperCase()}`
                    : "No menu items found"}
                </p>
                <p className="text-xs text-slate-600 mt-2 max-w-sm text-center">
                  {dietFilter === "selected"
                    ? "Click on any dish from the menu to add it to the order."
                    : "Try switching diet filters or select another category."}
                </p>
                <div className="flex items-center gap-2 mt-4 flex-wrap justify-center">
                  {dietFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setDietFilter("all")}
                      className="min-h-10 px-4 py-2 bg-[#e02424] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer hover:bg-[#c81e1e]"
                    >
                      Show All Diet ({menuItems.length})
                    </button>
                  )}
                  {selectedCategory.trim().toLowerCase() !== "all" && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory("all")}
                      className="min-h-10 px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer hover:bg-slate-900"
                    >
                      View All Categories
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* 🟢 VEGETARIAN DISHES SECTION */}
                {(dietFilter === "all" || dietFilter === "veg" || dietFilter === "selected") && vegDishes.length > 0 && (
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-center justify-between pb-2 border-b border-emerald-200/80">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-sm border-2 border-emerald-600 flex items-center justify-center bg-white shadow-2xs shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                        </span>
                        <h3 className="text-[18px] font-bold text-emerald-950 uppercase tracking-wider">
                          Vegetarian Dishes
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {vegDishes.length} items
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
                      {vegDishes.map((item) => renderDishCard(item, true))}
                    </div>
                  </div>
                )}

                {/* 🔴 NON-VEGETARIAN DISHES SECTION */}
                {(dietFilter === "all" || dietFilter === "non_veg" || dietFilter === "selected") && nonVegDishes.length > 0 && (
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-center justify-between pb-2 border-b border-rose-200/80">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-sm border-2 border-rose-700 flex items-center justify-center bg-white shadow-2xs shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-700" />
                        </span>
                        <h3 className="text-[18px] font-bold text-rose-950 uppercase tracking-wider">
                          Non-Vegetarian Dishes
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          {nonVegDishes.length} items
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
                      {nonVegDishes.map((item) => renderDishCard(item, false))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

      </div>

      {/* MOBILE FLOATING ORDER BAR (< md screens — only shown when a table is selected) */}
      {activeTableId && (
      <div className="md:hidden fixed bottom-3 inset-x-3 z-30">
        <button
          type="button"
          onClick={() => setShowMobileCart(true)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 active:scale-98 transition cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#e02424] flex items-center justify-center font-black text-xs shrink-0">
              {tableDisplayNum}
            </span>
            <div className="text-left min-w-0">
              <p className="text-xs font-black leading-tight truncate">
                {totalCartItemsQty > 0 ? `${totalCartItemsQty} Items in Order` : "View Table Order"}
              </p>
              <p className="text-xs text-slate-300 font-medium">
                {isBillLocked ? "Bill Printed • Tap to Pay" : "Tap to Review, Bill or Pay"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-sm font-black text-amber-300 tabular-nums">
              ₹{(cart.totalAmount || 0).toFixed(2)}
            </span>
            <FiShoppingBag size={16} className="text-red-400" />
          </div>
        </button>
      </div>
      )}

      {/* MOBILE BACKDROP WHEN ORDER DRAWER IS OPEN */}
      {activeTableId && showMobileCart && (
        <div
          onClick={() => setShowMobileCart(false)}
          className="md:hidden fixed inset-0 bg-black/50 backdrop-blur-xs z-40"
        />
      )}

      {/* 2. RIGHT COLUMN: CURRENT ORDER PANEL (Only shown when a table is selected via ?tableId=...) */}
      {activeTableId && (
      <div
        className={`${
          showMobileCart ? "fixed inset-y-0 right-0 flex w-[92vw] max-w-[360px] shadow-2xl z-50" : "hidden md:flex"
        } md:relative md:w-[336px] min-[1440px]:w-[360px] flex-col bg-white border-l border-slate-200 h-full max-h-full shrink-0 min-h-0 min-w-0 overflow-y-auto md:overflow-hidden md:z-20`}
      >
        
        {/* Compact Table Header (Maximizes vertical space for Order Items on smaller Windows POS monitors) */}
        <div className="px-3 py-2 bg-white border-b border-slate-200 space-y-1.5 shrink-0 min-w-0 z-20">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 bg-[#e02424] rounded-lg flex items-center justify-center text-white shadow-xs shrink-0">
                <span className="text-[11px] font-extrabold leading-none">{tableDisplayNum}</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className="text-[13px] font-bold text-slate-900 tracking-tight leading-tight">Order Details</h2>
                  {cart.items.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-[#fdf2f2] text-[#e02424] border border-[#fde8e8] shrink-0 whitespace-nowrap leading-none">
                      {totalCartItemsQty} items
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block leading-tight mt-0.5 truncate">
                  {areaDisplayName}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (showMobileCart) {
                  setShowMobileCart(false)
                } else {
                  navigateToTables()
                }
              }}
              className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 rounded-lg transition-colors text-slate-600 hover:text-slate-900 group cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
              title={showMobileCart ? "Close Order Panel" : "Back to Floors & Tables"}
            >
              <FiX size={16} className="group-hover:rotate-90 transition-transform" />
            </button>
          </div>

          {/* Compact Single-Line Action Strip & Bill-Printed Lock Notice */}
          {isBillLocked && cart.items.length > 0 ? (
            <div
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold"
              title="Bill Printed — Item Removal Locked"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <FiLock size={12} className="text-amber-700 shrink-0" />
                <span className="truncate">Bill Printed • Locked</span>
              </div>
              {cart.status !== "COMPLETED" && (
                <button
                  type="button"
                  onClick={() => {
                    setCancelBillReason("")
                    setShowCancelBillConfirm(true)
                  }}
                  className="h-6 px-2 text-[11px] font-bold uppercase rounded-md bg-[#e02424] text-white hover:bg-[#c81e1e] transition cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                  title="Cancel printed bill (reason required)"
                >
                  <FiTrash2 size={11} className="shrink-0" />
                  <span>Cancel Bill</span>
                </button>
              )}
            </div>
          ) : (cart.items.length > 0 || table?.availabilityStatus === "OCCUPIED") && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {cart.items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCancelBillReason("")
                    setShowCancelBillConfirm(true)
                  }}
                  className="h-7 px-2.5 text-[11px] font-bold uppercase rounded-lg bg-[#fdf2f2] text-[#e02424] border border-[#fde8e8] hover:bg-[#fde8e8] transition cursor-pointer flex items-center gap-1 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                  title="Cancel this order / bill completely"
                >
                  <FiTrash2 size={11} className="shrink-0" />
                  <span>Cancel Bill</span>
                </button>
              )}
              {table?.availabilityStatus === "OCCUPIED" && (
                <button
                  type="button"
                  onClick={handleReleaseTable}
                  className="h-7 px-2.5 text-[11px] font-bold uppercase rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                  title="Mark this table as available and clear cart"
                >
                  Release
                </button>
              )}
            </div>
          )}
        </div>

        {/* Order Items List — Spacious vertical area with visible sleek scrollbar for Windows POS screens */}
        <div className="flex-1 min-h-[190px] overflow-y-auto px-2.5 py-2 space-y-1.5 min-w-0 bg-slate-50/40">
          {cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full p-5 text-center space-y-2.5">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-500 border border-slate-200/80">
                <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/>
                  <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
                </svg>
              </div>
              <div className="space-y-1">
                <p className="font-bold tracking-tight text-slate-900 text-sm">Table {tableDisplayNum} is Ready</p>
                <p className="text-xs text-slate-600 leading-relaxed max-w-[240px]">
                  Click dishes to place an order, or return to Floor & Tables to seat other customers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateToTables()}
                className="min-h-9 px-4 py-2 bg-[#e02424] hover:bg-[#c81e1e] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] focus-visible:ring-offset-1"
              >
                <FiArrowLeft size={14} /> Return to Floors & Tables
              </button>
            </div>
          ) : (
            cart.items.map((item, index) => {
              const itemId = item._id || (typeof item.menuId === 'object' ? item.menuId?._id : item.menuId) || String(index)
              const itemTotal = (item.price * item.quantity).toFixed(2)
              const isOrdered = item.kitchenStatus && item.kitchenStatus !== "NEW"

              return (
                <div
                  key={itemId}
                  className={`px-2.5 py-1.5 rounded-lg border transition-all flex items-center justify-between gap-2 min-w-0 ${
                    isOrdered
                      ? "bg-slate-50 border-slate-200"
                      : "bg-white border-slate-200/90 hover:border-red-200"
                  }`}
                >
                  {/* Left: Dish name + compact unit price & status */}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-slate-900 text-[13px] leading-tight whitespace-normal break-words" title={item.name}>
                      {item.name}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums leading-none">
                        ₹{Number(item.price).toFixed(2)}
                      </span>
                      {item.isManual && (
                        <span className="inline-flex items-center px-1 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 uppercase leading-none">
                          Manual
                        </span>
                      )}
                      {isOrdered && (
                        <span className="inline-flex items-center px-1 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase leading-none">
                          {item.kitchenStatus}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Compact Stepper + Line Total + Delete/Lock */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200/80 shrink-0">
                      {!isBillLocked && (
                        <button
                          type="button"
                          onClick={() => {
                            if (item.quantity <= 1) {
                              setCancelItemTarget(item)
                            } else {
                              handleUpdateQuantity(itemId, 'decrease', item)
                            }
                          }}
                          className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-white text-slate-600 hover:text-[#e02424] transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                          title="Decrease or cancel dish"
                        >
                          <FiMinus size={11} />
                        </button>
                      )}
                      <span className="min-w-5 px-1 text-center font-bold text-slate-900 text-[12px] tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(itemId, 'increase', item)}
                        className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-white text-slate-600 hover:text-[#e02424] transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                        title="Increase"
                      >
                        <FiPlus size={11} />
                      </button>
                    </div>

                    <span className="min-w-[54px] text-right font-bold text-slate-900 text-[13px] tabular-nums whitespace-nowrap shrink-0">
                      ₹{itemTotal}
                    </span>

                    {isBillLocked ? (
                      <span
                        className="w-6 h-6 flex items-center justify-center text-amber-600 shrink-0"
                        title="Locked after bill print"
                      >
                        <FiLock size={13} />
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCancelItemTarget(item)}
                        className="w-6 h-6 flex items-center justify-center rounded-md text-slate-400 hover:text-[#e02424] hover:bg-[#fdf2f2] transition-colors active:scale-95 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                        title="Cancel or remove dish"
                      >
                        <FiTrash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Compact Billing Section (Fixed at Bottom, leaves maximum height for Order Items) */}
        <div className="border-t border-slate-200 bg-white px-3 py-2.5 shrink-0 shadow-sm space-y-2 z-10 min-w-0">
          {/* Subtotal & Taxes breakdown */}
          <div className="space-y-1 text-[11px]">
            <div className="flex items-center justify-between leading-tight">
              <span className="font-semibold uppercase tracking-wide text-slate-600">Subtotal</span>
              <span className="font-bold text-slate-900 text-[12px] tabular-nums">
                ₹{(cart.subtotal || 0).toFixed(2)}
              </span>
            </div>

            {/* GST 5% Toggle Switch inline (disabled once bill is printed) */}
            <div className="flex items-center justify-between leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 uppercase tracking-wide">Apply GST (5%)</span>
                <label className={`relative inline-flex items-center ${isBillLocked ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                  <input
                    type="checkbox"
                    checked={cart.gstEnabled}
                    disabled={isBillLocked}
                    onChange={handleToggleGst}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4 bg-slate-200 rounded-full peer peer-checked:bg-[#e02424] peer-focus-visible:ring-2 peer-focus-visible:ring-[#e02424] transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:after:translate-x-4 shadow-inner" />
                </label>
              </div>
              <span className="font-bold text-slate-800 text-[12px] tabular-nums">
                {cart.gstEnabled ? `₹${(cart.gstAmount || 0).toFixed(2)}` : "₹0.00"}
              </span>
            </div>

            <div className="flex items-center justify-between leading-tight">
              <span className="font-semibold uppercase tracking-wide text-slate-600">Service Charge</span>
              <span className="font-bold text-slate-800 text-[12px] tabular-nums">₹{(cart.serviceCharge || 0).toFixed(2)}</span>
            </div>
          </div>

          {/* Total Amount Payable */}
          <div className="pt-1.5 border-t border-dashed border-slate-200 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Total Payable
            </span>
            <span className="text-[20px] font-extrabold text-[#e02424] tracking-tight tabular-nums leading-none">
              ₹{(cart.totalAmount || 0).toFixed(2)}
            </span>
          </div>

          {/* Slim Live Kitchen Status Strip (if order is active in kitchen) */}
          {cart.status && cart.status !== "PENDING" && cart.status !== "COMPLETED" && cart.items.length > 0 && (
            <div className="rounded-lg px-2.5 py-1 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <div
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    cart.status === "READY"
                      ? "bg-emerald-400 animate-bounce"
                      : cart.status === "PREPARING"
                      ? "bg-amber-400 animate-pulse"
                      : "bg-red-400 animate-ping"
                  }`}
                />
                <p className="text-[11px] font-semibold text-slate-100 truncate">
                  {cart.status === "READY"
                    ? "Ready to Serve!"
                    : cart.status === "PREPARING"
                    ? "Kitchen: In Preparation"
                    : "Kitchen Queue"}
                </p>
              </div>

              <Link
                href="/user-dashboard/kitchen"
                className="h-6 rounded-md bg-white/15 hover:bg-white/25 px-2 text-[11px] font-bold uppercase tracking-wide text-white transition flex items-center gap-1 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>KDS</span>
                <FiArrowRight size={11} />
              </Link>
            </div>
          )}

          {/* Actions: KOT / BILL / PAY */}
          <div className="space-y-1.5">
            {hasPendingItems ? (
              <button
                type="button"
                onClick={handleSendKot}
                disabled={cart.items.length === 0 || sendingKot || cart.status === "COMPLETED"}
                className="w-full h-9 bg-[#e02424] hover:bg-[#c81e1e] text-white px-3 rounded-lg font-bold uppercase tracking-wider text-[11px] transition-all shadow-xs active:scale-95 flex items-center justify-center cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] focus-visible:ring-offset-1"
              >
                <RiFireLine className="mr-1.5 text-sm animate-pulse" />
                {sendingKot
                  ? "Sending to Kitchen..."
                  : cart.status === "ORDERED" || cart.status === "PREPARING" || cart.status === "READY"
                  ? "Send New Items to Kitchen ➔"
                  : "Order & Send to Kitchen (KOT) ➔"}
              </button>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDirectBillAndPrint}
                disabled={cart.items.length === 0 || cart.status === "COMPLETED" || isBilling}
                className="h-9 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-200 px-2.5 rounded-lg font-bold uppercase tracking-wider text-[11px] transition-all flex items-center justify-center cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424]"
                title="Print Bill Directly (TVS RP3160)"
              >
                <FiPrinter className={`mr-1.5 text-xs ${isBilling ? "animate-spin text-[#e02424]" : ""}`} />
                {isBilling ? "Printing..." : cart.billPrinted ? "Reprint Bill" : "Bill"}
              </button>

              <button
                type="button"
                onClick={() => setShowPaymentModal(true)}
                disabled={cart.items.length === 0 || cart.status === "COMPLETED"}
                className="w-full h-9 bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 rounded-lg font-bold uppercase tracking-wider text-[11px] transition-all shadow-xs active:scale-95 disabled:opacity-40 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
              >
                <FiCheckCircle className="mr-1.5 text-xs" />
                Pay
              </button>
            </div>
          </div>
        </div>

      </div>
      )}

      {/* 2.5 CANCEL ITEM OR ALL BILL MODAL */}
      <AnimatePresence>
        {cancelItemTarget && (
          <div
            onClick={() => setCancelItemTarget(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-sans"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-[420px] shadow-2xl overflow-hidden border border-slate-200"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2f2] border border-[#fde8e8] text-[#e02424] flex items-center justify-center shrink-0">
                    <FiAlertCircle size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[16px] font-bold text-slate-900 leading-snug">
                      Remove Item or Cancel Bill
                    </h3>
                    <p className="text-[12px] font-medium text-slate-500 mt-0.5">
                      Table {tableDisplayNum}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelItemTarget(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                  title="Close"
                >
                  <FiX size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Selected Item
                  </p>
                  <div className="flex items-baseline justify-between gap-3 mt-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h4 className="text-[15px] font-bold text-slate-900 leading-snug break-words">
                        {cancelItemTarget.name}
                      </h4>
                      {cancelItemTarget.quantity > 1 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-[11px] font-semibold tabular-nums shrink-0">
                          ×{cancelItemTarget.quantity}
                        </span>
                      )}
                    </div>
                    <span className="text-[16px] font-bold text-[#e02424] tabular-nums shrink-0">
                      ₹{(Number(cancelItemTarget.price) * (cancelItemTarget.quantity || 1)).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-[13px] font-normal text-slate-600 leading-relaxed mt-2.5">
                    Remove only this item from the order, or cancel the entire bill for this table.
                  </p>
                </div>

                {/* Actions */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => handleCancelParticularProduct(cancelItemTarget)}
                    className="w-full h-11 px-4 rounded-xl bg-[#fdf2f2] hover:bg-[#fde8e8] text-[#e02424] border border-red-200 font-semibold text-[13px] flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.99]"
                  >
                    <FiTrash2 size={15} />
                    <span>Remove This Item Only</span>
                  </button>

                  <button
                    type="button"
                    disabled={isCancellingBill}
                    onClick={() => {
                      setCancelItemTarget(null)
                      setCancelBillReason("")
                      setShowCancelBillConfirm(true)
                    }}
                    className="w-full h-11 px-4 rounded-xl bg-[#e02424] hover:bg-[#c81e1e] text-white font-semibold text-[13px] flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.99] shadow-xs disabled:opacity-50"
                  >
                    <FiX size={15} />
                    <span>Cancel Entire Bill</span>
                  </button>
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCancelItemTarget(null)}
                  className="w-full h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[13px] transition cursor-pointer text-center"
                >
                  Keep Item
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CANCEL ENTIRE BILL CONFIRMATION MODAL (Requires Mandatory Reason) */}
      <AnimatePresence>
        {showCancelBillConfirm && (
          <div
            onClick={() => {
              setShowCancelBillConfirm(false)
              setCancelBillReason("")
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-sans"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-[440px] shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2f2] border border-[#fde8e8] text-[#e02424] flex items-center justify-center shrink-0">
                    <FiAlertCircle size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[16px] font-bold text-slate-900 leading-snug">
                      {isBillLocked ? "Cancel Printed Bill" : "Cancel Entire Bill"}
                    </h3>
                    <p className="text-[12px] text-slate-500 font-medium mt-0.5 tabular-nums">
                      Table {tableDisplayNum} • ₹{(cart.totalAmount || 0).toFixed(2)} ({cart.items.length} items)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelBillConfirm(false)
                    setCancelBillReason("")
                  }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                  title="Close"
                >
                  <FiX size={18} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {isBillLocked ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[12px] text-amber-900 font-medium flex items-start gap-2 leading-relaxed">
                    <FiLock size={14} className="text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      This bill has already been printed. Enter a <strong>cancellation reason</strong> — it will be permanently logged in Order History.
                    </span>
                  </div>
                ) : (
                  <p className="text-[13px] text-slate-600 leading-relaxed">
                    Cancel the bill for <strong className="text-slate-900">Table {tableDisplayNum}</strong>? The order will be logged as <strong className="text-[#e02424]">Cancelled</strong> in Order History and the table will be freed.
                  </p>
                )}

                {/* Quick Reason Chips */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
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
                        onClick={() => setCancelBillReason(preset)}
                        className={`px-2.5 py-1.5 rounded-lg text-[12px] font-semibold border transition cursor-pointer ${
                          cancelBillReason === preset
                            ? "bg-[#fdf2f2] text-[#e02424] border-red-300"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mandatory Cancellation Reason Input */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-semibold text-slate-800 block">
                    Cancellation Reason <span className="text-[#e02424]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={cancelBillReason}
                    onChange={(e) => setCancelBillReason(e.target.value)}
                    placeholder="Enter exact reason for cancelling this bill (required)..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] text-[13px] text-slate-800 resize-none"
                    autoFocus
                  />
                  {cancelBillReason.trim().length > 0 && cancelBillReason.trim().length < 3 && (
                    <p className="text-[12px] text-[#e02424] font-semibold">
                      Please enter at least 3 characters.
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelBillConfirm(false)
                    setCancelBillReason("")
                  }}
                  className="h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[13px] transition cursor-pointer text-center"
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  disabled={isCancellingBill || cancelBillReason.trim().length < 3}
                  onClick={handleCancelEntireBill}
                  className="h-10 px-4 rounded-xl bg-[#e02424] hover:bg-[#c81e1e] text-white font-semibold text-[13px] flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.99] shadow-xs disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <FiTrash2 size={14} />
                  <span>{isCancellingBill ? "Cancelling..." : "Cancel Bill"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. ADD MANUAL ITEM MODAL (EXACT PETPOOJA SCREENSHOT 4) */}
      <AnimatePresence>
        {showManualItemModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-100"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-black text-slate-900 tracking-tight">Add Manual Item</h3>
                <button
                  onClick={() => setShowManualItemModal(false)}
                  className="text-slate-400 hover:text-slate-900 cursor-pointer"
                >
                  <FiX size={20} />
                </button>
              </div>

              <form onSubmit={handleAddManualItem} className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="e.g. Special Dessert"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#e02424] focus:border-transparent outline-none transition-all font-bold text-slate-800 placeholder:font-normal text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#e02424] focus:border-transparent outline-none transition-all font-bold text-slate-800 placeholder:font-normal text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingManual}
                  className="w-full bg-[#e02424] hover:bg-red-700 text-white py-4 rounded-xl font-black uppercase tracking-widest text-sm transition-all shadow-lg hover:shadow-xl mt-4 cursor-pointer disabled:opacity-50"
                >
                  {submittingManual ? "Adding..." : "Add to Order"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. COMPLETE PAYMENT MODAL (EXACT PETPOOJA SCREENSHOT 5) */}
      <AnimatePresence>
        {showPaymentModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden border border-slate-100 relative"
            >
              {/* Modal Header */}
              <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-black text-slate-900 tracking-tight">Complete Payment</h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                    Select method for Order {orderIdNumber}
                  </p>
                </div>
                <button
                  onClick={() => setShowPaymentModal(false)}
                  className="p-2 hover:bg-slate-50 rounded-xl transition-colors text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <FiX size={22} />
                </button>
              </div>

              {/* Total Amount Due */}
              <div className="px-8 py-6 bg-slate-50/50 text-center">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Total Amount Due
                </span>
                <div className="flex items-center justify-center mt-1">
                  <span className="text-4xl font-black text-[#e02424] tracking-tighter">
                    ₹{(cart.totalAmount || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Payment Methods 2x2 Grid (CASH, CARD, UPI, CHEQUE) */}
              <div className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  {["CASH", "CARD", "UPI", "CHEQUE"].map((method) => (
                    <button
                      key={method}
                      type="button"
                      disabled={processingPayment}
                      onClick={() => handleCompletePayment(method)}
                      className="group relative flex flex-col items-center justify-center p-6 rounded-3xl border-2 border-slate-100 hover:border-[#e02424] hover:bg-red-50/50 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      <span className="text-sm font-black text-slate-700 group-hover:text-[#e02424] uppercase tracking-wider">
                        {method}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Cancel Button */}
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="w-full py-4 text-xs font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors cursor-pointer text-center block"
                >
                  Cancel Transaction
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. PAYMENT SUCCESS MODAL WITH AUTO-REDIRECT */}
      <AnimatePresence>
        {paymentSuccess && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl p-7 text-center space-y-5 border border-slate-100"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-3xl">
                <FiCheckCircle />
              </div>

              <div>
                <h3 className="text-2xl font-black text-slate-900">Payment Completed!</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Transaction recorded via {paidOrderData?.paymentMethod || "CASH"}. Table is now free and available.
                </p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Order:</span>
                  <span className="font-bold text-slate-800">
                    {paidOrderData?.orderNumber || (paidOrderData?._id ? `#${paidOrderData._id.slice(-4).toUpperCase()}` : orderIdNumber)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Table:</span>
                  <span className="font-bold text-slate-800">{tableDisplayNum}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Paid:</span>
                  <span className="font-bold text-[#e02424]">₹{(paidOrderData?.totalAmount || cart.totalAmount || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Status:</span>
                  <span>TABLE RELEASED (AVAILABLE)</span>
                </div>
              </div>

              {/* Countdown Banner */}
              {redirectCountdown !== null && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 flex items-center justify-center gap-2">
                  <FiClock className="animate-spin text-amber-600" size={14} />
                  <span>Redirecting to Tables in {redirectCountdown}s...</span>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRedirectCountdown(null)
                    setPaymentSuccess(false)
                    setShowBillModal(true)
                    handlePrintReceipt()
                  }}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 py-3 rounded-2xl font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center cursor-pointer"
                >
                  <FiPrinter className="mr-2" size={15} />
                  Print Receipt (TVS RP3160)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPaymentSuccess(false)
                    setRedirectCountdown(null)
                    navigateToTables(`Payment recorded for Table ${tableDisplayNum}. Table is now free and available.`)
                  }}
                  className="w-full bg-[#e02424] hover:bg-red-700 text-white py-3.5 rounded-2xl font-black uppercase tracking-widest text-xs transition-all shadow-lg shadow-red-500/20 active:scale-95 cursor-pointer"
                >
                  Return to Floors & Tables Now ➔
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. PRINTABLE BILL / RECEIPT MODAL */}
      <AnimatePresence>
        {showBillModal && (() => {
          const receipt = paidOrderData || cart
          return (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl w-full max-w-sm shadow-2xl p-6 border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <h4 className="font-black text-slate-900 text-base uppercase tracking-wider">Restaurant Receipt</h4>
                  <button
                    onClick={() => {
                      setShowBillModal(false)
                      // If this was after payment, return to tables
                      if (paidOrderData) {
                        navigateToTables(`Payment recorded for Table ${tableDisplayNum}. Table is now free and available.`)
                      }
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <FiX size={18} />
                  </button>
                </div>

                {/* Printable Receipt Preview matching exact reference image */}
                <div id="printable-receipt" className="font-sans text-xs space-y-2 text-black bg-white p-4 pb-5 rounded-2xl border border-slate-200 max-w-[340px] mx-auto">
                  {/* Header & Logo */}
                  <div className="text-center space-y-1">
                    {(branchReceiptInfo?.logoUrl || terminalSettings.logoUrl) ? (
                      <div className="flex justify-center mb-1.5">
                        <img
                          src={branchReceiptInfo?.logoUrl || terminalSettings.logoUrl}
                          alt="Branch Logo"
                          className="max-h-20 max-w-[190px] object-contain mx-auto"
                        />
                      </div>
                    ) : (
                      <h3 className="font-black text-lg uppercase tracking-tight text-black">
                        {branchReceiptInfo?.branchName || terminalSettings.restaurantName || "RESTAURANT"}
                      </h3>
                    )}

                    {(branchReceiptInfo?.tagline || terminalSettings.tagline) && (
                      <p className="text-[11px] font-bold text-black uppercase tracking-wider">
                        {branchReceiptInfo?.tagline || terminalSettings.tagline}
                      </p>
                    )}
                    {(branchReceiptInfo?.address || terminalSettings.address) && (
                      <p className="text-[11px] font-semibold text-black leading-snug">
                        {branchReceiptInfo?.address || terminalSettings.address}
                      </p>
                    )}
                    {(branchReceiptInfo?.phone || terminalSettings.phone) && (
                      <p className="text-[11px] font-semibold text-black">
                        Tel: {branchReceiptInfo?.phone || terminalSettings.phone}
                      </p>
                    )}
                    {(branchReceiptInfo?.gstin || terminalSettings.gstin) && (
                      <p className="text-[11.5px] font-extrabold text-black pt-0.5">
                        GSTIN: <span className="font-mono">{branchReceiptInfo?.gstin || terminalSettings.gstin}</span>
                      </p>
                    )}
                  </div>

                  {/* Red Solid Line */}
                  <div className="border-t-2 border-red-600 my-1.5" />

                  {/* Customer / Name placeholder */}
                  <div className="text-[11px] text-slate-800 flex items-baseline">
                    <span className="font-bold mr-1.5">Name:</span>
                    <span className="border-b border-dotted border-slate-400 flex-1 h-3 inline-block" />
                  </div>

                  {/* Red Dashed Line */}
                  <div className="border-t border-dashed border-red-400 my-1" />

                  {/* Metadata: Date, Order Type, Cashier, Bill No */}
                  <div className="space-y-0.5 text-[11px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Date: {new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="font-black text-red-600 uppercase tracking-wide">Dine-in (Table {tableDisplayNum})</span>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Cashier: Biller</span>
                      <span>Bill No.: {receipt.orderNumber?.slice(-4) || orderIdNumber.slice(-4) || "1"}</span>
                    </div>
                    <div className="pt-0.5">
                      <span className="font-black text-base text-red-600 tracking-tight">Token No.: {receipt.orderNumber?.replace(/\D/g, '').slice(-3) || orderIdNumber.replace(/\D/g, '').slice(-3) || "01"}</span>
                    </div>
                  </div>

                  {/* Red Dashed Line */}
                  <div className="border-t border-dashed border-red-400 my-1" />

                  {/* Items Table with Beige Header */}
                  <div>
                    <div className="bg-[#f5e9d9] text-slate-900 font-bold text-[10.5px] uppercase py-1.5 px-2 grid grid-cols-12 gap-1 rounded-sm border-y border-slate-200">
                      <span className="col-span-5 text-left">Item</span>
                      <span className="col-span-2 text-center">Qty.</span>
                      <span className="col-span-2 text-right">Price (₹)</span>
                      <span className="col-span-3 text-right">Amount (₹)</span>
                    </div>

                    <div className="divide-y divide-dotted divide-slate-200 text-[11px]">
                      {receipt.items.map((it, idx) => (
                        <div key={idx} className="py-1 px-1.5 grid grid-cols-12 gap-1 items-center">
                          <span className="col-span-5 font-medium truncate text-slate-900">{it.name}</span>
                          <span className="col-span-2 text-center text-slate-700 font-semibold">{it.quantity}</span>
                          <span className="col-span-2 text-right text-slate-700">{it.price.toFixed(2)}</span>
                          <span className="col-span-3 text-right font-bold text-slate-900">{(it.price * it.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Dashed Red Line */}
                  <div className="border-t border-dashed border-red-400 pt-1.5 space-y-1 text-[11px]">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-900">Total Qty: {receipt.items.reduce((acc, i) => acc + i.quantity, 0)}</span>
                      <span className="space-x-2">
                        <span className="text-slate-600">Sub Total:</span>
                        <span className="font-bold text-slate-900">₹{(receipt.subtotal || 0).toFixed(2)}</span>
                      </span>
                    </div>

                    {receipt.gstEnabled && (
                      <>
                        <div className="flex justify-between text-slate-600">
                          <span>CGST 2.5%</span>
                          <span>₹{((receipt.gstAmount || 0) / 2).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>SGST 2.5%</span>
                          <span>₹{((receipt.gstAmount || 0) / 2).toFixed(2)}</span>
                        </div>
                      </>
                    )}

                    <div className="flex justify-between text-slate-600">
                      <span>Round off</span>
                      <span>+ ₹{(Math.ceil(receipt.totalAmount || 0) - (receipt.totalAmount || 0)).toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Grand Total Highlighted Strip */}
                  <div className="bg-[#fae7dc] text-[#c92a2a] border-y-2 border-red-600 py-2 px-3 flex justify-between items-center font-black text-sm my-2">
                    <span className="uppercase tracking-wide font-black">Grand Total</span>
                    <span className="text-lg">₹{Math.ceil(receipt.totalAmount || 0).toFixed(2)}</span>
                  </div>

                  {receipt.paymentMethod && (
                    <div className="flex justify-between text-[10px] text-emerald-700 font-bold px-1">
                      <span>Payment Status:</span>
                      <span>{receipt.paymentMethod} (PAID)</span>
                    </div>
                  )}

                  {/* Script Footer */}
                  <div className="text-center pt-2">
                    <p className="italic font-bold text-slate-900 text-base">
                      {branchReceiptInfo?.receiptFooter || "Thank you! Visit again...!!!"}
                    </p>
                    <div className="w-16 h-0.5 bg-red-600 rounded-full mx-auto mt-1" />
                  </div>
                </div>

                {/* Print Button */}
                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => handlePrintReceipt()}
                    className="w-full bg-[#e02424] hover:bg-red-700 text-white py-3.5 rounded-xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center shadow-lg active:scale-95 cursor-pointer"
                  >
                    <FiPrinter className="mr-2 text-sm" />
                    Print Receipt Now (TVS RP3160)
                  </button>

                  {paidOrderData && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowBillModal(false)
                        navigateToTables(`Payment recorded for Table ${tableDisplayNum}. Table is now free and available.`)
                      }}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center cursor-pointer"
                    >
                      Return to Floors & Tables ➔
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          )
        })()}
      </AnimatePresence>

      {/* ADMIN TOAST NOTIFICATION */}
      <AnimatePresence>
        {adminToast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-5 right-5 z-[120] flex items-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2.5 text-[13px] font-semibold shadow-xl border border-slate-700"
          >
            <FiCheckCircle size={15} className="text-emerald-400 shrink-0" />
            <span>{adminToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ADMIN MODAL: EDIT MENU ITEM */}
      <AnimatePresence>
        {editingMenuItem && (
          <div
            onClick={() => setEditingMenuItem(null)}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-sans"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-[440px] shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2f2] border border-[#fde8e8] text-[#e02424] flex items-center justify-center shrink-0">
                    <FiEdit2 size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-slate-900 leading-snug">Edit Menu Item</h3>
                    <p className="text-[12px] text-slate-500 font-medium">Update dish name, price, category, or diet</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMenuItem(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <FiX size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveDishEdit}>
                <div className="p-5 space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-semibold text-slate-700 block">Dish Name</label>
                    <input
                      type="text"
                      required
                      value={editDishName}
                      onChange={(e) => setEditDishName(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] text-[14px] font-medium text-slate-900"
                      placeholder="Enter dish name"
                      autoFocus
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-semibold text-slate-700 block">Price (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={editDishPrice}
                        onChange={(e) => setEditDishPrice(e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] text-[14px] font-semibold text-slate-900 tabular-nums"
                        placeholder="0.00"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[12px] font-semibold text-slate-700 block">Diet Type</label>
                      <div className="grid grid-cols-2 gap-1.5 h-10">
                        <button
                          type="button"
                          onClick={() => setEditDishFoodType("VEG")}
                          className={`rounded-xl text-[12px] font-bold border transition cursor-pointer ${
                            editDishFoodType === "VEG"
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-emerald-50"
                          }`}
                        >
                          Veg
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditDishFoodType("NON_VEG")}
                          className={`rounded-xl text-[12px] font-bold border transition cursor-pointer ${
                            editDishFoodType === "NON_VEG"
                              ? "bg-rose-700 text-white border-rose-700"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-rose-50"
                          }`}
                        >
                          Non-Veg
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[12px] font-semibold text-slate-700 block">Category</label>
                    <input
                      type="text"
                      list="pos-edit-category-list"
                      required
                      value={editDishCategory}
                      onChange={(e) => setEditDishCategory(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] text-[14px] font-medium text-slate-900 uppercase"
                      placeholder="Select or type category"
                    />
                    <datalist id="pos-edit-category-list">
                      {categories.map((cat) => (
                        <option key={cat} value={cat} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingMenuItem(null)}
                    className="h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[13px] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAdminAction}
                    className="h-10 px-4 rounded-xl bg-[#e02424] hover:bg-[#c81e1e] text-white font-semibold text-[13px] transition cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {savingAdminAction ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN MODAL: DELETE MENU ITEM */}
      <AnimatePresence>
        {deletingMenuItem && (
          <div
            onClick={() => setDeletingMenuItem(null)}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-sans"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-[420px] shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2f2] border border-[#fde8e8] text-[#e02424] flex items-center justify-center shrink-0">
                    <FiTrash2 size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-slate-900 leading-snug">Delete Menu Item</h3>
                    <p className="text-[12px] text-slate-500 font-medium">This permanently removes the dish from the menu</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeletingMenuItem(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <FiX size={18} />
                </button>
              </div>

              <div className="p-5">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {deletingMenuItem.category || "Menu Item"}
                    </p>
                    <h4 className="text-[15px] font-bold text-slate-900 mt-0.5 break-words">
                      {deletingMenuItem.name}
                    </h4>
                  </div>
                  <span className="text-[16px] font-bold text-[#e02424] tabular-nums shrink-0">
                    ₹{Number(deletingMenuItem.price).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeletingMenuItem(null)}
                  className="h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[13px] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingAdminAction}
                  onClick={handleConfirmDeleteDish}
                  className="h-10 px-4 rounded-xl bg-[#e02424] hover:bg-[#c81e1e] text-white font-semibold text-[13px] flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <FiTrash2 size={14} />
                  <span>{savingAdminAction ? "Deleting..." : "Delete Dish"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN MODAL: ADD CATEGORY */}
      <AnimatePresence>
        {showAddCategoryModal && (
          <div
            onClick={() => setShowAddCategoryModal(false)}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-sans"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-[400px] shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2f2] border border-[#fde8e8] text-[#e02424] flex items-center justify-center shrink-0">
                    <FiLayers size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-slate-900 leading-snug">Add Category</h3>
                    <p className="text-[12px] text-slate-500 font-medium">Create a new menu category</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCategoryModal(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <FiX size={18} />
                </button>
              </div>

              <form onSubmit={handleAddCategory}>
                <div className="p-5 space-y-1.5">
                  <label className="text-[12px] font-semibold text-slate-700 block">Category Name</label>
                  <input
                    type="text"
                    required
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] text-[14px] font-medium text-slate-900 uppercase"
                    placeholder="e.g. STARTERS, BIRIYANI"
                    autoFocus
                  />
                </div>
                <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowAddCategoryModal(false)}
                    className="h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[13px] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAdminAction || !newCategoryInput.trim()}
                    className="h-10 px-4 rounded-xl bg-[#e02424] hover:bg-[#c81e1e] text-white font-semibold text-[13px] transition cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {savingAdminAction ? "Adding..." : "Add Category"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN MODAL: RENAME CATEGORY */}
      <AnimatePresence>
        {editingCategoryTarget && (
          <div
            onClick={() => setEditingCategoryTarget(null)}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-sans"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-[420px] shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2f2] border border-[#fde8e8] text-[#e02424] flex items-center justify-center shrink-0">
                    <FiEdit2 size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-slate-900 leading-snug">Rename Category</h3>
                    <p className="text-[12px] text-slate-500 font-medium">All dishes in this category will update automatically</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCategoryTarget(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <FiX size={18} />
                </button>
              </div>

              <form onSubmit={handleRenameCategory}>
                <div className="p-5 space-y-3">
                  <div className="text-[12px] text-slate-500">
                    Current name: <strong className="text-slate-800">{editingCategoryTarget}</strong>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-semibold text-slate-700 block">New Category Name</label>
                    <input
                      type="text"
                      required
                      value={editCategoryInput}
                      onChange={(e) => setEditCategoryInput(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e02424]/25 focus:border-[#e02424] text-[14px] font-medium text-slate-900 uppercase"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingCategoryTarget(null)}
                    className="h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[13px] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAdminAction || !editCategoryInput.trim()}
                    className="h-10 px-4 rounded-xl bg-[#e02424] hover:bg-[#c81e1e] text-white font-semibold text-[13px] transition cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {savingAdminAction ? "Saving..." : "Rename Category"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN MODAL: DELETE CATEGORY */}
      <AnimatePresence>
        {deletingCategoryTarget && (
          <div
            onClick={() => setDeletingCategoryTarget(null)}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-sans"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-[440px] shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2f2] border border-[#fde8e8] text-[#e02424] flex items-center justify-center shrink-0">
                    <FiTrash2 size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-slate-900 leading-snug">Delete Category</h3>
                    <p className="text-[12px] text-slate-500 font-medium">
                      {deletingCategoryTarget.name} ({deletingCategoryTarget.count} dishes)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeletingCategoryTarget(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <FiX size={18} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-[13px] text-slate-600 leading-relaxed">
                  {deletingCategoryTarget.count > 0
                    ? `This category contains ${deletingCategoryTarget.count} dish${deletingCategoryTarget.count === 1 ? "" : "es"}. Choose whether to keep the dishes (moved to GENERAL) or delete them permanently.`
                    : `Remove the empty category "${deletingCategoryTarget.name}" from your menu?`}
                </p>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={savingAdminAction}
                    onClick={() => handleConfirmDeleteCategory(false)}
                    className="w-full h-11 px-4 rounded-xl bg-[#fdf2f2] hover:bg-[#fde8e8] text-[#e02424] border border-red-200 font-semibold text-[13px] flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    <FiTrash2 size={15} />
                    <span>
                      {deletingCategoryTarget.count > 0
                        ? "Delete Category Only (Keep Dishes in GENERAL)"
                        : "Delete Category"}
                    </span>
                  </button>

                  {deletingCategoryTarget.count > 0 && (
                    <button
                      type="button"
                      disabled={savingAdminAction}
                      onClick={() => handleConfirmDeleteCategory(true)}
                      className="w-full h-11 px-4 rounded-xl bg-[#e02424] hover:bg-[#c81e1e] text-white font-semibold text-[13px] flex items-center justify-center gap-2 transition cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <FiTrash2 size={15} />
                      <span>
                        {savingAdminAction
                          ? "Deleting..."
                          : `Delete Category & All ${deletingCategoryTarget.count} Dishes`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDeletingCategoryTarget(null)}
                  className="w-full h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[13px] transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  )
}