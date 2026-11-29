import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AdminOrderNotification,
  BrowserNotificationPermissionState,
} from '../utils/orderNotifications';

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 15) return 'এইমাত্র';
  if (diffSec < 60) return `${diffSec} সেকেন্ড আগে`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} মিনিট আগে`;
  try {
    return new Date(timestampMs).toLocaleTimeString('bn-BD', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'কিছুক্ষণ আগে';
  }
}

interface AdminNotificationBellProps {
  notifications: AdminOrderNotification[];
  unreadCount: number;
  soundEnabled: boolean;
  browserPermission: BrowserNotificationPermissionState;
  onToggleSound: () => void;
  onRequestBrowserPermission: () => Promise<void>;
  onTestAlert: () => void;
  onOpenNotification: (notification: AdminOrderNotification) => void;
  onMarkAllRead: () => void;
}

export function AdminNotificationBell({
  notifications,
  unreadCount,
  soundEnabled,
  browserPermission,
  onToggleSound,
  onRequestBrowserPermission,
  onTestAlert,
  onOpenNotification,
  onMarkAllRead,
}: AdminNotificationBellProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="অর্ডার নোটিফিকেশন"
        title="লাইভ অর্ডার নোটিফিকেশন"
        className={`relative w-10 h-10 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
          unreadCount > 0
            ? 'bg-[#EEF6F0] border-[#1B5E3A] text-[#1B5E3A]'
            : 'bg-white border-[#D4DBD3] text-[#2E3630] hover:bg-[#F2F4F1]'
        }`}
      >
        {unreadCount > 0 ? (
          <BellRing className="w-4 h-4 animate-pulse" />
        ) : (
          <Bell className="w-4 h-4" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold font-mono-num flex items-center justify-center shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[330px] sm:w-[370px] bg-white border border-[#E3E7E2] rounded-xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EEF1ED] flex items-center justify-between gap-2 bg-[#FAFAF8]">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[#1B5E3A]" />
              <h3 className="text-xs font-bold text-[#181A18]">লাইভ অর্ডার নোটিফিকেশন</h3>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B5E3A] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>সব পঠিত</span>
              </button>
            )}
          </div>

          {/* Controls strip */}
          <div className="px-4 py-2.5 border-b border-[#EEF1ED] bg-white flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleSound}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-[#EEF6F0] border-[#CFE3D6] text-[#1B5E3A]'
                  : 'bg-[#F5F7F4] border-[#D4DBD3] text-[#5B635C]'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? 'সাউন্ড চালু' : 'সাউন্ড বন্ধ'}</span>
            </button>

            {browserPermission === 'default' && (
              <button
                type="button"
                onClick={() => void onRequestBrowserPermission()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-[#1B5E3A] text-white hover:bg-[#14472B] transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>ব্রাউজার অ্যালার্ট চালু করুন</span>
              </button>
            )}

            {browserPermission === 'granted' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-[#EEF6F0] text-[#1B5E3A]">
                <BellRing className="w-3.5 h-3.5" />
                <span>ব্রাউজার অ্যালার্ট চালু</span>
              </span>
            )}

            {browserPermission === 'denied' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
                <BellOff className="w-3.5 h-3.5" />
                <span>ব্রাউজারে ব্লক করা</span>
              </span>
            )}

            <button
              type="button"
              onClick={onTestAlert}
              className="ml-auto px-2.5 py-1.5 text-[11px] font-semibold text-[#181A18] bg-[#F2F4F1] hover:bg-[#E5EAE4] rounded-lg transition-colors cursor-pointer"
            >
              টেস্ট করুন
            </button>
          </div>

          {/* Notification list */}
          <div className="max-h-80 overflow-y-auto divide-y divide-[#EEF1ED]">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#2E3630]">
                  এখনও নতুন কোনো নোটিফিকেশন আসেনি।
                </p>
                <p className="text-[11px] text-[#6B736C] leading-relaxed">
                  গ্রাহক অর্ডার করা মাত্রই এখানে সাথে সাথে সাউন্ড ও নোটিফিকেশন চলে আসবে।
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isCancel = item.type === 'customer_cancelled';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onOpenNotification(item);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-[#F7F9F7] transition-colors cursor-pointer flex items-start gap-3 ${
                      !item.read
                        ? isCancel
                          ? 'bg-[#FEF2F2]/70'
                          : 'bg-[#EEF6F0]/60'
                        : 'bg-white'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isCancel
                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                          : 'bg-[#E1F0E6] text-[#1B5E3A]'
                      }`}
                    >
                      {isCancel ? (
                        <XCircle className="w-4 h-4" />
                      ) : (
                        <ShoppingBag className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            isCancel ? 'text-[#991B1B]' : 'text-[#181A18]'
                          }`}
                        >
                          {isCancel ? 'গ্রাহক অর্ডার বাতিল করেছেন' : 'নতুন অর্ডার এসেছে!'}
                        </span>
                        <span className="text-[10px] text-[#6B736C] whitespace-nowrap">
                          {formatRelativeTime(item.createdAtMs)}
                        </span>
                      </div>
                      <p className="text-xs text-[#2E3630] truncate">
                        <span className="font-mono-num font-semibold">{item.trackingCode}</span> ·{' '}
                        {item.customerName} ·{' '}
                        <strong className="font-mono-num">₹{item.totalAmount}</strong>
                      </p>
                      <p className="text-[11px] text-[#5B635C] truncate">
                        {isCancel
                          ? `কারণ: ${item.cancelReason || 'উল্লেখ নেই'}`
                          : `${item.itemSummary} · ${item.paymentLabel}`}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminLiveAlertToastProps {
  notification: AdminOrderNotification | null;
  onViewOrder: (notification: AdminOrderNotification) => void;
  onDismiss: () => void;
}

export function AdminLiveAlertToast({
  notification,
  onViewOrder,
  onDismiss,
}: AdminLiveAlertToastProps) {
  if (!notification) return null;

  const isCancel = notification.type === 'customer_cancelled';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`fixed top-20 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-xl border shadow-2xl overflow-hidden ${
        isCancel
          ? 'bg-white border-[#FECACA]'
          : 'bg-white border-[#1B5E3A]/35'
      }`}
    >
      <div
        className={`px-4 py-2.5 flex items-center justify-between gap-2 text-white ${
          isCancel ? 'bg-[#B91C1C]' : 'bg-[#1B5E3A]'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-bold">
          {isCancel ? (
            <XCircle className="w-4 h-4 shrink-0" />
          ) : (
            <BellRing className="w-4 h-4 shrink-0 animate-bounce" />
          )}
          <span>{isCancel ? 'গ্রাহক অর্ডার বাতিল করেছেন' : 'নতুন অর্ডার এসেছে!'}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="নোটিফিকেশন বন্ধ করুন"
          className="text-white/85 hover:text-white cursor-pointer p-0.5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-bold text-[#181A18] truncate">
            {notification.customerName}
          </p>
          <span className="font-mono-num text-base font-bold text-[#1B5E3A] shrink-0">
            ₹{notification.totalAmount}
          </span>
        </div>

        <p className="text-xs text-[#4B524C]">
          <span className="font-mono-num font-semibold text-[#181A18]">
            {notification.trackingCode}
          </span>{' '}
          · <span className="font-mono-num">{notification.customerPhone}</span> ·{' '}
          <span>{notification.paymentLabel}</span>
        </p>

        <p className="text-xs text-[#5B635C] line-clamp-2">
          {isCancel
            ? `বাতিলের কারণ: ${notification.cancelReason || 'উল্লেখ নেই'}`
            : notification.itemSummary}
        </p>

        <div className="pt-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onViewOrder(notification)}
            className={`flex-1 py-2 px-3 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer ${
              isCancel
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#1B5E3A] hover:bg-[#14472B]'
            }`}
          >
            অর্ডার দেখুন
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="py-2 px-3 text-xs font-medium text-[#4B524C] bg-[#F2F4F1] hover:bg-[#E5EAE4] rounded-lg transition-colors cursor-pointer"
          >
            পরে দেখব
          </button>
        </div>
      </div>
    </div>
  );
}

