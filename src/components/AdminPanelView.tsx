import { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Camera,
  Clock,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Trash2,
  TrendingUp,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CustomerRecord,
  DeliveryPartner,
  HeroSlide,
  Order,
  OrderStatus,
  PaymentConfig,
  Product,
  ProductCategory,
  ProfitCalculationMode,
  ProfitConfig,
} from '../types';
import {
  CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  VALID_PRODUCT_CATEGORIES,
  VALIDATION,
} from '../types';
import { PRODUCT_PHOTO_OPTIONS } from '../data/initialVegetables';
import { VegetableVisual } from './VegetableVisual';
import { ProductPhotoModal, ProductPhotoPicker } from './ProductPhotoPicker';
import { ProductEditModal, type EditableProductFields } from './ProductEditModal';
import { SlideEditModal, type EditableHeroSlideFields } from './SlideEditModal';
import { AdminPaymentPortal } from './AdminPaymentPortal';
import { AdminNotificationSettingsBar } from './AdminNotificationCenter';
import { AdminCustomersTab, isCustomerActiveNow } from './AdminCustomersTab';
import type { BrowserNotificationPermissionState } from '../utils/orderNotifications';

interface AdminPanelViewProps {
  user: User | null;
  isAdmin: boolean;
  products: Product[];
  heroSlides: HeroSlide[];
  orders: Order[];
  customers: CustomerRecord[];
  deliveryPartners: DeliveryPartner[];
  profitConfig: Omit<ProfitConfig, 'createdAt' | 'updatedAt'>;
  paymentConfig: Omit<PaymentConfig, 'createdAt' | 'updatedAt'>;
  navRequest?: {
    subTab: 'orders';
    orderFilter?: 'all' | 'customer_cancelled';
    orderId?: string;
    nonce: number;
  } | null;
  soundEnabled: boolean;
  browserNotificationPermission: BrowserNotificationPermissionState;
  onToggleNotificationSound: () => void;
  onRequestBrowserNotifications: () => Promise<void>;
  onTestOrderAlert: () => void;
  onSignIn: () => Promise<void>;
  onGoHome: () => void;
  onSeedCatalog: () => Promise<void>;
  onSeedHeroSlides: () => Promise<void>;
  onUpdateProduct: (
    productId: string,
    updates: Partial<EditableProductFields>
  ) => Promise<void>;
  onCreateProduct: (
    product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateHeroSlide: (
    slideId: string,
    updates: Partial<EditableHeroSlideFields>
  ) => Promise<void>;
  onCreateHeroSlide: (slide: EditableHeroSlideFields) => Promise<void>;
  onDeleteHeroSlide: (slideId: string) => Promise<void>;
  onAdminUpdateOrder: (
    order: Order,
    updates: {
      status?: OrderStatus;
      paymentStatus?: Order['paymentStatus'];
      deliveryPartnerId?: string;
      deliveryPartnerName?: string;
      deliveryNote?: string;
    }
  ) => Promise<void>;
  onAddDeliveryPartner: (partner: {
    name: string;
    phone: string;
    area: string;
    uid: string;
  }) => Promise<void>;
  onDeleteDeliveryPartner: (partnerId: string) => Promise<void>;
  onSaveProfitConfig: (
    next: Omit<ProfitConfig, 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onSavePaymentConfig: (
    next: Omit<PaymentConfig, 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

interface ProductDraft {
  price: string;
  mrp: string;
  stock: string;
  isAvailable: boolean;
}

const ALL_STATUSES: OrderStatus[] = [
  'placed',
  'confirmed',
  'packed',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

type RevenuePeriod = 'all' | 'today' | '7d' | 'month';
type OrderFilter = 'all' | 'active' | 'customer_cancelled' | 'cancelled' | 'delivered';

function getOrderDate(order: Order): Date | null {
  if (!order.createdAt) return null;
  try {
    return order.createdAt.toDate();
  } catch {
    return null;
  }
}

function formatCancelTimestamp(order: Order): string {
  const ts = order.cancelledAt ?? order.updatedAt;
  if (!ts) return '';
  try {
    return ts.toDate().toLocaleString('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatBengaliDate(date: Date): string {
  try {
    return date.toLocaleDateString('bn-BD', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return getLocalDateKey(date);
  }
}

function formatInr(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded < 0) {
    return `-₹${Math.abs(rounded).toLocaleString('en-IN')}`;
  }
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function AdminPanelView({
  user,
  isAdmin,
  products,
  heroSlides,
  orders,
  customers,
  deliveryPartners,
  profitConfig,
  paymentConfig,
  navRequest,
  soundEnabled,
  browserNotificationPermission,
  onToggleNotificationSound,
  onRequestBrowserNotifications,
  onTestOrderAlert,
  onSignIn,
  onGoHome,
  onSeedCatalog,
  onSeedHeroSlides,
  onUpdateProduct,
  onCreateProduct,
  onDeleteProduct,
  onUpdateHeroSlide,
  onCreateHeroSlide,
  onDeleteHeroSlide,
  onAdminUpdateOrder,
  onAddDeliveryPartner,
  onDeleteDeliveryPartner,
  onSaveProfitConfig,
  onSavePaymentConfig,
}: AdminPanelViewProps) {
  const [subTab, setSubTab] = useState<
    'inventory' | 'payments' | 'revenue' | 'slides' | 'orders' | 'customers' | 'staff'
  >('inventory');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>('all');
  const [customerNowMs, setCustomerNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setCustomerNowMs(Date.now()), 20000);
    return () => window.clearInterval(timer);
  }, []);

  const activeCustomersNow = useMemo(
    () => customers.filter((c) => isCustomerActiveNow(c, customerNowMs)).length,
    [customers, customerNowMs]
  );

  useEffect(() => {
    if (!navRequest) return;
    setSubTab(navRequest.subTab);
    if (navRequest.orderFilter) {
      setOrderFilter(navRequest.orderFilter);
    }
    if (navRequest.orderId) {
      setFocusedOrderId(navRequest.orderId);
      const timer = window.setTimeout(() => setFocusedOrderId(null), 6000);
      return () => window.clearTimeout(timer);
    }
  }, [navRequest]);
  const [profitMode, setProfitMode] = useState<ProfitCalculationMode>(profitConfig.mode);
  const [profitMarginInput, setProfitMarginInput] = useState<string>(
    String(profitConfig.profitMarginPercent)
  );
  const [perOrderExpenseInput, setPerOrderExpenseInput] = useState<string>(
    String(profitConfig.perOrderExpense)
  );
  const [fixedExpenseInput, setFixedExpenseInput] = useState<string>(
    String(profitConfig.fixedOperatingExpense)
  );
  const [purchaseCostInput, setPurchaseCostInput] = useState<string>(
    String(profitConfig.purchaseCostAmount)
  );
  const [savingProfit, setSavingProfit] = useState(false);

  useEffect(() => {
    setProfitMode(profitConfig.mode);
    setProfitMarginInput(String(profitConfig.profitMarginPercent));
    setPerOrderExpenseInput(String(profitConfig.perOrderExpense));
    setFixedExpenseInput(String(profitConfig.fixedOperatingExpense));
    setPurchaseCostInput(String(profitConfig.purchaseCostAmount));
  }, [profitConfig]);

  const [drafts, setDrafts] = useState<Record<string, ProductDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingPhotoProduct, setEditingPhotoProduct] = useState<Product | null>(null);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [savingProductDetails, setSavingProductDetails] = useState(false);
  const [slideModalOpen, setSlideModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [savingSlide, setSavingSlide] = useState(false);

  // Add new spice/dry-fruit product state
  const [newNameBn, setNewNameBn] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>('ground_masala');
  const [newUnit, setNewUnit] = useState('২০০ গ্রাম');
  const [newPrice, setNewPrice] = useState('120');
  const [newMrp, setNewMrp] = useState('145');
  const [newStock, setNewStock] = useState('35');
  const [newOrigin, setNewOrigin] = useState('বাছাই উৎস');
  const [newDesc, setNewDesc] = useState('১০০% খাঁটি ও ভেজালমুক্ত মসলা ও ড্রাই ফ্রুটস।');
  const [newImageUrl, setNewImageUrl] = useState<string>(PRODUCT_PHOTO_OPTIONS[0].value);
  const [newIllustrationKey, setNewIllustrationKey] = useState<string>(
    PRODUCT_PHOTO_OPTIONS[0].illustrationKey
  );

  // Add delivery partner state
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerArea, setPartnerArea] = useState('');
  const [partnerUid, setPartnerUid] = useState('');

  const orderCounts = useMemo(() => {
    let active = 0;
    let customerCancelled = 0;
    let cancelled = 0;
    let delivered = 0;

    for (const o of orders) {
      if (o.status === 'cancelled') {
        cancelled += 1;
        if (o.cancelledBy === 'customer' || (o.cancelReason && o.cancelledBy !== 'admin')) {
          customerCancelled += 1;
        }
      } else if (o.status === 'delivered') {
        delivered += 1;
      } else {
        active += 1;
      }
    }

    return {
      all: orders.length,
      active,
      customerCancelled,
      cancelled,
      delivered,
    };
  }, [orders]);

  const filteredAdminOrders = useMemo(() => {
    switch (orderFilter) {
      case 'active':
        return orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
      case 'customer_cancelled':
        return orders.filter(
          (o) =>
            o.status === 'cancelled' &&
            (o.cancelledBy === 'customer' || (Boolean(o.cancelReason) && o.cancelledBy !== 'admin'))
        );
      case 'cancelled':
        return orders.filter((o) => o.status === 'cancelled');
      case 'delivered':
        return orders.filter((o) => o.status === 'delivered');
      default:
        return orders;
    }
  }, [orders, orderFilter]);

  const financials = useMemo(() => {
    const now = new Date();
    const todayKey = getLocalDateKey(now);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();

    const lowStock = products.filter((p) => p.stock <= 10 || !p.isAvailable).length;
    const activeOrders = orders.filter(
      (o) => o.status !== 'delivered' && o.status !== 'cancelled'
    ).length;

    const nonCancelledAll = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenueAll = nonCancelledAll.reduce((sum, o) => sum + o.totalAmount, 0);

    let todayRevenue = 0;
    let todayOrderCount = 0;
    let monthRevenue = 0;
    let monthOrderCount = 0;

    for (const order of nonCancelledAll) {
      const dt = getOrderDate(order);
      if (!dt) continue;
      if (getLocalDateKey(dt) === todayKey) {
        todayRevenue += order.totalAmount;
        todayOrderCount += 1;
      }
      if (dt.getFullYear() === currentYear && dt.getMonth() === currentMonth) {
        monthRevenue += order.totalAmount;
        monthOrderCount += 1;
      }
    }

    const collectedAll = nonCancelledAll
      .filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const pendingCodAll = nonCancelledAll
      .filter((o) => o.status !== 'delivered' && o.paymentStatus === 'pending_cod')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    // Filter orders for selected period in the automatic revenue ledger
    const periodOrders = orders.filter((order) => {
      if (revenuePeriod === 'all') return true;
      const dt = getOrderDate(order);
      if (!dt) return false;
      if (revenuePeriod === 'today') return getLocalDateKey(dt) === todayKey;
      if (revenuePeriod === '7d') return dt.getTime() >= sevenDaysAgo;
      return dt.getFullYear() === currentYear && dt.getMonth() === currentMonth;
    });

    const periodValid = periodOrders.filter((o) => o.status !== 'cancelled');
    const periodCancelled = periodOrders.filter((o) => o.status === 'cancelled');

    const periodGross = periodValid.reduce((sum, o) => sum + o.totalAmount, 0);
    const periodSubtotal = periodValid.reduce((sum, o) => sum + o.subtotal, 0);
    const periodDeliveryFees = periodValid.reduce((sum, o) => sum + o.deliveryFee, 0);
    const periodCollected = periodValid
      .filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const periodPendingCod = periodValid
      .filter((o) => o.status !== 'delivered' && o.paymentStatus === 'pending_cod')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const periodOnline = periodValid
      .filter((o) => o.paymentMethod !== 'cod')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const periodCod = periodValid
      .filter((o) => o.paymentMethod === 'cod')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const periodCancelledAmount = periodCancelled.reduce((sum, o) => sum + o.totalAmount, 0);
    const averageOrderValue =
      periodValid.length > 0 ? Math.round(periodGross / periodValid.length) : 0;

    // Group non-cancelled orders automatically by date for the daily ledger
    const dailyMap = new Map<
      string,
      {
        dateKey: string;
        dateLabel: string;
        orderCount: number;
        subtotal: number;
        deliveryFee: number;
        onlineTotal: number;
        codTotal: number;
        collectedTotal: number;
        grandTotal: number;
      }
    >();

    for (const order of periodValid) {
      const dt = getOrderDate(order);
      const dateKey = dt ? getLocalDateKey(dt) : '0000-00-00';
      const dateLabel = dt ? formatBengaliDate(dt) : 'সাম্প্রতিক';
      const prev = dailyMap.get(dateKey) ?? {
        dateKey,
        dateLabel,
        orderCount: 0,
        subtotal: 0,
        deliveryFee: 0,
        onlineTotal: 0,
        codTotal: 0,
        collectedTotal: 0,
        grandTotal: 0,
      };
      prev.orderCount += 1;
      prev.subtotal += order.subtotal;
      prev.deliveryFee += order.deliveryFee;
      if (order.paymentMethod === 'cod') {
        prev.codTotal += order.totalAmount;
      } else {
        prev.onlineTotal += order.totalAmount;
      }
      if (order.paymentStatus === 'paid' || order.status === 'delivered') {
        prev.collectedTotal += order.totalAmount;
      }
      prev.grandTotal += order.totalAmount;
      dailyMap.set(dateKey, prev);
    }

    const marginPct = Math.max(0, Math.min(100, Number(profitMarginInput) || 0));
    const perOrderCost = Math.max(0, Math.min(5000, Number(perOrderExpenseInput) || 0));
    const fixedExpense = Math.max(0, Math.min(5000000, Number(fixedExpenseInput) || 0));
    const purchaseCost = Math.max(0, Math.min(10000000, Number(purchaseCostInput) || 0));

    // All-time profit calculation on total revenue
    const allOrderExpenses = nonCancelledAll.length * perOrderCost;
    const allProductCost =
      profitMode === 'margin_percent'
        ? Math.round(totalRevenueAll * ((100 - marginPct) / 100))
        : purchaseCost;
    const allGrossProfit =
      profitMode === 'margin_percent'
        ? Math.round(totalRevenueAll * (marginPct / 100))
        : totalRevenueAll - purchaseCost;
    const allTotalExpenses = allOrderExpenses + fixedExpense;
    const allNetProfit = totalRevenueAll === 0 && fixedExpense === 0 && purchaseCost === 0
      ? 0
      : allGrossProfit - allTotalExpenses;
    const allNetMarginPercent =
      totalRevenueAll > 0 ? Math.round((allNetProfit / totalRevenueAll) * 1000) / 10 : 0;

    // Period profit calculation on period revenue
    const periodOrderExpenses = periodValid.length * perOrderCost;
    const periodProductCost =
      profitMode === 'margin_percent'
        ? Math.round(periodGross * ((100 - marginPct) / 100))
        : purchaseCost;
    const periodGrossProfit =
      profitMode === 'margin_percent'
        ? Math.round(periodGross * (marginPct / 100))
        : periodGross - purchaseCost;
    const periodTotalExpenses = periodOrderExpenses + fixedExpense;
    const periodNetProfit = periodGross === 0 && fixedExpense === 0 && purchaseCost === 0
      ? 0
      : periodGrossProfit - periodTotalExpenses;
    const periodNetMarginPercent =
      periodGross > 0 ? Math.round((periodNetProfit / periodGross) * 1000) / 10 : 0;

    const dailyRows = Array.from(dailyMap.values())
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, 14)
      .map((row) => {
        const dayOrderCost = row.orderCount * perOrderCost;
        const estimatedDayProfit =
          profitMode === 'margin_percent'
            ? Math.round(row.grandTotal * (marginPct / 100)) - dayOrderCost
            : periodGross > 0
              ? Math.round((row.grandTotal / periodGross) * periodNetProfit)
              : 0;
        return {
          ...row,
          estimatedDayProfit,
        };
      });

    return {
      totalProducts: products.length,
      lowStock,
      activeOrders,
      totalRevenueAll,
      validOrderCountAll: nonCancelledAll.length,
      todayRevenue,
      todayOrderCount,
      monthRevenue,
      monthOrderCount,
      collectedAll,
      pendingCodAll,
      allProductCost,
      allGrossProfit,
      allOrderExpenses,
      allTotalExpenses,
      allNetProfit,
      allNetMarginPercent,
      marginPct,
      perOrderCost,
      fixedExpense,
      purchaseCost,
      periodValidCount: periodValid.length,
      periodCancelledCount: periodCancelled.length,
      periodCancelledAmount,
      periodGross,
      periodSubtotal,
      periodDeliveryFees,
      periodCollected,
      periodPendingCod,
      periodOnline,
      periodCod,
      periodProductCost,
      periodGrossProfit,
      periodOrderExpenses,
      periodTotalExpenses,
      periodNetProfit,
      periodNetMarginPercent,
      averageOrderValue,
      onlinePercent: periodGross > 0 ? Math.round((periodOnline / periodGross) * 100) : 0,
      codPercent: periodGross > 0 ? Math.round((periodCod / periodGross) * 100) : 0,
      dailyRows,
    };
  }, [
    products,
    orders,
    revenuePeriod,
    profitMode,
    profitMarginInput,
    perOrderExpenseInput,
    fixedExpenseInput,
    purchaseCostInput,
  ]);

  const handleSaveProfitSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfit(true);
      await onSaveProfitConfig({
        mode: profitMode,
        profitMarginPercent: Math.max(0, Math.min(100, Number(profitMarginInput) || 0)),
        perOrderExpense: Math.max(0, Math.min(5000, Math.round(Number(perOrderExpenseInput) || 0))),
        fixedOperatingExpense: Math.max(
          0,
          Math.min(5000000, Math.round(Number(fixedExpenseInput) || 0))
        ),
        purchaseCostAmount: Math.max(
          0,
          Math.min(10000000, Math.round(Number(purchaseCostInput) || 0))
        ),
      });
      showToast('প্রফিট সেটআপ সফলভাবে সংরক্ষণ করা হয়েছে।');
    } finally {
      setSavingProfit(false);
    }
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 3200);
  };

  if (!user || !isAdmin) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-8 sm:p-10 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#1B5E3A] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#181A18]">
            অ্যাডমিন প্যানেল — প্রবেশাধিকার
          </h1>
          <p className="text-sm text-[#4B524C] max-w-md mx-auto leading-relaxed">
            মসলা ও ড্রাই ফ্রুটসের দাম, স্টক ও অর্ডার পরিচালনা করতে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে
            লগইন করুন।
          </p>
          {user ? (
            <p className="text-xs text-[#B91C1C]">
              বর্তমানে লগইন করা অ্যাকাউন্টটিতে অ্যাডমিন অনুমতি নেই।
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              অ্যাডমিন Google অ্যাকাউন্টে লগইন করুন
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="px-5 py-3 text-sm font-semibold text-[#3F4640] bg-white border border-[#D4DBD3] hover:bg-[#F2F4F1] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              বাজারে ফিরে যান
            </button>
          </div>
        </div>
      </section>
    );
  }

  const getDraft = (product: Product): ProductDraft =>
    drafts[product.id] ?? {
      price: String(product.price),
      mrp: String(product.mrp),
      stock: String(product.stock),
      isAvailable: product.isAvailable,
    };

  const setDraftField = (
    product: Product,
    patch: Partial<ProductDraft>
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [product.id]: { ...getDraft(product), ...patch },
    }));
  };

  const handleSaveProduct = async (product: Product) => {
    const draft = getDraft(product);
    const price = Math.max(1, Math.min(10000, Number(draft.price) || product.price));
    const mrp = Math.max(price, Math.min(10000, Number(draft.mrp) || price));
    const stock = Math.max(0, Math.min(10000, Math.floor(Number(draft.stock) || 0)));

    try {
      setSavingId(product.id);
      await onUpdateProduct(product.id, {
        price,
        mrp,
        stock,
        isAvailable: draft.isAvailable,
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      showToast(`"${product.nameBn}"-এর দাম (₹${price}) ও স্টক (${stock}) আপডেট হয়েছে।`);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveProductPhoto = async (
    product: Product,
    next: { imageUrl: string; illustrationKey: string }
  ) => {
    try {
      setSavingPhoto(true);
      await onUpdateProduct(product.id, {
        imageUrl: next.imageUrl,
        illustrationKey: next.illustrationKey,
      });
      setEditingPhotoProduct(null);
      showToast(`"${product.nameBn}"-এর ছবি সফলভাবে আপডেট হয়েছে।`);
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleSaveProductDetails = async (
    product: Product,
    updates: EditableProductFields
  ) => {
    try {
      setSavingProductDetails(true);
      await onUpdateProduct(product.id, updates);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      setEditingProduct(null);
      showToast(`"${updates.nameBn}"-এর তথ্য সফলভাবে আপডেট হয়েছে।`);
    } finally {
      setSavingProductDetails(false);
    }
  };

  const handleSaveSlideModal = async (payload: EditableHeroSlideFields) => {
    try {
      setSavingSlide(true);
      if (editingSlide) {
        await onUpdateHeroSlide(editingSlide.id, payload);
        showToast(`"${payload.tabLabel}" স্লাইড টেমপ্লেট আপডেট হয়েছে।`);
      } else {
        await onCreateHeroSlide(payload);
        showToast(`নতুন স্লাইড "${payload.tabLabel}" যুক্ত হয়েছে।`);
      }
      setSlideModalOpen(false);
      setEditingSlide(null);
    } finally {
      setSavingSlide(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Math.max(1, Math.min(10000, Number(newPrice) || 20));
    const mrp = Math.max(price, Math.min(10000, Number(newMrp) || price));
    const stock = Math.max(0, Math.min(10000, Math.floor(Number(newStock) || 0)));

    if (!newNameBn.trim() || !newUnit.trim()) return;

    await onCreateProduct({
      nameBn: newNameBn.trim().slice(0, 80),
      nameEn: (newNameEn.trim() || newNameBn.trim()).slice(0, 80),
      category: newCategory,
      unit: newUnit.trim().slice(0, 30),
      price,
      mrp,
      stock,
      imageUrl: newImageUrl,
      illustrationKey: newIllustrationKey || newCategory,
      origin: (newOrigin.trim() || 'বাছাই উৎস').slice(0, 60),
      description: (newDesc.trim() || '১০০% খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটস।').slice(0, 200),
      isAvailable: stock > 0,
    });

    setNewNameBn('');
    setNewNameEn('');
    setNewImageUrl(PRODUCT_PHOTO_OPTIONS[0].value);
    setNewIllustrationKey(PRODUCT_PHOTO_OPTIONS[0].illustrationKey);
    setShowAddForm(false);
    showToast('নতুন পণ্য সফলভাবে দোকানে যোগ করা হয়েছে।');
  };

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      partnerName.trim().length < 2 ||
      !VALIDATION.PHONE_REGEX.test(partnerPhone.trim()) ||
      partnerArea.trim().length < 2
    ) {
      showToast('কর্মীর সঠিক নাম, ১০ সংখ্যার ফোন ও এলাকা লিখুন।');
      return;
    }
    await onAddDeliveryPartner({
      name: partnerName.trim().slice(0, 80),
      phone: partnerPhone.trim(),
      area: partnerArea.trim().slice(0, 80),
      uid: partnerUid.trim().slice(0, 128),
    });
    setPartnerName('');
    setPartnerPhone('');
    setPartnerArea('');
    setPartnerUid('');
    showToast('নতুন ডেলিভারি কর্মী তালিকাভুক্ত হয়েছে।');
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E3E7E2]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181A18]">
            অ্যাডমিন প্যানেল
          </h1>
          <p className="text-sm text-[#5B635C] mt-1">
            মসলা ও ড্রাই ফ্রুটসের দাম ও স্টক সরাসরি পরিবর্তন করুন এবং গ্রাহকের অর্ডার ডিসপ্যাচ করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {products.length === 0 && (
            <button
              type="button"
              onClick={() => void onSeedCatalog()}
              className="px-4 py-2.5 text-xs font-semibold text-[#1B5E3A] border border-[#1B5E3A] rounded-lg hover:bg-[#1B5E3A]/5 whitespace-nowrap cursor-pointer"
            >
              প্রাথমিক মসলা ও ড্রাই ফ্রুটস লোড করুন
            </button>
          )}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F4F1] rounded-xl border border-[#E3E7E2]">
            <button
              type="button"
              onClick={() => setSubTab('inventory')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'inventory'
                  ? 'bg-white text-[#181A18] shadow-xs'
                  : 'text-[#4B524C] hover:text-[#181A18]'
              }`}
            >
              দাম ও স্টক ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('payments')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'payments'
                  ? 'bg-white text-[#181A18] shadow-xs'
                  : 'text-[#4B524C] hover:text-[#181A18]'
              }`}
            >
              পেমেন্ট গ্রহণ
              {orders.filter(
                (o) => o.status !== 'cancelled' && o.paymentStatus === 'verification_pending'
              ).length > 0
                ? ` (${
                    orders.filter(
                      (o) =>
                        o.status !== 'cancelled' && o.paymentStatus === 'verification_pending'
                    ).length
                  })`
                : ''}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('revenue')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'revenue'
                  ? 'bg-white text-[#181A18] shadow-xs'
                  : 'text-[#4B524C] hover:text-[#181A18]'
              }`}
            >
              আয় ও প্রফিট
            </button>
            <button
              type="button"
              onClick={() => setSubTab('slides')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'slides'
                  ? 'bg-white text-[#181A18] shadow-xs'
                  : 'text-[#4B524C] hover:text-[#181A18]'
              }`}
            >
              স্লাইড টেমপ্লেট ({heroSlides.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('orders')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                subTab === 'orders'
                  ? 'bg-white text-[#181A18] shadow-xs'
                  : 'text-[#4B524C] hover:text-[#181A18]'
              }`}
            >
              <span>অর্ডার ({orders.length})</span>
              {orderCounts.customerCancelled > 0 && (
                <span className="text-[11px] font-semibold text-[#B91C1C]">
                  · বাতিল {orderCounts.customerCancelled}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('customers')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                subTab === 'customers'
                  ? 'bg-white text-[#181A18] shadow-xs'
                  : 'text-[#4B524C] hover:text-[#181A18]'
              }`}
            >
              <span>গ্রাহক ({customers.length})</span>
              {activeCustomersNow > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B5E3A]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                  <span>অ্যাক্টিভ {activeCustomersNow}</span>
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('staff')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'staff'
                  ? 'bg-white text-[#181A18] shadow-xs'
                  : 'text-[#4B524C] hover:text-[#181A18]'
              }`}
            >
              ডেলিভারি কর্মী ({deliveryPartners.length})
            </button>
          </div>
        </div>
      </div>

      {/* Revenue, Profit, Customers & Operations KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => setSubTab('revenue')}
          className="text-left bg-white border border-[#E3E7E2] hover:border-[#1B5E3A] rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#5B635C]">মোট আয়</p>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1">
            {formatInr(financials.totalRevenueAll)}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1 font-mono-num">
            {financials.validOrderCountAll}টি কার্যকর অর্ডার · আজ {formatInr(financials.todayRevenue)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('revenue')}
          className="text-left bg-white border border-[#E3E7E2] hover:border-[#1B5E3A] rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#5B635C]">মোট নিট প্রফিট</p>
          <p
            className={`font-mono-num text-2xl font-bold mt-1 ${
              financials.allNetProfit < 0 ? 'text-[#B91C1C]' : 'text-[#1B5E3A]'
            }`}
          >
            {formatInr(financials.allNetProfit)}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1 font-mono-num">
            নিট মার্জিন {financials.allNetMarginPercent}% · প্রফিট সেটআপ
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('payments')}
          className="text-left bg-white border border-[#E3E7E2] hover:border-[#1B5E3A] rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#5B635C]">নিশ্চিত আদায় / পেমেন্ট পোর্টাল</p>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1">
            {formatInr(financials.collectedAll)}
          </p>
          <p className="text-[11px] text-[#B45309] mt-1 font-mono-num font-medium">
            বকেয়া COD: {formatInr(financials.pendingCodAll)} · UPI সেটআপ
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('customers')}
          className="text-left bg-white border border-[#E3E7E2] hover:border-[#1B5E3A] rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#5B635C]">লগইনকৃত ও অ্যাক্টিভ গ্রাহক</p>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1">
            {customers.length}
          </p>
          <p className="text-[11px] text-[#1B5E3A] mt-1 font-semibold inline-flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                activeCustomersNow > 0 ? 'bg-[#16A34A] animate-pulse' : 'bg-[#B8C0B9]'
              }`}
            />
            <span>এখন অ্যাক্টিভ: {activeCustomersNow} জন</span>
          </p>
        </button>

        <div className="bg-white border border-[#E3E7E2] rounded-xl p-5">
          <p className="text-xs text-[#5B635C]">চলমান অর্ডার ও স্টক</p>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1">
            {financials.activeOrders}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1 font-mono-num">
            মোট পণ্য {financials.totalProducts} · কম স্টক {financials.lowStock}
          </p>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 text-sm font-medium text-[#1B5E3A] bg-[#EEF6F0] border border-[#C6DFCD] rounded-lg">
          {feedback}
        </div>
      )}

      {/* SUB-TAB 1B: PAYMENT RECEIVING & UTR VERIFICATION PORTAL */}
      {subTab === 'payments' && (
        <AdminPaymentPortal
          paymentConfig={paymentConfig}
          orders={orders}
          onSavePaymentConfig={onSavePaymentConfig}
          onAdminUpdateOrder={onAdminUpdateOrder}
          onToast={showToast}
        />
      )}

      {/* SUB-TAB 1: PRICE & STOCK MANAGEMENT */}
      {subTab === 'inventory' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#181A18]">মসলা ও ড্রাই ফ্রুটসের দাম ও স্টক তালিকা</h2>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'ফর্ম বন্ধ করুন' : 'নতুন পণ্য যোগ করুন'}</span>
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={(e) => void handleCreateProduct(e)}
              className="bg-white border border-[#D4DBD3] rounded-xl p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-[#181A18]">নতুন মসলা বা ড্রাই ফ্রুটস সংযোজন</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    পণ্যের বাংলা নাম *
                  </label>
                  <input
                    required
                    value={newNameBn}
                    onChange={(e) => setNewNameBn(e.target.value)}
                    placeholder="যেমন: গোটা কাজু বাদাম / হলুদ গুঁড়ো"
                    className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    ইংরেজি নাম
                  </label>
                  <input
                    value={newNameEn}
                    onChange={(e) => setNewNameEn(e.target.value)}
                    placeholder="Whole Cashew / Turmeric Powder"
                    className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    ক্যাটাগরি *
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg bg-white"
                  >
                    {VALID_PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    ওজন / একক *
                  </label>
                  <input
                    required
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="১০০ গ্রাম / ২৫০ গ্রাম / ৫০০ গ্রাম"
                    className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    বিক্রয় দাম (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    বাজার দর / MRP (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    required
                    value={newMrp}
                    onChange={(e) => setNewMrp(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    স্টক সংখ্যা *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">উৎস / উৎপত্তিস্থল</label>
                  <input
                    value={newOrigin}
                    onChange={(e) => setNewOrigin(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B524C] mb-1">সংক্ষিপ্ত বিবরণ</label>
                <input
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg"
                />
              </div>

              {/* Dedicated Product Photo Upload / URL / Studio Picker */}
              <div className="pt-3 border-t border-[#EEF1ED] space-y-2">
                <h4 className="text-sm font-semibold text-[#181A18] flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#1B5E3A]" />
                  <span>মসলা বা ড্রাই ফ্রুটসের ছবি যোগ করুন</span>
                </h4>
                <ProductPhotoPicker
                  imageUrl={newImageUrl}
                  illustrationKey={newIllustrationKey}
                  productName={newNameBn || 'নতুন পণ্য'}
                  onChange={(next) => {
                    setNewImageUrl(next.imageUrl);
                    setNewIllustrationKey(next.illustrationKey);
                  }}
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#4B524C] border border-[#D4DBD3] rounded-lg hover:bg-[#F2F4F1] cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg cursor-pointer"
                >
                  পণ্য যোগ করুন
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E3E7E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[#E3E7E2] bg-[#F7F8F6] text-xs font-semibold text-[#5B635C]">
                  <th className="py-3.5 px-4">মসলা / ড্রাই ফ্রুটস</th>
                  <th className="py-3.5 px-4">বিক্রয় দাম (₹)</th>
                  <th className="py-3.5 px-4">MRP (₹)</th>
                  <th className="py-3.5 px-4">স্টক পরিমাণ</th>
                  <th className="py-3.5 px-4">অবস্থা</th>
                  <th className="py-3.5 px-4 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1ED] text-sm">
                {products.map((product) => {
                  const draft = getDraft(product);
                  const isDirty = Boolean(drafts[product.id]);
                  return (
                    <tr key={product.id} className="hover:bg-[#FAFAF8]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setEditingPhotoProduct(product)}
                            title={`${product.nameBn}-এর ছবি পরিবর্তন করুন`}
                            aria-label={`${product.nameBn}-এর ছবি পরিবর্তন করুন`}
                            className="group relative w-14 h-11 rounded-lg overflow-hidden bg-[#F2F4F1] border border-[#D4DBD3] hover:border-[#1B5E3A] shrink-0 cursor-pointer"
                          >
                            <VegetableVisual
                              imageUrl={product.imageUrl}
                              illustrationKey={product.illustrationKey}
                              nameBn={product.nameBn}
                            />
                            <span className="absolute inset-0 bg-[#181A18]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <Camera className="w-4 h-4" />
                            </span>
                          </button>
                          <div className="min-w-0 max-w-[260px]">
                            <p className="font-semibold text-[#181A18] truncate">{product.nameBn}</p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B635C]">
                              <span>
                                {CATEGORY_LABELS[product.category]} · {product.unit} · {product.origin}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6B736C] truncate mt-0.5" title={product.description}>
                              {product.description}
                            </p>
                            <div className="flex items-center gap-3 mt-1 text-xs">
                              <button
                                type="button"
                                onClick={() => setEditingProduct(product)}
                                className="inline-flex items-center gap-1 text-[#1B5E3A] hover:underline font-semibold cursor-pointer whitespace-nowrap"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>তথ্য এডিট</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPhotoProduct(product)}
                                className="inline-flex items-center gap-1 text-[#4B524C] hover:text-[#1B5E3A] hover:underline font-medium cursor-pointer whitespace-nowrap"
                              >
                                <Camera className="w-3 h-3" />
                                <span>{product.imageUrl ? 'ছবি বদলান' : 'ছবি দিন'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <input
                          type="number"
                          min={1}
                          max={10000}
                          aria-label={`${product.nameBn} বিক্রয় দাম`}
                          value={draft.price}
                          onChange={(e) => setDraftField(product, { price: e.target.value })}
                          className="w-24 px-2.5 py-1.5 font-mono-num text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                        />
                      </td>

                      <td className="py-3.5 px-4">
                        <input
                          type="number"
                          min={1}
                          max={10000}
                          aria-label={`${product.nameBn} MRP`}
                          value={draft.mrp}
                          onChange={(e) => setDraftField(product, { mrp: e.target.value })}
                          className="w-24 px-2.5 py-1.5 font-mono-num text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                        />
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            aria-label={`${product.nameBn} স্টক`}
                            value={draft.stock}
                            onChange={(e) => setDraftField(product, { stock: e.target.value })}
                            className="w-20 px-2.5 py-1.5 font-mono-num text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraftField(product, {
                                stock: String((Number(draft.stock) || 0) + 10),
                              })
                            }
                            className="px-2 py-1.5 text-xs font-mono-num font-semibold text-[#1B5E3A] bg-[#F2F4F1] hover:bg-[#E3E7E2] rounded-md cursor-pointer"
                          >
                            +10
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftField(product, { isAvailable: !draft.isAvailable })
                          }
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                            draft.isAvailable
                              ? 'text-[#1B5E3A] border-[#B8D5C1] bg-[#EEF6F0]'
                              : 'text-[#B91C1C] border-[#FECACA] bg-[#FEF2F2]'
                          }`}
                        >
                          {draft.isAvailable ? 'বিক্রয় চালু' : 'বন্ধ আছে'}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingProduct(product)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1B5E3A] bg-white border border-[#B8D5C1] hover:bg-[#EEF6F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>এডিট</span>
                          </button>
                          <button
                            type="button"
                            disabled={savingId === product.id}
                            onClick={() => void handleSaveProduct(product)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                              isDirty
                                ? 'bg-[#1B5E3A] text-white hover:bg-[#14472B]'
                                : 'bg-[#F2F4F1] text-[#3F4640] hover:bg-[#E3E7E2]'
                            }`}
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{savingId === product.id ? 'সেভ হচ্ছে...' : 'সংরক্ষণ'}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`${product.nameBn} মুছে ফেলুন`}
                            onClick={() => void onDeleteProduct(product.id)}
                            className="p-2 text-[#7B837C] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB: REVENUE & PROFIT SETUP */}
      {subTab === 'revenue' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[#181A18] flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#1B5E3A]" />
                <span>মোট আয় ও প্রফিট বিশ্লেষণ</span>
              </h2>
              <p className="text-xs text-[#5B635C] mt-0.5">
                মোট আয়ের উপর আপনার লাভের হার, ক্রয়মূল্য ও খরচ সেট করে নিট প্রফিট দেখুন।
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-xl border border-[#E3E7E2] self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: 'সব সময়' },
                  { id: 'today', label: 'আজ' },
                  { id: '7d', label: 'গত ৭ দিন' },
                  { id: 'month', label: 'এই মাস' },
                ] as Array<{ id: RevenuePeriod; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setRevenuePeriod(p.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    revenuePeriod === p.id
                      ? 'bg-white text-[#181A18] shadow-xs'
                      : 'text-[#4B524C] hover:text-[#181A18]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Profit Setup Configuration Card */}
          <form
            onSubmit={(e) => void handleSaveProfitSetup(e)}
            className="bg-white border border-[#DCE2DA] rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EEF1ED]">
              <div>
                <h3 className="text-base font-semibold text-[#181A18] flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#1B5E3A]" />
                  <span>মোট আয়ের উপর প্রফিট সেটআপ</span>
                </h3>
                <p className="text-xs text-[#5B635C] mt-0.5">
                  লাভের শতাংশ (%) অথবা কেনা দাম ও খরচ বসিয়ে নিট প্রফিট বের করুন এবং সংরক্ষণ করুন।
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-lg border border-[#E3E7E2] self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setProfitMode('margin_percent')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    profitMode === 'margin_percent'
                      ? 'bg-white text-[#181A18] shadow-xs'
                      : 'text-[#4B524C] hover:text-[#181A18]'
                  }`}
                >
                  শতাংশ (%) অনুযায়ী
                </button>
                <button
                  type="button"
                  onClick={() => setProfitMode('cost_deduction')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    profitMode === 'cost_deduction'
                      ? 'bg-white text-[#181A18] shadow-xs'
                      : 'text-[#4B524C] hover:text-[#181A18]'
                  }`}
                >
                  কেনা দাম ও খরচ বাদ দিয়ে
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {profitMode === 'margin_percent' ? (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#4B524C]">
                    মোট আয়ের উপর প্রফিট মার্জিন (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={profitMarginInput}
                    onChange={(e) => setProfitMarginInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[10, 15, 20, 25, 30].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setProfitMarginInput(String(pct))}
                        className={`px-2.5 py-1 text-[11px] font-mono-num font-semibold rounded-md border cursor-pointer ${
                          Number(profitMarginInput) === pct
                            ? 'bg-[#EEF6F0] border-[#1B5E3A] text-[#1B5E3A]'
                            : 'bg-[#FAFAF8] border-[#DCE2DA] text-[#4B524C] hover:bg-[#F2F4F1]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#4B524C]">
                    পণ্যের মোট কেনা দাম / ক্রয়মূল্য (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    value={purchaseCostInput}
                    onChange={(e) => setPurchaseCostInput(e.target.value)}
                    placeholder="যেমন: 5000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                  />
                  <p className="text-[11px] text-[#6B736C]">
                    মসলা ও ড্রাই ফ্রুটস কেনার মোট পাইকারি খরচ
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B524C]">
                  প্রতি অর্ডারে প্যাকিং / ডেলিভারি খরচ (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={perOrderExpenseInput}
                  onChange={(e) => setPerOrderExpenseInput(e.target.value)}
                  placeholder="যেমন: 10"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                />
                <p className="text-[11px] text-[#6B736C] font-mono-num">
                  {financials.periodValidCount}টি অর্ডার × {formatInr(financials.perOrderCost)} ={' '}
                  {formatInr(financials.periodOrderExpenses)}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B524C]">
                  অতিরিক্ত দোকান / অন্যান্য খরচ (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000000}
                  value={fixedExpenseInput}
                  onChange={(e) => setFixedExpenseInput(e.target.value)}
                  placeholder="যেমন: 500"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                />
                <p className="text-[11px] text-[#6B736C]">
                  বিদ্যুৎ, পরিবহন বা অন্যান্য অতিরিক্ত খরচ
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EEF1ED] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-[#4B524C]">
                <span>
                  মোট আয়:{' '}
                  <strong className="font-mono-num text-[#181A18]">
                    {formatInr(financials.periodGross)}
                  </strong>
                </span>
                <span>
                  মোট ব্যয় ও ক্রয়মূল্য:{' '}
                  <strong className="font-mono-num text-[#B45309]">
                    {formatInr(financials.periodProductCost + financials.periodTotalExpenses)}
                  </strong>
                </span>
                <span>
                  নিট প্রফিট:{' '}
                  <strong
                    className={`font-mono-num text-sm ${
                      financials.periodNetProfit < 0 ? 'text-[#B91C1C]' : 'text-[#1B5E3A]'
                    }`}
                  >
                    {formatInr(financials.periodNetProfit)} ({financials.periodNetMarginPercent}%)
                  </strong>
                </span>
              </div>

              <button
                type="submit"
                disabled={savingProfit}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingProfit ? 'সংরক্ষণ হচ্ছে...' : 'প্রফিট সেটআপ সংরক্ষণ করুন'}</span>
              </button>
            </div>
          </form>

          {/* Revenue & Profit Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E3E7E2] rounded-xl p-5 space-y-1.5">
              <p className="text-xs text-[#5B635C]">মোট আয় (পণ্য + ডেলিভারি)</p>
              <p className="font-mono-num text-2xl font-bold text-[#181A18]">
                {formatInr(financials.periodGross)}
              </p>
              <p className="text-[11px] text-[#5B635C] font-mono-num">
                পণ্য {formatInr(financials.periodSubtotal)} + ডেলিভারি {formatInr(financials.periodDeliveryFees)}
              </p>
            </div>

            <div className="bg-white border border-[#E3E7E2] rounded-xl p-5 space-y-1.5">
              <p className="text-xs text-[#5B635C]">নিট প্রফিট (নেট লাভ)</p>
              <p
                className={`font-mono-num text-2xl font-bold ${
                  financials.periodNetProfit < 0 ? 'text-[#B91C1C]' : 'text-[#1B5E3A]'
                }`}
              >
                {formatInr(financials.periodNetProfit)}
              </p>
              <p className="text-[11px] text-[#5B635C] font-mono-num">
                নিট প্রফিট হার: {financials.periodNetMarginPercent}%
              </p>
            </div>

            <div className="bg-white border border-[#E3E7E2] rounded-xl p-5 space-y-1.5">
              <p className="text-xs text-[#5B635C]">আদায়কৃত / নিশ্চিত আয়</p>
              <p className="font-mono-num text-2xl font-bold text-[#181A18]">
                {formatInr(financials.periodCollected)}
              </p>
              <p className="text-[11px] text-[#1B5E3A] font-medium">
                অনলাইন পেমেন্ট ও ডেলিভারি সম্পন্ন অর্ডার
              </p>
            </div>

            <div className="bg-white border border-[#E3E7E2] rounded-xl p-5 space-y-1.5">
              <p className="text-xs text-[#5B635C]">বকেয়া ক্যাশ (COD আদায় বাকি)</p>
              <p className="font-mono-num text-2xl font-bold text-[#B45309]">
                {formatInr(financials.periodPendingCod)}
              </p>
              <p className="text-[11px] text-[#5B635C] font-mono-num">
                গড় অর্ডার: {formatInr(financials.averageOrderValue)} · {financials.periodValidCount}টি অর্ডার
              </p>
            </div>
          </div>

          {/* Payment Split & Profit Ledger Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#E3E7E2] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#181A18] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#1B5E3A]" />
                  <span>পেমেন্ট মাধ্যম অনুযায়ী আয়ের বিভাজন</span>
                </h3>
                <span className="text-xs font-mono-num text-[#5B635C]">
                  মোট {formatInr(financials.periodGross)}
                </span>
              </div>

              <div className="h-3 w-full bg-[#EEF1ED] rounded-full overflow-hidden flex">
                <div
                  style={{ width: `${financials.onlinePercent}%` }}
                  className="bg-[#1B5E3A] transition-all duration-300"
                />
                <div
                  style={{ width: `${financials.codPercent}%` }}
                  className="bg-[#D97706] transition-all duration-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
                <div className="p-3.5 bg-[#FAFAF8] border border-[#E3E7E2] rounded-lg space-y-1">
                  <p className="text-[#5B635C]">অনলাইন (PhonePe / GPay / UPI)</p>
                  <p className="font-mono-num text-lg font-bold text-[#1B5E3A]">
                    {formatInr(financials.periodOnline)}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#6B736C]">
                    মোট আয়ের {financials.onlinePercent}%
                  </p>
                </div>

                <div className="p-3.5 bg-[#FAFAF8] border border-[#E3E7E2] rounded-lg space-y-1">
                  <p className="text-[#5B635C]">ক্যাশ অন ডেলিভারি (COD)</p>
                  <p className="font-mono-num text-lg font-bold text-[#B45309]">
                    {formatInr(financials.periodCod)}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#6B736C]">
                    মোট আয়ের {financials.codPercent}%
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E3E7E2] rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-[#181A18]">আয় ও প্রফিটের সারাংশ</h3>
              <dl className="divide-y divide-[#EEF1ED]">
                <div className="py-2 flex items-center justify-between">
                  <dt className="text-[#5B635C]">মসলা ও ড্রাই ফ্রুটস বিক্রি + ডেলিভারি</dt>
                  <dd className="font-mono-num font-semibold text-[#181A18]">
                    {formatInr(financials.periodGross)}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between">
                  <dt className="text-[#5B635C]">
                    {profitMode === 'margin_percent'
                      ? `ক্রয়মূল্য ও পণ্য খরচ (${100 - financials.marginPct}%)`
                      : 'পণ্যের মোট কেনা দাম (ক্রয়মূল্য)'}
                  </dt>
                  <dd className="font-mono-num font-semibold text-[#B45309]">
                    - {formatInr(financials.periodProductCost)}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between">
                  <dt className="text-[#5B635C]">অর্ডার ও অতিরিক্ত খরচ</dt>
                  <dd className="font-mono-num font-semibold text-[#B45309]">
                    - {formatInr(financials.periodTotalExpenses)}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between">
                  <dt className="text-[#5B635C]">বাতিল অর্ডার (আয় থেকে বাদ)</dt>
                  <dd className="font-mono-num font-semibold text-[#7B837C]">
                    {financials.periodCancelledCount}টি ({formatInr(financials.periodCancelledAmount)})
                  </dd>
                </div>
                <div className="pt-3 flex items-center justify-between text-sm font-bold text-[#181A18]">
                  <dt>নিট প্রফিট (নেট লাভ)</dt>
                  <dd
                    className={`font-mono-num ${
                      financials.periodNetProfit < 0 ? 'text-[#B91C1C]' : 'text-[#1B5E3A]'
                    }`}
                  >
                    {formatInr(financials.periodNetProfit)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Daily Revenue & Profit Table */}
          <div className="bg-white border border-[#E3E7E2] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E3E7E2] flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#181A18]">
                দিনভিত্তিক আয় ও প্রফিটের তালিকা
              </h3>
              <span className="text-xs text-[#5B635C]">
                সর্বশেষ {financials.dailyRows.length} দিনের বিবরণ
              </span>
            </div>

            {financials.dailyRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#5B635C]">
                নির্বাচিত সময়কালে কোনো কার্যকর অর্ডার নেই। অর্ডার এলেই এখানে দিনভিত্তিক আয় ও প্রফিট দেখাবে।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-[#E3E7E2] bg-[#F7F8F6] text-xs font-semibold text-[#5B635C]">
                      <th className="py-3 px-4">তারিখ</th>
                      <th className="py-3 px-4 text-right">অর্ডার</th>
                      <th className="py-3 px-4 text-right">পণ্য বিক্রি</th>
                      <th className="py-3 px-4 text-right">ডেলিভারি ফি</th>
                      <th className="py-3 px-4 text-right">অনলাইন</th>
                      <th className="py-3 px-4 text-right">ক্যাশ (COD)</th>
                      <th className="py-3 px-4 text-right">মোট আয়</th>
                      <th className="py-3 px-4 text-right">আনুমানিক প্রফিট</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1ED] text-sm">
                    {financials.dailyRows.map((row) => (
                      <tr key={row.dateKey} className="hover:bg-[#FAFAF8]">
                        <td className="py-3 px-4 font-medium text-[#181A18]">{row.dateLabel}</td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#4B524C]">
                          {row.orderCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#4B524C]">
                          {formatInr(row.subtotal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#4B524C]">
                          {formatInr(row.deliveryFee)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#1B5E3A]">
                          {formatInr(row.onlineTotal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#B45309]">
                          {formatInr(row.codTotal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#181A18]">
                          {formatInr(row.grandTotal)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-bold ${
                            row.estimatedDayProfit < 0 ? 'text-[#B91C1C]' : 'text-[#1B5E3A]'
                          }`}
                        >
                          {formatInr(row.estimatedDayProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#DCE2DA] bg-[#F7F8F6] text-sm font-bold text-[#181A18]">
                      <td className="py-3.5 px-4">সর্বমোট</td>
                      <td className="py-3.5 px-4 text-right font-mono-num">
                        {financials.periodValidCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num">
                        {formatInr(financials.periodSubtotal)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num">
                        {formatInr(financials.periodDeliveryFees)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#1B5E3A]">
                        {formatInr(financials.periodOnline)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#B45309]">
                        {formatInr(financials.periodCod)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num">
                        {formatInr(financials.periodGross)}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono-num ${
                          financials.periodNetProfit < 0 ? 'text-[#B91C1C]' : 'text-[#1B5E3A]'
                        }`}
                      >
                        {formatInr(financials.periodNetProfit)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ORDER DISPATCH & STATUS CONTROL */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          <AdminNotificationSettingsBar
            soundEnabled={soundEnabled}
            browserPermission={browserNotificationPermission}
            onToggleSound={onToggleNotificationSound}
            onRequestBrowserPermission={onRequestBrowserNotifications}
            onTestAlert={onTestOrderAlert}
          />

          {orderCounts.customerCancelled > 0 && orderFilter !== 'customer_cancelled' && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#991B1B]">
                <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                <span>
                  <strong className="font-semibold">
                    {orderCounts.customerCancelled}টি অর্ডার
                  </strong>{' '}
                  গ্রাহক নিজে বাতিল করেছেন। বাতিলের কারণ দেখতে ফিল্টার করুন।
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOrderFilter('customer_cancelled')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg transition-colors cursor-pointer"
              >
                গ্রাহক বাতিল অর্ডার দেখুন
              </button>
            </div>
          )}

          {orders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-[#E3E7E2] pb-3">
              {(
                [
                  { id: 'all', label: 'সব অর্ডার', count: orderCounts.all },
                  { id: 'active', label: 'চলমান', count: orderCounts.active },
                  {
                    id: 'customer_cancelled',
                    label: 'গ্রাহক কর্তৃক বাতিল',
                    count: orderCounts.customerCancelled,
                  },
                  { id: 'cancelled', label: 'সব বাতিল', count: orderCounts.cancelled },
                  { id: 'delivered', label: 'ডেলিভারি সম্পন্ন', count: orderCounts.delivered },
                ] as { id: OrderFilter; label: string; count: number }[]
              ).map((tab) => {
                const isSelected = orderFilter === tab.id;
                const isCustomerCancelTab = tab.id === 'customer_cancelled';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOrderFilter(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? isCustomerCancelTab
                          ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                          : 'bg-[#1B5E3A] text-white border-[#1B5E3A]'
                        : isCustomerCancelTab && tab.count > 0
                        ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] hover:bg-[#FEE2E2]'
                        : 'bg-white text-[#4B524C] border-[#D4DBD3] hover:bg-[#F5F7F4]'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>
          )}

          {orders.length === 0 ? (
            <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center text-sm text-[#5B635C]">
              এখনও কোনো অর্ডার আসেনি।
            </div>
          ) : filteredAdminOrders.length === 0 ? (
            <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center text-sm text-[#5B635C]">
              এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।
            </div>
          ) : (
            filteredAdminOrders.map((order) => {
              const isCancelled = order.status === 'cancelled';
              const isCustomerCancelled =
                isCancelled &&
                (order.cancelledBy === 'customer' ||
                  (Boolean(order.cancelReason) && order.cancelledBy !== 'admin'));
              const cancelTimeStr = isCancelled ? formatCancelTimestamp(order) : '';

              const isFocused = focusedOrderId === order.id;

              return (
                <div
                  key={order.id}
                  className={`rounded-xl p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-5 border transition-shadow ${
                    isFocused
                      ? isCancelled
                        ? 'bg-[#FEF2F2] border-[#DC2626] ring-2 ring-[#DC2626]/25'
                        : 'bg-[#F4FAF6] border-[#1B5E3A] ring-2 ring-[#1B5E3A]/25'
                      : isCancelled
                      ? 'bg-[#FFFCFC] border-[#FECACA]'
                      : 'bg-white border-[#E3E7E2]'
                  }`}
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B635C]">
                      <span className="font-mono-num text-sm font-bold text-[#181A18]">
                        {order.trackingCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.customerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{order.customerPhone}</span>
                      <span aria-hidden="true">·</span>
                      <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
                      {isCancelled && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#B91C1C]">
                            {isCustomerCancelled
                              ? 'গ্রাহক কর্তৃক বাতিল'
                              : order.cancelledBy === 'admin'
                              ? 'অ্যাডমিন কর্তৃক বাতিল'
                              : 'বাতিল হয়েছে'}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-[#4B524C]">
                      {order.deliveryAddress} — {order.pincode}
                    </p>
                    {order.deliverySlot && (
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B5E3A]">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>ডেলিভারির সময়: {order.deliverySlot}</span>
                      </p>
                    )}
                    <p className="text-xs text-[#5B635C]">
                      আইটেম: {order.items.map((it) => `${it.nameBn} × ${it.quantity}`).join(', ')} ·{' '}
                      <strong className="font-mono-num text-[#181A18]">₹{order.totalAmount}</strong>
                    </p>

                    {isCancelled && (
                      <div className="mt-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#991B1B]">
                            <XCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                            <span>
                              {isCustomerCancelled
                                ? 'গ্রাহক নিজে অর্ডারটি বাতিল করেছেন'
                                : order.cancelledBy === 'admin'
                                ? 'অ্যাডমিন কর্তৃক অর্ডারটি বাতিল করা হয়েছে'
                                : 'অর্ডারটি বাতিল করা হয়েছে'}
                            </span>
                          </span>
                          {cancelTimeStr && (
                            <span className="text-[11px] text-[#7F1D1D] font-mono-num">
                              {cancelTimeStr}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#7F1D1D] leading-relaxed">
                          <strong className="font-semibold text-[#991B1B]">বাতিলের কারণ:</strong>{' '}
                          {order.cancelReason
                            ? order.cancelReason
                            : 'কোনো কারণ উল্লেখ করা হয়নি।'}
                        </p>
                      </div>
                    )}

                    {typeof order.customerRating === 'number' && order.customerRating >= 1 && (
                      <div className="inline-flex flex-wrap items-center gap-1.5 text-xs bg-[#FEF9EC] border border-[#F3DFB1] rounded-md px-2.5 py-1 text-[#92400E] mt-1">
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3.5 h-3.5 ${
                                star <= (order.customerRating ?? 0)
                                  ? 'text-[#D97706] fill-[#F59E0B]'
                                  : 'text-[#E5D5B5]'
                              }`}
                            />
                          ))}
                        </span>
                        <strong className="font-mono-num">{order.customerRating}/৫</strong>
                        {order.customerReview && (
                          <span className="text-[#4B524C]">· “{order.customerReview}”</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <select
                      aria-label="অর্ডার স্ট্যাটাস"
                      value={order.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as OrderStatus;
                        void onAdminUpdateOrder(order, {
                          status: nextStatus,
                          paymentStatus:
                            nextStatus === 'delivered' ? 'paid' : order.paymentStatus,
                        }).then(() =>
                          showToast(
                            `${order.trackingCode}-এর স্ট্যাটাস "${ORDER_STATUS_LABELS[nextStatus]}" করা হয়েছে।`
                          )
                        );
                      }}
                      className="px-3 py-2 text-xs font-semibold bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="ডেলিভারি কর্মী নির্বাচন"
                      value={order.deliveryPartnerName}
                      onChange={(e) => {
                        const selectedName = e.target.value;
                        const found = deliveryPartners.find((dp) => dp.name === selectedName);
                        void onAdminUpdateOrder(order, {
                          deliveryPartnerName: selectedName,
                          deliveryPartnerId: found?.uid ?? '',
                          deliveryNote: selectedName
                            ? `${selectedName} আপনার অর্ডারটি নিয়ে আসছেন`
                            : order.deliveryNote,
                        }).then(() =>
                          showToast(`${order.trackingCode}-এ ডেলিভারি কর্মী নির্ধারিত হয়েছে।`)
                        );
                      }}
                      className="px-3 py-2 text-xs bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                    >
                      <option value="">ডেলিভারি কর্মী বেছে নিন</option>
                      <option value="রবিউল ইসলাম (নিজস্ব)">রবিউল ইসলাম (নিজস্ব)</option>
                      <option value="সুবীর দাস (নিজস্ব)">সুবীর দাস (নিজস্ব)</option>
                      {deliveryPartners.map((dp) => (
                        <option key={dp.id} value={dp.name}>
                          {dp.name} ({dp.area})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 2B: LOGGED-IN CUSTOMERS & LIVE ACTIVE USERS */}
      {subTab === 'customers' && (
        <AdminCustomersTab customers={customers} orders={orders} />
      )}

      {/* SUB-TAB 3: DELIVERY STAFF ROSTER */}
      {subTab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={(e) => void handleAddPartner(e)}
            className="lg:col-span-5 bg-white border border-[#E3E7E2] rounded-xl p-6 space-y-4 h-fit"
          >
            <h2 className="text-base font-semibold text-[#181A18] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#1B5E3A]" />
              <span>নতুন ডেলিভারি কর্মী যোগ করুন</span>
            </h2>
            <div>
              <label className="block text-xs font-medium text-[#4B524C] mb-1">কর্মীর নাম *</label>
              <input
                required
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="যেমন: অমিত মণ্ডল"
                className="w-full px-3.5 py-2 text-sm border border-[#D4DBD3] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B524C] mb-1">মোবাইল নম্বর *</label>
              <input
                required
                value={partnerPhone}
                onChange={(e) => setPartnerPhone(e.target.value)}
                placeholder="9830011223"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B524C] mb-1">ডেলিভারি এলাকা *</label>
              <input
                required
                value={partnerArea}
                onChange={(e) => setPartnerArea(e.target.value)}
                placeholder="যেমন: বারাসাত / সল্টলেক"
                className="w-full px-3.5 py-2 text-sm border border-[#D4DBD3] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B524C] mb-1">
                কর্মীর Firebase UID (ঐচ্ছিক — নিজস্ব লগইনের জন্য)
              </label>
              <input
                value={partnerUid}
                onChange={(e) => setPartnerUid(e.target.value)}
                placeholder="ঐচ্ছিক"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors cursor-pointer"
            >
              তালিকায় যুক্ত করুন
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {deliveryPartners.length === 0 ? (
              <div className="bg-white border border-[#E3E7E2] rounded-xl p-8 text-center text-sm text-[#5B635C]">
                এখনও কোনো ডেলিভারি কর্মী যুক্ত করা হয়নি। বাম পাশের ফর্ম থেকে কর্মী যোগ করুন।
              </div>
            ) : (
              deliveryPartners.map((dp) => (
                <div
                  key={dp.id}
                  className="bg-white border border-[#E3E7E2] rounded-xl p-5 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-[#181A18]">{dp.name}</p>
                    <p className="text-xs text-[#5B635C] mt-0.5">
                      <span className="font-mono-num">{dp.phone}</span> · এলাকা: {dp.area}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteDeliveryPartner(dp.id)}
                    className="p-2 text-[#7B837C] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEF2F2] cursor-pointer"
                    aria-label={`${dp.name} বাদ দিন`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      {/* SUB-TAB 4: HERO SLIDE TEMPLATES MANAGEMENT */}
      {subTab === 'slides' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#181A18] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1B5E3A]" />
                <span>ক্রেতা প্যানেলের স্লাইড টেমপ্লেট পরিচালনা</span>
              </h2>
              <p className="text-xs text-[#5B635C] mt-0.5">
                বাজারের উপরের প্রতিটি স্লাইডের শিরোনাম, বিবরণ, ছবি, বাটন ও ক্যাটাগরি লিংক এখান থেকে এডিট করুন।
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {heroSlides.length === 0 && (
                <button
                  type="button"
                  onClick={() => void onSeedHeroSlides().then(() => showToast('ডিফল্ট স্লাইডগুলো লোড হয়েছে।'))}
                  className="px-4 py-2.5 text-xs font-semibold text-[#1B5E3A] border border-[#1B5E3A] rounded-lg hover:bg-[#1B5E3A]/5 whitespace-nowrap cursor-pointer"
                >
                  ডিফল্ট স্লাইড লোড করুন
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingSlide(null);
                  setSlideModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন স্লাইড যোগ করুন</span>
              </button>
            </div>
          </div>

          {heroSlides.length === 0 ? (
            <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-[#181A18]">কোনো স্লাইড টেমপ্লেট নেই</p>
              <p className="text-xs text-[#5B635C]">
                নতুন স্লাইড যোগ করুন অথবা ডিফল্ট মসলা ও ড্রাই ফ্রুটসের স্লাইডগুলো লোড করুন।
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {heroSlides
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((slide) => (
                  <article
                    key={slide.id}
                    className="bg-white border border-[#E3E7E2] rounded-xl overflow-hidden flex flex-col"
                  >
                    {/* 16:9 Banner Preview */}
                    <div className="relative aspect-[16/9] bg-[#141A15] overflow-hidden">
                      {slide.imageUrl ? (
                        <img
                          src={slide.imageUrl}
                          alt={slide.imageAlt}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <VegetableVisual
                          nameBn={slide.tabLabel}
                          illustrationKey={slide.fallbackKey}
                        />
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#101712]/90 via-[#101712]/45 to-transparent"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-4 text-[#FAFAF8]">
                        <p className="text-[11px] text-[#D7E3D9] truncate">
                          ক্রম #{slide.order} · {slide.tabLabel}
                        </p>
                        <h3 className="font-display text-base sm:text-lg font-bold leading-snug line-clamp-2 mt-0.5">
                          {slide.headline}
                        </h3>
                      </div>
                    </div>

                    {/* Slide Details & Controls */}
                    <div className="p-5 flex flex-col flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B635C]">
                        <span
                          className={
                            slide.isActive
                              ? 'text-[#1B5E3A] font-semibold'
                              : 'text-[#B91C1C] font-semibold'
                          }
                        >
                          {slide.isActive ? 'ক্রেতা প্যানেলে চালু' : 'লুকানো আছে'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>বাটন: {slide.ctaLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>ক্যাটাগরি: {CATEGORY_LABELS[slide.targetCategory]}</span>
                      </div>

                      <p className="text-xs text-[#4B524C] leading-relaxed line-clamp-2">
                        {slide.description}
                      </p>

                      {slide.highlights.length > 0 && (
                        <p className="text-[11px] text-[#6B736C] truncate">
                          {slide.highlights.join(' · ')}
                        </p>
                      )}

                      <div className="mt-auto pt-3 border-t border-[#EEF1ED] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSlide(slide);
                              setSlideModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>স্লাইড এডিট করুন</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateHeroSlide(slide.id, {
                                isActive: !slide.isActive,
                              }).then(() =>
                                showToast(
                                  slide.isActive
                                    ? `"${slide.tabLabel}" স্লাইডটি লুকানো হয়েছে।`
                                    : `"${slide.tabLabel}" স্লাইডটি চালু করা হয়েছে।`
                                )
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#3F4640] bg-[#F2F4F1] hover:bg-[#E3E7E2] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {slide.isActive ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>লুকান</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>চালু করুন</span>
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          aria-label={`${slide.tabLabel} মুছে ফেলুন`}
                          onClick={() =>
                            void onDeleteHeroSlide(slide.id).then(() =>
                              showToast(`"${slide.tabLabel}" স্লাইডটি মুছে ফেলা হয়েছে।`)
                            )
                          }
                          className="p-2 text-[#7B837C] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Product Photo Upload & Change Modal */}
      {editingPhotoProduct && (
        <ProductPhotoModal
          productName={editingPhotoProduct.nameBn}
          initialImageUrl={editingPhotoProduct.imageUrl}
          initialIllustrationKey={editingPhotoProduct.illustrationKey}
          saving={savingPhoto}
          onClose={() => setEditingPhotoProduct(null)}
          onSave={(next) => handleSaveProductPhoto(editingPhotoProduct, next)}
        />
      )}

      {/* Full Vegetable / Spice Details Edit Modal */}
      {editingProduct && (
        <ProductEditModal
          product={editingProduct}
          saving={savingProductDetails}
          onClose={() => setEditingProduct(null)}
          onSave={(updates) => handleSaveProductDetails(editingProduct, updates)}
        />
      )}

      {/* Hero Slide Template Edit / Create Modal */}
      {slideModalOpen && (
        <SlideEditModal
          slide={editingSlide}
          defaultOrder={
            heroSlides.length > 0
              ? Math.min(50, Math.max(...heroSlides.map((s) => s.order)) + 1)
              : 1
          }
          saving={savingSlide}
          onClose={() => {
            setSlideModalOpen(false);
            setEditingSlide(null);
          }}
          onSave={handleSaveSlideModal}
        />
      )}
    </section>
  );
}
