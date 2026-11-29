import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Heart,
  History,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Order, OrderStatus, Product, ProductCategory } from '../types';
import {
  CUSTOMER_CANCEL_REASONS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  VALIDATION,
} from '../types';
import { hasValidCoords } from './maps/mapsConfig';
import { BottomProduceSlider } from './BottomProduceSlider';
import { VegetableVisual } from './VegetableVisual';

interface OrderTrackingViewProps {
  user: User | null;
  orders: Order[];
  products: Product[];
  loadingOrders: boolean;
  highlightedOrderId: string | null;
  onSignIn: () => void | Promise<void>;
  onSwitchAccount: () => void | Promise<void>;
  onSignOut: () => Promise<void>;
  onCancelOrder: (order: Order, reason: string) => Promise<void>;
  onRateOrder: (order: Order, rating: number, review: string) => Promise<void>;
  onAddToCart: (product: Product) => void;
  onReorderOrder: (order: Order) => { addedCount: number; skippedNames: string[] };
  onGoHome: (category?: 'all' | ProductCategory) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'সন্তুষ্ট নই',
  2: 'মোটামুটি',
  3: 'ভালো',
  4: 'খুব ভালো',
  5: 'অসাধারণ!',
};

const PROGRESS_STEPS: OrderStatus[] = [
  'placed',
  'confirmed',
  'packed',
  'out_for_delivery',
  'delivered',
];

