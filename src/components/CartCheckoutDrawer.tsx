import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Minus,
  Plus,
  Smartphone,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CartItem, PaymentConfig, PaymentMethod, UserProfile } from '../types';
import { DELIVERY_TIME_SLOTS, PAYMENT_METHOD_LABELS, VALIDATION } from '../types';
import { VegetableVisual } from './VegetableVisual';
import { LocationPickerMap } from './maps/LocationPickerMap';
import type { LatLngPoint } from './maps/mapsConfig';
import { buildUpiDeepLink } from './UpiQrCode';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  user: User | null;
  userProfile: UserProfile | null;
  paymentConfig: Omit<PaymentConfig, 'createdAt' | 'updatedAt'>;
  selectedDeliverySlot: string;
  onChangeDeliverySlot: (slot: string) => void;
  onSignIn: () => void | Promise<void>;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    landmark: string;
    pincode: string;
    paymentMethod: PaymentMethod;
    upiReference: string;
    deliverySlot: string;
    deliveryLat?: number;
    deliveryLng?: number;
  }) => Promise<string>;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  title: string;
  subtitle: string;
  icon: typeof Smartphone;
}> = [
  {
    id: 'phonepe',
    title: 'PhonePe',
    subtitle: 'PhonePe UPI দিয়ে দ্রুত অনলাইন পেমেন্ট',
    icon: Smartphone,
  },
  {
    id: 'gpay',
    title: 'Google Pay',
    subtitle: 'Google Pay (GPay) দিয়ে নিরাপদ পেমেন্ট',
    icon: Smartphone,
  },
  {
    id: 'upi',
    title: 'অন্যান্য UPI অ্যাপ',
    subtitle: 'BHIM, Paytm বা যেকোনো UPI ID',
    icon: CreditCard,
  },
  {
    id: 'cod',
    title: 'ক্যাশ অন ডেলিভারি (COD)',
    subtitle: 'অর্ডার হাতে পেয়ে বাড়িতে নগদ টাকা দিন',
    icon: Wallet,
  },
];

