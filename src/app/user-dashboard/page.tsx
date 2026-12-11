"use client"

import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import api from '../services/api'
import { getSocket } from '../services/socket'
import { useAuth } from '../context/AuthContext'
import { sortTablesNaturally } from '../utils/tableSort'
import { getCached, setCached, getSelectedBranchKey } from '../services/posCache'
import {
  FiRefreshCw,
  FiArrowRight,
  FiAlertCircle,
  FiClock,
  FiCheckCircle,
} from 'react-icons/fi'
import {
  PiTableBold,
  PiMapPinSimpleAreaFill,
  PiChairBold,
} from 'react-icons/pi'
import {
  RiRestaurantLine,
  RiFireLine,
  RiShieldUserLine,
  RiStore2Line,
  RiTakeawayLine,
} from 'react-icons/ri'
import { MdOutlineRestaurantMenu } from 'react-icons/md'
import { FaUtensils } from 'react-icons/fa6'

interface ActiveOrderSummary {
  _id?: string
  orderNumber?: string
  totalAmount?: number
  itemsCount?: number
  billPrinted?: boolean
}

interface TableData {
  _id: string
  tableNumber: string
  areaName?: {
    _id?: string
    areaName?: string
  } | string
  availabilityStatus: 'AVAILABLE' | 'OCCUPIED'
  activeOrder?: ActiveOrderSummary | null
}

interface AreaData {
  _id: string
  areaName: string
  areaCode?: string
}

interface KitchenOrderItem {
  name: string
  quantity: number
}

interface KitchenOrder {
  _id: string
  orderNumber?: string
  orderType?: string
  tableId?: {
    _id?: string
    tableNumber?: string
    areaName?: { areaName?: string } | string
  } | string
  tableNumber?: string
  roomNumber?: string
  customerName?: string
  areaName?: string
  items?: KitchenOrderItem[]
  orderStatus?: string
  kitchenStatus?: string
  status?: string
  createdAt?: string
}

interface BranchData {
  _id: string
  branchName: string
  branchCode: string
  address?: string
}

