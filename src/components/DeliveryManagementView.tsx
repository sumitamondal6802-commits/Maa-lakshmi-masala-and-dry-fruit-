import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, MapPin, Navigation, PackageCheck, Phone, Truck, Wallet } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Order, OrderStatus } from '../types';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '../types';
import { DeliveryFleetMap } from './maps/DeliveryTrackingMap';
import { GoogleMapsNavigationPanel } from './maps/GoogleMapsNavigationPanel';

interface DeliveryManagementViewProps {
  user: User | null;
  isAdmin: boolean;
  orders: Order[];
  loadingOrders: boolean;
  onSignIn: () => Promise<void>;
  onGoHome: () => void;
  onUpdateDeliveryOrder: (
    order: Order,
    updates: {
      status?: OrderStatus;
      paymentStatus?: Order['paymentStatus'];
      deliveryNote?: string;
    }
  ) => Promise<void>;
}

const QUICK_NOTES = [
  'প্যাকিং সম্পন্ন হয়েছে',
  'ডেলিভারি কর্মী রওনা হয়েছেন',
  '১০ মিনিটের মধ্যে পৌঁছাচ্ছি',
  'দরজার সামনে পৌঁছে গেছি',
];

export function DeliveryManagementView({
  user,
  isAdmin,
  orders,
  loadingOrders,
  onSignIn,
  onGoHome,
  onUpdateDeliveryOrder,
}: DeliveryManagementViewProps) {
  const [filterTab, setFilterTab] = useState<'active' | 'new' | 'completed'>('active');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const [openNavOrderId, setOpenNavOrderId] = useState<string | null>(null);

  // Orders visible for delivery dispatch (for admin: all orders; for assigned partner: orders assigned to their UID)
  const deliveryQueue = useMemo(() => {
    if (!user) return [];
    if (isAdmin) return orders;
    return orders.filter((o) => o.deliveryPartnerId === user.uid);
  }, [orders, user, isAdmin]);

  const filteredOrders = useMemo(() => {
    if (filterTab === 'new') {
      return deliveryQueue.filter((o) => o.status === 'placed');
    }
    if (filterTab === 'completed') {
      return deliveryQueue.filter((o) => o.status === 'delivered');
    }
    return deliveryQueue.filter(
      (o) =>
        o.status === 'confirmed' ||
        o.status === 'packed' ||
        o.status === 'out_for_delivery'
    );
  }, [deliveryQueue, filterTab]);

  const counts = useMemo(
    () => ({
      active: deliveryQueue.filter(
        (o) =>
          o.status === 'confirmed' ||
          o.status === 'packed' ||
          o.status === 'out_for_delivery'
      ).length,
      new: deliveryQueue.filter((o) => o.status === 'placed').length,
      completed: deliveryQueue.filter((o) => o.status === 'delivered').length,
    }),
    [deliveryQueue]
  );

  const handleAdvanceStatus = async (order: Order, nextStatus: OrderStatus, note?: string) => {
    try {
      setUpdatingId(order.id);
      const nextPaymentStatus =
        nextStatus === 'delivered' &&
        order.paymentMethod === 'cod' &&
        order.paymentStatus === 'pending_cod'
          ? 'paid'
          : order.paymentStatus;
      await onUpdateDeliveryOrder(order, {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        deliveryNote: note ?? customNotes[order.id] ?? order.deliveryNote,
      });
    } finally {
      setUpdatingId(null);
    }
  };

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center space-y-4">
          <Truck className="w-10 h-10 text-[#1B5E3A] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#181A18]">
            ডেলিভারি ম্যানেজমেন্ট
          </h1>
          <p className="text-sm text-[#4B524C] max-w-md mx-auto">
            ডেলিভারির জন্য নির্ধারিত অর্ডারের তালিকা, গ্রাহকের ঠিকানা ও পেমেন্ট সংগ্রহের তথ্য দেখতে লগইন করুন।
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Google দিয়ে লগইন করুন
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

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & Filter Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E3E7E2]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181A18]">
            ডেলিভারি কর্মীর অর্ডার তালিকা
          </h1>
          <p className="text-sm text-[#5B635C] mt-1">
            প্রতিটি অর্ডারের ঠিকানা, নগদ সংগ্রহের পরিমাণ এবং ডেলিভারি স্ট্যাটাস এক ক্লিকে আপডেট করুন।
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-xl border border-[#E3E7E2]">
          <button
            type="button"
            onClick={() => setFilterTab('active')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              filterTab === 'active'
                ? 'bg-white text-[#181A18] shadow-xs'
                : 'text-[#4B524C] hover:text-[#181A18]'
            }`}
          >
            সক্রিয় ডেলিভারি ({counts.active})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('new')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              filterTab === 'new'
                ? 'bg-white text-[#181A18] shadow-xs'
                : 'text-[#4B524C] hover:text-[#181A18]'
            }`}
          >
            নতুন অর্ডার ({counts.new})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('completed')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              filterTab === 'completed'
                ? 'bg-white text-[#181A18] shadow-xs'
                : 'text-[#4B524C] hover:text-[#181A18]'
            }`}
          >
            সম্পন্ন ({counts.completed})
          </button>
        </div>
      </div>

      {/* Multi-Order Delivery Route Map */}
      {deliveryQueue.length > 0 && <DeliveryFleetMap orders={filteredOrders.length > 0 ? filteredOrders : deliveryQueue} />}

      {/* Delivery List */}
      {loadingOrders ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="bg-white border border-[#E3E7E2] rounded-xl p-6 animate-pulse h-56" />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-12 text-center space-y-2">
          <p className="text-base font-semibold text-[#181A18]">
            এই বিভাগে কোনো ডেলিভারি অর্ডার নেই
          </p>
          <p className="text-sm text-[#5B635C]">
            {isAdmin
              ? 'নতুন অর্ডার এলে এখানে প্যাকিং ও ডেলিভারির জন্য দেখাবে।'
              : 'আপনার UID-তে অ্যাডমিন অর্ডার বরাদ্দ করলে এখানে দেখতে পাবেন।'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredOrders.map((order) => {
            const isCodPending = order.paymentStatus === 'pending_cod';
            const isUpdating = updatingId === order.id;

            return (
              <article
                key={order.id}
                className="bg-white border border-[#E3E7E2] rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  {/* Top Row: Code + Current Status */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EEF1ED]">
                    <div>
                      <p className="font-mono-num text-sm font-bold text-[#181A18]">
                        {order.trackingCode}
                      </p>
                      <p className="text-xs text-[#5B635C] mt-0.5">
                        অবস্থা:{' '}
                        <strong className="text-[#1B5E3A]">
                          {ORDER_STATUS_LABELS[order.status]}
                        </strong>
                        {order.deliveryPartnerName ? ` · ${order.deliveryPartnerName}` : ''}
                      </p>
                    </div>

                    {/* Explicit Payment Collection Indicator (Text + Icon, not hue-only) */}
                    <div className="text-right">
                      <p className="font-mono-num text-lg font-bold text-[#181A18]">
                        ₹{order.totalAmount}
                      </p>
                      <p
                        className={`text-xs font-semibold inline-flex items-center gap-1 ${
                          isCodPending || order.paymentStatus === 'verification_pending'
                            ? 'text-[#B45309]'
                            : 'text-[#1B5E3A]'
                        }`}
                      >
                        {isCodPending ? (
                          <>
                            <Wallet className="w-3.5 h-3.5" />
                            <span>নগদ সংগ্রহ করুন (COD)</span>
                          </>
                        ) : order.paymentStatus === 'verification_pending' ? (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            <span>অনলাইন পেমেন্ট যাচাই বাকি</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>পরিশোধিত ({PAYMENT_METHOD_LABELS[order.paymentMethod]})</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Customer Contact & Address */}
                  <div className="space-y-1.5 text-sm text-[#2E3630]">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-[#181A18]">{order.customerName}</p>
                      <a
                        href={`tel:${order.customerPhone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-num font-semibold text-[#1B5E3A] bg-[#EEF6F0] hover:bg-[#DCECE1] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{order.customerPhone}</span>
                      </a>
                    </div>
                    <p className="flex items-start gap-2 text-xs text-[#4B524C] leading-relaxed">
                      <MapPin className="w-4 h-4 text-[#6B736C] shrink-0 mt-0.5" />
                      <span>
                        {order.deliveryAddress}
                        {order.landmark ? `, ${order.landmark}` : ''} — পিন: {order.pincode}
                      </span>
                    </p>

                    {order.deliverySlot && (
                      <div className="flex items-center gap-2 text-xs text-[#1B5E3A] bg-[#EEF6F0] border border-[#C6DFCD] rounded-lg px-3 py-2 font-medium">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          ডেলিভারির সময়:{' '}
                          <strong className="text-[#181A18]">{order.deliverySlot}</strong>
                        </span>
                      </div>
                    )}

                    {/* Open Google Maps Navigation Panel Button */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenNavOrderId((prev) => (prev === order.id ? null : order.id))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                          openNavOrderId === order.id
                            ? 'bg-[#1B5E3A] text-white border-[#1B5E3A]'
                            : 'bg-white text-[#1B5E3A] border-[#1B5E3A] hover:bg-[#EEF6F0]'
                        }`}
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>
                          {openNavOrderId === order.id
                            ? 'গুগল ম্যাপ প্যানেল বন্ধ করুন'
                            : 'লোকেশনে যান (Google Maps)'}
                        </span>
                      </button>
                    </div>

                    {openNavOrderId === order.id && (
                      <div className="pt-2">
                        <GoogleMapsNavigationPanel
                          destination={{
                            title: `${order.customerName} (${order.trackingCode})`,
                            address: order.deliveryAddress,
                            landmark: order.landmark,
                            pincode: order.pincode,
                            lat: order.deliveryLat,
                            lng: order.deliveryLng,
                          }}
                          defaultOrigin="current"
                          onClose={() => setOpenNavOrderId(null)}
                          compact
                        />
                      </div>
                    )}
                  </div>

                  {/* Packing Checklist */}
                  <div className="pt-2 border-t border-[#F0F2EF]">
                    <p className="text-xs font-semibold text-[#5B635C] mb-1.5">
                      প্যাকিং তালিকা ({order.items.length} আইটেম)
                    </p>
                    <ul className="space-y-1 text-xs text-[#2E3630]">
                      {order.items.map((item, idx) => (
                        <li key={`${item.productId}-${idx}`} className="flex justify-between">
                          <span>
                            {item.nameBn} ({item.unit})
                          </span>
                          <span className="font-mono-num font-semibold">× {item.quantity}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Quick Live Update Note for Customer Tracking */}
                  {order.status !== 'delivered' && order.status !== 'cancelled' && (
                    <div className="space-y-2 pt-2">
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_NOTES.map((noteText) => (
                          <button
                            key={noteText}
                            type="button"
                            onClick={() =>
                              setCustomNotes((prev) => ({ ...prev, [order.id]: noteText }))
                            }
                            className="px-2.5 py-1 text-[11px] text-[#3F4640] bg-[#F2F4F1] hover:bg-[#E3E7E2] rounded-md transition-colors cursor-pointer"
                          >
                            {noteText}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        maxLength={160}
                        value={customNotes[order.id] ?? order.deliveryNote ?? ''}
                        onChange={(e) =>
                          setCustomNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="গ্রাহকের জন্য লাইভ নোট লিখুন..."
                        className="w-full px-3 py-2 text-xs border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                      />
                    </div>
                  )}
                </div>

                {/* One-Tap Action Buttons */}
                {order.status !== 'delivered' && order.status !== 'cancelled' && (
                  <div className="pt-3 border-t border-[#EEF1ED] flex flex-wrap items-center gap-2.5">
                    {order.status === 'placed' && isAdmin && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          void handleAdvanceStatus(
                            order,
                            'confirmed',
                            'অর্ডার কনফার্ম হয়েছে ও বাছাই চলছে'
                          )
                        }
                        className="flex-1 py-2.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        অর্ডার কনফার্ম করুন
                      </button>
                    )}

                    {(order.status === 'confirmed' || order.status === 'placed') && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          void handleAdvanceStatus(
                            order,
                            'packed',
                            customNotes[order.id] || 'প্যাকিং সম্পন্ন হয়েছে'
                          )
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 min-h-[42px] text-xs font-semibold text-[#181A18] bg-[#F2F4F1] hover:bg-[#E3E7E2] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <PackageCheck className="w-4 h-4" />
                        <span>প্যাকিং সম্পন্ন</span>
                      </button>
                    )}

                    {order.status === 'packed' && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          void handleAdvanceStatus(
                            order,
                            'out_for_delivery',
                            customNotes[order.id] || 'ডেলিভারি কর্মী রওনা হয়েছেন'
                          )
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Truck className="w-4 h-4" />
                        <span>ডেলিভারির জন্য বের হয়েছি</span>
                      </button>
                    )}

                    {order.status === 'out_for_delivery' && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          void handleAdvanceStatus(
                            order,
                            'delivered',
                            customNotes[order.id] || 'সফলভাবে ডেলিভারি সম্পন্ন হয়েছে'
                          )
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {isCodPending
                            ? `₹${order.totalAmount} নগদ সংগ্রহ ও ডেলিভারি সম্পন্ন`
                            : 'ডেলিভারি সম্পন্ন করুন'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