interface AdminNotificationSettingsBarProps {
  soundEnabled: boolean;
  browserPermission: BrowserNotificationPermissionState;
  onToggleSound: () => void;
  onRequestBrowserPermission: () => Promise<void>;
  onTestAlert: () => void;
}

export function AdminNotificationSettingsBar({
  soundEnabled,
  browserPermission,
  onToggleSound,
  onRequestBrowserPermission,
  onTestAlert,
}: AdminNotificationSettingsBarProps) {
  return (
    <div className="bg-[#EEF6F0] border border-[#CFE3D6] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-2.5">
        <BellRing className="w-4 h-4 text-[#1B5E3A] shrink-0 mt-0.5 sm:mt-0" />
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-[#14472B]">
            তাৎক্ষণিক অর্ডার নোটিফিকেশন সক্রিয় আছে
          </p>
          <p className="text-[11px] text-[#2E523D]">
            {browserPermission === 'granted'
              ? 'নতুন অর্ডার আসা মাত্রই সাথে সাথে ব্রাউজার অ্যালার্ট, পপ-আপ ও রিংটোন বাজবে।'
              : browserPermission === 'denied'
              ? 'ইন-অ্যাপ পপ-আপ ও সাউন্ড চালু আছে। ব্রাউজার নোটিফিকেশন চালু করতে ব্রাউজারের সাইট সেটিংস থেকে অনুমতি দিন।'
              : 'নতুন অর্ডার আসা মাত্রই সাথে সাথে পপ-আপ ও সাউন্ড পাবেন। অন্য ট্যাবে থাকলেও অ্যালার্ট পেতে ব্রাউজার নোটিফিকেশন চালু করুন।'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleSound}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
            soundEnabled
              ? 'bg-white border-[#1B5E3A] text-[#1B5E3A]'
              : 'bg-white border-[#D4DBD3] text-[#5B635C]'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>{soundEnabled ? 'সাউন্ড চালু' : 'সাউন্ড বন্ধ'}</span>
        </button>

        {browserPermission === 'default' && (
          <button
            type="button"
            onClick={() => void onRequestBrowserPermission()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>ব্রাউজার নোটিফিকেশন চালু করুন</span>
          </button>
        )}

        <button
          type="button"
          onClick={onTestAlert}
          className="px-3 py-1.5 text-xs font-semibold text-[#181A18] bg-white border border-[#CFE3D6] hover:bg-[#F5F9F6] rounded-lg transition-colors cursor-pointer"
        >
          সাউন্ড টেস্ট করুন
        </button>
      </div>
    </div>
  );
}