export function CartCheckoutDrawer({
  isOpen,
  onClose,
  cart,
  user,
  userProfile,
  paymentConfig,
  selectedDeliverySlot,
  onChangeDeliverySlot,
  onSignIn,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
}: CartCheckoutDrawerProps) {
  const isMerchantUpiReady = Boolean(paymentConfig.enableUpi && paymentConfig.upiId.trim());

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pincode, setPincode] = useState('');
  const [selectedCoords, setSelectedCoords] = useState<LatLngPoint | null>(null);
  const [useCustomSlot, setUseCustomSlot] = useState(
    () => !DELIVERY_TIME_SLOTS.includes(selectedDeliverySlot)
  );
  const [customSlotText, setCustomSlotText] = useState(() =>
    DELIVERY_TIME_SLOTS.includes(selectedDeliverySlot) ? '' : selectedDeliverySlot
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    isMerchantUpiReady ? 'phonepe' : 'cod'
  );
  const [utrInput, setUtrInput] = useState('');
  const [upiConfirmed, setUpiConfirmed] = useState(false);
  const [copiedUpiId, setCopiedUpiId] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!paymentConfig.enableUpi && paymentConfig.enableCod && paymentMethod !== 'cod') {
      setPaymentMethod('cod');
    } else if (!paymentConfig.enableCod && paymentConfig.enableUpi && paymentMethod === 'cod') {
      setPaymentMethod('phonepe');
    }
  }, [paymentConfig.enableUpi, paymentConfig.enableCod, paymentMethod]);

  useEffect(() => {
    const isPreset = DELIVERY_TIME_SLOTS.includes(selectedDeliverySlot);
    if (!isPreset && selectedDeliverySlot.trim()) {
      setUseCustomSlot(true);
      setCustomSlotText(selectedDeliverySlot);
    }
  }, [selectedDeliverySlot]);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || user?.displayName || '');
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      setDeliveryAddress((prev) => prev || userProfile.defaultAddress || '');
      setPincode((prev) => prev || userProfile.defaultPincode || '');
    } else if (user?.displayName) {
      setCustomerName((prev) => prev || user.displayName || '');
    }
  }, [user, userProfile]);

  useEffect(() => {
    if (!isOpen) {
      setStep('cart');
      setErrorMsg('');
      setUpiConfirmed(false);
      setUtrInput('');
      setCopiedUpiId(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee =
    subtotal === 0 || subtotal >= VALIDATION.FREE_DELIVERY_THRESHOLD
      ? 0
      : VALIDATION.STANDARD_DELIVERY_FEE;
  const totalAmount = subtotal + deliveryFee;
  const remainingForFreeDelivery = Math.max(0, VALIDATION.FREE_DELIVERY_THRESHOLD - subtotal);

  const isOnlinePayment = paymentMethod !== 'cod';
  const isDirectConfirmEligible = paymentMethod === 'phonepe' || paymentMethod === 'upi';

  const submitOrder = async (directConfirm = false) => {
    setErrorMsg('');

    if (!user) {
      setErrorMsg('অর্ডার নিশ্চিত করতে প্রথমে Google অ্যাকাউন্ট দিয়ে লগইন করুন।');
      return;
    }

    const toAsciiDigits = (value: string) =>
      value.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

    const trimmedName = customerName.trim();
    const trimmedPhone = toAsciiDigits(customerPhone)
      .replace(/\s+/g, ' ')
      .replace(/[^0-9+\- ]/g, '')
      .trim()
      .slice(0, 15);
    const trimmedAddress = deliveryAddress.trim();
    const trimmedLandmark = landmark.trim();
    const trimmedPincode = toAsciiDigits(pincode).replace(/\D/g, '').slice(0, 6);

    if (trimmedName.length < 2 || trimmedName.length > VALIDATION.MAX_NAME_LEN) {
      setErrorMsg('সঠিক নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
      return;
    }
    if (!/^[0-9+\- ]{10,15}$/.test(trimmedPhone)) {
      setErrorMsg('সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন।');
      return;
    }
    if (trimmedAddress.length < 5 || trimmedAddress.length > VALIDATION.MAX_ADDRESS_LEN) {
      setErrorMsg('সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন (কমপক্ষে ৫ অক্ষর)।');
      return;
    }
    if (!VALIDATION.PINCODE_REGEX.test(trimmedPincode)) {
      setErrorMsg('সঠিক ৬ সংখ্যার পিনকোড দিন (যেমন: 700001)।');
      return;
    }

    const finalDeliverySlot = (
      useCustomSlot ? customSlotText.trim() : selectedDeliverySlot.trim()
    ).slice(0, VALIDATION.MAX_DELIVERY_SLOT_LEN);

    if (useCustomSlot && finalDeliverySlot.length < 3) {
      setErrorMsg('পছন্দের ডেলিভারির সময় লিখুন (যেমন: সকাল ১০:৩০-এর মধ্যে) অথবা উপরের সময় বেছে নিন।');
      return;
    }

    let upiRef = '';
    if (isOnlinePayment) {
      if (!isMerchantUpiReady) {
        setErrorMsg(
          'দোকানের অনলাইন UPI এখনো সেট করা হয়নি। অনুগ্রহ করে ক্যাশ অন ডেলিভারি (COD) বেছে নিন।'
        );
        return;
      }

      const cleanUtr = utrInput.trim().slice(0, 60);

      if (isDirectConfirmEligible) {
        if (!directConfirm && !upiConfirmed) {
          setErrorMsg(
            `${PAYMENT_METHOD_LABELS[paymentMethod]}-এ পেমেন্ট সম্পন্ন করে "পেমেন্ট সম্পন্ন — সরাসরি অর্ডার নিশ্চিত করুন" বোতামে ক্লিক করুন।`
          );
          return;
        }
        upiRef =
          cleanUtr.length >= 4
            ? `${paymentMethod.toUpperCase()}-UTR-${cleanUtr}`
            : `${paymentMethod.toUpperCase()}-DIRECT-PAID`;
      } else {
        if (cleanUtr.length < 6) {
          setErrorMsg(
            'UPI পেমেন্ট করার পর ১২ সংখ্যার UTR / Transaction ID লিখুন (কমপক্ষে ৬ অক্ষর)।'
          );
          return;
        }
        if (!upiConfirmed) {
          setErrorMsg(
            `${PAYMENT_METHOD_LABELS[paymentMethod]}-এ টাকা পাঠানোর পর "আমি ₹${totalAmount} পেমেন্ট করেছি" নিশ্চিত করুন।`
          );
          return;
        }
        upiRef = `${paymentMethod.toUpperCase()}-UTR-${cleanUtr}`;
      }
    }

    try {
      setSubmitting(true);
      await onPlaceOrder({
        customerName: trimmedName,
        customerPhone: trimmedPhone,
        deliveryAddress: trimmedAddress,
        landmark: trimmedLandmark.slice(0, VALIDATION.MAX_LANDMARK_LEN),
        pincode: trimmedPincode,
        paymentMethod,
        upiReference: upiRef.slice(0, VALIDATION.MAX_UPI_REF_LEN),
        deliverySlot: finalDeliverySlot || DELIVERY_TIME_SLOTS[0],
        deliveryLat: selectedCoords?.lat,
        deliveryLng: selectedCoords?.lng,
      });
      setStep('cart');
      setUpiConfirmed(false);
      setUtrInput('');
      setCopiedUpiId(false);
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : '';
      const isStructuredFirestoreError = rawMessage.trim().startsWith('{');
      setErrorMsg(
        !rawMessage || isStructuredFirestoreError
          ? 'অর্ডার জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে নাম, মোবাইল নম্বর ও ঠিকানা যাচাই করে আবার চেষ্টা করুন।'
          : rawMessage
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitOrder(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#181A18]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="আপনার বাজারের ঝুড়ি"
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl border-l border-[#E3E7E2]">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#E3E7E2] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#181A18]">
              {step === 'cart' ? 'আপনার বাজারের ঝুড়ি' : 'ঠিকানা ও পেমেন্ট'}
            </h2>
            <p className="text-xs text-[#5B635C] mt-0.5">
              {cart.length} ধরনের পণ্য · মোট <span className="font-mono-num font-semibold">₹{totalAmount}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#4B524C] hover:bg-[#F2F4F1] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="text-base font-semibold text-[#181A18]">আপনার ঝুড়ি এখনও খালি</p>
              <p className="text-sm text-[#5B635C] mt-1 max-w-xs">
                পছন্দের খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটস কার্টে যোগ করে অর্ডার করুন।
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                বাজারে ফিরে যান
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-5">
              {/* Free delivery progress info */}
              <div className="p-3.5 bg-[#F2F4F1] rounded-lg space-y-2 text-xs text-[#2E3630]">
                <div className="flex items-center gap-3">
                  <Truck className="w-4 h-4 text-[#1B5E3A] shrink-0" />
                  {remainingForFreeDelivery > 0 ? (
                    <span>
                      আরও <strong className="font-mono-num">₹{remainingForFreeDelivery}</strong>-এর পণ্য যোগ করলে ফ্রি ডেলিভারি পাবেন!
                    </span>
                  ) : (
                    <span className="font-medium text-[#1B5E3A]">
                      অভিনন্দন! এই অর্ডারে আপনি ফ্রি হোম ডেলিভারি পাচ্ছেন।
                    </span>
                  )}
                </div>
              </div>

              {/* Cart Items */}
              <ul className="divide-y divide-[#E3E7E2]">
                {cart.map((item) => (
                  <li key={item.productId} className="py-4 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F2F4F1] border border-[#E3E7E2] shrink-0">
                      <VegetableVisual
                        imageUrl={item.imageUrl}
                        illustrationKey={item.illustrationKey}
                        nameBn={item.nameBn}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#181A18] truncate">{item.nameBn}</p>
                      <p className="text-xs text-[#5B635C] mt-0.5">
                        {item.unit} · <span className="font-mono-num">₹{item.price}</span>
                      </p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="inline-flex items-center border border-[#D4DBD3] rounded-lg">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, -1)}
                            aria-label="পরিমাণ কমান"
                            className="w-8 h-8 flex items-center justify-center text-[#181A18] hover:bg-[#F2F4F1] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono-num text-xs font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 1)}
                            disabled={item.quantity >= Math.min(100, item.maxStock)}
                            aria-label="পরিমাণ বাড়ান"
                            className="w-8 h-8 flex items-center justify-center text-[#181A18] hover:bg-[#F2F4F1] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId)}
                          aria-label={`${item.nameBn} মুছে ফেলুন`}
                          className="text-xs text-[#7B837C] hover:text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>বাদ দিন</span>
                        </button>
                      </div>
                    </div>
                    <div className="text-right font-mono-num text-sm font-bold text-[#181A18] shrink-0">
                      ₹{item.price * item.quantity}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleConfirmOrder} className="space-y-6">
              {/* Customer Email Account Status / Sign-in Prompt */}
              {!user ? (
                <div className="p-4 bg-[#F2F4F1] border border-[#D4DBD3] rounded-xl space-y-3">
                  <p className="text-sm font-semibold text-[#181A18]">
                    নিজের মেইল আইডি দিয়ে লগইন করে অর্ডার করুন
                  </p>
                  <p className="text-xs text-[#4B524C]">
                    আপনার নিজের Gmail / Google মেইল আইডি দিয়ে লগইন করলে অর্ডারটি আপনার অ্যাকাউন্টে সংরক্ষিত থাকবে এবং যেকোনো সময় অর্ডার ট্র্যাকে লাইভ অবস্থান দেখতে পারবেন।
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors cursor-pointer"
                  >
                    নিজের মেইল আইডি দিয়ে লগইন করুন
                  </button>
                </div>
              ) : (
                <div className="px-3.5 py-2.5 bg-[#F7F8F6] border border-[#DCE2DA] rounded-xl flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[#5B635C]">লগইনকৃত অ্যাকাউন্ট: </span>
                    <strong className="text-[#181A18] break-words">{user.displayName || 'ক্রেতা'}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="font-semibold text-[#1B5E3A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    পরিবর্তন করুন
                  </button>
                </div>
              )}

              {/* Address Fields */}
              <div className="space-y-3.5">
                <h3 className="text-sm font-semibold text-[#181A18]">১. ডেলিভারি ঠিকানা</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4B524C] mb-1">
                      গ্রহীতার নাম *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION.MAX_NAME_LEN}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="আপনার নাম"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B524C] mb-1">
                      মোবাইল নম্বর *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={15}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B524C] mb-1">
                    সম্পূর্ণ ঠিকানা (বাড়ি / পাড়া / রাস্তা) *
                  </label>
                  <textarea
                    required
                    rows={2}
                    maxLength={VALIDATION.MAX_ADDRESS_LEN}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="বাড়ি নম্বর, পাড়া, রাস্তার নাম"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4B524C] mb-1">
                      কাছাকাছি ল্যান্ডমার্ক (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      maxLength={VALIDATION.MAX_LANDMARK_LEN}
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="যেমন: বাজার মোড় / স্কুলের পাশে"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B524C] mb-1">
                      পিনকোড (৬ সংখ্যা) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) =>
                        setPincode(
                          e.target.value
                            .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
                            .replace(/\D/g, '')
                            .slice(0, 6)
                        )
                      }
                      placeholder="700001"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                    />
                  </div>
                </div>

                {/* Interactive Google Map Delivery Pin Setup (Shown Only During Ordering) */}
                <div className="pt-2">
                  <div className="p-3.5 bg-[#FAFAF8] border border-[#DCE2DA] rounded-xl space-y-2">
                    <p className="text-[11px] text-[#4B524C]">
                      অর্ডার করার সময় ম্যাপে আপনার বাড়ির সঠিক লোকেশনে পিন সেট করুন — এতে ডেলিভারি কর্মী দ্রুত পৌঁছাতে পারবেন।
                    </p>
                    <LocationPickerMap
                      selectedCoords={selectedCoords}
                      onSelectCoords={(coords, resolved) => {
                        setSelectedCoords(coords);
                        if (resolved?.formattedAddress) {
                          setDeliveryAddress(resolved.formattedAddress.slice(0, VALIDATION.MAX_ADDRESS_LEN));
                        }
                        if (resolved?.pincode && VALIDATION.PINCODE_REGEX.test(resolved.pincode)) {
                          setPincode(resolved.pincode);
                        }
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Delivery Time / Deadline Selector */}
              <div className="space-y-3 pt-2 border-t border-[#E3E7E2]">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#1B5E3A] shrink-0" />
                  <h3 className="text-sm font-semibold text-[#181A18]">
                    ২. ডেলিভারির সময় বেছে নিন
                  </h3>
                </div>
                <p className="text-xs text-[#5B635C]">
                  আপনার পছন্দের সময় বেছে নিন অথবা নিচে নিজের মতো নির্দিষ্ট সময় লিখুন।
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DELIVERY_TIME_SLOTS.map((slot) => {
                    const selected = !useCustomSlot && selectedDeliverySlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          setUseCustomSlot(false);
                          onChangeDeliverySlot(slot);
                          setErrorMsg('');
                        }}
                        className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#1B5E3A] bg-[#EEF6F0] text-[#1B5E3A] font-semibold'
                            : 'border-[#D4DBD3] bg-white text-[#2E3630] hover:bg-[#F2F4F1]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUseCustomSlot((v) => !v);
                      setErrorMsg('');
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      useCustomSlot
                        ? 'border-[#1B5E3A] bg-[#EEF6F0] text-[#1B5E3A] font-semibold'
                        : 'border-[#D4DBD3] bg-[#FAFAF8] text-[#3F4640] hover:bg-[#F2F4F1]'
                    }`}
                  >
                    নিজে নির্দিষ্ট সময় লিখুন (যেমন: সকাল ১০:৩০-এর মধ্যে)
                  </button>

                  {useCustomSlot && (
                    <input
                      type="text"
                      maxLength={VALIDATION.MAX_DELIVERY_SLOT_LEN}
                      value={customSlotText}
                      onChange={(e) => {
                        setCustomSlotText(e.target.value);
                        if (e.target.value.trim()) {
                          onChangeDeliverySlot(
                            e.target.value.trim().slice(0, VALIDATION.MAX_DELIVERY_SLOT_LEN)
                          );
                        }
                      }}
                      placeholder="যেমন: সকাল ১০:৩০-এর মধ্যে / দুপুর ১টার আগে"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#1B5E3A] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]/15"
                    />
                  )}
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-3 pt-2 border-t border-[#E3E7E2]">
                <h3 className="text-sm font-semibold text-[#181A18]">৩. পেমেন্ট পদ্ধতি বেছে নিন</h3>
                <div className="grid grid-cols-1 gap-2.5">
                  {PAYMENT_OPTIONS.filter((opt) =>
                    opt.id === 'cod' ? paymentConfig.enableCod : paymentConfig.enableUpi
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const selected = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(opt.id);
                          setUpiConfirmed(false);
                          setErrorMsg('');
                        }}
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center gap-3.5 cursor-pointer ${
                          selected
                            ? 'border-[#1B5E3A] bg-[#1B5E3A]/5'
                            : 'border-[#D4DBD3] bg-white hover:bg-[#F2F4F1]'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            selected ? 'bg-[#1B5E3A] text-white' : 'bg-[#F2F4F1] text-[#3F4640]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#181A18]">{opt.title}</p>
                          <p className="text-xs text-[#5B635C]">{opt.subtitle}</p>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                            selected ? 'border-[#1B5E3A] bg-[#1B5E3A]' : 'border-[#BFC7BE]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Clean UPI ID Box & PhonePe/UPI Direct Order Confirmation */}
                {isOnlinePayment ? (
                  isMerchantUpiReady ? (
                    <div className="p-4 bg-[#F7F8F6] border border-[#DCE2DA] rounded-xl space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#181A18]">
                            নিচের UPI ID-তে পেমেন্ট করুন
                          </span>
                          <span className="font-mono-num font-bold text-sm text-[#1B5E3A]">
                            ₹{totalAmount}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 bg-white border border-[#1B5E3A]/30 rounded-lg px-3.5 py-3">
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#5B635C]">UPI ID</p>
                            <code className="block font-mono-num text-sm font-bold text-[#181A18] break-all mt-0.5">
                              {paymentConfig.upiId}
                            </code>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (navigator.clipboard) {
                                void navigator.clipboard.writeText(paymentConfig.upiId);
                                setCopiedUpiId(true);
                                window.setTimeout(() => setCopiedUpiId(false), 1800);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1B5E3A] bg-[#EEF6F0] hover:bg-[#DFEFE3] rounded-lg shrink-0 transition-colors cursor-pointer"
                          >
                            {copiedUpiId ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>কপি হয়েছে</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>কপি</span>
                              </>
                            )}
                          </button>
                        </div>

                        {(() => {
                          const deepLink = buildUpiDeepLink({
                            upiId: paymentConfig.upiId,
                            payeeName: paymentConfig.payeeName,
                            amount: totalAmount,
                            note: 'Maa Laxmi Masala Order',
                          });
                          if (!deepLink) return null;
                          return (
                            <a
                              href={deepLink}
                              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#1B5E3A] bg-white border border-[#1B5E3A] hover:bg-[#EEF6F0] rounded-lg transition-colors"
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              <span>
                                {PAYMENT_METHOD_LABELS[paymentMethod]} / UPI অ্যাপ খুলুন (₹{totalAmount})
                              </span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          );
                        })()}
                      </div>

                      {isDirectConfirmEligible ? (
                        <div className="space-y-3 pt-2 border-t border-[#DCE2DA]">
                          <label className="flex items-start gap-2.5 text-xs text-[#181A18] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={upiConfirmed}
                              onChange={(e) => {
                                setUpiConfirmed(e.target.checked);
                                setErrorMsg('');
                              }}
                              className="w-4 h-4 mt-0.5 accent-[#1B5E3A] shrink-0"
                            />
                            <span className="leading-relaxed">
                              আমি <strong>{PAYMENT_METHOD_LABELS[paymentMethod]}</strong>-এ{' '}
                              <strong className="font-mono-num text-[#1B5E3A]">₹{totalAmount}</strong>{' '}
                              পেমেন্ট সম্পন্ন করেছি।
                            </span>
                          </label>

                          <div>
                            <label className="block text-[11px] font-medium text-[#5B635C] mb-1">
                              UTR / Transaction ID (ঐচ্ছিক — না দিলেও সরাসরি অর্ডার নিশ্চিত হবে)
                            </label>
                            <input
                              type="text"
                              maxLength={40}
                              value={utrInput}
                              onChange={(e) => {
                                setUtrInput(e.target.value);
                                setErrorMsg('');
                              }}
                              placeholder="থাকলে লিখুন (যেমন: 412345678901)"
                              className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={submitting || !user}
                            onClick={() => {
                              setUpiConfirmed(true);
                              void submitOrder(true);
                            }}
                            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-xs sm:text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              {submitting
                                ? 'অর্ডার নিশ্চিত হচ্ছে...'
                                : `পেমেন্ট সম্পন্ন — সরাসরি অর্ডার নিশ্চিত করুন · ₹${totalAmount}`}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <label className="block text-xs font-medium text-[#181A18] mb-1">
                              পেমেন্টের ১২ সংখ্যার UTR / Transaction ID লিখুন *
                            </label>
                            <input
                              type="text"
                              required={isOnlinePayment && !isDirectConfirmEligible}
                              maxLength={40}
                              value={utrInput}
                              onChange={(e) => {
                                setUtrInput(e.target.value);
                                setErrorMsg('');
                              }}
                              placeholder="যেমন: 412345678901"
                              className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                            />
                            <p className="text-[11px] text-[#6B736C] mt-1">
                              দোকানদার আপনার UTR নম্বর মিলিয়ে পেমেন্ট নিশ্চিত করবেন।
                            </p>
                          </div>

                          {upiConfirmed ? (
                            <div className="flex items-center gap-2 text-xs font-semibold text-[#1B5E3A]">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>
                                ₹{totalAmount} ({PAYMENT_METHOD_LABELS[paymentMethod]}) পেমেন্টের তথ্য প্রস্তুত। এখন নিচে "অর্ডার নিশ্চিত করুন" ক্লিক করুন।
                              </span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (utrInput.trim().length < 6) {
                                  setErrorMsg('প্রথমে পেমেন্টের UTR / Transaction ID লিখুন (কমপক্ষে ৬ অক্ষর)।');
                                  return;
                                }
                                setUpiConfirmed(true);
                                setErrorMsg('');
                              }}
                              className="w-full py-2.5 px-4 text-xs font-semibold text-[#1B5E3A] bg-white border border-[#1B5E3A] hover:bg-[#1B5E3A] hover:text-white rounded-lg transition-colors cursor-pointer"
                            >
                              আমি ₹{totalAmount} পেমেন্ট সম্পন্ন করেছি
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl space-y-2 text-xs text-[#92400E]">
                      <p className="font-semibold">
                        অনলাইন UPI পেমেন্ট এখনও দোকানদারের পক্ষ থেকে সেট করা হয়নি।
                      </p>
                      <p>
                        অনুগ্রহ করে <strong>ক্যাশ অন ডেলিভারি (COD)</strong> বেছে নিয়ে অর্ডার সম্পন্ন করুন।
                      </p>
                      {paymentConfig.enableCod && (
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMethod('cod');
                            setErrorMsg('');
                          }}
                          className="mt-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg cursor-pointer"
                        >
                          ক্যাশ অন ডেলিভারি বেছে নিন
                        </button>
                      )}
                    </div>
                  )
                ) : (
                  <div className="p-3.5 bg-[#F7F8F6] border border-[#DCE2DA] rounded-xl text-xs text-[#3F4640]">
                    অর্ডার হাতে পাওয়ার পর ডেলিভারি কর্মীকে নগদ{' '}
                    <strong className="font-mono-num text-[#181A18]">₹{totalAmount}</strong> টাকা পরিশোধ করবেন। কোনো অতিরিক্ত COD চার্জ নেই।
                  </div>
                )}
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">
                  {errorMsg}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Drawer Footer */}
        {cart.length > 0 && (
          <div className="px-6 py-4 border-t border-[#E3E7E2] bg-[#FAFAF8] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#4B524C]">
                <span>পণ্যের মোট দাম</span>
                <span className="font-mono-num">₹{subtotal}</span>
              </div>
              <div className="flex justify-between text-[#4B524C]">
                <span>ডেলিভারি চার্জ</span>
                <span className="font-mono-num">
                  {deliveryFee === 0 ? 'ফ্রি' : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#181A18] pt-2 border-t border-[#E3E7E2]">
                <span>সর্বমোট দেয়</span>
                <span className="font-mono-num">₹{totalAmount}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 px-4 min-h-[46px] text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors cursor-pointer"
              >
                চেকআউট ও পেমেন্টে এগিয়ে যান
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-3 min-h-[46px] text-sm font-semibold text-[#3F4640] bg-white border border-[#D4DBD3] hover:bg-[#F2F4F1] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  পিছনে
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || !user}
                  className="flex-1 py-3 px-4 min-h-[46px] text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'অর্ডার জমা হচ্ছে...'
                    : `অর্ডার নিশ্চিত করুন · ₹${totalAmount}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
