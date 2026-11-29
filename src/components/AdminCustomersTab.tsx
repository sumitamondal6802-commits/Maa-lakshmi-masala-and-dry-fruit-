import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Clock,
  LogIn,
  MapPin,
  Phone,
  Search,
  ShoppingBag,
  Users,
} from 'lucide-react';
import type { CustomerRecord, Order } from '../types';

export const CUSTOMER_ACTIVE_WINDOW_MS = 3 * 60 * 1000; // 3 minutes live heartbeat threshold

export function getCustomerTimestampMs(
  ts: { toMillis: () => number } | null | undefined
): number | null {
  if (!ts) return null;
  try {
    return ts.toMillis();
  } catch {
    return null;
  }
}

export function isCustomerActiveNow(customer: CustomerRecord, nowMs: number): boolean {
  if (!customer.isOnline) return false;
  const lastActiveMs =
    getCustomerTimestampMs(customer.lastActiveAt) ??
    getCustomerTimestampMs(customer.lastLoginAt) ??
    getCustomerTimestampMs(customer.updatedAt);
  if (lastActiveMs === null) return false;
  return nowMs - lastActiveMs <= CUSTOMER_ACTIVE_WINDOW_MS;
}

function getLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateTimeBn(ms: number | null): string {
  if (ms === null) return 'তথ্য নেই';
  try {
    return new Date(ms).toLocaleString('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'সাম্প্রতিক';
  }
}

function formatRelativeActiveBn(ms: number | null, nowMs: number): string {
  if (ms === null) return 'তথ্য নেই';
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 45) return 'এইমাত্র অ্যাক্টিভ';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} মিনিট আগে`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ঘণ্টা আগে`;
  return formatDateTimeBn(ms);
}

type CustomerFilter = 'all' | 'active' | 'today' | 'ordered';

interface AdminCustomersTabProps {
  customers: CustomerRecord[];
  orders: Order[];
}