function formatTableCode(raw?: string | number): string {
  if (!raw) return 'T?'
  const cleaned = String(raw).trim().replace(/^#/, '').replace(/^T[\s-]*/i, 'T')
  return /^T\d/i.test(cleaned) ? cleaned.toUpperCase() : `T${cleaned.toUpperCase()}`
}

function getAreaLabel(area: TableData['areaName']): string {
  if (!area) return 'Main Floor'
  if (typeof area === 'string') return area
  return area.areaName || 'Main Floor'
}

function getAreaId(area: TableData['areaName']): string {
  if (!area) return ''
  if (typeof area === 'string') return area
  return area._id || area.areaName || ''
}

function resolveKitchenOrderMeta(order: KitchenOrder) {
  const rawTableNum =
    (typeof order.tableId === 'object' && order.tableId?.tableNumber) ||
    order.tableNumber ||
    ''
  const isTakeaway = order.orderType === 'TAKEAWAY'
  const isRoom = Boolean(order.roomNumber)

  let badge = 'ORD'
  let title = order.orderNumber || `#${order._id.slice(-4).toUpperCase()}`
  let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200'

  if (isTakeaway) {
    badge = order.orderNumber || 'PARCEL'
    title = order.customerName ? `Takeaway • ${order.customerName}` : 'Takeaway / Parcel'
    badgeClass = 'bg-amber-50 text-amber-800 border-amber-200'
  } else if (isRoom) {
    badge = `RM ${order.roomNumber}`
    title = `Room ${order.roomNumber}`
    badgeClass = 'bg-violet-50 text-violet-700 border-violet-200'
  } else if (rawTableNum) {
    const code = formatTableCode(rawTableNum)
    badge = code
    title = `Table ${code}`
    badgeClass = 'bg-rose-50 text-rose-700 border-rose-200'
  } else if (order.orderNumber) {
    badge = order.orderNumber
    title = `Order ${order.orderNumber}`
    badgeClass = 'bg-blue-50 text-blue-700 border-blue-200'
  }

  const rawStatus = (order.kitchenStatus || order.orderStatus || order.status || 'NEW').toUpperCase()
  let statusLabel = rawStatus
  let statusClass = 'bg-rose-50 text-rose-700 border-rose-200'

  if (rawStatus === 'PREPARING') {
    statusLabel = 'Preparing'
    statusClass = 'bg-amber-50 text-amber-800 border-amber-200'
  } else if (rawStatus === 'READY') {
    statusLabel = 'Ready'
    statusClass = 'bg-emerald-50 text-emerald-700 border-emerald-200'
  } else if (rawStatus === 'NEW' || rawStatus === 'ORDERED' || rawStatus === 'PENDING') {
    statusLabel = 'New Ticket'
    statusClass = 'bg-blue-50 text-blue-700 border-blue-200'
  } else if (rawStatus === 'SERVED' || rawStatus === 'COMPLETED') {
    statusLabel = 'Served'
    statusClass = 'bg-slate-100 text-slate-600 border-slate-200'
  }

  return { badge, title, badgeClass, statusLabel, statusClass, rawStatus }
}

// Isolated 1-second clock so the entire dashboard doesn't re-render every second
const DashboardLiveClock = React.memo(function DashboardLiveClock() {
  const [currentTime, setCurrentTime] = useState<string>('')

  useEffect(() => {
    const updateClock = () => {
      setCurrentTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      )
    }
    updateClock()
    const timer = setInterval(updateClock, 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="bg-white/10 backdrop-blur-xs px-3.5 py-1.5 rounded-xl border border-white/15 text-right shrink-0">
      <p className="text-[9px] uppercase font-bold tracking-widest text-slate-300 leading-none">Live Time</p>
      <p className="text-sm font-mono font-bold text-white tracking-wide tabular-nums mt-0.5">
        {currentTime || '--:--:--'}
      </p>
    </div>
  )
})

export default function UserDashboardPage() {
  const { user: authUser, isAdmin, isManager, isSuperAdmin } = useAuth()

  // Hydration-safe initial state (hydrated immediately on mount from posCache)
  const [tables, setTables] = useState<TableData[]>([])
  const [areas, setAreas] = useState<AreaData[]>([])
  const [kitchenOrders, setKitchenOrders] = useState<KitchenOrder[]>([])
  const [branch, setBranch] = useState<BranchData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)
  const [selectedArea, setSelectedArea] = useState<string>('ALL')
  const [greeting, setGreeting] = useState<string>('Welcome back')

  const fetchDashboardData = async (showRefreshSpinner = false) => {
    const branchKey = getSelectedBranchKey()
    const hasCached = Boolean(getCached<TableData[]>(`tables:${branchKey}`))
    if (showRefreshSpinner) setIsRefreshing(true)
    else if (!hasCached) setLoading(true)

    const branchQuery = branchKey !== 'ALL' ? `?branchId=${branchKey}` : ''

    try {
      const [tablesRes, areasRes, kitchenRes, branchRes] = await Promise.allSettled([
        api.get(`/get/tables/branch${branchQuery}`),
        api.get(`/get/area/branch${branchQuery}`),
        api.get(`/kitchen/orders${branchQuery}`),
        api.get('/get/branch/role'),
      ])

      if (tablesRes.status === 'fulfilled' && Array.isArray(tablesRes.value?.data?.data)) {
        const sorted = sortTablesNaturally<TableData>(tablesRes.value.data.data)
        setTables(sorted)
        setCached(`tables:${branchKey}`, sorted)
      }

      if (areasRes.status === 'fulfilled' && Array.isArray(areasRes.value?.data?.data)) {
        setAreas(areasRes.value.data.data)
        setCached(`areas:${branchKey}`, areasRes.value.data.data)
      }

      if (kitchenRes.status === 'fulfilled' && Array.isArray(kitchenRes.value?.data?.data)) {
        setKitchenOrders(kitchenRes.value.data.data)
        setCached(`kitchen:${branchKey}`, kitchenRes.value.data.data)
      }

      if (branchRes.status === 'fulfilled' && Array.isArray(branchRes.value?.data?.data)) {
        const branchList = branchRes.value.data.data
        setCached('branches:role', branchList)
        const chosen =
          branchKey !== 'ALL'
            ? branchList.find((b: BranchData) => b._id === branchKey) || branchList[0]
            : branchList[0]
        setBranch(chosen || null)
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err)
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    const hour = new Date().getHours()
    setGreeting(hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening')

    // Instant client-side cache hydration (zero SSR mismatch)
    const branchKey = getSelectedBranchKey()
    const cachedTables = getCached<TableData[]>(`tables:${branchKey}`)
    if (cachedTables && cachedTables.length > 0) {
      setTables(sortTablesNaturally(cachedTables))
      setLoading(false)
    }
    const cachedAreas = getCached<AreaData[]>(`areas:${branchKey}`)
    if (cachedAreas) setAreas(cachedAreas)
    const cachedKitchen = getCached<KitchenOrder[]>(`kitchen:${branchKey}`)
    if (cachedKitchen) setKitchenOrders(cachedKitchen)
    const cachedBranches = getCached<BranchData[]>('branches:role')
    if (cachedBranches && cachedBranches.length > 0) {
      const chosen =
        branchKey !== 'ALL'
          ? cachedBranches.find((b) => b._id === branchKey) || cachedBranches[0]
          : cachedBranches[0]
      setBranch(chosen || null)
    }

    fetchDashboardData()

    const socket = getSocket()
    const handleTableUpdated = (data: { tableId: string; availabilityStatus: 'AVAILABLE' | 'OCCUPIED' }) => {
      if (!data?.tableId) return
      setTables((prev) =>
        prev.map((t) => (t._id === data.tableId ? { ...t, availabilityStatus: data.availabilityStatus } : t))
      )
    }

    const handleRealtimeRefresh = () => {
      fetchDashboardData(true)
    }

    socket.on('table_updated', handleTableUpdated)
    socket.on('kot_received', handleRealtimeRefresh)
    socket.on('order_updated', handleRealtimeRefresh)
    window.addEventListener('pos_branch_changed', handleRealtimeRefresh)

    return () => {
      socket.off('table_updated', handleTableUpdated)
      socket.off('kot_received', handleRealtimeRefresh)
      socket.off('order_updated', handleRealtimeRefresh)
      window.removeEventListener('pos_branch_changed', handleRealtimeRefresh)
    }
  }, [])

  // Stat calculations
  const isTableOccupied = (t: TableData) => t.availabilityStatus === 'OCCUPIED' || Boolean(t.activeOrder)
  const totalTablesCount = tables.length
  const occupiedTablesCount = tables.filter(isTableOccupied).length
  const availableTablesCount = Math.max(0, totalTablesCount - occupiedTablesCount)
  const occupancyRate = totalTablesCount > 0 ? Math.round((occupiedTablesCount / totalTablesCount) * 100) : 0

  const activeKitchenOrders = useMemo(
    () =>
      kitchenOrders.filter((o) => {
        const s = (o.kitchenStatus || o.orderStatus || o.status || '').toUpperCase()
        return s !== 'SERVED' && s !== 'COMPLETED' && s !== 'CANCELLED'
      }),
    [kitchenOrders]
  )

  const filteredTables = useMemo(() => {
    const list =
      selectedArea === 'ALL'
        ? tables
        : tables.filter((t) => getAreaId(t.areaName) === selectedArea || getAreaLabel(t.areaName) === selectedArea)
    return sortTablesNaturally(list)
  }, [tables, selectedArea])

  const quickNavCards = [
    {
      title: 'Floors & Tables',
      subtitle: `${availableTablesCount} free • ${occupiedTablesCount} active`,
      href: '/user-dashboard/tables',
      icon: PiMapPinSimpleAreaFill,
      iconBg: 'bg-red-50 text-[#e02424] border-red-100',
    },
    {
      title: 'Takeaway & Parcel',
      subtitle: 'Counter orders & pickup',
      href: '/user-dashboard/takeaway',
      icon: RiTakeawayLine,
      iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      title: 'Kitchen Display',
      subtitle: `${activeKitchenOrders.length} active tickets`,
      href: '/user-dashboard/kitchen',
      icon: RiRestaurantLine,
      iconBg: 'bg-rose-50 text-rose-600 border-rose-100',
    },
    {
      title: 'POS Menu',
      subtitle: 'Punch orders & bills',
      href: '/user-dashboard/menus',
      icon: MdOutlineRestaurantMenu,
      iconBg: 'bg-blue-50 text-blue-600 border-blue-100',
    },
    isAdmin()
      ? {
          title: 'Admin Console',
          subtitle: 'Branches, staff & setup',
          href: '/admin-dashboard',
          icon: RiShieldUserLine,
          iconBg: 'bg-slate-100 text-slate-800 border-slate-200',
        }
      : {
          title: 'Menu Management',
          subtitle: 'Dishes & categories',
          href: '/user-dashboard/menu-management',
          icon: MdOutlineRestaurantMenu,
          iconBg: 'bg-violet-50 text-violet-600 border-violet-100',
        },
  ]

  const roleLabel = isSuperAdmin()
    ? 'Super Admin'
    : isAdmin()
    ? 'Admin'
    : isManager()
    ? 'Manager'
    : 'Staff'

  return (
    <div className="p-4 sm:p-5 lg:p-6 space-y-5 bg-slate-50/80 min-h-full font-sans text-slate-800 max-w-[1600px] mx-auto">
      {/* Compact Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0f172a] via-[#1e1b2e] to-[#7f1d1d] px-5 py-4 text-white shadow-sm border border-slate-800/40">
        <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-red-500/20 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                POS Operational
              </span>
              {branch?.branchName && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200">
                  <RiStore2Line size={12} />
                  {branch.branchName}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {greeting}, {authUser?.name ?? 'Team'}
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Monitor live tables, unsettled bills, and active kitchen tickets in real time.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <DashboardLiveClock />
            <button
              type="button"
              onClick={() => fetchDashboardData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-xs hover:bg-slate-100 transition disabled:opacity-60 cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <FiRefreshCw className={`text-sm ${isRefreshing ? 'animate-spin text-[#e02424]' : 'text-[#e02424]'}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/user-dashboard/tables"
          className="bg-white px-4 py-3.5 rounded-xl border border-slate-200/80 shadow-2xs hover:border-indigo-300 transition flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Tables</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {loading ? '—' : totalTablesCount}
            </p>
            <p className="text-[11px] text-indigo-600 font-semibold mt-0.5">
              {areas.length} {areas.length === 1 ? 'floor area' : 'floor areas'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <PiTableBold size={20} />
          </div>
        </Link>

        <Link
          href="/user-dashboard/tables"
          className="bg-white px-4 py-3.5 rounded-xl border border-slate-200/80 shadow-2xs hover:border-emerald-300 transition flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Available</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-0.5 tabular-nums">
              {loading ? '—' : availableTablesCount}
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
              {totalTablesCount > 0 ? `${Math.round((availableTablesCount / totalTablesCount) * 100)}% free` : 'Ready'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={20} />
          </div>
        </Link>

        <Link
          href="/user-dashboard/tables"
          className="bg-white px-4 py-3.5 rounded-xl border border-slate-200/80 shadow-2xs hover:border-amber-300 transition flex items-center justify-between gap-3"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Occupied</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <p className="text-2xl font-extrabold text-amber-600 tabular-nums">
                {loading ? '—' : occupiedTablesCount}
              </p>
              <span className="text-[11px] font-semibold text-slate-400 tabular-nums">{occupancyRate}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-[#e02424] transition-all duration-500"
                style={{ width: `${occupancyRate}%` }}
              />
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <PiChairBold size={20} />
          </div>
        </Link>

        <Link
          href="/user-dashboard/kitchen"
          className="bg-white px-4 py-3.5 rounded-xl border border-slate-200/80 shadow-2xs hover:border-rose-300 transition flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Kitchen Queue</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-0.5 tabular-nums">
              {loading ? '—' : activeKitchenOrders.length}
            </p>
            <p className="text-[11px] text-rose-600 font-semibold mt-0.5">Active KDS tickets</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <RiFireLine size={20} />
          </div>
        </Link>
      </div>

      {/* Compact Quick Operational Workflows */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
        {quickNavCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.title}
              href={card.href}
              className="group bg-white px-3.5 py-3 rounded-xl border border-slate-200/80 shadow-2xs hover:border-red-200 hover:shadow-sm transition flex items-center gap-3 min-w-0"
            >
              <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${card.iconBg}`}>
                <Icon size={17} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-xs font-bold text-slate-900 group-hover:text-[#e02424] transition truncate">
                  {card.title}
                </h3>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">{card.subtitle}</p>
              </div>
              <FiArrowRight
                size={13}
                className="text-slate-300 group-hover:text-[#e02424] group-hover:translate-x-0.5 transition shrink-0"
              />
            </Link>
          )
        })}
      </div>

      {/* Live Floor & Seating Snapshot */}
      <div className="rounded-2xl bg-white p-4 sm:p-5 shadow-2xs border border-slate-200/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-5 rounded-full bg-[#e02424]" />
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight leading-tight">
                Live Floor & Seating Snapshot
              </h2>
              <p className="text-xs text-slate-500">
                Click any table to take orders, print bills, or settle payments
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedArea('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                selectedArea === 'ALL'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({tables.length})
            </button>
            {areas.map((area) => (
              <button
                key={area._id}
                type="button"
                onClick={() => setSelectedArea(area._id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer shrink-0 ${
                  selectedArea === area._id
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {area.areaName}
              </button>
            ))}

            <Link
              href="/user-dashboard/takeaway"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200"
            >
              <RiTakeawayLine size={13} className="text-amber-600" />
              <span>Takeaway</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2.5">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-[88px] rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredTables.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
            <FiAlertCircle className="mx-auto text-slate-400 mb-2" size={26} />
            <p className="text-xs font-semibold text-slate-600">No tables found in this section</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2.5">
            {filteredTables.map((t) => {
              const occupied = isTableOccupied(t)
              const code = formatTableCode(t.tableNumber)
              const isBilled = Boolean(t.activeOrder?.billPrinted)
              const activeTotal = Number(t.activeOrder?.totalAmount || 0)
              return (
                <Link
                  key={t._id}
                  href={`/user-dashboard/menus?tableId=${t._id}&tableNumber=${t.tableNumber}`}
                  className={`group flex flex-col justify-between rounded-xl p-2.5 h-[90px] border transition duration-150 hover:shadow-sm ${
                    occupied
                      ? 'bg-rose-50/50 border-rose-200 hover:border-rose-300'
                      : 'bg-white border-slate-200/90 hover:border-emerald-300 hover:bg-emerald-50/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-extrabold text-slate-900 group-hover:text-[#e02424] transition leading-none">
                      {code}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase leading-none ${
                        !occupied
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                          : isBilled
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-rose-100 text-rose-700 border border-rose-200'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          !occupied ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'
                        }`}
                      />
                      {!occupied ? 'Free' : isBilled ? 'Billed' : 'Active'}
                    </span>
                  </div>

                  <div className="text-[10.5px] text-slate-500 truncate capitalize">
                    {occupied && activeTotal > 0 ? (
                      <span className="font-bold text-slate-900 tabular-nums">₹{activeTotal.toFixed(2)}</span>
                    ) : (
                      getAreaLabel(t.areaName)
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold pt-1 border-t border-slate-200/60">
                    <span className="text-slate-400 text-[10px]">
                      {occupied ? `${t.activeOrder?.itemsCount || 1} items` : 'Ready'}
                    </span>
                    <span className="text-[#e02424] font-bold group-hover:translate-x-0.5 transition">
                      {occupied ? 'Bill →' : 'Order →'}
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      {/* Kitchen Orders Queue & Terminal Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Live Kitchen Queue */}
        <div className="lg:col-span-2 rounded-2xl bg-white p-4 sm:p-5 shadow-2xs border border-slate-200/80 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <RiFireLine size={17} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                  Kitchen Orders Queue
                </h3>
                <p className="text-xs text-slate-500">Live tickets currently in kitchen prep</p>
              </div>
            </div>

            <Link
              href="/user-dashboard/kitchen"
              className="text-xs font-bold text-[#e02424] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              Open KDS <FiArrowRight size={13} />
            </Link>
          </div>

          {activeKitchenOrders.length === 0 ? (
            <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
              <FaUtensils className="mx-auto text-slate-300 mb-2" size={24} />
              <p className="text-xs font-semibold text-slate-600">No active kitchen tickets</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Orders sent from tables or takeaway will appear here immediately.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
              {activeKitchenOrders.slice(0, 5).map((order) => {
                const meta = resolveKitchenOrderMeta(order)
                const itemSummary =
                  order.items && order.items.length > 0
                    ? order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')
                    : 'Custom order items'
                const createdStr = order.createdAt
                  ? new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : ''

                return (
                  <Link
                    key={order._id}
                    href="/user-dashboard/kitchen"
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white hover:bg-slate-50/90 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`px-2 py-1 rounded-lg border font-mono font-bold text-[11px] shrink-0 whitespace-nowrap ${meta.badgeClass}`}
                      >
                        {meta.badge}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">{meta.title}</span>
                          {createdStr && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 font-medium tabular-nums shrink-0">
                              <FiClock size={10} /> {createdStr}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{itemSummary}</p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border whitespace-nowrap shrink-0 ${meta.statusClass}`}
                    >
                      {meta.statusLabel}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* Clean Terminal Status Card */}
        <div className="rounded-2xl bg-white p-4 sm:p-5 shadow-2xs border border-slate-200/80 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <RiShieldUserLine size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">Terminal Status</h3>
                  <p className="text-[11px] text-slate-500">Live session details</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Online
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100 text-xs">
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-500">Logged In</span>
                <span className="font-bold text-slate-900">{authUser?.name ?? 'Staff'}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-500">Role</span>
                <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#e02424] font-bold text-[10px] uppercase tracking-wider">
                  {roleLabel}
                </span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-500">Active Outlet</span>
                <span className="font-bold text-slate-900 truncate max-w-[160px]">
                  {branch?.branchName ?? 'Main Outlet'}
                </span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-500">Unsettled Tables</span>
                <span className="font-bold text-amber-600 tabular-nums">{occupiedTablesCount}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
            <Link
              href="/user-dashboard/tables"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#e02424] hover:bg-red-700 font-bold text-xs text-white shadow-xs transition"
            >
              <span>Manage Floor Seating</span>
              <FiArrowRight size={13} />
            </Link>
            {isAdmin() && (
              <Link
                href="/admin-dashboard"
                className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-xs text-slate-800 transition"
              >
                <RiShieldUserLine size={14} className="text-slate-600" />
                <span>Admin Console</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
