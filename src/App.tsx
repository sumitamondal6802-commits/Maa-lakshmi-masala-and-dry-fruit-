import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { ChevronDown, LogOut, Mail, Menu, Package, RefreshCw, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { INITIAL_VEGETABLES } from './data/initialVegetables';
import { INITIAL_HERO_SLIDES } from './data/initialHeroSlides';
import type {
  ActiveView,
  CartItem,
  CustomerRecord,
  DeliveryPartner,
  HeroSlide,
  Order,
  OrderStatus,
  PaymentConfig,
  PaymentMethod,
  Product,
  ProductCategory,
  ProfitConfig,
  UserProfile,
} from './types';
import {
  DEFAULT_PAYMENT_CONFIG,
  DEFAULT_PROFIT_CONFIG,
  DELIVERY_TIME_SLOTS,
  PAYMENT_METHOD_LABELS,
  VALID_PRODUCT_CATEGORIES,
  VALIDATION,
} from './types';
import { StorefrontView } from './components/StorefrontView';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { OrderTrackingView } from './components/OrderTrackingView';
import { AdminPanelView } from './components/AdminPanelView';
import { DeliveryManagementView } from './components/DeliveryManagementView';
import {
  AdminLiveAlertToast,
  AdminNotificationBell,
} from './components/AdminNotificationCenter';
import {
  getBrowserNotificationPermission,
  playOrderAlertChime,
  requestBrowserNotificationPermission,
  sendBrowserOrderNotification,
  unlockNotificationAudio,
  type AdminOrderNotification,
  type BrowserNotificationPermissionState,
} from './utils/orderNotifications';
import { GOOGLE_MAPS_API_KEY, hasValidCoords } from './components/maps/mapsConfig';

const VALID_CATEGORY_SET = new Set<string>(VALID_PRODUCT_CATEGORIES);
const LEGACY_VEGETABLE_SLIDE_IDS = new Set<string>([
  'slide-farm-fresh-vegetables',
  'slide-morning-leafy-greens',
  'slide-daily-kitchen-combo',
  'slide-pure-bengali-spices',
]);

const CUSTOMER_NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'home', label: 'দোকান' },
  { id: 'tracking', label: 'অর্ডার ট্র্যাক' },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [storefrontCategory, setStorefrontCategory] = useState<'all' | ProductCategory>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  // Auth & Role state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState('');

  // Data state
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [firestoreSlides, setFirestoreSlides] = useState<HeroSlide[]>([]);
  const [slidesLoaded, setSlidesLoaded] = useState(false);
  const [hasLoadedNonEmptySlides, setHasLoadedNonEmptySlides] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [deliveryPartners, setDeliveryPartners] = useState<DeliveryPartner[]>([]);
  const [profitConfig, setProfitConfig] = useState<Omit<ProfitConfig, 'createdAt' | 'updatedAt'>>(
    DEFAULT_PROFIT_CONFIG
  );
  const [profitConfigExists, setProfitConfigExists] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<
    Omit<PaymentConfig, 'createdAt' | 'updatedAt'>
  >(DEFAULT_PAYMENT_CONFIG);
  const [paymentConfigExists, setPaymentConfigExists] = useState(false);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedDeliverySlot, setSelectedDeliverySlot] = useState<string>(DELIVERY_TIME_SLOTS[0]);
  const [cartNotice, setCartNotice] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Real-time Admin Order Notification state
  const [adminNotifications, setAdminNotifications] = useState<AdminOrderNotification[]>([]);
  const [activeLiveAlert, setActiveLiveAlert] = useState<AdminOrderNotification | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ml_admin_order_sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [browserNotificationPermission, setBrowserNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() => getBrowserNotificationPermission());
  const [adminNavRequest, setAdminNavRequest] = useState<{
    subTab: 'orders';
    orderFilter?: 'all' | 'customer_cancelled';
    orderId?: string;
    nonce: number;
  } | null>(null);

  const seededRef = useRef(false);
  const syncedMasalaRef = useRef(false);
  const seededSlidesRef = useRef(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const recordedLoginSessionUidRef = useRef<string | null>(null);
  const initialAdminOrdersLoadedRef = useRef(false);
  const notifiedNewOrderIdsRef = useRef<Set<string>>(new Set());
  const notifiedCancelOrderIdsRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef(soundEnabled);
  const liveAlertTimerRef = useRef<number | null>(null);
  const baseDocumentTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : 'মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট'
  );

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      window.localStorage.setItem('ml_admin_order_sound', soundEnabled ? 'on' : 'off');
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutsideClick = (ev: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(ev.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [accountMenuOpen]);

  const isBootstrappedAdmin = Boolean(
    user?.emailVerified && user?.email === BOOTSTRAPPED_ADMIN_EMAIL
  );
  const isAdmin = isBootstrappedAdmin || isAdminDoc;
  const isDeliveryPartner = useMemo(() => {
    if (!user) return false;
    return (
      deliveryPartners.some((dp) => dp.uid === user.uid && dp.active) ||
      orders.some((o) => o.deliveryPartnerId === user.uid)
    );
  }, [user, deliveryPartners, orders]);

  const unreadNotificationCount = useMemo(
    () => adminNotifications.filter((n) => !n.read).length,
    [adminNotifications]
  );

  // Unlock Web Audio on first user interaction for admin so order chimes play reliably
  useEffect(() => {
    if (!isAdmin) return;
    const unlock = () => unlockNotificationAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isAdmin]);

  // Reflect unread incoming orders in the browser tab title for the admin
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isAdmin && unreadNotificationCount > 0) {
      document.title = `(${unreadNotificationCount}) নতুন অর্ডার! — মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট`;
    } else {
      document.title = baseDocumentTitleRef.current;
    }
    return () => {
      document.title = baseDocumentTitleRef.current;
    };
  }, [isAdmin, unreadNotificationCount]);

  // Clean up alert auto-dismiss timer on unmount
  useEffect(() => {
    return () => {
      if (liveAlertTimerRef.current !== null) {
        window.clearTimeout(liveAlertTimerRef.current);
      }
    };
  }, []);

  const handleOpenAdminNotification = useCallback((notif: AdminOrderNotification) => {
    setAdminNotifications((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
    );
    setActiveLiveAlert((current) => (current?.id === notif.id ? null : current));
    setActiveView('admin');
    setAdminNavRequest({
      subTab: 'orders',
      orderFilter: notif.type === 'customer_cancelled' ? 'customer_cancelled' : 'all',
      orderId: notif.orderId !== 'test-preview' ? notif.orderId : undefined,
      nonce: Date.now(),
    });
  }, []);

  const triggerAdminNotification = useCallback(
    (notif: AdminOrderNotification, persistInHistory = true) => {
      if (persistInHistory) {
        setAdminNotifications((prev) => {
          if (prev.some((existing) => existing.id === notif.id)) return prev;
          return [notif, ...prev].slice(0, 30);
        });
      }

      setActiveLiveAlert(notif);
      if (liveAlertTimerRef.current !== null) {
        window.clearTimeout(liveAlertTimerRef.current);
      }
      liveAlertTimerRef.current = window.setTimeout(() => {
        setActiveLiveAlert((current) => (current?.id === notif.id ? null : current));
      }, 15000);

      if (soundEnabledRef.current) {
        playOrderAlertChime(notif.type);
      }

      sendBrowserOrderNotification(notif, () => handleOpenAdminNotification(notif));
    },
    [handleOpenAdminNotification]
  );

  const handleToggleNotificationSound = useCallback(() => {
    unlockNotificationAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playOrderAlertChime('new_order');
      }
      return next;
    });
  }, []);

  const handleRequestBrowserNotifications = useCallback(async () => {
    unlockNotificationAudio();
    const perm = await requestBrowserNotificationPermission();
    setBrowserNotificationPermission(perm);
    if (perm === 'granted') {
      playOrderAlertChime('new_order');
    }
  }, []);

  const handleTestOrderAlert = useCallback(() => {
    unlockNotificationAudio();
    const testNotif: AdminOrderNotification = {
      id: `test_${Date.now()}`,
      orderId: 'test-preview',
      type: 'new_order',
      trackingCode: 'TEST-ALERT',
      customerName: 'টেস্ট নোটিফিকেশন',
      customerPhone: 'নতুন অর্ডার অ্যালার্ট সক্রিয়',
      totalAmount: 450,
      itemSummary: 'গ্রাহক অর্ডার করা মাত্রই ঠিক এইভাবে রিংটোন ও নোটিফিকেশন পাবেন।',
      paymentLabel: 'লাইভ টেস্ট',
      createdAtMs: Date.now(),
      read: true,
    };
    triggerAdminNotification(testNotif, false);
  }, [triggerAdminNotification]);

  const handleMarkAllNotificationsRead = useCallback(() => {
    setAdminNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  // Customer-only navigation by default; admin & delivery tabs appear automatically only for authorized staff
  const navItems = useMemo<Array<{ id: ActiveView; label: string }>>(() => {
    const items = [...CUSTOMER_NAV_ITEMS];
    if (isAdmin) {
      items.push({ id: 'admin', label: 'অ্যাডমিন' });
    }
    if (isAdmin || isDeliveryPartner) {
      items.push({ id: 'delivery', label: 'ডেলিভারি' });
    }
    return items;
  }, [isAdmin, isDeliveryPartner]);

  // Order Tracking strictly shows orders belonging to the signed-in customer's own email account
  const customerOrders = useMemo(
    () => (user ? orders.filter((o) => o.customerId === user.uid) : []),
    [orders, user]
  );

  // Filter out any legacy vegetable products so only Spices & Dry Fruits appear
  const validFirestoreProducts = useMemo<Product[]>(
    () => firestoreProducts.filter((p) => VALID_CATEGORY_SET.has(p.category)),
    [firestoreProducts]
  );

  // Use live Firestore Spices & Dry Fruits once seeded; fall back to curated catalog otherwise
  const products = useMemo<Product[]>(() => {
    if (validFirestoreProducts.length === 0) return INITIAL_VEGETABLES;
    return validFirestoreProducts;
  }, [validFirestoreProducts]);

  // Filter out legacy vegetable hero slides so only Spices & Dry Fruits slides appear
  const validFirestoreSlides = useMemo<HeroSlide[]>(
    () =>
      firestoreSlides.filter(
        (s) =>
          !LEGACY_VEGETABLE_SLIDE_IDS.has(s.id) &&
          (s.targetCategory === 'all' || VALID_CATEGORY_SET.has(s.targetCategory))
      ),
    [firestoreSlides]
  );

  // Use live Firestore hero slides once seeded; fall back to default Spices & Dry Fruits slides before seeding
  const heroSlides = useMemo<HeroSlide[]>(() => {
    if (validFirestoreSlides.length > 0) {
      return validFirestoreSlides.slice().sort((a, b) => a.order - b.order);
    }
    return hasLoadedNonEmptySlides ? [] : INITIAL_HERO_SLIDES;
  }, [validFirestoreSlides, hasLoadedNonEmptySlides]);

  // 1. Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setIsAdminDoc(false);
        setUserProfile(null);
        setOrders([]);
        setDeliveryPartners([]);
        return;
      }

      // Check optional /admins/{uid} document
      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdminDoc(adminSnap.exists());
      } catch {
        setIsAdminDoc(false);
      }

      // Load saved customer profile (/users/{uid})
      try {
        const profileSnap = await getDoc(doc(db, 'users', nextUser.uid));
        if (profileSnap.exists()) {
          setUserProfile(profileSnap.data() as UserProfile);
        } else {
          setUserProfile(null);
        }
      } catch {
        setUserProfile(null);
      }
    });
    return () => unsub();
  }, []);

  // 2. Public vegetable catalog listener (/products)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        const list: Product[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<Product, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => a.nameBn.localeCompare(b.nameBn, 'bn'));
        setFirestoreProducts(list);
        setProductsLoaded(true);
      },
      (error) => {
        setProductsLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    );
    return () => unsub();
  }, []);

  // 2b. Public hero slides listener (/hero_slides)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'hero_slides'),
      (snapshot) => {
        const list: HeroSlide[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<HeroSlide, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => a.order - b.order);
        const validCount = list.filter(
          (s) =>
            !LEGACY_VEGETABLE_SLIDE_IDS.has(s.id) &&
            (s.targetCategory === 'all' || VALID_CATEGORY_SET.has(s.targetCategory))
        ).length;
        if (validCount > 0) {
          setHasLoadedNonEmptySlides(true);
        }
        setFirestoreSlides(list);
        setSlidesLoaded(true);
      },
      (error) => {
        setSlidesLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'hero_slides');
      }
    );
    return () => unsub();
  }, []);

  // Auto-seed initial Spices & Dry Fruits hero slides and clean up legacy vegetable slides
  const seedInitialHeroSlides = useCallback(async () => {
    if (!isAdmin) return;
    const legacySlides = firestoreSlides.filter(
      (s) =>
        LEGACY_VEGETABLE_SLIDE_IDS.has(s.id) ||
        (s.targetCategory !== 'all' && !VALID_CATEGORY_SET.has(s.targetCategory))
    );
    const existingValidIds = new Set(validFirestoreSlides.map((s) => s.id));
    const missingSlides = INITIAL_HERO_SLIDES.filter((s) => !existingValidIds.has(s.id));

    try {
      if (legacySlides.length > 0) {
        await Promise.all(
          legacySlides.map((legacy) => deleteDoc(doc(db, 'hero_slides', legacy.id)))
        );
      }
      if (missingSlides.length > 0) {
        await Promise.all(
          missingSlides.map((slide) => {
            const { id, ...rest } = slide;
            return setDoc(doc(db, 'hero_slides', id), {
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          })
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'hero_slides');
    }
  }, [isAdmin, firestoreSlides, validFirestoreSlides]);

  useEffect(() => {
    if (!authReady || !isAdmin || !slidesLoaded) return;
    const hasLegacySlides = firestoreSlides.some(
      (s) =>
        LEGACY_VEGETABLE_SLIDE_IDS.has(s.id) ||
        (s.targetCategory !== 'all' && !VALID_CATEGORY_SET.has(s.targetCategory))
    );
    if ((validFirestoreSlides.length === 0 || hasLegacySlides) && !seededSlidesRef.current) {
      seededSlidesRef.current = true;
      void seedInitialHeroSlides();
    }
  }, [
    authReady,
    isAdmin,
    slidesLoaded,
    firestoreSlides,
    validFirestoreSlides.length,
    seedInitialHeroSlides,
  ]);

  // Auto-seed initial Spices & Dry Fruits catalog and remove legacy vegetable products
  const seedInitialCatalog = useCallback(async () => {
    if (!isAdmin) return;
    const legacyProducts = firestoreProducts.filter((p) => !VALID_CATEGORY_SET.has(p.category));
    const existingValidIds = new Set(validFirestoreProducts.map((p) => p.id));
    const missingItems = INITIAL_VEGETABLES.filter((item) => !existingValidIds.has(item.id));

    try {
      if (legacyProducts.length > 0) {
        await Promise.all(
          legacyProducts.map((legacy) => deleteDoc(doc(db, 'products', legacy.id)))
        );
      }
      if (missingItems.length > 0) {
        await Promise.all(
          missingItems.map((item) => {
            const { id, ...rest } = item;
            return setDoc(doc(db, 'products', id), {
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          })
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }, [isAdmin, firestoreProducts, validFirestoreProducts]);

  useEffect(() => {
    if (!authReady || !isAdmin || !productsLoaded) return;

    const hasLegacyProducts = firestoreProducts.some((p) => !VALID_CATEGORY_SET.has(p.category));
    if ((validFirestoreProducts.length === 0 || hasLegacyProducts) && !seededRef.current) {
      seededRef.current = true;
      syncedMasalaRef.current = true;
      void seedInitialCatalog();
    }
  }, [
    authReady,
    isAdmin,
    productsLoaded,
    firestoreProducts,
    validFirestoreProducts.length,
    seedInitialCatalog,
  ]);

  // 3. Orders real-time listener (strictly respects security rules + instant admin order alerts)
  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      setLoadingOrders(false);
      initialAdminOrdersLoadedRef.current = false;
      notifiedNewOrderIdsRef.current.clear();
      notifiedCancelOrderIdsRef.current.clear();
      setAdminNotifications([]);
      setActiveLiveAlert(null);
      return;
    }

    setLoadingOrders(true);

    if (isBootstrappedAdmin) {
      initialAdminOrdersLoadedRef.current = false;
      notifiedNewOrderIdsRef.current.clear();
      notifiedCancelOrderIdsRef.current.clear();

      const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const list = snapshot.docs.map((d) => ({
            ...(d.data() as Omit<Order, 'id'>),
            id: d.id,
          }));
          setOrders(list);
          setLoadingOrders(false);

          // On initial sync, record existing order IDs so past orders don't re-alert
          if (!initialAdminOrdersLoadedRef.current) {
            list.forEach((order) => {
              notifiedNewOrderIdsRef.current.add(order.id);
              if (order.status === 'cancelled' && order.cancelledBy === 'customer') {
                notifiedCancelOrderIdsRef.current.add(order.id);
              }
            });
            initialAdminOrdersLoadedRef.current = true;
            return;
          }

          // Real-time delta detection for incoming new orders & customer self-cancellations
          snapshot.docChanges().forEach((change) => {
            const order: Order = {
              ...(change.doc.data() as Omit<Order, 'id'>),
              id: change.doc.id,
            };

            const itemSummary = order.items
              .slice(0, 3)
              .map((it) => `${it.nameBn} × ${it.quantity}`)
              .join(', ')
              .concat(order.items.length > 3 ? ` ও আরও ${order.items.length - 3}টি` : '');

            if (change.type === 'added' && !notifiedNewOrderIdsRef.current.has(order.id)) {
              notifiedNewOrderIdsRef.current.add(order.id);
              triggerAdminNotification({
                id: `new_${order.id}`,
                orderId: order.id,
                type: 'new_order',
                trackingCode: order.trackingCode,
                customerName: order.customerName,
                customerPhone: order.customerPhone,
                totalAmount: order.totalAmount,
                itemSummary,
                paymentLabel: PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod,
                createdAtMs: Date.now(),
                read: false,
              });
            } else if (
              change.type === 'modified' &&
              order.status === 'cancelled' &&
              order.cancelledBy === 'customer' &&
              !notifiedCancelOrderIdsRef.current.has(order.id)
            ) {
              notifiedCancelOrderIdsRef.current.add(order.id);
              triggerAdminNotification({
                id: `cancel_${order.id}`,
                orderId: order.id,
                type: 'customer_cancelled',
                trackingCode: order.trackingCode,
                customerName: order.customerName,
                customerPhone: order.customerPhone,
                totalAmount: order.totalAmount,
                itemSummary,
                paymentLabel: PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod,
                cancelReason: order.cancelReason,
                createdAtMs: Date.now(),
                read: false,
              });
            }
          });
        },
        (error) => {
          setLoadingOrders(false);
          handleFirestoreError(error, OperationType.LIST, 'orders');
        }
      );
      return () => unsub();
    }

    // Non-bootstrapped users: query own customer orders + assigned delivery orders
    const customerMap = new Map<string, Order>();
    const partnerMap = new Map<string, Order>();

    const syncMerged = () => {
      const combined = new Map<string, Order>([...customerMap, ...partnerMap]);
      const sorted = Array.from(combined.values()).sort((a, b) => {
        const tA = a.createdAt ? a.createdAt.toMillis() : Date.now();
        const tB = b.createdAt ? b.createdAt.toMillis() : Date.now();
        return tB - tA;
      });
      setOrders(sorted);
      setLoadingOrders(false);
    };

    const unsubCustomer = onSnapshot(
      query(collection(db, 'orders'), where('customerId', '==', user.uid)),
      (snapshot) => {
        customerMap.clear();
        snapshot.docs.forEach((d) => {
          customerMap.set(d.id, { ...(d.data() as Omit<Order, 'id'>), id: d.id });
        });
        syncMerged();
      },
      (error) => {
        setLoadingOrders(false);
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const unsubPartner = onSnapshot(
      query(collection(db, 'orders'), where('deliveryPartnerId', '==', user.uid)),
      (snapshot) => {
        partnerMap.clear();
        snapshot.docs.forEach((d) => {
          partnerMap.set(d.id, { ...(d.data() as Omit<Order, 'id'>), id: d.id });
        });
        syncMerged();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    return () => {
      unsubCustomer();
      unsubPartner();
    };
  }, [authReady, user, isBootstrappedAdmin, triggerAdminNotification]);

  // 4. Delivery partners roster listener (bootstrapped admin or matching partner)
  useEffect(() => {
    if (!authReady || !user) {
      setDeliveryPartners([]);
      return;
    }

    const q = isBootstrappedAdmin
      ? collection(db, 'delivery_partners')
      : query(collection(db, 'delivery_partners'), where('uid', '==', user.uid));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<DeliveryPartner, 'id'>),
          id: d.id,
        }));
        setDeliveryPartners(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'delivery_partners');
      }
    );

    return () => unsub();
  }, [authReady, user, isBootstrappedAdmin]);

  // 5. Admin-only profit setup listener (/store_settings/profit_config)
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setProfitConfig(DEFAULT_PROFIT_CONFIG);
      setProfitConfigExists(false);
      return;
    }

    const unsub = onSnapshot(
      doc(db, 'store_settings', 'profit_config'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as ProfitConfig;
          setProfitConfig({
            mode: data.mode === 'cost_deduction' ? 'cost_deduction' : 'margin_percent',
            profitMarginPercent:
              typeof data.profitMarginPercent === 'number' ? data.profitMarginPercent : 20,
            perOrderExpense: typeof data.perOrderExpense === 'number' ? data.perOrderExpense : 0,
            fixedOperatingExpense:
              typeof data.fixedOperatingExpense === 'number' ? data.fixedOperatingExpense : 0,
            purchaseCostAmount:
              typeof data.purchaseCostAmount === 'number' ? data.purchaseCostAmount : 0,
          });
          setProfitConfigExists(true);
        } else {
          setProfitConfig(DEFAULT_PROFIT_CONFIG);
          setProfitConfigExists(false);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'store_settings/profit_config');
      }
    );

    return () => unsub();
  }, [authReady, user, isAdmin]);

  // 6. Public-readable merchant UPI payment receiving configuration (/public_payment_config/merchant_upi)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'public_payment_config', 'merchant_upi'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as PaymentConfig;
          setPaymentConfig({
            upiId: typeof data.upiId === 'string' ? data.upiId : '',
            payeeName:
              typeof data.payeeName === 'string' && data.payeeName.trim()
                ? data.payeeName
                : DEFAULT_PAYMENT_CONFIG.payeeName,
            upiPhone: typeof data.upiPhone === 'string' ? data.upiPhone : '',
            qrImageUrl: typeof data.qrImageUrl === 'string' ? data.qrImageUrl : '',
            paymentNote:
              typeof data.paymentNote === 'string'
                ? data.paymentNote
                : DEFAULT_PAYMENT_CONFIG.paymentNote,
            enableUpi: typeof data.enableUpi === 'boolean' ? data.enableUpi : true,
            enableCod: typeof data.enableCod === 'boolean' ? data.enableCod : true,
          });
          setPaymentConfigExists(true);
        } else {
          setPaymentConfig(DEFAULT_PAYMENT_CONFIG);
          setPaymentConfigExists(false);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'public_payment_config/merchant_upi');
      }
    );

    return () => unsub();
  }, []);

  // 7. Customer login session registration & real-time active presence heartbeat (/users/{uid})
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !user.email) {
      if (!user) {
        recordedLoginSessionUidRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const userRef = doc(db, 'users', user.uid);
    const safeName = (user.displayName?.trim() || 'ক্রেতা').slice(0, VALIDATION.MAX_NAME_LEN);
    const safeEmail = user.email.trim().slice(0, 120);

    const syncLoginAndPresence = async () => {
      try {
        const snap = await getDoc(userRef);
        if (cancelled) return;
        if (!snap.exists()) {
          await setDoc(userRef, {
            displayName: safeName,
            email: safeEmail,
            phone: '',
            defaultAddress: '',
            defaultPincode: '',
            isOnline: true,
            loginCount: 1,
            lastLoginAt: serverTimestamp(),
            lastActiveAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          recordedLoginSessionUidRef.current = user.uid;
        } else {
          const data = snap.data() as UserProfile;
          const isNewSession = recordedLoginSessionUidRef.current !== user.uid;
          const prevCount =
            typeof data.loginCount === 'number' && data.loginCount >= 1
              ? Math.floor(data.loginCount)
              : 0;
          const patch: Record<string, unknown> = {
            displayName: (data.displayName?.trim() || safeName).slice(0, VALIDATION.MAX_NAME_LEN),
            isOnline: true,
            lastActiveAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (isNewSession) {
            patch.loginCount = prevCount + 1;
            patch.lastLoginAt = serverTimestamp();
          }
          await updateDoc(userRef, patch);
          recordedLoginSessionUidRef.current = user.uid;
        }
      } catch (err) {
        console.warn('Could not sync customer login/presence:', err);
      }
    };

    void syncLoginAndPresence();

    const sendHeartbeat = () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      void updateDoc(userRef, {
        isOnline: true,
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    };

    const handleVisibilityChange = () => {
      if (cancelled) return;
      if (document.visibilityState === 'visible') {
        void updateDoc(userRef, {
          isOnline: true,
          lastActiveAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } else {
        void updateDoc(userRef, {
          isOnline: false,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
    };

    const heartbeatInterval = window.setInterval(sendHeartbeat, 60000);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(heartbeatInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authReady, user]);

  // 8. Admin-only real-time logged-in customers & active presence listener (/users)
  useEffect(() => {
    if (!authReady || !user || !isBootstrappedAdmin) {
      setCustomers([]);
      return;
    }

    const unsub = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list: CustomerRecord[] = snapshot.docs
          .map((d) => ({
            ...(d.data() as UserProfile),
            id: d.id,
          }))
          .filter((c) => c.email !== BOOTSTRAPPED_ADMIN_EMAIL);
        setCustomers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    );

    return () => unsub();
  }, [authReady, user, isBootstrappedAdmin]);

  // Auth actions (any customer can sign in or switch with their own Google/Gmail ID)
  const handleSignIn = async () => {
    setAuthError('');
    setAccountMenuOpen(false);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError('ব্রাউজারে পপ-আপ ব্লক করা আছে। পপ-আপ অনুমতি দিয়ে আবার নিজের মেইল আইডি দিয়ে লগইন করুন।');
      } else {
        setAuthError('মেইল লগইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
      console.error('Google sign-in error:', err);
    }
  };

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    if (user?.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          isOnline: false,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking offline status update
      }
    }
    recordedLoginSessionUidRef.current = null;
    await signOut(auth);
    if (activeView === 'admin' || activeView === 'delivery') {
      setActiveView('home');
    }
  };

  // Cart handlers
  const handleAddToCart = (product: Product) => {
    if (!product.isAvailable || product.stock <= 0) return;
    const maxOrderQty = Math.min(100, product.stock);
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= maxOrderQty) return prev;
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(i.quantity + 1, maxOrderQty), maxStock: product.stock }
            : i
        );
      }
      if (prev.length >= VALIDATION.MAX_CART_ITEMS) return prev;
      return [
        ...prev,
        {
          productId: product.id,
          nameBn: product.nameBn,
          unit: product.unit,
          price: product.price,
          quantity: 1,
          imageUrl: product.imageUrl,
          illustrationKey: product.illustrationKey,
          maxStock: product.stock,
        },
      ];
    });
    setCartNotice(`"${product.nameBn}" ঝুড়িতে যোগ হয়েছে`);
    window.setTimeout(() => setCartNotice(''), 2000);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(nextQty, Math.min(100, item.maxStock)) };
        })
        .filter((i): i is CartItem => i !== null)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  // Re-order all available items from a previously completed order using live catalog stock & prices
  const handleReorderOrder = useCallback(
    (order: Order): { addedCount: number; skippedNames: string[] } => {
      const skippedNames: string[] = [];
      const itemsToAdd: Array<{ product: Product; quantity: number }> = [];

      for (const item of order.items) {
        const liveProduct =
          products.find((p) => p.id === item.productId) ||
          products.find((p) => p.nameBn.trim() === item.nameBn.trim());

        if (!liveProduct || !liveProduct.isAvailable || liveProduct.stock <= 0) {
          skippedNames.push(item.nameBn);
          continue;
        }

        const safeQty = Math.max(1, Math.min(100, item.quantity, liveProduct.stock));
        itemsToAdd.push({ product: liveProduct, quantity: safeQty });
      }

      if (itemsToAdd.length === 0) {
        setCartNotice('এই অর্ডারের পণ্যগুলো বর্তমানে স্টকে নেই।');
        window.setTimeout(() => setCartNotice(''), 3000);
        return { addedCount: 0, skippedNames };
      }

      setCart((prev) => {
        const next = [...prev];
        for (const { product, quantity } of itemsToAdd) {
          const existingIdx = next.findIndex((c) => c.productId === product.id);
          if (existingIdx >= 0) {
            const current = next[existingIdx];
            next[existingIdx] = {
              ...current,
              price: product.price,
              maxStock: product.stock,
              quantity: Math.min(100, current.quantity + quantity, product.stock),
            };
          } else if (next.length < VALIDATION.MAX_CART_ITEMS) {
            next.push({
              productId: product.id,
              nameBn: product.nameBn,
              unit: product.unit,
              price: product.price,
              quantity,
              imageUrl: product.imageUrl,
              illustrationKey: product.illustrationKey,
              maxStock: product.stock,
            });
          }
        }
        return next;
      });

      setCartNotice(
        skippedNames.length > 0
          ? `${itemsToAdd.length}টি পণ্য ঝুড়িতে যোগ হয়েছে (${skippedNames.length}টি বর্তমানে স্টকে নেই)`
          : `${order.trackingCode}-এর ${itemsToAdd.length}টি পণ্য পুনরায় অর্ডারের জন্য ঝুড়িতে যোগ হয়েছে`
      );
      window.setTimeout(() => setCartNotice(''), 3200);
      setCartOpen(true);

      return { addedCount: itemsToAdd.length, skippedNames };
    },
    [products]
  );

  // Place Order handler (creates strictly validated Firestore document)
  const handlePlaceOrder = async (payload: {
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
  }): Promise<string> => {
    if (!user) throw new Error('অনুগ্রহ করে প্রথমে লগইন করুন।');
    if (cart.length === 0) throw new Error('আপনার ঝুড়ি খালি আছে।');

    const toAsciiDigits = (value: string) =>
      value.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

    const cleanName = payload.customerName.trim().slice(0, VALIDATION.MAX_NAME_LEN);
    const cleanPhone = toAsciiDigits(payload.customerPhone)
      .replace(/\s+/g, ' ')
      .replace(/[^0-9+\- ]/g, '')
      .trim()
      .slice(0, 15);
    const cleanAddress = payload.deliveryAddress.trim().slice(0, VALIDATION.MAX_ADDRESS_LEN);
    const cleanLandmark = payload.landmark.trim().slice(0, VALIDATION.MAX_LANDMARK_LEN);
    const cleanPincode = toAsciiDigits(payload.pincode).replace(/\D/g, '').slice(0, 6);

    if (cleanName.length < 2) {
      throw new Error('সঠিক নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
    }
    if (!/^[0-9+\- ]{10,15}$/.test(cleanPhone)) {
      throw new Error('সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন।');
    }
    if (cleanAddress.length < 5) {
      throw new Error('সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন (কমপক্ষে ৫ অক্ষর)।');
    }
    if (!/^[0-9]{6}$/.test(cleanPincode)) {
      throw new Error('সঠিক ৬ সংখ্যার পিনকোড দিন।');
    }

    const orderItems = cart.slice(0, VALIDATION.MAX_CART_ITEMS).map((item) => {
      const trimmedImg = (item.imageUrl || '').trim();
      const safeOrderImg =
        trimmedImg.length <= VALIDATION.MAX_ORDER_ITEM_IMAGE_URL_LEN &&
        /^(\/src\/assets\/|https:\/\/)[^\r\n]*$/.test(trimmedImg)
          ? trimmedImg
          : '';
      const safeProductId = item.productId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'item';
      const safePrice = Math.min(
        10000,
        Math.max(1, Math.round((Number(item.price) || 1) * 100) / 100)
      );
      const safeQty = Math.min(100, Math.max(1, Math.round(Number(item.quantity) || 1)));
      return {
        productId: safeProductId,
        nameBn: (item.nameBn || 'পণ্য').trim().slice(0, 80) || 'পণ্য',
        unit: (item.unit || '১ প্যাক').trim().slice(0, 30) || '১ প্যাক',
        price: safePrice,
        quantity: safeQty,
        imageUrl: safeOrderImg,
        illustrationKey: (item.illustrationKey || 'ground_masala').trim().slice(0, 40),
      };
    });

    const subtotal =
      Math.round(orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) /
      100;
    if (subtotal > 200000) {
      throw new Error('একটি অর্ডারের সর্বোচ্চ সীমা ₹২,০০,০০০। অনুগ্রহ করে পরিমাণ কমিয়ে চেষ্টা করুন।');
    }
    const deliveryFee =
      subtotal >= VALIDATION.FREE_DELIVERY_THRESHOLD ? 0 : VALIDATION.STANDARD_DELIVERY_FEE;
    const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;

    const orderId = `ord_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingCode = `KB-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const cleanDeliverySlot = payload.deliverySlot
      .trim()
      .slice(0, VALIDATION.MAX_DELIVERY_SLOT_LEN);

    const rawUpiRef = payload.upiReference.trim().slice(0, VALIDATION.MAX_UPI_REF_LEN);
    const cleanUpiReference =
      payload.paymentMethod === 'cod'
        ? ''
        : rawUpiRef.length >= 6
          ? rawUpiRef
          : `${payload.paymentMethod.toUpperCase()}-DIRECT-PAID`;

    const orderDoc: Record<string, unknown> = {
      trackingCode,
      customerId: user.uid,
      customerName: cleanName,
      customerPhone: cleanPhone,
      deliveryAddress: cleanAddress,
      landmark: cleanLandmark,
      pincode: cleanPincode,
      items: orderItems,
      subtotal,
      deliveryFee,
      totalAmount,
      paymentMethod: payload.paymentMethod,
      paymentStatus:
        payload.paymentMethod === 'cod'
          ? ('pending_cod' as const)
          : ('verification_pending' as const),
      upiReference: cleanUpiReference,
      status: 'placed' as const,
      deliveryPartnerId: '',
      deliveryPartnerName: '',
      deliveryNote: 'আপনার অর্ডার সফলভাবে গৃহীত হয়েছে',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (cleanDeliverySlot) {
      orderDoc.deliverySlot = cleanDeliverySlot;
    }

    if (hasValidCoords(payload.deliveryLat, payload.deliveryLng)) {
      orderDoc.deliveryLat = payload.deliveryLat;
      orderDoc.deliveryLng = payload.deliveryLng;
    }

    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
    } catch (error) {
      console.error(
        'Order create shape diagnostics (PII-free):',
        JSON.stringify({
          keys: Object.keys(orderDoc),
          itemCount: orderItems.length,
          firstItemKeys: orderItems[0] ? Object.keys(orderItems[0]) : [],
          firstItemImgLen: orderItems[0]?.imageUrl.length ?? 0,
          subtotal,
          deliveryFee,
          totalAmount,
          paymentMethod: payload.paymentMethod,
          paymentStatus: orderDoc.paymentStatus,
          upiRefLen: cleanUpiReference.length,
          phoneLen: cleanPhone.length,
          pincodeLen: cleanPincode.length,
          slotLen: cleanDeliverySlot.length,
          hasCoords: hasValidCoords(payload.deliveryLat, payload.deliveryLng),
        })
      );
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }

    // Save or update user delivery profile cleanly
    try {
      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        await updateDoc(userRef, {
          displayName: cleanName.slice(0, 80),
          phone: cleanPhone.slice(0, 15),
          defaultAddress: cleanAddress.slice(0, 240),
          defaultPincode: cleanPincode.slice(0, 6),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          displayName: cleanName.slice(0, 80),
          email: (user.email || 'user@example.com').slice(0, 120),
          phone: cleanPhone.slice(0, 15),
          defaultAddress: cleanAddress.slice(0, 240),
          defaultPincode: cleanPincode.slice(0, 6),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setUserProfile({
        displayName: cleanName,
        email: user.email || '',
        phone: cleanPhone,
        defaultAddress: cleanAddress,
        defaultPincode: cleanPincode,
      });
    } catch (err) {
      console.warn('Could not save user profile defaults:', err);
    }

    // If admin placed a test order against live Firestore products, deduct stock automatically
    if (isAdmin && firestoreProducts.length > 0) {
      for (const item of orderItems) {
        const prod = firestoreProducts.find((p) => p.id === item.productId);
        if (prod) {
          const nextStock = Math.max(0, prod.stock - item.quantity);
          try {
            await updateDoc(doc(db, 'products', prod.id), {
              stock: nextStock,
              isAvailable: nextStock > 0 ? prod.isAvailable : false,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking stock adjustment
          }
        }
      }
    }

    setCart([]);
    setCartOpen(false);
    setHighlightedOrderId(orderId);
    setActiveView('tracking');
    return trackingCode;
  };

  // Customer cancels freshly placed order with mandatory reason
  const handleCancelOrder = async (order: Order, reason: string) => {
    const cleanReason = reason.trim().slice(0, VALIDATION.MAX_CANCEL_REASON_LEN);
    if (cleanReason.length < 2) {
      throw new Error('অর্ডার বাতিলের কারণ লিখুন।');
    }
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        cancelReason: cleanReason,
        cancelledBy: 'customer',
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Customer submits one-time rating & optional review after delivery
  const handleRateOrder = async (order: Order, rating: number, review: string) => {
    const cleanRating = Math.max(1, Math.min(5, Math.round(rating)));
    const cleanReview = review.trim().slice(0, VALIDATION.MAX_REVIEW_LEN);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        customerRating: cleanRating,
        customerReview: cleanReview,
        ratedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Admin: update any editable product details (name, description, origin, category, unit, price, stock, availability, or photo)
  const handleUpdateProduct = async (
    productId: string,
    updates: Partial<
      Pick<
        Product,
        | 'nameBn'
        | 'nameEn'
        | 'category'
        | 'unit'
        | 'price'
        | 'mrp'
        | 'stock'
        | 'isAvailable'
        | 'origin'
        | 'description'
        | 'imageUrl'
        | 'illustrationKey'
      >
    >
  ) => {
    const cleanUpdates: Partial<Product> = {};
    if (updates.nameBn !== undefined) cleanUpdates.nameBn = updates.nameBn.trim().slice(0, 80);
    if (updates.nameEn !== undefined) cleanUpdates.nameEn = updates.nameEn.trim().slice(0, 80);
    if (updates.category !== undefined) cleanUpdates.category = updates.category;
    if (updates.unit !== undefined) cleanUpdates.unit = updates.unit.trim().slice(0, 30);
    if (updates.origin !== undefined) cleanUpdates.origin = updates.origin.trim().slice(0, 60);
    if (updates.description !== undefined)
      cleanUpdates.description = updates.description.trim().slice(0, 200);
    if (updates.price !== undefined)
      cleanUpdates.price = Math.max(1, Math.min(10000, Math.round(updates.price)));
    if (updates.mrp !== undefined)
      cleanUpdates.mrp = Math.max(1, Math.min(10000, Math.round(updates.mrp)));
    if (updates.stock !== undefined)
      cleanUpdates.stock = Math.max(0, Math.min(10000, Math.floor(updates.stock)));
    if (updates.isAvailable !== undefined) cleanUpdates.isAvailable = updates.isAvailable;
    if (updates.imageUrl !== undefined) cleanUpdates.imageUrl = updates.imageUrl.slice(0, 150000);
    if (updates.illustrationKey !== undefined)
      cleanUpdates.illustrationKey = updates.illustrationKey.slice(0, 40);

    const existsInFirestore = firestoreProducts.some((p) => p.id === productId);
    try {
      if (existsInFirestore) {
        await updateDoc(doc(db, 'products', productId), {
          ...cleanUpdates,
          updatedAt: serverTimestamp(),
        });
      } else {
        const base = INITIAL_VEGETABLES.find((p) => p.id === productId);
        if (!base) return;
        const { id: _id, ...rest } = base;
        await setDoc(doc(db, 'products', productId), {
          ...rest,
          ...cleanUpdates,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
    }
  };

  // Admin: create new spice or dry fruit product
  const handleCreateProduct = async (
    product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const newId = `prod_${Date.now()}`;
    try {
      await setDoc(doc(db, 'products', newId), {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `products/${newId}`);
    }
  };

  // Admin: delete vegetable
  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
    }
  };

  // Admin: update hero slide template (sanitized strictly to firestore.rules bounds)
  const handleUpdateHeroSlide = async (
    slideId: string,
    updates: Partial<Omit<HeroSlide, 'id' | 'createdAt' | 'updatedAt'>>
  ) => {
    const cleanUpdates: Partial<Omit<HeroSlide, 'id' | 'createdAt' | 'updatedAt'>> = {};
    if (updates.order !== undefined)
      cleanUpdates.order = Math.max(1, Math.min(50, Math.floor(updates.order)));
    if (updates.tabLabel !== undefined) cleanUpdates.tabLabel = updates.tabLabel.trim().slice(0, 40);
    if (updates.kicker !== undefined) cleanUpdates.kicker = updates.kicker.trim().slice(0, 100);
    if (updates.headline !== undefined) cleanUpdates.headline = updates.headline.trim().slice(0, 120);
    if (updates.description !== undefined)
      cleanUpdates.description = updates.description.trim().slice(0, 240);
    if (updates.highlights !== undefined) {
      cleanUpdates.highlights = updates.highlights
        .map((h) => h.trim().slice(0, 80))
        .filter((h) => h.length > 0)
        .slice(0, 5);
    }
    if (updates.ctaLabel !== undefined) cleanUpdates.ctaLabel = updates.ctaLabel.trim().slice(0, 40);
    if (updates.targetCategory !== undefined) cleanUpdates.targetCategory = updates.targetCategory;
    if (updates.imageUrl !== undefined) cleanUpdates.imageUrl = updates.imageUrl.slice(0, 150000);
    if (updates.imageAlt !== undefined) cleanUpdates.imageAlt = updates.imageAlt.trim().slice(0, 160);
    if (updates.fallbackKey !== undefined)
      cleanUpdates.fallbackKey = updates.fallbackKey.trim().slice(0, 40);
    if (updates.isActive !== undefined) cleanUpdates.isActive = updates.isActive;

    const existsInFirestore = firestoreSlides.some((s) => s.id === slideId);
    try {
      if (existsInFirestore) {
        await updateDoc(doc(db, 'hero_slides', slideId), {
          ...cleanUpdates,
          updatedAt: serverTimestamp(),
        });
      } else {
        const base = INITIAL_HERO_SLIDES.find((s) => s.id === slideId);
        if (!base) return;
        const { id: _id, ...rest } = base;
        await setDoc(doc(db, 'hero_slides', slideId), {
          ...rest,
          ...cleanUpdates,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `hero_slides/${slideId}`);
    }
  };

  // Admin: create new hero slide template
  const handleCreateHeroSlide = async (
    slide: Omit<HeroSlide, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const slideId = `slide_${Date.now()}`;
    try {
      await setDoc(doc(db, 'hero_slides', slideId), {
        order: Math.max(1, Math.min(50, Math.floor(slide.order))),
        tabLabel: slide.tabLabel.trim().slice(0, 40),
        kicker: (slide.kicker.trim() || 'খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটস').slice(0, 100),
        headline: slide.headline.trim().slice(0, 120),
        description: slide.description.trim().slice(0, 240),
        highlights: slide.highlights
          .map((h) => h.trim().slice(0, 80))
          .filter((h) => h.length > 0)
          .slice(0, 5),
        ctaLabel: slide.ctaLabel.trim().slice(0, 40),
        targetCategory: slide.targetCategory,
        imageUrl: slide.imageUrl.slice(0, 150000),
        imageAlt: (slide.imageAlt.trim() || slide.headline.trim()).slice(0, 160),
        fallbackKey: (slide.fallbackKey || 'ground_masala').slice(0, 40),
        isActive: slide.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `hero_slides/${slideId}`);
    }
  };

  // Admin: delete hero slide template
  const handleDeleteHeroSlide = async (slideId: string) => {
    try {
      await deleteDoc(doc(db, 'hero_slides', slideId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `hero_slides/${slideId}`);
    }
  };

  // Admin: update order status & delivery assignment
  const handleAdminUpdateOrder = async (
    order: Order,
    updates: {
      status?: OrderStatus;
      paymentStatus?: Order['paymentStatus'];
      deliveryPartnerId?: string;
      deliveryPartnerName?: string;
      deliveryNote?: string;
    }
  ) => {
    const cleanPatch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status !== undefined) {
      cleanPatch.status = updates.status;
      if (updates.status === 'cancelled' && order.status !== 'cancelled') {
        cleanPatch.cancelledBy = 'admin';
        cleanPatch.cancelledAt = serverTimestamp();
      }
    }
    if (updates.paymentStatus !== undefined) cleanPatch.paymentStatus = updates.paymentStatus;
    if (updates.deliveryPartnerId !== undefined)
      cleanPatch.deliveryPartnerId = updates.deliveryPartnerId.slice(0, 128);
    if (updates.deliveryPartnerName !== undefined)
      cleanPatch.deliveryPartnerName = updates.deliveryPartnerName.slice(0, 80);
    if (updates.deliveryNote !== undefined)
      cleanPatch.deliveryNote = updates.deliveryNote.slice(0, VALIDATION.MAX_NOTE_LEN);

    try {
      await updateDoc(doc(db, 'orders', order.id), cleanPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Delivery partner (or admin in delivery view) updates delivery progress
  const handleUpdateDeliveryOrder = async (
    order: Order,
    updates: {
      status?: OrderStatus;
      paymentStatus?: Order['paymentStatus'];
      deliveryNote?: string;
    }
  ) => {
    const cleanPatch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status !== undefined) cleanPatch.status = updates.status;
    if (updates.paymentStatus !== undefined) cleanPatch.paymentStatus = updates.paymentStatus;
    if (updates.deliveryNote !== undefined)
      cleanPatch.deliveryNote = updates.deliveryNote.slice(0, VALIDATION.MAX_NOTE_LEN);

    try {
      await updateDoc(doc(db, 'orders', order.id), cleanPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Admin: add / remove delivery partners
  const handleAddDeliveryPartner = async (partner: {
    name: string;
    phone: string;
    area: string;
    uid: string;
  }) => {
    const partnerId = `dp_${Date.now()}`;
    try {
      await setDoc(doc(db, 'delivery_partners', partnerId), {
        name: partner.name,
        phone: partner.phone,
        area: partner.area,
        uid: partner.uid,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `delivery_partners/${partnerId}`);
    }
  };

  const handleDeleteDeliveryPartner = async (partnerId: string) => {
    try {
      await deleteDoc(doc(db, 'delivery_partners', partnerId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `delivery_partners/${partnerId}`);
    }
  };

  // Admin: save profit calculation setup (/store_settings/profit_config)
  const handleSaveProfitConfig = async (
    next: Omit<ProfitConfig, 'createdAt' | 'updatedAt'>
  ) => {
    const cleanPayload = {
      mode: next.mode === 'cost_deduction' ? ('cost_deduction' as const) : ('margin_percent' as const),
      profitMarginPercent: Math.max(0, Math.min(100, Number(next.profitMarginPercent) || 0)),
      perOrderExpense: Math.max(0, Math.min(5000, Math.round(Number(next.perOrderExpense) || 0))),
      fixedOperatingExpense: Math.max(
        0,
        Math.min(5000000, Math.round(Number(next.fixedOperatingExpense) || 0))
      ),
      purchaseCostAmount: Math.max(
        0,
        Math.min(10000000, Math.round(Number(next.purchaseCostAmount) || 0))
      ),
    };

    const configRef = doc(db, 'store_settings', 'profit_config');
    try {
      if (profitConfigExists) {
        await updateDoc(configRef, {
          ...cleanPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        const snap = await getDoc(configRef);
        if (snap.exists()) {
          await updateDoc(configRef, {
            ...cleanPayload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(configRef, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      setProfitConfig(cleanPayload);
      setProfitConfigExists(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'store_settings/profit_config');
    }
  };

  // Admin: save merchant UPI receiving portal setup (/public_payment_config/merchant_upi)
  const handleSavePaymentConfig = async (
    next: Omit<PaymentConfig, 'createdAt' | 'updatedAt'>
  ) => {
    const cleanPayload = {
      upiId: next.upiId.trim().slice(0, VALIDATION.MAX_UPI_ID_LEN),
      payeeName: (next.payeeName.trim() || DEFAULT_PAYMENT_CONFIG.payeeName).slice(
        0,
        VALIDATION.MAX_NAME_LEN
      ),
      upiPhone: next.upiPhone.trim().slice(0, 15),
      qrImageUrl: next.qrImageUrl.slice(0, VALIDATION.MAX_PRODUCT_IMAGE_URL_LEN),
      paymentNote: next.paymentNote.trim().slice(0, VALIDATION.MAX_NOTE_LEN),
      enableUpi: Boolean(next.enableUpi),
      enableCod: Boolean(next.enableCod),
    };

    const configRef = doc(db, 'public_payment_config', 'merchant_upi');
    try {
      if (paymentConfigExists) {
        await updateDoc(configRef, {
          ...cleanPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        const snap = await getDoc(configRef);
        if (snap.exists()) {
          await updateDoc(configRef, {
            ...cleanPayload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(configRef, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      setPaymentConfig(cleanPayload);
      setPaymentConfigExists(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'public_payment_config/merchant_upi');
    }
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const appShell = (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-[#181A18]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAFAF8]/95 backdrop-blur-sm border-b border-[#E3E7E2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveView('home');
              setMobileMenuOpen(false);
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#181A18] whitespace-nowrap shrink-0 cursor-pointer"
          >
            মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট
          </button>

          {/* Zone 2: Clean Customer-First Nav Links */}
          <nav
            aria-label="প্রধান নেভিগেশন"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B524C]"
          >
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#181A18] font-semibold border-[#1B5E3A]'
                      : 'border-transparent hover:text-[#181A18] hover:border-[#D4DBD3]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Admin Live Notification Bell + Customer Email Account + Cart + Mobile Menu Button */}
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <AdminNotificationBell
                notifications={adminNotifications}
                unreadCount={unreadNotificationCount}
                soundEnabled={soundEnabled}
                browserPermission={browserNotificationPermission}
                onToggleSound={handleToggleNotificationSound}
                onRequestBrowserPermission={handleRequestBrowserNotifications}
                onTestAlert={handleTestOrderAlert}
                onOpenNotification={handleOpenAdminNotification}
                onMarkAllRead={handleMarkAllNotificationsRead}
              />
            )}

            {user ? (
              <div className="relative hidden sm:block" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-[#181A18] bg-white border border-[#D4DBD3] hover:bg-[#F2F4F1] rounded-lg transition-colors whitespace-nowrap max-w-[190px] cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#1B5E3A] shrink-0" />
                  <span className="truncate">
                    {user.displayName?.split(' ')[0] || 'অ্যাকাউন্ট'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#6B736C] shrink-0" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E3E7E2] rounded-xl shadow-lg p-3 space-y-2.5 z-50">
                    <div className="pb-2.5 border-b border-[#EEF1ED]">
                      <p className="text-xs font-semibold text-[#181A18] truncate">
                        {user.displayName || 'ক্রেতা অ্যাকাউন্ট'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('tracking');
                        setAccountMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#2E3630] hover:bg-[#F2F4F1] rounded-lg transition-colors cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5 text-[#1B5E3A]" />
                      <span>আমার অর্ডার ট্র্যাক</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignIn()}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#2E3630] hover:bg-[#F2F4F1] rounded-lg transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#5B635C]" />
                      <span>অন্য মেইল আইডি দিয়ে খুলুন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>লগআউট</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#1B5E3A] bg-white border border-[#1B5E3A] hover:bg-[#EEF6F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>মেইল লগইন</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>ঝুড়ি</span>
              {totalCartItems > 0 && (
                <span className="font-mono-num">({totalCartItems})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="মেনু খুলুন"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-[#D4DBD3] bg-white text-[#181A18] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Auth Error Notice */}
        {authError && (
          <div className="bg-[#FEF2F2] border-t border-[#FECACA] px-4 py-2 text-xs text-[#B91C1C] flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError('')}
              aria-label="বার্তা বন্ধ করুন"
              className="font-semibold underline cursor-pointer shrink-0"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3E7E2] bg-white px-4 py-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              {navItems.map((item) => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#1B5E3A] text-white'
                        : 'bg-[#F2F4F1] text-[#2E3630]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="pt-2.5 border-t border-[#EEF1ED] flex flex-wrap items-center justify-between gap-2 text-xs">
              {user ? (
                <>
                  <span className="text-[#4B524C] font-medium truncate max-w-[210px]">
                    {user.displayName || 'লগইনকৃত অ্যাকাউন্ট'}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleSignIn()}
                      className="font-semibold text-[#1B5E3A] underline underline-offset-4 cursor-pointer"
                    >
                      অন্য মেইল
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="font-semibold text-[#B91C1C] underline underline-offset-4 cursor-pointer"
                    >
                      লগআউট
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleSignIn();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1B5E3A] bg-[#EEF6F0] rounded-lg cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>নিজের মেইল আইডি দিয়ে লগইন করুন</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Real-time Admin Order Alert Toast */}
      {isAdmin && (
        <AdminLiveAlertToast
          notification={activeLiveAlert}
          onViewOrder={handleOpenAdminNotification}
          onDismiss={() => setActiveLiveAlert(null)}
        />
      )}

      {/* Subtle transient cart confirmation toast */}
      {cartNotice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 px-4 py-3 text-xs font-semibold text-white bg-[#181A18] rounded-lg shadow-lg"
        >
          {cartNotice}
        </div>
      )}

      {/* Main Content View */}
      <main className="flex-1">
        {activeView === 'home' && (
          <StorefrontView
            products={products}
            heroSlides={heroSlides}
            loadingProducts={false}
            cart={cart}
            user={user}
            initialCategory={storefrontCategory}
            onSignIn={handleSignIn}
            onAddToCart={handleAddToCart}
            onUpdateQty={handleUpdateQty}
            onOpenTracking={() => setActiveView('tracking')}
          />
        )}

        {activeView === 'tracking' && (
          <OrderTrackingView
            user={user}
            orders={customerOrders}
            products={products}
            loadingOrders={loadingOrders}
            highlightedOrderId={highlightedOrderId}
            onSignIn={handleSignIn}
            onSwitchAccount={handleSignIn}
            onSignOut={handleSignOut}
            onCancelOrder={handleCancelOrder}
            onRateOrder={handleRateOrder}
            onAddToCart={handleAddToCart}
            onReorderOrder={handleReorderOrder}
            onGoHome={(category) => {
              if (category) setStorefrontCategory(category);
              setActiveView('home');
            }}
          />
        )}

        {activeView === 'admin' && (
          <AdminPanelView
            user={user}
            isAdmin={isAdmin}
            products={products}
            heroSlides={heroSlides}
            orders={orders}
            customers={customers}
            deliveryPartners={deliveryPartners}
            profitConfig={profitConfig}
            paymentConfig={paymentConfig}
            navRequest={adminNavRequest}
            soundEnabled={soundEnabled}
            browserNotificationPermission={browserNotificationPermission}
            onToggleNotificationSound={handleToggleNotificationSound}
            onRequestBrowserNotifications={handleRequestBrowserNotifications}
            onTestOrderAlert={handleTestOrderAlert}
            onSignIn={handleSignIn}
            onGoHome={() => setActiveView('home')}
            onSeedCatalog={seedInitialCatalog}
            onSeedHeroSlides={seedInitialHeroSlides}
            onUpdateProduct={handleUpdateProduct}
            onCreateProduct={handleCreateProduct}
            onDeleteProduct={handleDeleteProduct}
            onUpdateHeroSlide={handleUpdateHeroSlide}
            onCreateHeroSlide={handleCreateHeroSlide}
            onDeleteHeroSlide={handleDeleteHeroSlide}
            onAdminUpdateOrder={handleAdminUpdateOrder}
            onAddDeliveryPartner={handleAddDeliveryPartner}
            onDeleteDeliveryPartner={handleDeleteDeliveryPartner}
            onSaveProfitConfig={handleSaveProfitConfig}
            onSavePaymentConfig={handleSavePaymentConfig}
          />
        )}

        {activeView === 'delivery' && (
          <DeliveryManagementView
            user={user}
            isAdmin={isAdmin}
            orders={orders}
            loadingOrders={loadingOrders}
            onSignIn={handleSignIn}
            onGoHome={() => setActiveView('home')}
            onUpdateDeliveryOrder={handleUpdateDeliveryOrder}
          />
        )}
      </main>

      {/* Quiet Footer with Customer Account & Discreet Staff Access */}
      <footer className="border-t border-[#E3E7E2] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5B635C]">
          <div className="space-y-1">
            <p className="font-display text-base font-bold text-[#181A18]">মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট</p>
            <p>© {new Date().getFullYear()} মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট · ১০০% ভেজালমুক্ত মসলা, প্রিমিয়াম ড্রাই ফ্রুটস ও দ্রুত হোম ডেলিভারি</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {user ? (
              <>
                <span className="text-[#2E3630]">
                  অ্যাকাউন্ট: <strong className="font-semibold">{user.displayName || 'ক্রেতা'}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="font-semibold text-[#1B5E3A] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  অন্য মেইল
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="font-semibold text-[#181A18] hover:text-[#B91C1C] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  লগআউট
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="font-semibold text-[#1B5E3A] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                নিজের মেইল আইডি দিয়ে লগইন করুন
              </button>
            )}

            <span aria-hidden="true" className="text-[#D4DBD3]">|</span>
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className="text-[#6B736C] hover:text-[#181A18] transition-colors whitespace-nowrap cursor-pointer"
            >
              স্টাফ অ্যাডমিন
            </button>
            <button
              type="button"
              onClick={() => setActiveView('delivery')}
              className="text-[#6B736C] hover:text-[#181A18] transition-colors whitespace-nowrap cursor-pointer"
            >
              ডেলিভারি পোর্টাল
            </button>
          </div>
        </div>
      </footer>

      {/* Cart & Checkout Slide-over Drawer */}
      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        user={user}
        userProfile={userProfile}
        paymentConfig={paymentConfig}
        selectedDeliverySlot={selectedDeliverySlot}
        onChangeDeliverySlot={setSelectedDeliverySlot}
        onSignIn={handleSignIn}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
      />
    </div>
  );

  if (!GOOGLE_MAPS_API_KEY) {
    return appShell;
  }

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language="bn"
      region="IN"
      libraries={['marker']}
    >
      {appShell}
    </APIProvider>
  );
}
