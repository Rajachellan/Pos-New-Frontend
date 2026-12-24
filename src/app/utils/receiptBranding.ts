import api from "../services/api";

export interface BranchReceiptInfo {
  branchId?: string;
  branchName: string;
  branchCode?: string;
  logoUrl?: string;
  address?: string;
  phone?: string;
  gstin?: string;
  fssai?: string;
  tagline?: string;
  receiptFooter?: string;
  orgName?: string;
}

let memoryCachedReceiptInfo: Record<string, BranchReceiptInfo> = {};
const RECEIPT_CACHE_STORAGE_KEY = "pos_receipt_branding_cache_v1";

function saveReceiptCache(branchKey: string, info: BranchReceiptInfo) {
  memoryCachedReceiptInfo[branchKey] = info;
  if (typeof window !== "undefined") {
    try {
      const existing = JSON.parse(localStorage.getItem(RECEIPT_CACHE_STORAGE_KEY) || "{}");
      existing[branchKey] = { data: info, ts: Date.now() };
      localStorage.setItem(RECEIPT_CACHE_STORAGE_KEY, JSON.stringify(existing));
    } catch {}
  }
}

export function clearReceiptBrandingCache() {
  memoryCachedReceiptInfo = {};
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(RECEIPT_CACHE_STORAGE_KEY);
    } catch {}
  }
}

export function getCachedBranchLogoUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    const branchKey = localStorage.getItem("pos_selected_branch") || "default";
    if (memoryCachedReceiptInfo[branchKey]?.logoUrl) {
      return memoryCachedReceiptInfo[branchKey].logoUrl || "";
    }
    const storedMap = JSON.parse(localStorage.getItem(RECEIPT_CACHE_STORAGE_KEY) || "{}");
    if (storedMap[branchKey]?.data?.logoUrl) {
      return storedMap[branchKey].data.logoUrl;
    }
    const settings = JSON.parse(localStorage.getItem("pos_terminal_settings") || "{}");
    if (typeof settings.logoUrl === "string") {
      return settings.logoUrl;
    }
  } catch {}
  return "";
}

/**
 * Fetch branch receipt info for active branch, falling back to organization defaults
 */