function formatOrderTime(order: Order): string {
  if (!order.createdAt) return 'এইমাত্র';
  try {
    const date = order.createdAt.toDate();
    return date.toLocaleString('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'সাম্প্রতিক';
  }
}

export function OrderTrackingView({
  user,
  orders,
  products,
  loadingOrders,
  highlightedOrderId,
  onSignIn,
  onSwitchAccount,
  onSignOut,
  onCancelOrder,
  onRateOrder,
  onAddToCart,
  onReorderOrder,
  onGoHome,
}: OrderTrackingViewProps) {
  const [trackingQuery, setTrackingQuery] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelPanelOrderId, setCancelPanelOrderId] = useState<string | null>(null);
  const [selectedCancelReason, setSelectedCancelReason] = useState<string>(
    CUSTOMER_CANCEL_REASONS[0]
  );
  const [customCancelReason, setCustomCancelReason] = useState<string>('');
  const [cancelError, setCancelError] = useState<string>('');
  const [selectedRatings, setSelectedRatings] = useState<Record<string, number>>({});
  const [hoveredRatings, setHoveredRatings] = useState<Record<string, number>>({});
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, string>>({});
  const [submittingRatingId, setSubmittingRatingId] = useState<string | null>(null);
  const [ratingErrors, setRatingErrors] = useState<Record<string, string>>({});
  const [reorderFeedback, setReorderFeedback] = useState<Record<string, string>>({});

  const liveProductMap = useMemo(() => {
    const byId = new Map<string, Product>();
    const byName = new Map<string, Product>();
    for (const p of products) {
      byId.set(p.id, p);
      byName.set(p.nameBn.trim(), p);
    }
    return { byId, byName };
  }, [products]);

  const findLiveProduct = (productId: string, nameBn: string): Product | undefined => {
    return liveProductMap.byId.get(productId) ?? liveProductMap.byName.get(nameBn.trim());
  };

  const visibleOrders = useMemo(() => {
    const q = trackingQuery.trim().normalize('NFC').toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.trackingCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.deliveryAddress.toLowerCase().includes(q) ||
        o.items.some((it) => it.nameBn.normalize('NFC').toLowerCase().includes(q))
    );
  }, [orders, trackingQuery]);

  const activeAndCancelledOrders = useMemo(
    () => visibleOrders.filter((o) => o.status !== 'delivered'),
    [visibleOrders]
  );

  const completedOrderHistory = useMemo(
    () => visibleOrders.filter((o) => o.status === 'delivered'),
    [visibleOrders]
  );

  // Frequently purchased spices & dry fruits from completed orders for 1-click re-order
  const favoriteCompletedProducts = useMemo(() => {
    const freqMap = new Map<string, { product: Product; orderCount: number }>();
    for (const order of orders) {
      if (order.status !== 'delivered') continue;
      for (const item of order.items) {
        const liveProd =
          liveProductMap.byId.get(item.productId) ??
          liveProductMap.byName.get(item.nameBn.trim());
        if (!liveProd || !liveProd.isAvailable || liveProd.stock <= 0) continue;
        const existing = freqMap.get(liveProd.id);
        if (existing) {
          existing.orderCount += 1;
        } else {
          freqMap.set(liveProd.id, { product: liveProd, orderCount: 1 });
        }
      }
    }
    return Array.from(freqMap.values())
      .sort((a, b) => b.orderCount - a.orderCount)
      .slice(0, 6);
  }, [orders, liveProductMap]);

  const handleTriggerReorder = (order: Order) => {
    const result = onReorderOrder(order);
    if (result.addedCount === 0) {
      setReorderFeedback((prev) => ({
        ...prev,
        [order.id]: 'এই অর্ডারের পণ্যগুলো বর্তমানে স্টকে নেই।',
      }));
    } else if (result.skippedNames.length > 0) {
      setReorderFeedback((prev) => ({
        ...prev,
        [order.id]: `${result.addedCount}টি পণ্য ঝুড়িতে যোগ হয়েছে (স্টকে নেই: ${result.skippedNames.join(', ')})`,
      }));
    } else {
      setReorderFeedback((prev) => ({
        ...prev,
        [order.id]: 'সব পণ্য পুনরায় অর্ডারের জন্য ঝুড়িতে যোগ হয়েছে।',
      }));
    }
  };

  const openCancelPanel = (orderId: string) => {
    setCancelPanelOrderId(orderId);
    setSelectedCancelReason(CUSTOMER_CANCEL_REASONS[0]);
    setCustomCancelReason('');
    setCancelError('');
  };

  const handleConfirmCancel = async (order: Order) => {
    const isOther = selectedCancelReason === 'অন্যান্য কারণ';
    const trimmedCustom = customCancelReason.trim();
    const finalReason = isOther
      ? trimmedCustom
      : trimmedCustom
        ? `${selectedCancelReason} — ${trimmedCustom}`
        : selectedCancelReason;

    if (finalReason.trim().length < 2) {
      setCancelError('অর্ডার বাতিল করার সঠিক কারণটি লিখুন।');
      return;
    }

    setCancelError('');
    try {
      setCancellingId(order.id);
      await onCancelOrder(order, finalReason.slice(0, VALIDATION.MAX_CANCEL_REASON_LEN));
      setCancelPanelOrderId(null);
      setCustomCancelReason('');
    } catch {
      setCancelError('অর্ডার বাতিল করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setCancellingId(null);
    }
  };

  const handleSubmitRating = async (order: Order) => {
    const chosen = selectedRatings[order.id] ?? 0;
    if (chosen < 1 || chosen > 5) {
      setRatingErrors((prev) => ({
        ...prev,
        [order.id]: 'রেটিং জমা দিতে অনুগ্রহ করে ১ থেকে ৫ স্টার বেছে নিন।',
      }));
      return;
    }

    setRatingErrors((prev) => ({ ...prev, [order.id]: '' }));
    try {
      setSubmittingRatingId(order.id);
      await onRateOrder(order, chosen, reviewDrafts[order.id] ?? '');
    } catch {
      setRatingErrors((prev) => ({
        ...prev,
        [order.id]: 'রেটিং সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      }));
    } finally {
      setSubmittingRatingId(null);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E3E7E2]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181A18]">
            ক্রেতা অর্ডার ট্র্যাকিং
          </h1>
          <p className="text-sm text-[#5B635C] mt-1">
            আপনার নিজের মেইল আইডি দিয়ে করা মসলা ও ড্রাই ফ্রুটসের প্রতিটি অর্ডারের লাইভ অবস্থা সরাসরি এখানে দেখুন।
          </p>
        </div>

        {user && orders.length > 0 && (
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#6B736C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              placeholder="অর্ডার কোড বা পণ্যের নাম..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
            />
          </div>
        )}
      </div>

      {user && (
        <div className="bg-white border border-[#E3E7E2] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <Mail className="w-4 h-4 text-[#1B5E3A] shrink-0" />
            <div className="min-w-0">
              <span className="text-[#5B635C]">লগইনকৃত অ্যাকাউন্ট: </span>
              <strong className="text-[#181A18] break-words">{user.displayName || 'ক্রেতা'}</strong>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void onSwitchAccount()}
              className="inline-flex items-center gap-1.5 font-semibold text-[#1B5E3A] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>অন্য মেইল আইডি</span>
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 font-semibold text-[#5B635C] hover:text-[#B91C1C] underline-offset-4 hover:underline whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>লগআউট</span>
            </button>
          </div>
        </div>
      )}

      {!user ? (
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center space-y-4">
          <Package className="w-10 h-10 text-[#1B5E3A] mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#181A18]">
            আপনার নিজের মেইল আইডি দিয়ে অর্ডার ট্র্যাক করুন
          </h2>
          <p className="text-sm text-[#4B524C] max-w-md mx-auto leading-relaxed">
            যেকোনো ক্রেতা নিজের Gmail / Google মেইল আইডি দিয়ে লগইন করলে তাঁর করা সব বাজারের অর্ডার ও প্রতিটি ধাপের লাইভ আপডেট দেখতে পারবেন।
          </p>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            <span>নিজের মেইল আইডি দিয়ে লগইন করুন</span>
          </button>
        </div>
      ) : loadingOrders ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="bg-white border border-[#E3E7E2] rounded-xl p-6 animate-pulse space-y-4">
              <div className="h-5 w-48 bg-[#EBEEEA] rounded" />
              <div className="h-16 w-full bg-[#EBEEEA] rounded" />
            </div>
          ))}
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#181A18]">
            {orders.length === 0 ? 'এখনও কোনো অর্ডার করা হয়নি' : 'এই কোডে কোনো অর্ডার মেলেনি'}
          </h2>
          <p className="text-sm text-[#5B635C]">
            {orders.length === 0
              ? 'খাঁটি মসলা ও ড্রাই ফ্রুটস অর্ডার করলে এখানে সরাসরি ট্র্যাকিং দেখতে পারবেন।'
              : 'অর্ডার কোডটি পুনরায় যাচাই করুন।'}
          </p>
          <button
            type="button"
            onClick={orders.length === 0 ? () => onGoHome('all') : () => setTrackingQuery('')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {orders.length === 0 ? 'বাজারে যান' : 'সব অর্ডার দেখুন'}
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {/* SECTION 1: ACTIVE & IN-PROGRESS ORDERS */}
          {activeAndCancelledOrders.length > 0 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#181A18] flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#1B5E3A]" />
                  <span>চলমান অর্ডার ({activeAndCancelledOrders.length})</span>
                </h2>
              </div>

              <div className="space-y-6">
                {activeAndCancelledOrders.map((order) => {
                  const currentStepIdx = PROGRESS_STEPS.indexOf(order.status);
                  const isCancelled = order.status === 'cancelled';
                  const canCustomerCancel =
                    order.status === 'placed' ||
                    order.status === 'confirmed' ||
                    order.status === 'packed';
                  const isHighlighted = highlightedOrderId === order.id;

                  return (
                    <article
                      key={order.id}
                      className={`bg-white rounded-xl border p-6 space-y-6 ${
                        isHighlighted
                          ? 'border-[#1B5E3A] ring-2 ring-[#1B5E3A]/15'
                          : 'border-[#E3E7E2]'
                      }`}
                    >
                      {/* Order Summary Row */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EEF1ED]">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B635C]">
                            <span className="font-mono-num text-sm font-bold text-[#181A18]">
                              {order.trackingCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatOrderTime(order)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                order.paymentStatus === 'paid'
                                  ? 'text-[#1B5E3A] font-semibold'
                                  : 'text-[#B45309] font-semibold'
                              }
                            >
                              {order.paymentStatus === 'paid'
                                ? 'পরিশোধিত ও নিশ্চিত'
                                : order.paymentStatus === 'verification_pending'
                                  ? 'পেমেন্ট যাচাই চলছে'
                                  : 'ডেলিভারিতে নগদ'}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono-num text-lg font-bold text-[#181A18]">
                            ₹{order.totalAmount}
                          </span>
                          {canCustomerCancel && cancelPanelOrderId !== order.id && (
                            <button
                              type="button"
                              disabled={cancellingId === order.id}
                              onClick={() => openCancelPanel(order.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>অর্ডার বাতিল করুন</span>
                            </button>
                          )}
                          {order.status === 'out_for_delivery' && (
                            <span className="text-[11px] font-medium text-[#6B736C] whitespace-nowrap">
                              ডেলিভারির পথে — বাতিলযোগ্য নয়
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Inline Customer Order Cancellation Reason Form */}
                      {canCustomerCancel && cancelPanelOrderId === order.id && (
                        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 sm:p-5 space-y-3.5">
                          <div>
                            <p className="text-sm font-semibold text-[#991B1B]">
                              অর্ডারটি কেন বাতিল করতে চান? কারণ বেছে নিন:
                            </p>
                            <p className="text-xs text-[#7F1D1D] mt-0.5">
                              আপনার দেওয়া কারণটি আমাদের দোকান কর্তৃপক্ষের কাছে সংরক্ষিত হবে।
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {CUSTOMER_CANCEL_REASONS.map((reasonOption) => {
                              const chosen = selectedCancelReason === reasonOption;
                              return (
                                <button
                                  key={reasonOption}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCancelReason(reasonOption);
                                    setCancelError('');
                                  }}
                                  className={`text-left px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                    chosen
                                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                                      : 'bg-white text-[#2E3630] border-[#F2C6C6] hover:bg-[#FFF5F5]'
                                  }`}
                                >
                                  {reasonOption}
                                </button>
                              );
                            })}
                          </div>

                          <div>
                            <input
                              type="text"
                              maxLength={VALIDATION.MAX_CANCEL_REASON_LEN}
                              value={customCancelReason}
                              onChange={(e) => {
                                setCustomCancelReason(e.target.value);
                                if (cancelError) setCancelError('');
                              }}
                              placeholder={
                                selectedCancelReason === 'অন্যান্য কারণ'
                                  ? 'বাতিল করার কারণটি এখানে লিখুন (আবশ্যিক)...'
                                  : 'অতিরিক্ত কোনো মন্তব্য থাকলে লিখতে পারেন (ঐচ্ছিক)...'
                              }
                              className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-white border border-[#E6B8B8] rounded-lg focus:outline-none focus:border-[#B91C1C]"
                            />
                          </div>

                          {cancelError && (
                            <p className="text-xs font-semibold text-[#B91C1C]">{cancelError}</p>
                          )}

                          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                            <button
                              type="button"
                              disabled={cancellingId === order.id}
                              onClick={() => {
                                setCancelPanelOrderId(null);
                                setCancelError('');
                              }}
                              className="px-4 py-2 text-xs font-semibold text-[#4B524C] bg-white border border-[#D4DBD3] hover:bg-[#F2F4F1] rounded-lg transition-colors cursor-pointer"
                            >
                              ফিরে যান
                            </button>
                            <button
                              type="button"
                              disabled={cancellingId === order.id}
                              onClick={() => void handleConfirmCancel(order)}
                              className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                            >
                              {cancellingId === order.id
                                ? 'বাতিল হচ্ছে...'
                                : 'নিশ্চিত করে বাতিল করুন'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Live 5-Step Progress Tracker */}
                      {isCancelled ? (
                        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-3 space-y-1">
                          <div className="flex items-center gap-2 text-sm font-semibold text-[#B91C1C]">
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {order.cancelledBy === 'customer'
                                ? 'আপনি এই অর্ডারটি বাতিল করেছেন।'
                                : 'এই অর্ডারটি বাতিল করা হয়েছে।'}
                            </span>
                          </div>
                          {order.cancelReason && (
                            <p className="text-xs text-[#7F1D1D] pl-6">
                              <strong>বাতিলের কারণ:</strong> {order.cancelReason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="grid grid-cols-5 gap-2">
                            {PROGRESS_STEPS.map((stepKey, idx) => {
                              const completed = idx <= currentStepIdx;
                              const active = idx === currentStepIdx;
                              return (
                                <div
                                  key={stepKey}
                                  className="flex flex-col items-center text-center"
                                >
                                  <div className="w-full flex items-center">
                                    <div
                                      className={`h-0.5 flex-1 ${
                                        idx === 0
                                          ? 'bg-transparent'
                                          : idx <= currentStepIdx
                                            ? 'bg-[#1B5E3A]'
                                            : 'bg-[#DCE2DA]'
                                      }`}
                                    />
                                    <div
                                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono-num shrink-0 ${
                                        completed
                                          ? 'bg-[#1B5E3A] text-white'
                                          : 'bg-[#F2F4F1] text-[#6B736C] border border-[#D4DBD3]'
                                      }`}
                                    >
                                      {completed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                                    </div>
                                    <div
                                      className={`h-0.5 flex-1 ${
                                        idx === PROGRESS_STEPS.length - 1
                                          ? 'bg-transparent'
                                          : idx < currentStepIdx
                                            ? 'bg-[#1B5E3A]'
                                            : 'bg-[#DCE2DA]'
                                      }`}
                                    />
                                  </div>
                                  <span
                                    className={`mt-2 text-[11px] sm:text-xs leading-tight ${
                                      active
                                        ? 'font-bold text-[#1B5E3A]'
                                        : completed
                                          ? 'font-medium text-[#181A18]'
                                          : 'text-[#7B837C]'
                                    }`}
                                  >
                                    {ORDER_STATUS_LABELS[stepKey]}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Live Delivery Deadline, Partner & Note */}
                          {(order.deliverySlot ||
                            order.deliveryPartnerName ||
                            order.deliveryNote) && (
                            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#2E3630] bg-[#F7F8F6] border border-[#E3E7E2] rounded-lg px-4 py-3">
                              {order.deliverySlot && (
                                <span className="inline-flex items-center gap-1.5 font-medium text-[#1B5E3A]">
                                  <Clock className="w-4 h-4 shrink-0" />
                                  ডেলিভারির সময়:{' '}
                                  <strong className="text-[#181A18]">{order.deliverySlot}</strong>
                                </span>
                              )}
                              {order.deliveryPartnerName && (
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                  <Truck className="w-4 h-4 text-[#1B5E3A]" />
                                  ডেলিভারি কর্মী: <strong>{order.deliveryPartnerName}</strong>
                                </span>
                              )}
                              {order.deliveryNote && (
                                <span>
                                  সর্বশেষ আপডেট: <strong>{order.deliveryNote}</strong>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Items & Address Details */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 text-sm">
                        <div>
                          <h3 className="text-xs font-semibold text-[#5B635C] mb-2">
                            অর্ডারকৃত মসলা ও ড্রাই ফ্রুটস
                          </h3>
                          <ul className="space-y-1.5">
                            {order.items.map((item, i) => (
                              <li
                                key={`${item.productId}-${i}`}
                                className="flex items-center justify-between text-xs sm:text-sm text-[#2E3630]"
                              >
                                <span>
                                  {item.nameBn} ({item.unit}) ×{' '}
                                  <span className="font-mono-num font-semibold">
                                    {item.quantity}
                                  </span>
                                </span>
                                <span className="font-mono-num font-medium">
                                  ₹{item.price * item.quantity}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-1.5 text-xs sm:text-sm text-[#4B524C]">
                          <h3 className="text-xs font-semibold text-[#5B635C] mb-2">
                            ডেলিভারি ঠিকানা
                          </h3>
                          <p className="font-semibold text-[#181A18]">{order.customerName}</p>
                          <p className="flex items-start gap-1.5">
                            <MapPin className="w-4 h-4 text-[#6B736C] shrink-0 mt-0.5" />
                            <span>
                              {order.deliveryAddress}
                              {order.landmark ? `, ${order.landmark}` : ''} — {order.pincode}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5 font-mono-num">
                            <Phone className="w-3.5 h-3.5 text-[#6B736C] shrink-0" />
                            <span>{order.customerPhone}</span>
                          </p>
                          {order.deliverySlot && (
                            <p className="flex items-center gap-1.5 text-xs text-[#1B5E3A] font-medium pt-0.5">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>ডেলিভারির সময়: {order.deliverySlot}</span>
                            </p>
                          )}
                          {hasValidCoords(order.deliveryLat, order.deliveryLng) && (
                            <p className="text-xs text-[#1B5E3A] font-medium pt-0.5">
                              ম্যাপ পিন লোকেশন সংরক্ষিত আছে
                            </p>
                          )}
                          {order.upiReference && (
                            <p className="text-xs text-[#5B635C] font-mono-num pt-1">
                              রেফারেন্স: {order.upiReference}
                            </p>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 2: ORDER HISTORY (PREVIOUSLY COMPLETED ORDERS + EASY RE-ORDER) */}
          <div
            aria-label="অর্ডার হিস্ট্রি"
            className={`space-y-5 ${
              activeAndCancelledOrders.length > 0 ? 'pt-8 border-t border-[#E3E7E2]' : ''
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A18] flex items-center gap-2">
                  <History className="w-5 h-5 text-[#1B5E3A]" />
                  <span>অর্ডার হিস্ট্রি ({completedOrderHistory.length})</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#5B635C] mt-1">
                  আগে ডেলিভারি সম্পন্ন হওয়া অর্ডারগুলো এখান থেকে এক ক্লিকেই পুনরায় অর্ডার করুন।
                </p>
              </div>
            </div>

            {/* Quick Re-order Favorites Strip */}
            {favoriteCompletedProducts.length > 0 && !trackingQuery.trim() && (
              <div className="bg-white border border-[#E3E7E2] rounded-xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-[#181A18] flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-[#1B5E3A]" />
                    <span>আপনার পছন্দের মসলা ও ড্রাই ফ্রুটস — দ্রুত অর্ডার করুন</span>
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {favoriteCompletedProducts.map(({ product, orderCount }) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg border border-[#EEF1ED] bg-[#FAFAF8]"
                    >
                      <div className="w-12 h-11 rounded-md overflow-hidden bg-[#F2F4F1] shrink-0">
                        <VegetableVisual
                          imageUrl={product.imageUrl}
                          illustrationKey={product.illustrationKey}
                          nameBn={product.nameBn}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-semibold text-[#181A18] truncate">
                          {product.nameBn}
                        </p>
                        <p className="text-[11px] text-[#5B635C] truncate">
                          {product.unit} ·{' '}
                          <strong className="font-mono-num text-[#181A18]">₹{product.price}</strong>
                          {orderCount > 1 && <span> · {orderCount} বার কিনেছেন</span>}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>আবার নিন</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {completedOrderHistory.length === 0 ? (
              <div className="bg-white border border-[#E3E7E2] rounded-xl p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#181A18]">
                  এখনও কোনো ডেলিভারি সম্পন্ন অর্ডার নেই
                </p>
                <p className="text-xs sm:text-sm text-[#5B635C] max-w-md mx-auto">
                  আপনার চলমান অর্ডার ডেলিভারি সম্পন্ন হলে তা এখানে অর্ডার হিস্ট্রিতে যুক্ত হবে, যাতে পরবর্তী সময়ে এক ক্লিকেই পুনরায় অর্ডার করতে পারেন।
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {completedOrderHistory.map((order) => {
                  const isHighlighted = highlightedOrderId === order.id;

                  return (
                    <article
                      key={order.id}
                      className={`bg-white rounded-xl border p-5 sm:p-6 space-y-5 ${
                        isHighlighted
                          ? 'border-[#1B5E3A] ring-2 ring-[#1B5E3A]/15'
                          : 'border-[#E3E7E2]'
                      }`}
                    >
                      {/* Completed Order Header + 1-Click Re-order CTA */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EEF1ED]">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B635C]">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#1B5E3A]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>ডেলিভারি সম্পন্ন</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num text-sm font-bold text-[#181A18]">
                              {order.trackingCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatOrderTime(order)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <span className="font-mono-num text-lg font-bold text-[#181A18]">
                            ₹{order.totalAmount}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleTriggerReorder(order)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>পুনরায় অর্ডার করুন</span>
                          </button>
                        </div>
                      </div>

                      {reorderFeedback[order.id] && (
                        <div className="bg-[#EEF6F0] border border-[#CFE3D6] text-[#14472B] text-xs font-medium rounded-lg px-3.5 py-2">
                          {reorderFeedback[order.id]}
                        </div>
                      )}

                      {/* Completed Order Items with Per-Item Quick Add */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-sm">
                        <div className="md:col-span-7 space-y-2.5">
                          <h3 className="text-xs font-semibold text-[#5B635C]">
                            কেনা মসলা ও ড্রাই ফ্রুটস
                          </h3>
                          <ul className="divide-y divide-[#F0F2EF] border border-[#EEF1ED] rounded-lg bg-[#FAFAF8]">
                            {order.items.map((item, i) => {
                              const liveProd = findLiveProduct(item.productId, item.nameBn);
                              const canBuyAgain = Boolean(
                                liveProd && liveProd.isAvailable && liveProd.stock > 0
                              );
                              return (
                                <li
                                  key={`${item.productId}-${i}`}
                                  className="px-3 py-2.5 flex items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-10 h-9 rounded-md overflow-hidden bg-[#F2F4F1] shrink-0">
                                      <VegetableVisual
                                        imageUrl={liveProd?.imageUrl || item.imageUrl}
                                        illustrationKey={
                                          liveProd?.illustrationKey || item.illustrationKey
                                        }
                                        nameBn={item.nameBn}
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs sm:text-sm font-medium text-[#181A18] truncate">
                                        {item.nameBn}{' '}
                                        <span className="text-[#5B635C]">({item.unit})</span>
                                      </p>
                                      <p className="text-[11px] text-[#5B635C]">
                                        পরিমাণ:{' '}
                                        <span className="font-mono-num font-semibold text-[#181A18]">
                                          {item.quantity}
                                        </span>{' '}
                                        ·{' '}
                                        <span className="font-mono-num">
                                          ₹{item.price * item.quantity}
                                        </span>
                                      </p>
                                    </div>
                                  </div>

                                  {canBuyAgain && liveProd ? (
                                    <button
                                      type="button"
                                      onClick={() => onAddToCart(liveProd)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#1B5E3A] bg-white border border-[#1B5E3A]/40 hover:bg-[#EEF6F0] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>আবার নিন</span>
                                    </button>
                                  ) : (
                                    <span className="text-[11px] font-medium text-[#7B837C] whitespace-nowrap shrink-0">
                                      স্টকে নেই
                                    </span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>

                        <div className="md:col-span-5 space-y-1.5 text-xs sm:text-sm text-[#4B524C]">
                          <h3 className="text-xs font-semibold text-[#5B635C] mb-2">
                            ডেলিভারি তথ্য
                          </h3>
                          <p className="font-semibold text-[#181A18]">{order.customerName}</p>
                          <p className="flex items-start gap-1.5">
                            <MapPin className="w-4 h-4 text-[#6B736C] shrink-0 mt-0.5" />
                            <span>
                              {order.deliveryAddress}
                              {order.landmark ? `, ${order.landmark}` : ''} — {order.pincode}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5 font-mono-num">
                            <Phone className="w-3.5 h-3.5 text-[#6B736C] shrink-0" />
                            <span>{order.customerPhone}</span>
                          </p>
                          {order.deliveryPartnerName && (
                            <p className="flex items-center gap-1.5 text-xs text-[#2E3630] pt-0.5">
                              <Truck className="w-3.5 h-3.5 text-[#1B5E3A] shrink-0" />
                              <span>ডেলিভারি কর্মী: {order.deliveryPartnerName}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Thank You Message & Customer Rating Box */}
                      <div className="bg-[#F3F8F4] border border-[#CBE0D1] rounded-xl p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#1B5E3A] text-white flex items-center justify-center shrink-0 mt-0.5">
                            <Heart className="w-4 h-4 fill-current" />
                          </div>
                          <div className="space-y-0.5">
                            <h3 className="font-display text-sm sm:text-base font-bold text-[#14472B]">
                              আমাদের থেকে বাজার করার জন্য আন্তরিক ধন্যবাদ!
                            </h3>
                            <p className="text-xs text-[#2E4636] leading-relaxed">
                              আপনার অর্ডারটি সফলভাবে ডেলিভারি সম্পন্ন হয়েছে। আশা করি খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটস আপনার ভালো লেগেছে।
                            </p>
                          </div>
                        </div>

                        {typeof order.customerRating === 'number' && order.customerRating >= 1 ? (
                          <div className="bg-white border border-[#D8E7DC] rounded-lg p-3.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3A]">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>আপনার মূল্যবান রেটিংয়ের জন্য অসংখ্য ধন্যবাদ!</span>
                              </span>
                              <div className="inline-flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`w-4 h-4 ${
                                      star <= (order.customerRating ?? 0)
                                        ? 'text-[#D97706] fill-[#F59E0B]'
                                        : 'text-[#D4DBD3]'
                                    }`}
                                  />
                                ))}
                                <span className="ml-1.5 text-xs font-semibold text-[#181A18]">
                                  {order.customerRating}/৫ ·{' '}
                                  {RATING_LABELS[order.customerRating] ?? ''}
                                </span>
                              </div>
                            </div>
                            {order.customerReview && (
                              <p className="text-xs sm:text-sm text-[#3F4640] bg-[#FAFAF8] border border-[#EEF1ED] rounded-md px-3 py-2">
                                “{order.customerReview}”
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="bg-white border border-[#D8E7DC] rounded-lg p-4 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-[#181A18]">
                                এই অর্ডারটি কেমন লাগল? স্টার বেছে রেটিং দিন:
                              </p>
                              <div className="flex items-center gap-1.5">
                                {[1, 2, 3, 4, 5].map((star) => {
                                  const activeValue =
                                    hoveredRatings[order.id] ?? selectedRatings[order.id] ?? 0;
                                  const filled = star <= activeValue;
                                  return (
                                    <button
                                      key={star}
                                      type="button"
                                      aria-label={`${star} স্টার রেটিং দিন (${RATING_LABELS[star]})`}
                                      onMouseEnter={() =>
                                        setHoveredRatings((prev) => ({ ...prev, [order.id]: star }))
                                      }
                                      onMouseLeave={() =>
                                        setHoveredRatings((prev) => ({ ...prev, [order.id]: 0 }))
                                      }
                                      onClick={() => {
                                        setSelectedRatings((prev) => ({
                                          ...prev,
                                          [order.id]: star,
                                        }));
                                        setRatingErrors((prev) => ({ ...prev, [order.id]: '' }));
                                      }}
                                      className="p-1 rounded-md hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                                    >
                                      <Star
                                        className={`w-6 h-6 transition-colors ${
                                          filled
                                            ? 'text-[#D97706] fill-[#F59E0B]'
                                            : 'text-[#C6CEC6]'
                                        }`}
                                      />
                                    </button>
                                  );
                                })}
                                {hoveredRatings[order.id] || selectedRatings[order.id] ? (
                                  <span className="ml-1 text-xs font-semibold text-[#B45309]">
                                    {
                                      RATING_LABELS[
                                        hoveredRatings[order.id] || selectedRatings[order.id]
                                      ]
                                    }
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-2.5">
                              <input
                                type="text"
                                maxLength={VALIDATION.MAX_REVIEW_LEN}
                                value={reviewDrafts[order.id] ?? ''}
                                onChange={(e) =>
                                  setReviewDrafts((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                placeholder="মসলা ও ড্রাই ফ্রুটসের মান বা ডেলিভারি সম্পর্কে আপনার মতামত লিখুন (ঐচ্ছিক)..."
                                className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-[#FAFAF8] border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                              />
                              <button
                                type="button"
                                disabled={
                                  submittingRatingId === order.id ||
                                  !(selectedRatings[order.id] >= 1)
                                }
                                onClick={() => void handleSubmitRating(order)}
                                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:bg-[#9FB7A7] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                {submittingRatingId === order.id
                                  ? 'জমা হচ্ছে...'
                                  : 'রেটিং জমা দিন'}
                              </button>
                            </div>

                            {ratingErrors[order.id] && (
                              <p className="text-xs font-medium text-[#B91C1C]">
                                {ratingErrors[order.id]}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vegetable & Spice Sliding Showcase at Bottom of Customer Panel */}
      <div className="pt-8 border-t border-[#E3E7E2]">
        <BottomProduceSlider onSelectCategory={(cat) => onGoHome(cat)} />
      </div>
    </section>
  );
}