export function AdminCustomersTab({ customers, orders }: AdminCustomersTabProps) {
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Re-evaluate live active status every 20 seconds so expired sessions drop off accurately
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 20000);
    return () => window.clearInterval(timer);
  }, []);

  // Cross-reference order counts & spend per customerId
  const orderStatsByCustomer = useMemo(() => {
    const map = new Map<
      string,
      { totalOrders: number; validOrders: number; totalSpent: number; lastOrderMs: number | null }
    >();
    for (const order of orders) {
      const current = map.get(order.customerId) ?? {
        totalOrders: 0,
        validOrders: 0,
        totalSpent: 0,
        lastOrderMs: null,
      };
      current.totalOrders += 1;
      if (order.status !== 'cancelled') {
        current.validOrders += 1;
        current.totalSpent += order.totalAmount;
      }
      const createdMs = getCustomerTimestampMs(order.createdAt);
      if (createdMs !== null && (current.lastOrderMs === null || createdMs > current.lastOrderMs)) {
        current.lastOrderMs = createdMs;
      }
      map.set(order.customerId, current);
    }
    return map;
  }, [orders]);

  const enrichedCustomers = useMemo(() => {
    const todayKey = getLocalDateKey(nowMs);
    return customers
      .map((customer) => {
        const activeNow = isCustomerActiveNow(customer, nowMs);
        const lastLoginMs =
          getCustomerTimestampMs(customer.lastLoginAt) ??
          getCustomerTimestampMs(customer.updatedAt) ??
          getCustomerTimestampMs(customer.createdAt);
        const lastActiveMs =
          getCustomerTimestampMs(customer.lastActiveAt) ?? lastLoginMs;
        const loggedInToday = lastLoginMs !== null && getLocalDateKey(lastLoginMs) === todayKey;
        const stats = orderStatsByCustomer.get(customer.id) ?? {
          totalOrders: 0,
          validOrders: 0,
          totalSpent: 0,
          lastOrderMs: null,
        };

        return {
          customer,
          activeNow,
          lastLoginMs,
          lastActiveMs,
          loggedInToday,
          stats,
        };
      })
      .sort((a, b) => {
        if (a.activeNow !== b.activeNow) return a.activeNow ? -1 : 1;
        return (b.lastActiveMs ?? 0) - (a.lastActiveMs ?? 0);
      });
  }, [customers, orderStatsByCustomer, nowMs]);

  const counts = useMemo(() => {
    let active = 0;
    let today = 0;
    let ordered = 0;
    for (const entry of enrichedCustomers) {
      if (entry.activeNow) active += 1;
      if (entry.loggedInToday) today += 1;
      if (entry.stats.totalOrders > 0) ordered += 1;
    }
    return {
      all: enrichedCustomers.length,
      active,
      today,
      ordered,
    };
  }, [enrichedCustomers]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().normalize('NFC').toLowerCase();
    return enrichedCustomers.filter((entry) => {
      if (filter === 'active' && !entry.activeNow) return false;
      if (filter === 'today' && !entry.loggedInToday) return false;
      if (filter === 'ordered' && entry.stats.totalOrders === 0) return false;
      if (!q) return true;
      const nameMatch = entry.customer.displayName.normalize('NFC').toLowerCase().includes(q);
      const phoneMatch = (entry.customer.phone || '').toLowerCase().includes(q);
      const addrMatch = (entry.customer.defaultAddress || '').normalize('NFC').toLowerCase().includes(q);
      const pinMatch = (entry.customer.defaultPincode || '').includes(q);
      return nameMatch || phoneMatch || addrMatch || pinMatch;
    });
  }, [enrichedCustomers, filter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* 4 Real-Time Customer Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#5B635C]">
            <span>মোট লগইনকৃত গ্রাহক</span>
            <Users className="w-4 h-4 text-[#1B5E3A]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1.5">
            {counts.all}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1">
            এখন পর্যন্ত সাইন-ইন করা গ্রাহক
          </p>
        </div>

        <div className="bg-[#EEF6F0] border border-[#CFE3D6] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#14472B]">
            <span>এখন অ্যাক্টিভ আছেন</span>
            <Activity className="w-4 h-4 text-[#1B5E3A]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#1B5E3A] mt-1.5">
            {counts.active}
          </p>
          <p className="text-[11px] text-[#2E523D] mt-1">
            বর্তমানে দোকানে অনলাইন থাকা গ্রাহক
          </p>
        </div>

        <div className="bg-white border border-[#E3E7E2] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#5B635C]">
            <span>আজ লগইন করেছেন</span>
            <LogIn className="w-4 h-4 text-[#1B5E3A]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1.5">
            {counts.today}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1">
            আজকের দিনে অ্যাক্টিভ থাকা গ্রাহক
          </p>
        </div>

        <div className="bg-white border border-[#E3E7E2] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#5B635C]">
            <span>অর্ডারকৃত গ্রাহক</span>
            <ShoppingBag className="w-4 h-4 text-[#1B5E3A]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1.5">
            {counts.ordered}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1">
            কমপক্ষে ১টি অর্ডার করেছেন
          </p>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E3E7E2]">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'সব গ্রাহক', count: counts.all },
              { id: 'active', label: 'এখন অ্যাক্টিভ', count: counts.active },
              { id: 'today', label: 'আজ লগইন করেছেন', count: counts.today },
              { id: 'ordered', label: 'অর্ডার করেছেন', count: counts.ordered },
            ] as { id: CustomerFilter; label: string; count: number }[]
          ).map((tab) => {
            const selected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#1B5E3A] text-white border-[#1B5E3A]'
                    : tab.id === 'active' && tab.count > 0
                      ? 'bg-[#EEF6F0] text-[#14472B] border-[#CFE3D6] hover:bg-[#E1EFE6]'
                      : 'bg-white text-[#4B524C] border-[#D4DBD3] hover:bg-[#F5F7F4]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-[#6B736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="গ্রাহকের নাম, ফোন বা এলাকা খুঁজুন..."
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
          />
        </div>
      </div>

      {/* Detailed Customer Activity List */}
      {counts.all === 0 ? (
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center space-y-2">
          <Users className="w-9 h-9 text-[#8B958C] mx-auto" />
          <p className="text-sm font-semibold text-[#181A18]">
            এখনও কোনো গ্রাহক লগইন করেননি
          </p>
          <p className="text-xs sm:text-sm text-[#5B635C] max-w-md mx-auto">
            যেকোনো গ্রাহক নিজের মেইল আইডি দিয়ে দোকানে লগইন করলেই তাঁর বিস্তারিত তথ্য ও লাইভ অ্যাক্টিভ অবস্থা সাথে সাথে এখানে দেখা যাবে।
          </p>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="bg-white border border-[#E3E7E2] rounded-xl p-10 text-center text-sm text-[#5B635C]">
          এই ফিল্টারে কোনো গ্রাহক পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredList.map(({ customer, activeNow, lastLoginMs, lastActiveMs, stats }) => (
            <div
              key={customer.id}
              className={`rounded-xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                activeNow
                  ? 'bg-[#FAFDFA] border-[#CFE3D6]'
                  : 'bg-white border-[#E3E7E2]'
              }`}
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm sm:text-base font-bold text-[#181A18]">
                    {customer.displayName || 'ক্রেতা'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      activeNow ? 'text-[#1B5E3A]' : 'text-[#6B736C]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        activeNow ? 'bg-[#16A34A] animate-pulse' : 'bg-[#B8C0B9]'
                      }`}
                    />
                    <span>{activeNow ? 'এখন অ্যাক্টিভ' : 'অফলাইন'}</span>
                  </span>
                  <span aria-hidden="true" className="text-[#CBD2CB]">·</span>
                  <span className="text-xs text-[#5B635C]">
                    মোট লগইন:{' '}
                    <strong className="font-mono-num text-[#181A18]">
                      {customer.loginCount ?? 1} বার
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B524C]">
                  {customer.phone && (
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Phone className="w-3.5 h-3.5 text-[#6B736C]" />
                      <span>{customer.phone}</span>
                    </span>
                  )}
                  {(customer.defaultAddress || customer.defaultPincode) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#6B736C] shrink-0" />
                      <span className="truncate max-w-md">
                        {customer.defaultAddress}
                        {customer.defaultPincode ? ` — ${customer.defaultPincode}` : ''}
                      </span>
                    </span>
                  )}
                  {!customer.phone && !customer.defaultAddress && (
                    <span className="text-[#7B837C]">ঠিকানা এখনও যোগ করা হয়নি</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] sm:text-xs text-[#5B635C] pt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#1B5E3A]" />
                    <span>
                      সর্বশেষ অ্যাক্টিভ:{' '}
                      <strong className="text-[#181A18]">
                        {formatRelativeActiveBn(lastActiveMs, nowMs)}
                      </strong>
                    </span>
                  </span>
                  <span>
                    সর্বশেষ লগইন:{' '}
                    <strong className="text-[#181A18]">{formatDateTimeBn(lastLoginMs)}</strong>
                  </span>
                </div>
              </div>

              {/* Order Engagement Summary for this Customer */}
              <div className="flex items-center gap-5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#EEF1ED]">
                <div className="text-left lg:text-right">
                  <p className="text-[11px] text-[#6B736C]">মোট অর্ডার</p>
                  <p className="font-mono-num text-base font-bold text-[#181A18]">
                    {stats.totalOrders}টি
                  </p>
                </div>
                <div className="text-left lg:text-right">
                  <p className="text-[11px] text-[#6B736C]">মোট কেনাকাটা</p>
                  <p className="font-mono-num text-base font-bold text-[#1B5E3A]">
                    ₹{Math.round(stats.totalSpent).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