export async function getActiveBranchReceiptInfo(targetBranchId?: string): Promise<BranchReceiptInfo> {
  const branchKey = targetBranchId || (typeof window !== "undefined" ? localStorage.getItem("pos_selected_branch") || "default" : "default");
  if (memoryCachedReceiptInfo[branchKey]) {
    return memoryCachedReceiptInfo[branchKey];
  }

  // Check persistent localStorage cache (valid for 10 minutes)
  if (typeof window !== "undefined") {
    try {
      const storedMap = JSON.parse(localStorage.getItem(RECEIPT_CACHE_STORAGE_KEY) || "{}");
      const entry = storedMap[branchKey];
      if (entry && entry.data && Date.now() - entry.ts < 10 * 60 * 1000) {
        memoryCachedReceiptInfo[branchKey] = entry.data;
        return entry.data;
      }
    } catch {}
  }

  const fallbackInfo: BranchReceiptInfo = {
    branchName: "Andhra Spicy House",
    branchCode: "HQ-01",
    logoUrl: "",
    address: "17, CLC Works Rd, Pallavapuram, New Colony, Chromepet, Tambaram, Tamil Nadu 600044",
    phone: "",
    gstin: "33EAOPS1393L2Z0",
    fssai: "",
    tagline: "",
    receiptFooter: "Thank you! Visit again...!!!!",
    orgName: "Andhra Spicy House",
  };

  // 1. Check local storage terminal settings first as baseline
  if (typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem("pos_terminal_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.restaurantName) fallbackInfo.branchName = parsed.restaurantName;
        if (parsed.logoUrl) fallbackInfo.logoUrl = parsed.logoUrl;
        if (parsed.address) fallbackInfo.address = parsed.address;
        if (parsed.phone) fallbackInfo.phone = parsed.phone;
        if (parsed.gstin) fallbackInfo.gstin = parsed.gstin;
        if (parsed.fssaiLicense) fallbackInfo.fssai = parsed.fssaiLicense;
        if (parsed.tagline) fallbackInfo.tagline = parsed.tagline;
        if (parsed.receiptFooter) fallbackInfo.receiptFooter = parsed.receiptFooter;
      }
    } catch (e) {
      console.warn("Could not read pos_terminal_settings", e);
    }
  }

  // 2. Determine target branch ID
  let branchId = targetBranchId;
  if (!branchId && typeof window !== "undefined") {
    const stored = localStorage.getItem("pos_selected_branch");
    if (stored && stored !== "ALL" && stored !== "b1") {
      branchId = stored;
    }
  }

  // 3. If branchId exists, fetch specific branch details
  if (branchId) {
    try {
      const res = await api.get(`/branch/${branchId}`);
      if (res.data?.success && res.data.data) {
        const b = res.data.data;
        const resolved: BranchReceiptInfo = {
          branchId: b._id,
          branchName: b.branchName || fallbackInfo.branchName,
          branchCode: b.branchCode || fallbackInfo.branchCode,
          logoUrl: b.logoUrl || fallbackInfo.logoUrl,
          address: b.address || fallbackInfo.address,
          phone: b.phone || fallbackInfo.phone,
          gstin: b.gstin || fallbackInfo.gstin,
          fssai: b.fssai || fallbackInfo.fssai,
          tagline: b.tagline || fallbackInfo.tagline,
          receiptFooter: b.receiptFooter || fallbackInfo.receiptFooter,
          orgName: fallbackInfo.orgName,
        };
        if (resolved.logoUrl && typeof window !== "undefined") {
          localStorage.setItem("pos_terminal_settings", JSON.stringify(resolved));
        }
        saveReceiptCache(branchKey, resolved);
        return resolved;
      }
    } catch (err) {
      console.warn("Failed to fetch branch by id, checking branch list fallback", err);
    }
  }

  // 4. Fetch /get/branch to locate ANY branch with an uploaded logo!
  try {
    const res = await api.get("/get/branch");
    if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
      const list = res.data.data;
      const match =
        (branchId ? list.find((item: any) => item._id === branchId) : null) ||
        list.find((item: any) => item.logoUrl && item.logoUrl.trim()) ||
        list[0];

      if (match) {
        const resolved: BranchReceiptInfo = {
          branchId: match._id,
          branchName: match.branchName || fallbackInfo.branchName,
          branchCode: match.branchCode || fallbackInfo.branchCode,
          logoUrl: match.logoUrl || fallbackInfo.logoUrl,
          address: match.address || fallbackInfo.address,
          phone: match.phone || fallbackInfo.phone,
          gstin: match.gstin || fallbackInfo.gstin,
          fssai: match.fssai || fallbackInfo.fssai,
          tagline: match.tagline || fallbackInfo.tagline,
          receiptFooter: match.receiptFooter || fallbackInfo.receiptFooter,
          orgName: fallbackInfo.orgName,
        };
        if (resolved.logoUrl && typeof window !== "undefined") {
          localStorage.setItem("pos_terminal_settings", JSON.stringify(resolved));
        }
        saveReceiptCache(branchKey, resolved);
        return resolved;
      }
    }
  } catch (e) {
    console.warn("Failed to fetch /get/branch fallback", e);
  }

  // 5. Try /get/branch/role fallback
  try {
    const res = await api.get("/get/branch/role");
    if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
      const list = res.data.data;
      const match =
        (branchId ? list.find((item: any) => item._id === branchId) : null) ||
        list.find((item: any) => item.logoUrl && item.logoUrl.trim()) ||
        list[0];

      if (match) {
        const resolved: BranchReceiptInfo = {
          branchId: match._id,
          branchName: match.branchName || fallbackInfo.branchName,
          branchCode: match.branchCode || fallbackInfo.branchCode,
          logoUrl: match.logoUrl || fallbackInfo.logoUrl,
          address: match.address || fallbackInfo.address,
          phone: match.phone || fallbackInfo.phone,
          gstin: match.gstin || fallbackInfo.gstin,
          fssai: match.fssai || fallbackInfo.fssai,
          tagline: match.tagline || fallbackInfo.tagline,
          receiptFooter: match.receiptFooter || fallbackInfo.receiptFooter,
          orgName: fallbackInfo.orgName,
        };
        if (resolved.logoUrl && typeof window !== "undefined") {
          localStorage.setItem("pos_terminal_settings", JSON.stringify(resolved));
        }
        saveReceiptCache(branchKey, resolved);
        return resolved;
      }
    }
  } catch (e) {
    console.warn("Failed to fetch /get/branch/role", e);
  }

  // 6. Fallback to organization profile
  try {
    const orgRes = await api.get("/organizations/profile");
    if (orgRes.data?.success && orgRes.data.data?.organization) {
      const org = orgRes.data.data.organization;
      const resolved: BranchReceiptInfo = {
        branchName: org.name || fallbackInfo.branchName,
        logoUrl: org.logoUrl || fallbackInfo.logoUrl,
        address: org.address || fallbackInfo.address,
        phone: org.phno || fallbackInfo.phone,
        gstin: org.gstNumber || fallbackInfo.gstin,
        receiptFooter: fallbackInfo.receiptFooter,
        orgName: org.name || fallbackInfo.orgName,
      };
      saveReceiptCache(branchKey, resolved);
      return resolved;
    }
  } catch (e) {
    // Return fallback
  }

  saveReceiptCache(branchKey, fallbackInfo);
  return fallbackInfo;
}

