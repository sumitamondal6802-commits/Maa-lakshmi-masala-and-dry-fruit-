import type { Timestamp } from 'firebase/firestore';

export type ProductCategory =
  | 'ground_masala'
  | 'whole_masala'
  | 'dry_fruits'
  | 'dates_raisins'
  | 'nuts_seeds';

export const VALID_PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'ground_masala',
  'whole_masala',
  'dry_fruits',
  'dates_raisins',
  'nuts_seeds',
] as const;

export type PaymentMethod = 'upi' | 'phonepe' | 'gpay' | 'cod';
export type PaymentStatus = 'paid' | 'verification_pending' | 'pending_cod';
export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type ActiveView = 'home' | 'tracking' | 'admin' | 'delivery';

export interface Product {
  id: string;
  nameBn: string;
  nameEn: string;
  category: ProductCategory;
  unit: string;
  price: number;
  mrp: number;
  stock: number;
  imageUrl: string;
  illustrationKey: string;
  origin: string;
  description: string;
  isAvailable: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CartItem {
  productId: string;
  nameBn: string;
  unit: string;
  price: number;
  quantity: number;
  imageUrl: string;
  illustrationKey: string;
  maxStock: number;
}

export interface OrderItem {
  productId: string;
  nameBn: string;
  unit: string;
  price: number;
  quantity: number;
  imageUrl: string;
  illustrationKey: string;
}

export interface Order {
  id: string;
  trackingCode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  landmark: string;
  pincode: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  upiReference: string;
  status: OrderStatus;
  deliveryPartnerId: string;
  deliveryPartnerName: string;
  deliveryNote: string;
  deliverySlot?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  customerRating?: number;
  customerReview?: string;
  ratedAt?: Timestamp | null;
  cancelReason?: string;
  cancelledBy?: 'customer' | 'admin';
  cancelledAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const CUSTOMER_CANCEL_REASONS: string[] = [
  'ভুল পণ্য বা পরিমাণ অর্ডার হয়ে গেছে',
  'ভুল ডেলিভারি ঠিকানা বা ফোন নম্বর দিয়ে ফেলেছি',
  'ডেলিভারির সময় পরিবর্তন করতে চাই',
  'এখন আর প্রয়োজন নেই',
  'দাম বা পেমেন্ট সংক্রান্ত সমস্যা',
  'অন্যান্য কারণ',
];

export interface UserProfile {
  displayName: string;
  email: string;
  phone: string;
  defaultAddress: string;
  defaultPincode: string;
  isOnline?: boolean;
  lastLoginAt?: Timestamp | null;
  lastActiveAt?: Timestamp | null;
  loginCount?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomerRecord extends UserProfile {
  id: string;
}

export interface DeliveryPartner {
  id: string;
  name: string;
  phone: string;
  area: string;
  uid: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface HeroSlide {
  id: string;
  order: number;
  tabLabel: string;
  kicker: string;
  headline: string;
  description: string;
  highlights: string[];
  ctaLabel: string;
  targetCategory: 'all' | ProductCategory;
  imageUrl: string;
  imageAlt: string;
  fallbackKey: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type ProfitCalculationMode = 'margin_percent' | 'cost_deduction';

export interface ProfitConfig {
  mode: ProfitCalculationMode;
  profitMarginPercent: number;
  perOrderExpense: number;
  fixedOperatingExpense: number;
  purchaseCostAmount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_PROFIT_CONFIG: Omit<ProfitConfig, 'createdAt' | 'updatedAt'> = {
  mode: 'margin_percent',
  profitMarginPercent: 20,
  perOrderExpense: 0,
  fixedOperatingExpense: 0,
  purchaseCostAmount: 0,
};

export interface PaymentConfig {
  upiId: string;
  payeeName: string;
  upiPhone: string;
  qrImageUrl: string;
  paymentNote: string;
  enableUpi: boolean;
  enableCod: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_PAYMENT_CONFIG: Omit<PaymentConfig, 'createdAt' | 'updatedAt'> = {
  upiId: '',
  payeeName: 'মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট',
  upiPhone: '',
  qrImageUrl: '',
  paymentNote: 'উপরের UPI ID-তে PhonePe বা যেকোনো UPI অ্যাপ থেকে পেমেন্ট সম্পন্ন করে সরাসরি অর্ডার নিশ্চিত করুন।',
  enableUpi: true,
  enableCod: true,
};

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION = {
  PHONE_REGEX: /^[0-9+\-\s]{10,15}$/,
  PINCODE_REGEX: /^[0-9]{6}$/,
  TRACKING_REGEX: /^[A-Z0-9-]+$/,
  UPI_ID_REGEX: /^[a-zA-Z0-9._-]{2,60}@[a-zA-Z0-9._-]{2,40}$/,
  MAX_NAME_LEN: 80,
  MAX_ADDRESS_LEN: 240,
  MAX_LANDMARK_LEN: 100,
  MAX_NOTE_LEN: 160,
  MAX_REVIEW_LEN: 240,
  MAX_CANCEL_REASON_LEN: 240,
  MAX_DELIVERY_SLOT_LEN: 60,
  MAX_UPI_REF_LEN: 80,
  MAX_UPI_ID_LEN: 100,
  MAX_PRODUCT_IMAGE_URL_LEN: 150000,
  MAX_ORDER_ITEM_IMAGE_URL_LEN: 300,
  MAX_CART_ITEMS: 30,
  FREE_DELIVERY_THRESHOLD: 199,
  STANDARD_DELIVERY_FEE: 20,
} as const;

export const DELIVERY_TIME_SLOTS: readonly string[] = [
  'যত দ্রুত সম্ভব (৪৫–৬০ মিনিটের মধ্যে)',
  'সকাল ৭:০০ – ৯:০০-এর মধ্যে',
  'সকাল ৯:০০ – ১১:০০-এর মধ্যে',
  'দুপুর ১১:০০ – ২:০০-এর মধ্যে',
  'বিকাল ৪:০০ – ৬:০০-এর মধ্যে',
  'সন্ধ্যা ৬:০০ – ৮:৩০-এর মধ্যে',
] as const;

export const CATEGORY_LABELS: Record<'all' | ProductCategory, string> = {
  all: 'সব পণ্য',
  ground_masala: 'গুঁড়ো মসলা',
  whole_masala: 'গোটা মসলা',
  dry_fruits: 'ড্রাই ফ্রুটস',
  dates_raisins: 'খেজুর ও কিশমিশ',
  nuts_seeds: 'বীজ ও মিক্স নাটস',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'অর্ডার গৃহীত',
  confirmed: 'কনফার্মড',
  packed: 'প্যাকিং সম্পন্ন',
  out_for_delivery: 'ডেলিভারির পথে',
  delivered: 'ডেলিভারি সম্পন্ন',
  cancelled: 'বাতিল',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI পেমেন্ট',
  phonepe: 'PhonePe',
  gpay: 'Google Pay',
  cod: 'ক্যাশ অন ডেলিভারি',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  paid: 'পরিশোধিত ও নিশ্চিত',
  verification_pending: 'পেমেন্ট যাচাই বাকি',
  pending_cod: 'ডেলিভারিতে নগদ',
};
