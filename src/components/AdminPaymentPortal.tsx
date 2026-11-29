import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  QrCode,
  Save,
  Search,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import type { Order, OrderStatus, PaymentConfig } from '../types';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  VALIDATION,
} from '../types';

interface AdminPaymentPortalProps {
  paymentConfig: Omit<PaymentConfig, 'createdAt' | 'updatedAt'>;
  orders: Order[];
  onSavePaymentConfig: (
    next: Omit<PaymentConfig, 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onAdminUpdateOrder: (
    order: Order,
    updates: {
      status?: OrderStatus;
      paymentStatus?: Order['paymentStatus'];
      deliveryNote?: string;
    }
  ) => Promise<void>;
  onToast: (message: string) => void;
}

type PaymentFilter = 'pending_verify' | 'all' | 'paid' | 'pending_cod';

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function formatOrderDateTime(order: Order): string {
  if (!order.createdAt) return 'এইমাত্র';
  try {
    return order.createdAt.toDate().toLocaleString('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'সাম্প্রতিক';
  }
}

async function compressQrImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('QR ছবিটি পড়া যায়নি।'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('সঠিক ছবির ফরম্যাট (JPG, PNG বা WEBP) দিন।'));
      img.onload = () => {
        const maxDim = 560;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ছবি প্রক্রিয়া করা যায়নি।'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        if (dataUrl.length > 140000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        if (dataUrl.length > VALIDATION.MAX_PRODUCT_IMAGE_URL_LEN) {
          reject(new Error('QR ছবির সাইজ অনেক বড়। ছোট ছবি আপলোড করুন।'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function AdminPaymentPortal({
  paymentConfig,
  orders,
  onSavePaymentConfig,
  onAdminUpdateOrder,
  onToast,
}: AdminPaymentPortalProps) {
  const [upiId, setUpiId] = useState(paymentConfig.upiId);
  const [payeeName, setPayeeName] = useState(paymentConfig.payeeName);
  const [upiPhone, setUpiPhone] = useState(paymentConfig.upiPhone);
  const [qrImageUrl, setQrImageUrl] = useState(paymentConfig.qrImageUrl);
  const [paymentNote, setPaymentNote] = useState(paymentConfig.paymentNote);
  const [enableUpi, setEnableUpi] = useState(paymentConfig.enableUpi);
  const [enableCod, setEnableCod] = useState(paymentConfig.enableCod);
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [configError, setConfigError] = useState('');

  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('pending_verify');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [copiedRefId, setCopiedRefId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUpiId(paymentConfig.upiId);
    setPayeeName(paymentConfig.payeeName);
    setUpiPhone(paymentConfig.upiPhone);
    setQrImageUrl(paymentConfig.qrImageUrl);
    setPaymentNote(paymentConfig.paymentNote);
    setEnableUpi(paymentConfig.enableUpi);
    setEnableCod(paymentConfig.enableCod);
  }, [paymentConfig]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled'),
    [orders]
  );

  const summary = useMemo(() => {
    let pendingVerifyCount = 0;
    let pendingVerifyTotal = 0;
    let paidCount = 0;
    let paidTotal = 0;
    let pendingCodCount = 0;
    let pendingCodTotal = 0;

    for (const order of activeOrders) {
      if (order.paymentStatus === 'verification_pending') {
        pendingVerifyCount += 1;
        pendingVerifyTotal += order.totalAmount;
      } else if (order.paymentStatus === 'paid') {
        paidCount += 1;
        paidTotal += order.totalAmount;
      } else if (order.paymentStatus === 'pending_cod') {
        pendingCodCount += 1;
        pendingCodTotal += order.totalAmount;
      }
    }

    return {
      pendingVerifyCount,
      pendingVerifyTotal,
      paidCount,
      paidTotal,
      pendingCodCount,
      pendingCodTotal,
    };
  }, [activeOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeOrders.filter((order) => {
      if (paymentFilter === 'pending_verify' && order.paymentStatus !== 'verification_pending') {
        return false;
      }
      if (paymentFilter === 'paid' && order.paymentStatus !== 'paid') {
        return false;
      }
      if (paymentFilter === 'pending_cod' && order.paymentStatus !== 'pending_cod') {
        return false;
      }
      if (!q) return true;
      return (
        order.trackingCode.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        order.upiReference.toLowerCase().includes(q)
      );
    });
  }, [activeOrders, paymentFilter, searchQuery]);

  const isOnlineConfigured = Boolean(upiId.trim());

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setConfigError('');
    try {
      setUploadingQr(true);
      const dataUrl = await compressQrImageToDataUrl(file);
      setQrImageUrl(dataUrl);
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : 'QR ছবি আপলোড করা যায়নি।');
    } finally {
      setUploadingQr(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigError('');

    const cleanUpi = upiId.trim();
    const cleanPayee = payeeName.trim();
    const cleanPhone = upiPhone.trim();

    if (!cleanPayee) {
      setConfigError('দোকান বা অ্যাকাউন্ট হোল্ডারের নাম লিখুন।');
      return;
    }
    if (cleanUpi && !VALIDATION.UPI_ID_REGEX.test(cleanUpi)) {
      setConfigError('সঠিক UPI আইডি দিন (যেমন: yourname@ybl, yourname@okaxis বা 9876543210@paytm)।');
      return;
    }
    if (cleanPhone && !VALIDATION.PHONE_REGEX.test(cleanPhone)) {
      setConfigError('সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন অথবা ঘরটি খালি রাখুন।');
      return;
    }
    if (!enableUpi && !enableCod) {
      setConfigError('কমপক্ষে একটি পেমেন্ট মাধ্যম (অনলাইন UPI অথবা COD) চালু রাখতে হবে।');
      return;
    }

    try {
      setSavingConfig(true);
      await onSavePaymentConfig({
        upiId: cleanUpi.slice(0, VALIDATION.MAX_UPI_ID_LEN),
        payeeName: cleanPayee.slice(0, VALIDATION.MAX_NAME_LEN),
        upiPhone: cleanPhone.slice(0, 15),
        qrImageUrl: qrImageUrl.slice(0, VALIDATION.MAX_PRODUCT_IMAGE_URL_LEN),
        paymentNote: paymentNote.trim().slice(0, VALIDATION.MAX_NOTE_LEN),
        enableUpi,
        enableCod,
      });
      onToast('পেমেন্ট গ্রহণ পোর্টাল সেটআপ সফলভাবে সংরক্ষণ করা হয়েছে।');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleVerifyPayment = async (order: Order) => {
    try {
      setUpdatingOrderId(order.id);
      const updates: {
        status?: OrderStatus;
        paymentStatus: Order['paymentStatus'];
        deliveryNote?: string;
      } = {
        paymentStatus: 'paid',
      };
      if (order.status === 'placed') {
        updates.status = 'confirmed';
        updates.deliveryNote = 'অনলাইন পেমেন্ট যাচাই ও নিশ্চিত হয়েছে';
      }
      await onAdminUpdateOrder(order, updates);
      onToast(`${order.trackingCode}-এর ₹${order.totalAmount} পেমেন্ট নিশ্চিত করা হয়েছে।`);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleMarkCodCollected = async (order: Order) => {
    try {
      setUpdatingOrderId(order.id);
      await onAdminUpdateOrder(order, {
        paymentStatus: 'paid',
        deliveryNote: 'ক্যাশ অন ডেলিভারি টাকা গৃহীত হয়েছে',
      });
      onToast(`${order.trackingCode}-এর নগদ ₹${order.totalAmount} গৃহীত হিসেবে চিহ্নিত হয়েছে।`);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleRevertToPending = async (order: Order) => {
    try {
      setUpdatingOrderId(order.id);
      await onAdminUpdateOrder(order, {
        paymentStatus: order.paymentMethod === 'cod' ? 'pending_cod' : 'verification_pending',
      });
      onToast(`${order.trackingCode}-এর পেমেন্ট স্ট্যাটাস পূর্বের অবস্থায় ফেরানো হয়েছে।`);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleCopyRef = (orderId: string, refText: string) => {
    if (!navigator.clipboard || !refText) return;
    void navigator.clipboard.writeText(refText);
    setCopiedRefId(orderId);
    window.setTimeout(() => setCopiedRefId(null), 1800);
  };

  return (
    <div className="space-y-8">
      {/* Top Payment Collection KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setPaymentFilter('pending_verify')}
          className={`text-left bg-white rounded-xl p-5 border transition-colors cursor-pointer ${
            paymentFilter === 'pending_verify'
              ? 'border-[#B45309] ring-2 ring-[#B45309]/10'
              : 'border-[#E3E7E2] hover:border-[#B45309]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5B635C]">যাচাই বাকি (অনলাইন UPI)</span>
            <Clock className="w-4 h-4 text-[#B45309]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#B45309] mt-1.5">
            {formatInr(summary.pendingVerifyTotal)}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1">
            {summary.pendingVerifyCount}টি অনলাইন পেমেন্ট আপনার যাচাইয়ের অপেক্ষায়
          </p>
        </button>

        <button
          type="button"
          onClick={() => setPaymentFilter('paid')}
          className={`text-left bg-white rounded-xl p-5 border transition-colors cursor-pointer ${
            paymentFilter === 'paid'
              ? 'border-[#1B5E3A] ring-2 ring-[#1B5E3A]/10'
              : 'border-[#E3E7E2] hover:border-[#1B5E3A]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5B635C]">গৃহীত ও নিশ্চিত পেমেন্ট</span>
            <CheckCircle2 className="w-4 h-4 text-[#1B5E3A]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#1B5E3A] mt-1.5">
            {formatInr(summary.paidTotal)}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1">
            {summary.paidCount}টি অর্ডারের টাকা আপনার অ্যাকাউন্টে নিশ্চিত হয়েছে
          </p>
        </button>

        <button
          type="button"
          onClick={() => setPaymentFilter('pending_cod')}
          className={`text-left bg-white rounded-xl p-5 border transition-colors cursor-pointer ${
            paymentFilter === 'pending_cod'
              ? 'border-[#181A18] ring-2 ring-[#181A18]/10'
              : 'border-[#E3E7E2] hover:border-[#181A18]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5B635C]">ক্যাশ অন ডেলিভারি (বাকি)</span>
            <Wallet className="w-4 h-4 text-[#4B524C]" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-[#181A18] mt-1.5">
            {formatInr(summary.pendingCodTotal)}
          </p>
          <p className="text-[11px] text-[#6B736C] mt-1">
            {summary.pendingCodCount}টি অর্ডারের নগদ টাকা ডেলিভারির সময় সংগ্রহ হবে
          </p>
        </button>
      </div>

      {/* SECTION A: Merchant UPI & Direct Bank Receiving Setup */}
      <div className="bg-white border border-[#E3E7E2] rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EEF1ED]">
          <div>
            <h2 className="text-lg font-semibold text-[#181A18] flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#1B5E3A]" />
              <span>পেমেন্ট গ্রহণ পোর্টাল — সরাসরি আপনার ব্যাংক/UPI-এ টাকা নিন</span>
            </h2>
            <p className="text-xs text-[#5B635C] mt-1">
              এখানে আপনার নিজের PhonePe / Google Pay / Paytm বা ব্যাংকের UPI আইডি ও QR কোড সেট করুন। ক্রেতারা অর্ডার করার সময় সেটি স্ক্যান করে সরাসরি আপনার ব্যাংক অ্যাকাউন্টে (০% চার্জে) টাকা পাঠাতে পারবেন।
            </p>
          </div>
          <span
            className={`text-xs font-semibold whitespace-nowrap ${
              isOnlineConfigured && enableUpi ? 'text-[#1B5E3A]' : 'text-[#B45309]'
            }`}
          >
            {isOnlineConfigured && enableUpi
              ? 'অনলাইন UPI গ্রহণ চালু আছে'
              : 'আপনার UPI আইডি সেট করা বাকি'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Setup Form */}
          <form onSubmit={(e) => void handleSaveConfig(e)} className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4B524C] mb-1">
                  আপনার UPI আইডি (VPA) *
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.MAX_UPI_ID_LEN}
                  value={upiId}
                  onChange={(e) => {
                    setUpiId(e.target.value);
                    setConfigError('');
                  }}
                  placeholder="যেমন: yourname@ybl বা 9876543210@okaxis"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                />
                <p className="text-[11px] text-[#6B736C] mt-1">
                  PhonePe, Google Pay বা Paytm অ্যাপের প্রোফাইল থেকে আপনার UPI আইডি এখানে দিন।
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B524C] mb-1">
                  দোকান / অ্যাকাউন্ট হোল্ডারের নাম *
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION.MAX_NAME_LEN}
                  value={payeeName}
                  onChange={(e) => setPayeeName(e.target.value)}
                  placeholder="মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4B524C] mb-1">
                  UPI যুক্ত মোবাইল নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="tel"
                  maxLength={15}
                  value={upiPhone}
                  onChange={(e) => setUpiPhone(e.target.value)}
                  placeholder="যেমন: 9876543210"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B524C] mb-1">
                  দোকানের QR কোড ছবি আপলোড (ঐচ্ছিক)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleQrFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingQr}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-[#181A18] bg-[#FAFAF8] hover:bg-[#F2F4F1] border border-[#D4DBD3] rounded-lg transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#1B5E3A]" />
                    <span>{uploadingQr ? 'প্রক্রিয়া হচ্ছে...' : qrImageUrl ? 'QR ছবি বদলান' : 'QR ছবি আপলোড'}</span>
                  </button>
                  {qrImageUrl && (
                    <button
                      type="button"
                      onClick={() => setQrImageUrl('')}
                      aria-label="আপলোড করা QR মুছুন"
                      className="p-2.5 text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#6B736C] mt-1">
                  ছবি না দিলেও আপনার UPI আইডি থেকে প্রতিটি অর্ডারের সঠিক টাকার QR তৈরি হবে।
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B524C] mb-1">
                ক্রেতাদের জন্য পেমেন্ট নির্দেশিকা (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={VALIDATION.MAX_NOTE_LEN}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="QR স্ক্যান করে পেমেন্ট করার পর ১২ সংখ্যার UTR নম্বরটি দিন।"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            {/* Method Toggles */}
            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-[#2E3630]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableUpi}
                  onChange={(e) => setEnableUpi(e.target.checked)}
                  className="w-4 h-4 accent-[#1B5E3A]"
                />
                <span className="font-medium">অনলাইন UPI (PhonePe / GPay / QR) চালু রাখুন</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableCod}
                  onChange={(e) => setEnableCod(e.target.checked)}
                  className="w-4 h-4 accent-[#1B5E3A]"
                />
                <span className="font-medium">ক্যাশ অন ডেলিভারি (COD) চালু রাখুন</span>
              </label>
            </div>

            {configError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3"
              >
                {configError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-55 rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingConfig ? 'সংরক্ষণ হচ্ছে...' : 'পেমেন্ট পোর্টাল সেভ করুন'}</span>
            </button>
          </form>

          {/* Live Customer Checkout Preview */}
          <div className="lg:col-span-5 bg-[#FAFAF8] border border-[#DCE2DA] rounded-xl p-5 space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3A]">
              <Smartphone className="w-3.5 h-3.5" />
              <span>ক্রেতারা চেকআউটে যেমন দেখবেন</span>
            </div>

            <div className="bg-white border border-[#1B5E3A]/30 rounded-lg px-3.5 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-[#5B635C]">UPI ID</p>
                {upiId.trim() ? (
                  <p className="font-mono-num text-sm font-bold text-[#181A18] break-all mt-0.5">
                    {upiId.trim()}
                  </p>
                ) : (
                  <p className="text-xs font-medium text-[#B45309] mt-0.5">
                    এখনো UPI আইডি যুক্ত করা হয়নি
                  </p>
                )}
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#1B5E3A] bg-[#EEF6F0] rounded-lg shrink-0">
                <Copy className="w-3 h-3" />
                <span>কপি</span>
              </span>
            </div>

            <p className="text-[11px] text-[#5B635C] leading-relaxed border-t border-[#E3E7E2] pt-3">
              অনলাইন পেমেন্টে ক্রেতাদের সামনে শুধুমাত্র এই UPI ID-ই দেখানো হবে। PhonePe বা UPI-তে পেমেন্ট সম্পন্ন হলে ক্রেতারা সরাসরি অর্ডার নিশ্চিত করতে পারবেন।
            </p>
          </div>
        </div>
      </div>

      {/* SECTION B: Incoming Customer Payments & UTR Verification Ledger */}
      <div className="bg-white border border-[#E3E7E2] rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EEF1ED]">
          <div>
            <h2 className="text-lg font-semibold text-[#181A18]">
              ক্রেতাদের পেমেন্ট তালিকা ও UTR যাচাইকরণ
            </h2>
            <p className="text-xs text-[#5B635C] mt-0.5">
              আপনার PhonePe / Google Pay / ব্যাংক SMS-এ টাকা আসার পর ক্রেতার দেওয়া UTR নম্বর মিলিয়ে এখানে "টাকা পেয়েছি — নিশ্চিত করুন" বোতামে ক্লিক করুন।
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-[#6B736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="UTR, অর্ডার কোড বা নাম খুঁজুন"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAFAF8] border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
            />
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pending_verify', label: `যাচাই বাকি (${summary.pendingVerifyCount})` },
              { id: 'all', label: `সকল পেমেন্ট (${activeOrders.length})` },
              { id: 'paid', label: `নিশ্চিতকৃত (${summary.paidCount})` },
              { id: 'pending_cod', label: `COD বাকি (${summary.pendingCodCount})` },
            ] as Array<{ id: PaymentFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPaymentFilter(tab.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                paymentFilter === tab.id
                  ? 'bg-[#1B5E3A] text-white border-[#1B5E3A]'
                  : 'bg-[#FAFAF8] text-[#3F4640] border-[#DCE2DA] hover:bg-[#F2F4F1]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#5B635C] bg-[#FAFAF8] border border-[#EEF1ED] rounded-xl">
            {paymentFilter === 'pending_verify'
              ? 'বর্তমানে কোনো অনলাইন পেমেন্ট যাচাই বাকি নেই।'
              : 'এই বিভাগে কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।'}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order) => {
              const isBusy = updatingOrderId === order.id;
              return (
                <div
                  key={order.id}
                  className="p-4 bg-[#FAFAF8] border border-[#E3E7E2] rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-num font-bold text-sm text-[#181A18]">
                        {order.trackingCode}
                      </span>
                      <span aria-hidden="true" className="text-[#9AA29B]">·</span>
                      <span className="text-[#5B635C]">{formatOrderDateTime(order)}</span>
                      <span aria-hidden="true" className="text-[#9AA29B]">·</span>
                      <span className="font-medium text-[#2E3630]">
                        {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                      </span>
                      <span aria-hidden="true" className="text-[#9AA29B]">·</span>
                      <span
                        className={`font-semibold ${
                          order.paymentStatus === 'paid'
                            ? 'text-[#1B5E3A]'
                            : order.paymentStatus === 'verification_pending'
                              ? 'text-[#B45309]'
                              : 'text-[#4B524C]'
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </span>
                    </div>

                    <p className="text-xs text-[#2E3630]">
                      ক্রেতা: <strong>{order.customerName}</strong> (
                      <span className="font-mono-num">{order.customerPhone}</span>) · অর্ডার অবস্থা:{' '}
                      <span className="font-medium">{ORDER_STATUS_LABELS[order.status]}</span>
                    </p>

                    {order.upiReference && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="text-[11px] text-[#5B635C]">UTR / রেফারেন্স:</span>
                        {order.upiReference.endsWith('-DIRECT-PAID') ? (
                          <span className="px-2 py-0.5 text-xs font-semibold text-[#1B5E3A] bg-[#EEF6F0] border border-[#C6E2CE] rounded">
                            সরাসরি অর্ডার নিশ্চিত ({PAYMENT_METHOD_LABELS[order.paymentMethod]} · UTR দেওয়া হয়নি)
                          </span>
                        ) : (
                          <>
                            <code className="px-2 py-0.5 text-xs font-mono-num font-semibold text-[#181A18] bg-white border border-[#D4DBD3] rounded">
                              {order.upiReference}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopyRef(order.id, order.upiReference)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B5E3A] hover:underline cursor-pointer"
                            >
                              {copiedRefId === order.id ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>কপি হয়েছে</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>কপি</span>
                                </>
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E3E7E2]">
                    <span className="font-mono-num text-lg font-bold text-[#181A18]">
                      {formatInr(order.totalAmount)}
                    </span>

                    {order.paymentStatus === 'verification_pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleVerifyPayment(order)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isBusy ? 'যাচাই হচ্ছে...' : 'টাকা পেয়েছি — নিশ্চিত করুন'}</span>
                      </button>
                    )}

                    {order.paymentStatus === 'pending_cod' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkCodCollected(order)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1B5E3A] bg-white border border-[#1B5E3A] hover:bg-[#EEF6F0] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>{isBusy ? 'আপডেট হচ্ছে...' : 'নগদ গৃহীত করুন'}</span>
                      </button>
                    )}

                    {order.paymentStatus === 'paid' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRevertToPending(order)}
                        className="text-xs font-medium text-[#6B736C] hover:text-[#B91C1C] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                      >
                        অবস্থা ফেরান
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