/**
 * Generate full thermal receipt HTML matching the exact design specification
 */
export function generateThermalReceiptHtml(params: {
  receiptInfo: BranchReceiptInfo;
  orderNumber: string;
  tokenNumber?: string | number;
  orderType?: "Takeaway" | "Dine-In" | "Delivery";
  tableNumber?: string | number;
  customerName?: string;
  cashierName?: string;
  dateStr?: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  subtotal: number;
  gstAmount?: number;
  gstRate?: number;
  roundOff?: number;
  grandTotal: number;
  paymentMethod?: string;
}): string {
  const {
    receiptInfo,
    orderNumber,
    tokenNumber = "65",
    orderType = "Takeaway",
    tableNumber,
    customerName = "",
    cashierName = "biller",
    dateStr = new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
    items,
    subtotal,
    gstAmount = 0,
    gstRate = 5,
    roundOff = 0,
    grandTotal,
    paymentMethod,
  } = params;

  const totalQty = items.reduce((sum, it) => sum + (it.quantity || 0), 0);
  const halfGstRate = (gstRate / 2).toFixed(1);
  const halfGstAmount = (gstAmount / 2).toFixed(2);

  const itemsHtml = items
    .map(
      (it) => `
      <tr>
        <td class="col-item">${it.name}</td>
        <td class="col-qty">${it.quantity}</td>
        <td class="col-price">${it.price.toFixed(2)}</td>
        <td class="col-amount">${(it.price * it.quantity).toFixed(2)}</td>
      </tr>
    `
    )
    .join("");

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Receipt ${orderNumber}</title>
        <style>
          /* =========================================================
             TVS RP3160 Gold (80mm / 72mm Printable Width) Thermal Optimization
             - 203 DPI (8 dots/mm) High-Density Direct Thermal
             - Pure jet-black (#000000), ZERO anti-aliasing / ZERO shading
             - Thick uniform Arial strokes so every letter burns solid black
             ========================================================= */
          @page {
            size: 80mm auto;
            margin: 0mm;
          }
          @media print {
            html, body {
              width: 72mm !important;
              max-width: 72mm !important;
              min-width: 72mm !important;
              margin: 0 auto !important;
              padding: 1.5mm 2mm 4mm 2mm !important;
              background: #ffffff !important;
              color: #000000 !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            table, tr, td, th {
              page-break-inside: avoid !important;
            }
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            color: #000000 !important;
            text-shadow: none !important;
            box-shadow: none !important;
            opacity: 1 !important;
            -webkit-font-smoothing: none !important;
            -moz-osx-font-smoothing: auto !important;
            font-smooth: never;
            text-rendering: optimizeSpeed;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            width: 72mm;
            max-width: 72mm;
            margin: 0 auto;
            padding: 1.5mm 2mm 4mm 2mm;
            background: #ffffff;
            color: #000000;
            font-family: Arial, Helvetica, "Liberation Sans", sans-serif;
            font-size: 12px;
            font-weight: 700;
            line-height: 1.28;
          }

          /* Header & Branding - Crisp Jet-Black Thermal Text */
          .receipt-header {
            text-align: center;
            margin-bottom: 4px;
          }
          .logo-wrapper {
            margin-bottom: 4px;
            display: flex;
            justify-content: center;
          }
          .logo-img {
            max-height: 40px;
            max-width: 135px;
            object-fit: contain;
            display: block;
            margin: 0 auto;
            filter: grayscale(100%) contrast(300%) brightness(105%);
            -webkit-filter: grayscale(100%) contrast(300%) brightness(105%);
            image-rendering: crisp-edges;
          }
          .brand-title {
            font-size: 16px;
            font-weight: 900;
            color: #000000;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            margin: 2px 0;
            line-height: 1.2;
          }
          .brand-tagline {
            font-size: 11px;
            font-weight: 700;
            color: #000000;
            text-transform: uppercase;
            margin: 1px 0;
            line-height: 1.2;
          }
          .brand-address, .brand-phone {
            font-size: 11px;
            font-weight: 700;
            color: #000000;
            margin: 1px 0;
            line-height: 1.25;
          }
          .brand-gstin {
            font-size: 11.5px;
            font-weight: 900;
            color: #000000;
            margin-top: 2px;
            letter-spacing: 0.3px;
          }

          /* Crisp Solid / Dashed Dividers */
          .divider-solid {
            border-top: 1.5px solid #000000;
            margin: 4px 0;
          }
          .divider-dashed {
            border-top: 1.5px dashed #000000;
            margin: 4px 0;
          }

          /* Compact Token Strip */
          .token-strip {
            border: 2px solid #000000;
            padding: 3px 8px;
            margin: 4px 0;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .token-title {
            font-size: 11px;
            font-weight: 900;
            letter-spacing: 0.5px;
            text-transform: uppercase;
          }
          .token-number {
            font-size: 17px;
            font-weight: 900;
            letter-spacing: 0.5px;
            line-height: 1;
          }

          /* Metadata rows */
          .meta-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 4px;
            font-size: 11px;
            font-weight: 700;
            color: #000000;
            margin: 1.5px 0;
            line-height: 1.25;
          }
          .order-type-tag {
            font-weight: 900;
            text-transform: uppercase;
            white-space: nowrap;
          }

          /* High-Contrast Items Table (Zero Overlap, Crisp Burn) */
          .items-table {
            width: 100%;
            border-collapse: collapse;
            margin: 3px 0;
            table-layout: fixed;
          }
          .items-table th {
            padding: 3px 2px;
            font-size: 11px;
            font-weight: 900;
            color: #000000;
            text-transform: uppercase;
            border-top: 1.5px dashed #000000;
            border-bottom: 1.5px dashed #000000;
          }
          .items-table td {
            padding: 2.5px 2px;
            font-size: 11.5px;
            font-weight: 700;
            color: #000000;
            vertical-align: top;
            line-height: 1.25;
          }
          .col-item {
            width: 46%;
            text-align: left;
            word-break: break-word;
            padding-right: 4px;
          }
          .col-qty {
            width: 12%;
            text-align: center;
            white-space: nowrap;
          }
          .col-price {
            width: 20%;
            text-align: right;
            white-space: nowrap;
            font-variant-numeric: tabular-nums;
          }
          .col-amount {
            width: 22%;
            text-align: right;
            white-space: nowrap;
            font-weight: 900;
            font-variant-numeric: tabular-nums;
          }

          /* Compact Totals Table */
          .totals-table {
            width: 100%;
            font-size: 11.5px;
            font-weight: 700;
            color: #000000;
            border-collapse: collapse;
            margin: 2px 0;
          }
          .totals-table td {
            padding: 1.5px 0;
            line-height: 1.25;
            white-space: nowrap;
          }

          /* Grand Total Bar */
          .grand-total-container {
            border-top: 2px solid #000000;
            border-bottom: 2px solid #000000;
            padding: 4px 0;
            margin: 4px 0;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .grand-total-label {
            font-size: 14px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.4px;
          }
          .grand-total-val {
            font-size: 17px;
            font-weight: 900;
            font-variant-numeric: tabular-nums;
          }

          .payment-row {
            text-align: right;
            font-size: 11px;
            font-weight: 900;
            margin-top: 2px;
          }

          /* Footer */
          .receipt-footer {
            text-align: center;
            margin-top: 5px;
            margin-bottom: 2px;
          }
          .footer-msg {
            font-size: 11.5px;
            font-weight: 800;
            font-style: normal;
            color: #000000;
            margin-bottom: 3px;
          }
          .footer-divider {
            width: 48px;
            height: 1.5px;
            background: #000000;
            margin: 3px auto;
          }
        </style>
      </head>
      <body>
        <div class="receipt-header">
          ${
            receiptInfo.logoUrl
              ? `<div class="logo-wrapper"><img class="logo-img" src="${receiptInfo.logoUrl}" alt="${receiptInfo.branchName}" /></div>`
              : ""
          }
          <div class="brand-title">${receiptInfo.branchName}</div>
          ${receiptInfo.tagline ? `<div class="brand-tagline">${receiptInfo.tagline}</div>` : ""}
          ${receiptInfo.address ? `<div class="brand-address">${receiptInfo.address}</div>` : ""}
          ${receiptInfo.phone ? `<div class="brand-phone">Tel: ${receiptInfo.phone}</div>` : ""}
          ${receiptInfo.gstin ? `<div class="brand-gstin">GSTIN: ${receiptInfo.gstin}</div>` : ""}
        </div>

        <div class="divider-solid"></div>

        ${
          customerName && customerName.trim()
            ? `<div class="meta-row" style="margin-bottom: 2px;">
                 <span>Customer: <strong>${customerName}</strong></span>
               </div>`
            : ""
        }

        <div class="meta-row">
          <span>Date: ${dateStr}</span>
          <span class="order-type-tag">${orderType}${tableNumber ? ` (Table #${tableNumber})` : ""}</span>
        </div>
        <div class="meta-row">
          <span>Bill No: ${orderNumber}</span>
          <span>Cashier: ${cashierName}</span>
        </div>

        <div class="token-strip">
          <span class="token-title">TOKEN NUMBER</span>
          <span class="token-number">#${tokenNumber}</span>
        </div>

        <table class="items-table">
          <thead>
            <tr>
              <th class="col-item">Item</th>
              <th class="col-qty">Qty</th>
              <th class="col-price">Price</th>
              <th class="col-amount">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div class="divider-dashed"></div>

        <table class="totals-table">
          <tr>
            <td style="width: 38%; font-weight: 900;">Total Qty: ${totalQty}</td>
            <td style="text-align: right; font-weight: 700; padding-right: 6px;">Sub Total:</td>
            <td style="text-align: right; font-weight: 900; width: 34%;">₹${subtotal.toFixed(2)}</td>
          </tr>
          ${
            gstAmount > 0
              ? `
            <tr>
              <td></td>
              <td style="text-align: right; font-weight: 700; padding-right: 6px;">CGST ${halfGstRate}%:</td>
              <td style="text-align: right; font-weight: 900;">₹${halfGstAmount}</td>
            </tr>
            <tr>
              <td></td>
              <td style="text-align: right; font-weight: 700; padding-right: 6px;">SGST ${halfGstRate}%:</td>
              <td style="text-align: right; font-weight: 900;">₹${halfGstAmount}</td>
            </tr>
          `
              : ""
          }
          ${
            roundOff !== 0
              ? `
            <tr>
              <td></td>
              <td style="text-align: right; font-weight: 700; padding-right: 6px;">Round off:</td>
              <td style="text-align: right; font-weight: 900;">${roundOff > 0 ? "+" : ""}₹${roundOff.toFixed(2)}</td>
            </tr>
          `
              : ""
          }
        </table>

        <div class="grand-total-container">
          <span class="grand-total-label">Grand Total</span>
          <span class="grand-total-val">₹${grandTotal.toFixed(2)}</span>
        </div>

        ${
          paymentMethod
            ? `<div class="payment-row">PAYMENT: ${paymentMethod.toUpperCase()} (PAID)</div>`
            : ""
        }

        <div class="receipt-footer">
          <div class="footer-msg">
            ${receiptInfo.receiptFooter || "Thank you! Visit again...!!!"}
          </div>
          <div class="footer-divider"></div>
        </div>

        <script>
          function executePrint() {
            window.focus();
            window.print();
          }
          window.onafterprint = function() {
            try {
              if (window.opener && !window.opener.closed) {
                window.opener.postMessage({ type: 'POS_RECEIPT_PRINTED' }, '*');
              }
            } catch (e) {}
            setTimeout(function() {
              window.close();
            }, 100);
          };
          var img = document.querySelector('.logo-img');
          if (img && !img.complete) {
            img.onload = executePrint;
            img.onerror = executePrint;
            setTimeout(executePrint, 250);
          } else {
            setTimeout(executePrint, 40);
          }
        </script>
      </body>
    </html>
  `;
}
