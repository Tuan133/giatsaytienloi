import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useUserLocation } from '../context/LocationContext';
import { searchAddressVN, resolvePlaceDetailVN } from '../utils/geocoding';
import { normalizeVNPhone, isValidVNPhone } from '../utils/phone';
import { getStoreById, getStoreGallery, enrichAndSortStoresByDistance, calculateDistanceKm, formatDistance, calculateDistanceShippingFee, telHref, zaloHref, mapsHref, mapsEmbed } from '../data/stores';
import { submitBookingAPI, submitContactAPI, getMyStoreContactThreadAPI, getStoreReviewsAPI, getReviewEligibilityAPI } from '../services/api';
import { usePublicStores } from '../hooks/usePublicStores';
import StoreReviewBox from '../components/StoreReviewBox';
import PaymentQRPanel from '../components/PaymentQRPanel';
import {
  IconPin,
  IconCrosshair,
  IconAlert,
  IconSpinner,
  IconScale,
  IconBasket,
  IconLaundryBag,
  IconHeavyLoad,
  IconBottle,
  IconLeaf,
  IconSparkle,
  IconBabyCare,
  IconGift,
  IconFlower,
  IconSun,
  IconBan,
  IconBolt,
  IconClock,
  IconStore,
  IconRefresh,
  IconStar,
  IconLock,
} from '../components/AppIcons';
import './StorePage.css';

const PENDING_BOOKING_KEY = 'tlaundry_pending_store_booking';
const FIXED_TIME_SLOT = '09:00 nhận - 17:00 trả';
const MIN_EXPRESS_GAP_MIN = 120; // Tối thiểu 2 tiếng giữa giờ nhận và giờ giao
const PICKUP_LEAD_MIN = 30; // Cần đặt trước tối thiểu 30 phút để shipper kịp di chuyển
const MAX_ADVANCE_DAYS = 30; // Cho phép đặt lịch trước tối đa 30 ngày

const OptionIconChip = ({ Icon, active, muted = false }) => (
  <span
    style={{
      width: 26,
      height: 26,
      borderRadius: 8,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      background: muted
        ? active
          ? 'rgba(100, 116, 139, 0.16)'
          : '#f1f5f9'
        : active
        ? '#069494'
        : '#eef9f9',
      color: muted ? '#64748b' : active ? '#ffffff' : '#069494',
      transition: 'background 0.15s ease, color 0.15s ease',
    }}
  >
    <Icon size={15} />
  </span>
);

const DETERGENT_OPTIONS = [
  { id: 'eco', Icon: IconLeaf, vi: 'Organic Sinh Học', en: 'Eco Organic', value: 'Organic Sinh Học (Eco-Friendly)' },
  { id: 'deep', Icon: IconSparkle, vi: 'Sạch Sâu Khử Khuẩn', en: 'Deep Clean', value: 'Sạch Sâu Khử Khuẩn' },
  { id: 'baby-det', Icon: IconBabyCare, vi: 'Dịu Nhẹ Em Bé', en: 'Baby Gentle', value: 'Dịu Nhẹ Em Bé (Không Hương Liệu)' },
  { id: 'mystery-det', Icon: IconGift, vi: 'Ngẫu Nhiên (Túi mù)', en: 'Mystery Pick', value: 'Bóc Túi Mù Ngẫu Nhiên' },
];

const SOFTENER_OPTIONS = [
  { id: 'lavender', Icon: IconFlower, vi: 'Hương Oải Hương', en: 'Lavender', value: 'Hương Oải Hương (Lavender)' },
  { id: 'morning', Icon: IconSun, vi: 'Nắng Ban Mai', en: 'Morning Fresh', value: 'Hương Nắng Ban Mai' },
  { id: 'baby-soft', Icon: IconBabyCare, vi: 'Dịu Nhẹ Em Bé', en: 'Baby Soft', value: 'Dịu Nhẹ Em Bé' },
  { id: 'none', Icon: IconBan, muted: true, vi: 'Không dùng xả', en: 'No Softener', value: 'Không Sử Dụng Nước Xả Vải' },
];

const WEIGHT_OPTIONS = [
  { id: '1-5kg', Icon: IconScale, vi: '1-5kg', en: '1-5 kg', value: '1-5kg' },
  { id: '6-8kg', Icon: IconBasket, vi: '6-8kg', en: '6-8 kg', value: '6-8kg' },
  { id: '8-10kg', Icon: IconLaundryBag, vi: '8-10kg', en: '8-10 kg', value: '8-10kg' },
  { id: 'over-10kg', Icon: IconHeavyLoad, vi: 'Trên 10kg', en: 'Over 10 kg', value: 'Trên 10kg' },
];

const formatMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Đọc khung giờ mở cửa thực tế của từng chi nhánh (VD: "06:30 - 22:30", "07:00 - 22:00")
const parseStoreHoursRange = (hoursStr) => {
  const m = String(hoursStr || '').match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (!m) return { openMin: 7 * 60, closeMin: 22 * 60 };
  const openMin = Number(m[1]) * 60 + Number(m[2]);
  const closeMin = Number(m[3]) * 60 + Number(m[4]);
  if (Number.isNaN(openMin) || Number.isNaN(closeMin) || closeMin < openMin + MIN_EXPRESS_GAP_MIN) {
    return { openMin: 7 * 60, closeMin: 22 * 60 };
  }
  return { openMin, closeMin };
};

// Đọc giờ bắt đầu nhận đồ của khung giờ cố định (VD: "09:00 nhận - 17:00 trả" -> 540)
const parseFixedPickupStartMin = (slotStr) => {
  const m = String(slotStr || '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return 9 * 60;
  const mins = Number(m[1]) * 60 + Number(m[2]);
  return Number.isNaN(mins) ? 9 * 60 : mins;
};

const buildStoreTimePoints = (openMin, closeMin) => {
  const pts = [];
  const start = Math.ceil(openMin / 30) * 30;
  for (let t = start; t <= closeMin; t += 30) {
    pts.push(t);
  }
  return pts;
};

const SERVICE_OPTIONS = [
  {
    id: 'clothes',
    vi: 'Giặt quần áo',
    en: 'Clothes Laundry',
    descVi: 'Giặt sấy & gấp gọn',
    descEn: 'Wash, dry & fold',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
      </svg>
    ),
  },
  {
    id: 'shoes',
    vi: 'Giặt giày & túi',
    en: 'Shoes & Bags',
    descVi: 'Vệ sinh & khử mùi',
    descEn: 'Deep clean & deodorize',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 16c0 1.66 1.34 3 3 3h13a2 2 0 0 0 2-2v-1a3 3 0 0 0-2.4-2.94l-3.6-.72-2.6-4.34A2 2 0 0 0 10.68 7H8a2 2 0 0 0-1.92 1.45L4.4 14.3A2 2 0 0 0 3 16z" />
        <path d="M7 19h12" />
      </svg>
    ),
  },
  {
    id: 'bedding',
    vi: 'Giặt chăn ga gối',
    en: 'Bedding & Pillows',
    descVi: 'Diệt khuẩn & thơm lâu',
    descEn: 'Sanitize & fresh scent',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 4v16" />
        <path d="M2 8h18a2 2 0 0 1 2 2v10" />
        <path d="M2 17h20" />
        <path d="M6 8v9" />
      </svg>
    ),
  },
  {
    id: 'dryclean',
    vi: 'Giặt hấp / Đồ hiệu',
    en: 'Dry Cleaning',
    descVi: 'Vest, áo dài, lụa len',
    descEn: 'Suits, silk & delicate',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 6a2 2 0 1 0-2-2c0 1.1.9 2 2 2Z" />
        <path d="M12 6v2l8.5 5.1a1.5 1.5 0 0 1-.8 2.8H4.3a1.5 1.5 0 0 1-.8-2.8L12 8Z" />
        <path d="M6 16v4h12v-4" />
      </svg>
    ),
  },
  {
    id: 'ironing',
    vi: 'Ủi hơi nước',
    en: 'Steam Ironing',
    descVi: 'Phẳng nếp, giữ phom',
    descEn: 'Crisp wrinkle-free',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 17h18l-2-7H9a6 6 0 0 0-6 6v1z" />
        <path d="M9 10V7a2 2 0 0 1 2-2h4" />
        <path d="M7 21h10" />
      </svg>
    ),
  },
  {
    id: 'express',
    vi: 'Giặt nhanh 2 giờ',
    en: '2H Express Wash',
    descVi: 'Xử lý & giao siêu tốc',
    descEn: 'Priority fast turnaround',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
];

const Ic = {
  pin: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>,
  clock: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>,
  phone: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>,
  chat: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  nav: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11" /></svg>,
  calendar: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>,
  check: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>,
  back: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>,
  next: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>,
};

const dateOffsetStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const todayStr = () => dateOffsetStr(0);

const getCurrentMinutesOfDay = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

const formatDisplayDate = (isoDate) => {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
};

const StorePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { lang } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const {
    userLocation,
    locating,
    locError,
    locWarning,
    detectCurrentLocation,
    setLocationFromAddress,
  } = useUserLocation();
  const isVi = lang !== 'en';
  const [addrSuggestions, setAddrSuggestions] = useState([]);
  const [showAddrSuggestions, setShowAddrSuggestions] = useState(false);
  const usableUserLocation = userLocation && !userLocation.isLowAccuracy ? userLocation : null;
  const userEditedAddressRef = useRef(false);
  const autoLocateStepRef = useRef(false);
  const syncedUserIdRef = useRef(user?.id || null);
  const allStores = usePublicStores();
  const store = getStoreById(id, allStores);

  const [tab, setTab] = useState('booking');
  const [bookingStep, setBookingStep] = useState('services'); // 'services' | 'info'
  const [selectedServices, setSelectedServices] = useState([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [storeReviews, setStoreReviews] = useState([]);
  const [reviewMeta, setReviewMeta] = useState({ count: 0, averageRating: null });
  const [reviewEligibility, setReviewEligibility] = useState({ canReview: false, eligibleBookings: [], completedCount: 0 });
  const [reviewFilter, setReviewFilter] = useState('ALL'); // 'ALL' | 5 | 4 | 3 | 2 | 1

  const loadStoreReviews = useCallback(async () => {
    try {
      const res = await getStoreReviewsAPI(id);
      if (res?.success) {
        setStoreReviews(res.data || []);
        setReviewMeta({ count: res.count || 0, averageRating: res.averageRating ?? null });
      }
    } catch {
      /* ignore */
    }
    if (isAuthenticated && user?.role === 'CUSTOMER') {
      try {
        const eRes = await getReviewEligibilityAPI(id);
        if (eRes?.success && eRes.data) {
          setReviewEligibility(eRes.data);
        }
      } catch {
        setReviewEligibility({ canReview: false, eligibleBookings: [], completedCount: 0 });
      }
    } else {
      setReviewEligibility({ canReview: false, eligibleBookings: [], completedCount: 0 });
    }
  }, [id, isAuthenticated, user?.role]);

  useEffect(() => {
    loadStoreReviews();
  }, [loadStoreReviews]);

  const [booking, setBooking] = useState(() => {
    const parts = (user?.name || '').trim().split(' ').filter(Boolean);
    return {
      pickupDate: todayStr(),
      timeMode: 'fixed', // 'fixed' | 'express'
      expressPickup: 9 * 60, // 09:00
      expressDelivery: 11 * 60, // 11:00 (cách 2 tiếng)
      lastName: parts.length > 1 ? parts.slice(0, -1).join(' ') : '',
      firstName: parts.length ? parts[parts.length - 1] : '',
      phone: user?.phone || '',
      email: user?.email || '',
      address: usableUserLocation?.address || '',
      detergent: DETERGENT_OPTIONS[0].value,
      softener: SOFTENER_OPTIONS[0].value,
      estimatedWeight: WEIGHT_OPTIONS[0].value,
      notes: '',
    };
  });

  // Tự động lấy và điền luôn địa chỉ vị trí hiện tại ngay khi có tọa độ chính xác (không dùng IP thô sai tỉnh)
  useEffect(() => {
    if (!userEditedAddressRef.current && usableUserLocation?.address) {
      setBooking((b) => (b.address === usableUserLocation.address ? b : { ...b, address: usableUserLocation.address }));
    }
  }, [usableUserLocation?.address]);

  // Nếu vào bước nhập thông tin mà chưa có vị trí chuẩn thì tự động lấy GPS 1 lần
  useEffect(() => {
    if (bookingStep !== 'info') {
      autoLocateStepRef.current = false;
      return;
    }
    if (!autoLocateStepRef.current && !usableUserLocation?.address && !locating && !userEditedAddressRef.current) {
      autoLocateStepRef.current = true;
      detectCurrentLocation({ silent: true });
    }
  }, [bookingStep, usableUserLocation?.address, locating, detectCurrentLocation]);

  // Gợi ý địa chỉ nhanh khi người dùng gõ tay
  useEffect(() => {
    if (!showAddrSuggestions) return;
    const q = (booking.address || '').trim();
    if (q.length < 2) {
      setAddrSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await searchAddressVN(q, usableUserLocation || undefined);
        setAddrSuggestions(res);
      } catch {
        setAddrSuggestions([]);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [booking.address, showAddrSuggestions, usableUserLocation]);
  const [contact, setContact] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', message: '' });
  const [storeThread, setStoreThread] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [nowMin, setNowMin] = useState(() => getCurrentMinutesOfDay());

  // Cập nhật đồng hồ mỗi 30 giây để khóa kịp thời các mốc giờ vừa trôi qua
  useEffect(() => {
    const idTimer = setInterval(() => setNowMin(getCurrentMinutesOfDay()), 30000);
    return () => clearInterval(idTimer);
  }, []);

  useEffect(() => {
    setBookingStep('services');
    const pre = routeLocation.state?.preselectedService;
    setSelectedServices(pre && pre !== 'ALL' ? [pre] : []);
    setActivePhotoIdx(0);
    setResult(null);
    setReviewFilter('ALL');
  }, [id, routeLocation.state?.preselectedService]);

  // Khôi phục dịch vụ vừa chọn sau khi đăng nhập / đăng ký quay lại tiệm
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    try {
      const raw = sessionStorage.getItem(PENDING_BOOKING_KEY);
      if (!raw) return;
      const pending = JSON.parse(raw);
      if (pending?.storeId === id && Array.isArray(pending.services) && pending.services.length > 0) {
        setSelectedServices(pending.services);
        setTab('booking');
        setBookingStep('info');
        sessionStorage.removeItem(PENDING_BOOKING_KEY);
      }
    } catch {
      sessionStorage.removeItem(PENDING_BOOKING_KEY);
    }
  }, [id, isAuthenticated, user]);

  // Đồng bộ thông tin riêng của đúng tài khoản đang đăng nhập (không dùng chung với tài khoản trước)
  useEffect(() => {
    if (!user) {
      syncedUserIdRef.current = null;
      return;
    }
    const isDifferentAccount = syncedUserIdRef.current !== user.id;
    syncedUserIdRef.current = user.id;

    const parts = (user.name || '').trim().split(' ').filter(Boolean);
    const lastName = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
    const firstName = parts.length ? parts[parts.length - 1] : '';

    setBooking((b) => ({
      ...b,
      lastName: isDifferentAccount ? lastName : (b.lastName || lastName),
      firstName: isDifferentAccount ? firstName : (b.firstName || firstName),
      phone: isDifferentAccount ? (user.phone || '') : (b.phone || user.phone || ''),
      email: isDifferentAccount ? (user.email || '') : (b.email || user.email || ''),
      address: isDifferentAccount
        ? (user.address || usableUserLocation?.address || '')
        : (b.address || (!userEditedAddressRef.current ? user.address || '' : '')),
    }));
    setContact((c) => ({
      ...c,
      name: isDifferentAccount ? (user.name || '') : (c.name || user.name || ''),
      email: isDifferentAccount ? (user.email || '') : (c.email || user.email || ''),
      phone: isDifferentAccount ? (user.phone || '') : (c.phone || user.phone || ''),
    }));
  }, [user, usableUserLocation?.address]);

  const otherStores = useMemo(
    () =>
      enrichAndSortStoresByDistance(allStores, usableUserLocation)
        .filter((s) => s.id !== id)
        .sort((a, b) => {
          const openDiff = (b.isOpen !== false ? 1 : 0) - (a.isOpen !== false ? 1 : 0);
          if (openDiff !== 0) return openDiff;
          const ratingDiff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
          if (ratingDiff !== 0) return ratingDiff;
          return (Number(b.reviewsCount) || 0) - (Number(a.reviewsCount) || 0);
        })
        .slice(0, 3),
    [allStores, usableUserLocation, id]
  );
  const gallery = useMemo(() => getStoreGallery(store), [store]);

  const reviewStats = useMemo(() => {
    const counts = { all: storeReviews.length, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of storeReviews) {
      const score = Math.min(5, Math.max(1, Math.round(Number(r?.rating) || 0)));
      if (score >= 1 && score <= 5) counts[score] += 1;
    }
    return counts;
  }, [storeReviews]);

  const displayedReviews = useMemo(() => {
    const filtered =
      reviewFilter === 'ALL'
        ? storeReviews
        : storeReviews.filter((r) => Math.round(Number(r?.rating) || 0) === reviewFilter);

    return [...filtered].sort((a, b) => {
      const ta = new Date(a?.createdAt || 0).getTime();
      const tb = new Date(b?.createdAt || 0).getTime();
      return tb - ta;
    });
  }, [storeReviews, reviewFilter]);

  const loadStoreContactThread = useCallback(
    async (showLoader = false) => {
      if (!store?.id || !isAuthenticated || !user) {
        setStoreThread([]);
        return;
      }
      if (showLoader) setThreadLoading(true);
      try {
        const res = await getMyStoreContactThreadAPI(store.id);
        if (res?.success) {
          setStoreThread(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        /* ignore background refresh errors */
      } finally {
        if (showLoader) setThreadLoading(false);
      }
    },
    [store?.id, isAuthenticated, user]
  );

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setStoreThread([]);
      return undefined;
    }
    loadStoreContactThread(tab === 'contact');
    if (tab !== 'contact') return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadStoreContactThread(false);
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [tab, isAuthenticated, user, loadStoreContactThread]);

  // Tính toán toàn bộ ràng buộc ngày & khung giờ hợp lệ theo giờ mở cửa chi nhánh và thời gian thực
  const scheduleMeta = useMemo(() => {
    const today = todayStr();
    const tomorrow = dateOffsetStr(1);
    const maxDate = dateOffsetStr(MAX_ADVANCE_DAYS);
    const fixedSlotLabel = store?.fixedTimeSlot || FIXED_TIME_SLOT;
    const fixedStartMin = parseFixedPickupStartMin(fixedSlotLabel);
    const { openMin, closeMin } = parseStoreHoursRange(store?.hours);
    const allPoints = buildStoreTimePoints(openMin, closeMin);
    const maxExpressPickup = closeMin - MIN_EXPRESS_GAP_MIN;

    const earliestTodayMin = nowMin + PICKUP_LEAD_MIN;
    const todayExpressPickups = allPoints.filter(
      (m) => m <= maxExpressPickup && m >= earliestTodayMin
    );
    const fullDayExpressPickups = allPoints.filter((m) => m <= maxExpressPickup);

    const canBookToday = true;
    const minDate = today;

    const isSelectedToday = booking.pickupDate === today;
    const isFixedAvailable = true;
    const expressPickupOptions = isSelectedToday ? todayExpressPickups : fullDayExpressPickups;

    return {
      today,
      tomorrow,
      minDate,
      maxDate,
      openMin,
      closeMin,
      fixedSlotLabel,
      fixedStartMin,
      canBookToday,
      isSelectedToday,
      isFixedAvailable,
      expressPickupOptions,
      allPoints,
    };
  }, [store?.fixedTimeSlot, store?.hours, nowMin, booking.pickupDate]);

  // Tự động đồng bộ & sửa lại ngày / khung giờ mỗi khi sang giờ mới hoặc khi người dùng đổi ngày hợp lệ
  useEffect(() => {
    setBooking((prev) => {
      let nextDate = prev.pickupDate;
      // Chỉ tự động đẩy ngày nếu ngày đang trống hoặc đã là ngày hợp lệ năm >= 2020 nhưng bị rơi vào quá khứ / quá hạn
      if (!nextDate) {
        nextDate = scheduleMeta.minDate;
      } else if (nextDate >= '2020-01-01') {
        if (nextDate < scheduleMeta.minDate) nextDate = scheduleMeta.minDate;
        else if (nextDate > scheduleMeta.maxDate) nextDate = scheduleMeta.maxDate;
      }

      const willBeToday = nextDate === scheduleMeta.today;
      const validPickups = willBeToday
        ? scheduleMeta.allPoints.filter(
            (m) => m <= scheduleMeta.closeMin - MIN_EXPRESS_GAP_MIN && m >= nowMin + PICKUP_LEAD_MIN
          )
        : scheduleMeta.allPoints.filter((m) => m <= scheduleMeta.closeMin - MIN_EXPRESS_GAP_MIN);

      let nextMode = prev.timeMode;
      if (nextMode === 'express' && validPickups.length === 0) {
        nextMode = 'fixed';
      }

      let nextPickup = prev.expressPickup;
      if (validPickups.length > 0 && !validPickups.includes(nextPickup)) {
        nextPickup = validPickups[0];
      }

      const validDeliveries = scheduleMeta.allPoints.filter(
        (m) => m >= nextPickup + MIN_EXPRESS_GAP_MIN && m <= scheduleMeta.closeMin
      );
      let nextDelivery = prev.expressDelivery;
      if (validDeliveries.length > 0 && !validDeliveries.includes(nextDelivery)) {
        nextDelivery = validDeliveries[0];
      }

      if (
        nextDate === prev.pickupDate &&
        nextMode === prev.timeMode &&
        nextPickup === prev.expressPickup &&
        nextDelivery === prev.expressDelivery
      ) {
        return prev;
      }

      return {
        ...prev,
        pickupDate: nextDate,
        timeMode: nextMode,
        expressPickup: nextPickup,
        expressDelivery: nextDelivery,
      };
    });
  }, [scheduleMeta, nowMin]);

  if (!store) {
    return (
      <main className="store-page">
        <div className="sp-container sp-notfound">
          <h1>{isVi ? 'Không tìm thấy chi nhánh' : 'Store not found'}</h1>
          <Link to="/" className="sp-btn sp-btn-primary">{isVi ? 'Về trang chủ' : 'Back home'}</Link>
        </div>
      </main>
    );
  }

  const name = isVi ? store.name : store.nameEn;
  const area = isVi ? store.area : store.areaEn;
  const storeDesc = isVi ? store.desc : store.descEn || store.desc;
  const distanceKm = usableUserLocation && typeof store.lat === 'number' && typeof store.lng === 'number'
    ? calculateDistanceKm(usableUserLocation.lat, usableUserLocation.lng, store.lat, store.lng)
    : null;
  const isStoreOpen = store.isOpen !== false;
  const storeFixedSlot = store.fixedTimeSlot || FIXED_TIME_SLOT;
  const storeExpressFee = typeof store.expressFee === 'number' ? store.expressFee : 30000;
  const shippingInfo = calculateDistanceShippingFee(distanceKm);
  const expressSurcharge = booking.timeMode === 'express' ? storeExpressFee : 0;
  const totalShippingFee = shippingInfo.fee + expressSurcharge;
  const availableServiceOptions =
    Array.isArray(store.enabledServiceTypes) && store.enabledServiceTypes.length > 0
      ? SERVICE_OPTIONS.filter((s) => store.enabledServiceTypes.includes(s.id))
      : SERVICE_OPTIONS;

  const toggleService = (svcId) => {
    setSelectedServices((prev) =>
      prev.includes(svcId) ? prev.filter((item) => item !== svcId) : [...prev, svcId]
    );
  };

  const handleContinueToInfo = () => {
    if (selectedServices.length === 0) return;
    if (!isAuthenticated || !user) {
      try {
        sessionStorage.setItem(
          PENDING_BOOKING_KEY,
          JSON.stringify({ storeId: store.id, services: selectedServices })
        );
      } catch { /* ignore */ }
      navigate('/login', {
        state: {
          from: `/stores/${store.id}`,
          requireAuthNotice: true,
        },
      });
      return;
    }
    setBookingStep('info');
  };

  const selectedServiceObjects = availableServiceOptions.filter((s) => selectedServices.includes(s.id));
  const selectedServiceNames = selectedServiceObjects.map((s) => (isVi ? s.vi : s.en)).join(', ');

  const onBookingChange = (e) => setBooking((b) => ({ ...b, [e.target.name]: e.target.value }));
  const onContactChange = (e) => setContact((c) => ({ ...c, [e.target.name]: e.target.value }));

  const setTimeMode = (mode) => {
    if (mode === 'express' && scheduleMeta.expressPickupOptions.length === 0) return;
    setBooking((b) => ({ ...b, timeMode: mode }));
  };
  const handleExpressPickupChange = (e) => {
    const nextPickup = Number(e.target.value);
    setBooking((b) => {
      const minDel = nextPickup + MIN_EXPRESS_GAP_MIN;
      const nextDel =
        b.expressDelivery < minDel || b.expressDelivery > scheduleMeta.closeMin
          ? Math.min(scheduleMeta.closeMin, minDel)
          : b.expressDelivery;
      return {
        ...b,
        expressPickup: nextPickup,
        expressDelivery: nextDel,
      };
    });
  };
  const handleExpressDeliveryChange = (e) => {
    const nextDelivery = Number(e.target.value);
    setBooking((b) => ({ ...b, expressDelivery: nextDelivery }));
  };

  const expressDeliveryOptions = scheduleMeta.allPoints.filter(
    (m) => m >= booking.expressPickup + MIN_EXPRESS_GAP_MIN && m <= scheduleMeta.closeMin
  );
  const expressGapHours = ((booking.expressDelivery - booking.expressPickup) / 60)
    .toFixed(1)
    .replace(/\.0$/, '');

  const switchTab = (next) => {
    setTab(next);
    setResult(null);
  };

  const submitBooking = async (e) => {
    e.preventDefault();
    const freshNowMin = getCurrentMinutesOfDay();
    const freshToday = todayStr();

    if (booking.pickupDate < freshToday || booking.pickupDate > scheduleMeta.maxDate) {
      setResult({
        type: 'err',
        text: isVi
          ? `Ngày nhận đồ phải từ hôm nay đến tối đa ${MAX_ADVANCE_DAYS} ngày tới!`
          : `Pickup date must be between today and the next ${MAX_ADVANCE_DAYS} days!`,
      });
      return;
    }

    if (booking.pickupDate === freshToday) {
      if (booking.timeMode === 'express' && booking.expressPickup < freshNowMin + PICKUP_LEAD_MIN) {
        setResult({
          type: 'err',
          text: isVi
            ? 'Giờ nhận đồ đã sát hoặc qua giờ hiện tại (cần đặt trước ít nhất 30 phút). Vui lòng chọn mốc giờ muộn hơn!'
            : 'Pickup time must be at least 30 minutes from now!',
        });
        return;
      }
    }

    if (booking.timeMode === 'express') {
      if (booking.expressDelivery - booking.expressPickup < MIN_EXPRESS_GAP_MIN) {
        setResult({
          type: 'err',
          text: isVi ? 'Giờ giao trả phải cách giờ nhận ít nhất 2 tiếng!' : 'Delivery time must be at least 2 hours after pickup!',
        });
        return;
      }
      if (booking.expressPickup < scheduleMeta.openMin || booking.expressDelivery > scheduleMeta.closeMin) {
        setResult({
          type: 'err',
          text: isVi
            ? `Khung giờ nhận & trả phải nằm trong giờ hoạt động của chi nhánh (${store.hours})!`
            : `Pickup & delivery times must be within store hours (${store.hours})!`,
        });
        return;
      }
    }

    if (!isStoreOpen) {
      setResult({
        type: 'err',
        text: isVi
          ? 'Chi nhánh này hiện đang tạm nghỉ nhận đơn trực tuyến, vui lòng chọn chi nhánh khác!'
          : 'This branch is temporarily closed for online bookings, please choose another branch!',
      });
      return;
    }

    if (!isValidVNPhone(booking.phone)) {
      setResult({
        type: 'err',
        text: isVi
          ? 'Số điện thoại không hợp lệ! Vui lòng nhập số Việt Nam (VD: 0901234567, +84901234567 hoặc 843511797).'
          : 'Invalid phone number! Please enter a valid Vietnamese phone number.',
      });
      return;
    }

    setLoading(true);
    setResult(null);
    const isExpress = booking.timeMode === 'express';
    const isFixedPassedToday =
      booking.pickupDate === freshToday && freshNowMin + PICKUP_LEAD_MIN > scheduleMeta.fixedStartMin;
    const computedPickupTime = isExpress
      ? `Siêu tốc: ${formatMin(booking.expressPickup)} nhận - ${formatMin(booking.expressDelivery)} trả`
      : isFixedPassedToday
        ? 'Giao trong 1 ngày (trong vòng 24 giờ)'
        : storeFixedSlot;

    try {
      let finalLat = typeof usableUserLocation?.lat === 'number' ? usableUserLocation.lat : null;
      let finalLng = typeof usableUserLocation?.lng === 'number' ? usableUserLocation.lng : null;
      let finalDistKm = distanceKm;
      let finalShippingFee = shippingInfo.fee;

      // Nếu khách gõ tay địa chỉ mà chưa bấm chọn gợi ý/bản đồ, thử tra nhanh tọa độ để tính phí chuẩn
      const typedAddr = booking.address.trim();
      if (
        typedAddr.length >= 6 &&
        (!usableUserLocation || (userEditedAddressRef.current && usableUserLocation.address !== typedAddr))
      ) {
        try {
          const candidates = await searchAddressVN(
            typedAddr,
            typeof store.lat === 'number' ? { lat: store.lat, lng: store.lng } : undefined
          );
          if (candidates?.length > 0) {
            const detail = await resolvePlaceDetailVN(candidates[0]);
            if (detail && typeof detail.lat === 'number' && typeof detail.lng === 'number') {
              finalLat = detail.lat;
              finalLng = detail.lng;
              finalDistKm =
                typeof store.lat === 'number' && typeof store.lng === 'number'
                  ? calculateDistanceKm(finalLat, finalLng, store.lat, store.lng)
                  : null;
              finalShippingFee = calculateDistanceShippingFee(finalDistKm).fee;
              setLocationFromAddress({ lat: finalLat, lng: finalLng, address: typedAddr });
            }
          }
        } catch {
          // giữ tọa độ hiện có nếu tra cứu nhanh thất bại
        }
      }

      const res = await submitBookingAPI({
        serviceType: selectedServiceObjects.map((s) => s.vi).join(', ') || availableServiceOptions[0]?.vi || SERVICE_OPTIONS[0].vi,
        firstName: booking.firstName.trim(),
        lastName: booking.lastName.trim(),
        email: booking.email.trim(),
        phone: normalizeVNPhone(booking.phone),
        address: typedAddr,
        pickupDate: booking.pickupDate,
        pickupTime: computedPickupTime,
        detergent: booking.detergent || DETERGENT_OPTIONS[0].value,
        softener: booking.softener || SOFTENER_OPTIONS[0].value,
        estimatedWeight: booking.estimatedWeight || WEIGHT_OPTIONS[0].value,
        deliverySpeed: isExpress ? 'express' : 'standard',
        expressFee: isExpress ? storeExpressFee : 0,
        customerLat: finalLat,
        customerLng: finalLng,
        distanceKm: typeof finalDistKm === 'number' ? Number(finalDistKm.toFixed(2)) : null,
        shippingFee: finalShippingFee,
        storeId: store.id,
        storeName: store.name,
        notes: `[Chi nhánh: ${store.name}]${booking.notes ? ' ' + booking.notes.trim() : ''}`.slice(0, 500),
      });
      setResult({
        type: 'ok',
        code: res?.orderCode,
        confirmToken: res?.paymentConfirmToken || '',
        amount: typeof res?.data?.totalAmount === 'number' ? res.data.totalAmount : finalShippingFee + expressSurcharge,
        storeName: store.name,
        text: isVi ? `Đặt lịch thành công tại ${store.name}! Tiệm sẽ gọi xác nhận trong ít phút.` : `Booked at ${store.nameEn}! The store will call you to confirm shortly.`,
      });
    } catch (err) {
      setResult({ type: 'err', text: err?.message || (isVi ? 'Đặt lịch thất bại, vui lòng thử lại hoặc gọi hotline.' : 'Booking failed, please retry or call the hotline.') });
    } finally {
      setLoading(false);
    }
  };

  const submitContact = async (e) => {
    e.preventDefault();
    if (!isAuthenticated || !user) {
      navigate('/login', {
        state: {
          from: `/stores/${store.id}`,
          requireAuthNotice: true,
          authNotice: isVi
            ? 'Vui lòng đăng nhập hoặc đăng ký tài khoản để liên hệ cửa hàng.'
            : 'Please login or register to contact the store.',
        },
      });
      return;
    }
    if (contact.message.trim().length < 10) {
      setResult({ type: 'err', text: isVi ? 'Nội dung cần ít nhất 10 ký tự.' : 'Message must be at least 10 characters.' });
      return;
    }

    const rawContactPhone = contact.phone.trim();
    if (rawContactPhone && !isValidVNPhone(rawContactPhone)) {
      setResult({
        type: 'err',
        text: isVi
          ? 'Số điện thoại không hợp lệ! Vui lòng nhập số Việt Nam (VD: 0901234567, +84901234567 hoặc 843511797).'
          : 'Invalid phone number! Please enter a valid Vietnamese phone number.',
      });
      return;
    }

    const cleanContactPhone = rawContactPhone ? normalizeVNPhone(rawContactPhone) : '';
    setLoading(true);
    setResult(null);
    try {
      await submitContactAPI({
        name: contact.name.trim(),
        email: contact.email.trim(),
        phone: cleanContactPhone,
        subject: `[${store.name}] ${isVi ? 'Liên hệ chi nhánh' : 'Store enquiry'}`,
        message: `${contact.message.trim()}${cleanContactPhone ? `\n\nSĐT: ${cleanContactPhone}` : ''}\nChi nhánh: ${store.name} – ${store.address}`,
        storeId: store.id,
        storeName: store.name,
      });
      setContact((c) => ({ ...c, message: '' }));
      setResult({ type: 'ok', text: isVi ? 'Đã gửi lời nhắn! Tiệm sẽ phản hồi bạn ngay bên dưới sớm nhất.' : 'Message sent! The store reply will appear below shortly.' });
      await loadStoreContactThread(false);
    } catch (err) {
      setResult({ type: 'err', text: err?.message || (isVi ? 'Gửi thất bại, vui lòng gọi hotline của tiệm.' : 'Failed to send, please call the store.') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="store-page">
      {/* ===== HERO ===== */}
      <section
        className="sp-hero"
        style={store.img ? { backgroundImage: `url(${store.img})` } : undefined}
      >
        <div className="sp-hero-overlay" />
        <div className="sp-container sp-hero-inner">
          <button type="button" className="sp-back" onClick={() => navigate(-1)}>
            {Ic.back}<span>{isVi ? 'Quay lại' : 'Back'}</span>
          </button>
          <span className="sp-eyebrow">{isVi ? 'Chi nhánh giatsaytienloi' : 'giatsaytienloi Store'}</span>
          <h1 className="sp-title">{name}</h1>
          <div className="sp-hero-meta">
            <span className="sp-chip sp-chip-star">
              ★ {store.rating ?? (isVi ? 'Mới' : 'New')} · {store.reviewsCount || 0} {isVi ? 'đánh giá' : 'reviews'}
            </span>
            {area && <span className="sp-chip">{Ic.pin}{area}</span>}
            <span className="sp-chip sp-chip-open" style={!isStoreOpen ? { color: '#fde68a' } : undefined}>
              ● {isStoreOpen ? (isVi ? 'Đang mở cửa' : 'Open now') : (isVi ? 'Đang tạm nghỉ' : 'Temporarily closed')}
              {store.hours ? ` · ${store.hours}` : ''}
            </span>
          </div>
        </div>
      </section>

      <div className="sp-container sp-body">
        {/* ===== CỘT TRÁI: THÔNG TIN ===== */}
        <div className="sp-left">
          <div className="sp-card">
            <h2 className="sp-h2">{isVi ? 'Thông tin cửa hàng' : 'Store information'}</h2>
            {storeDesc && (
              <p style={{ fontSize: 14.5, color: '#475569', lineHeight: 1.6, marginBottom: 18 }}>
                {storeDesc}
              </p>
            )}
            <ul className="sp-list">
              <li><span className="sp-ic">{Ic.pin}</span><div><small>{isVi ? 'Địa chỉ' : 'Address'}</small><strong>{store.address || '—'}</strong></div></li>
              {store.hours && (
                <li><span className="sp-ic">{Ic.clock}</span><div><small>{isVi ? 'Giờ mở cửa' : 'Opening hours'}</small><strong>{store.hours} ({isVi ? 'tất cả các ngày' : 'every day'})</strong></div></li>
              )}
              {store.phone && (
                <li><span className="sp-ic">{Ic.phone}</span><div><small>Hotline</small><a href={telHref(store.phone)}><strong>{store.phone}</strong></a></div></li>
              )}
              {store.email && (
                <li><span className="sp-ic">{Ic.chat}</span><div><small>Email</small><a href={`mailto:${store.email}`}><strong>{store.email}</strong></a></div></li>
              )}
            </ul>

            {(isVi ? store.servicesVi : store.servicesEn)?.length > 0 && (
              <>
                <h3 className="sp-h3">{isVi ? 'Dịch vụ nổi bật' : 'Featured services'}</h3>
                <div className="sp-tags">
                  {(isVi ? store.servicesVi : store.servicesEn).map((s) => <span key={s} className="sp-tag">✓ {s}</span>)}
                </div>
              </>
            )}
          </div>

          <div className="sp-card sp-map-card">
            <iframe title="map" className="sp-map" src={mapsEmbed(store.address)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            <div className="sp-quick">
              <a className="sp-quick-item" href={telHref(store.phone)}><span className="sp-quick-ic">{Ic.phone}</span>{isVi ? 'Gọi ngay' : 'Call'}</a>
              <a className="sp-quick-item" href={zaloHref(store.phone)} target="_blank" rel="noopener noreferrer"><span className="sp-quick-ic">{Ic.chat}</span>Zalo</a>
              <a className="sp-quick-item" href={mapsHref(store.address, userLocation)} target="_blank" rel="noopener noreferrer"><span className="sp-quick-ic">{Ic.nav}</span>{isVi ? 'Chỉ đường' : 'Directions'}</a>
            </div>
          </div>
        </div>

        {/* ===== CỘT PHẢI: CHỌN DỊCH VỤ -> NHẬP THÔNG TIN / LIÊN HỆ ===== */}
        <div className="sp-right">
          <div className="sp-card sp-form-card">
            <div className="sp-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'booking'} className={tab === 'booking' ? 'active' : ''} onClick={() => switchTab('booking')}>
                {Ic.calendar}{isVi ? 'Đặt lịch' : 'Book'}
              </button>
              <button type="button" role="tab" aria-selected={tab === 'contact'} className={tab === 'contact' ? 'active' : ''} onClick={() => switchTab('contact')}>
                {Ic.chat}{isVi ? 'Liên hệ' : 'Contact'}
              </button>
            </div>

            {result?.type === 'ok' && tab === 'booking' ? (
              <PaymentQRPanel
                orderCode={result.code}
                amount={result.amount}
                storeName={result.storeName}
                lang={lang}
                onBookAnother={() => {
                  setResult(null);
                  setBookingStep('services');
                  setSelectedServices([]);
                }}
              />
            ) : tab === 'booking' && bookingStep === 'services' ? (
              /* ===== BƯỚC 1: CHỌN DỊCH VỤ BẰNG BUTTON CÓ ICON ===== */
              <div className="sp-step-services">
                <div className="sp-step-badge">{isVi ? 'Bước 1 / 2' : 'Step 1 / 2'}</div>
                <h3 className="sp-step-title">
                  {isVi ? `Chọn dịch vụ tại ${store.name}` : `Choose services at ${store.nameEn}`}
                </h3>
                <p className="sp-step-desc">
                  {isVi
                    ? 'Nhấn chọn một hoặc nhiều dịch vụ bên dưới để tiếp tục nhập thông tin đặt lịch.'
                    : 'Select one or more services below to continue to your booking details.'}
                </p>

                {!isStoreOpen && (
                  <div className="sp-feedback is-err" style={{ marginTop: 0, marginBottom: 16 }}>
                    {isVi
                      ? '⏸ Cửa hàng hiện đang tạm nghỉ nhận đơn đặt lịch trực tuyến. Bạn vẫn có thể gửi tin nhắn ở tab Liên hệ!'
                      : '⏸ This store is temporarily paused for online bookings. You can still message them via the Contact tab!'}
                  </div>
                )}

                <div className="sp-svc-grid">
                  {availableServiceOptions.map((svc) => {
                    const isSelected = selectedServices.includes(svc.id);
                    return (
                      <button
                        type="button"
                        key={svc.id}
                        className={`sp-svc-btn${isSelected ? ' is-selected' : ''}`}
                        onClick={() => toggleService(svc.id)}
                        aria-pressed={isSelected}
                      >
                        <span className="sp-svc-icon">{svc.icon}</span>
                        <span className="sp-svc-text">
                          <strong>{isVi ? svc.vi : svc.en}</strong>
                          <small>{isVi ? svc.descVi : svc.descEn}</small>
                        </span>
                        <span className="sp-svc-check" aria-hidden="true">
                          {isSelected ? Ic.check : null}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="sp-svc-footer">
                  <div className="sp-svc-summary">
                    {selectedServices.length > 0 ? (
                      <>
                        <span>{isVi ? 'Đã chọn:' : 'Selected:'}</span>{' '}
                        <strong>{selectedServiceNames}</strong>
                      </>
                    ) : (
                      <span>{isVi ? 'Vui lòng chọn ít nhất 1 dịch vụ' : 'Please select at least 1 service'}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="sp-btn sp-btn-primary sp-btn-block"
                    disabled={selectedServices.length === 0 || !isStoreOpen}
                    onClick={handleContinueToInfo}
                  >
                    <span>
                      {!isAuthenticated
                        ? (isVi ? 'Đăng nhập / Đăng ký để tiếp tục' : 'Login / Register to continue')
                        : (isVi ? 'Tiếp tục nhập thông tin' : 'Continue to details')}
                    </span>
                    {Ic.next}
                  </button>
                </div>
              </div>
            ) : tab === 'booking' ? (
              /* ===== BƯỚC 2: TRANG NHẬP THÔNG TIN ===== */
              <form className="sp-form" onSubmit={submitBooking}>
                <div className="sp-info-top">
                  <button
                    type="button"
                    className="sp-step-back"
                    onClick={() => { setBookingStep('services'); setResult(null); }}
                  >
                    {Ic.back}<span>{isVi ? 'Chọn lại dịch vụ' : 'Change services'}</span>
                  </button>
                  <span className="sp-step-badge">{isVi ? 'Bước 2 / 2' : 'Step 2 / 2'}</span>
                </div>

                <div className="sp-chosen-svcs">
                  {selectedServiceObjects.map((svc) => (
                    <span key={svc.id} className="sp-chosen-pill">
                      {svc.icon}
                      <span>{isVi ? svc.vi : svc.en}</span>
                    </span>
                  ))}
                </div>

                <label className="sp-label">{isVi ? 'Ngày nhận đồ *' : 'Pickup date *'}</label>
                <input
                  type="date"
                  name="pickupDate"
                  min={scheduleMeta.minDate}
                  max={scheduleMeta.maxDate}
                  value={booking.pickupDate}
                  onChange={onBookingChange}
                  onBlur={() => {
                    setBooking((b) => {
                      if (!b.pickupDate || b.pickupDate < scheduleMeta.minDate) {
                        return { ...b, pickupDate: scheduleMeta.minDate };
                      }
                      if (b.pickupDate > scheduleMeta.maxDate) {
                        return { ...b, pickupDate: scheduleMeta.maxDate };
                      }
                      return b;
                    });
                  }}
                  required
                />
                {!scheduleMeta.canBookToday && (
                  <p className="sp-schedule-note">
                    ℹ️{' '}
                    {isVi
                      ? `Hôm nay đã hết khung giờ nhận đơn (trước giờ đóng cửa ${formatMin(scheduleMeta.closeMin)}), lịch đã tự động chuyển sang ngày mai (${formatDisplayDate(scheduleMeta.tomorrow)}).`
                      : `Today's pickup slots have ended; automatically scheduled for tomorrow (${formatDisplayDate(scheduleMeta.tomorrow)}).`}
                  </p>
                )}

                <label className="sp-label">{isVi ? 'Khung giờ nhận & trả *' : 'Pickup & delivery time *'}</label>
                <div className="sp-time-modes">
                  <button
                    type="button"
                    className={`sp-time-card${booking.timeMode === 'fixed' ? ' active' : ''}`}
                    onClick={() => setTimeMode('fixed')}
                  >
                    <div className="sp-time-card-head">
                      <strong>{isVi ? 'Giao trong 1 ngày' : '1-day delivery'}</strong>
                      <span className="sp-time-badge">
                        {isVi ? 'Miễn phí' : 'Free'}
                      </span>
                    </div>
                    <small>
                      {scheduleMeta.isSelectedToday && nowMin + PICKUP_LEAD_MIN > scheduleMeta.fixedStartMin
                        ? isVi
                          ? 'Nhận & giao trong vòng 24 giờ'
                          : 'Pickup & return within 24h'
                        : storeFixedSlot}
                    </small>
                  </button>

                  <button
                    type="button"
                    disabled={scheduleMeta.expressPickupOptions.length === 0}
                    className={`sp-time-card${booking.timeMode === 'express' ? ' active' : ''}${scheduleMeta.expressPickupOptions.length === 0 ? ' is-disabled' : ''}`}
                    onClick={() => setTimeMode('express')}
                  >
                    <div className="sp-time-card-head">
                      <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <IconBolt size={14} style={{ color: '#069494' }} /> {isVi ? 'Giao siêu tốc' : 'Express delivery'}
                      </strong>
                      <span className="sp-time-badge is-express">
                        {storeExpressFee > 0 ? `+${storeExpressFee.toLocaleString('vi-VN')}₫` : (isVi ? 'Miễn phí' : 'Free')}
                      </span>
                    </div>
                    <small>{isVi ? 'Tự chọn giờ nhận & giao (cách ≥ 2h)' : 'Custom times (min 2h apart)'}</small>
                  </button>
                </div>

                {booking.timeMode === 'express' && (
                  <div className="sp-express-box">
                    <div className="sp-row">
                      <div>
                        <label className="sp-label">{isVi ? 'Giờ nhận đồ *' : 'Pickup time *'}</label>
                        <select value={booking.expressPickup} onChange={handleExpressPickupChange}>
                          {scheduleMeta.expressPickupOptions.map((m) => (
                            <option key={m} value={m}>{formatMin(m)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="sp-label">{isVi ? 'Giờ giao trả *' : 'Delivery time *'}</label>
                        <select value={booking.expressDelivery} onChange={handleExpressDeliveryChange}>
                          {expressDeliveryOptions.map((m) => (
                            <option key={m} value={m}>{formatMin(m)}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <p className="sp-express-hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <IconClock size={14} />
                      <span>
                        {isVi
                          ? `Nhận & giao cách nhau ${expressGapHours} tiếng (trong giờ mở cửa ${store.hours})`
                          : `${expressGapHours}h turnaround (within store hours ${store.hours})`}
                      </span>
                    </p>
                  </div>
                )}

                <div className="sp-row">
                  <div>
                    <label className="sp-label">{isVi ? 'Họ *' : 'Last name *'}</label>
                    <input name="lastName" value={booking.lastName} onChange={onBookingChange} required placeholder={isVi ? 'Nguyễn' : 'Smith'} />
                  </div>
                  <div>
                    <label className="sp-label">{isVi ? 'Tên *' : 'First name *'}</label>
                    <input name="firstName" value={booking.firstName} onChange={onBookingChange} required placeholder={isVi ? 'An' : 'John'} />
                  </div>
                </div>

                <div className="sp-row">
                  <div>
                    <label className="sp-label">{isVi ? 'Số điện thoại *' : 'Phone *'}</label>
                    <input type="tel" name="phone" value={booking.phone} onChange={onBookingChange} required placeholder="0912 345 678" />
                  </div>
                  <div>
                    <label className="sp-label">Email *</label>
                    <input type="email" name="email" value={booking.email} onChange={onBookingChange} required placeholder="email@gmail.com" />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <label className="sp-label" style={{ margin: 0 }}>{isVi ? 'Địa chỉ nhận đồ *' : 'Pickup address *'}</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={locating}
                      onClick={async () => {
                        const loc = await detectCurrentLocation({ silent: false });
                        if (loc && !loc.isLowAccuracy && loc.address) {
                          userEditedAddressRef.current = false;
                          setBooking((b) => ({ ...b, address: loc.address }));
                          setShowAddrSuggestions(false);
                        }
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '5px 11px',
                        borderRadius: 999,
                        border: '1px solid #0ab8b8',
                        background: '#f0fdfa',
                        color: '#046e6e',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: locating ? 'wait' : 'pointer',
                      }}
                    >
                      {locating ? (
                        <>
                          <IconSpinner size={13} />
                          <span>{isVi ? 'Đang định vị...' : 'Locating...'}</span>
                        </>
                      ) : (
                        <>
                          <IconCrosshair size={13} />
                          <span>{isVi ? 'Định vị' : 'Locate'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    name="address"
                    value={booking.address}
                    autoComplete="off"
                    onFocus={() => {
                      if (booking.address.trim().length >= 2) {
                        setShowAddrSuggestions(true);
                      }
                    }}
                    onBlur={() => setTimeout(() => setShowAddrSuggestions(false), 180)}
                    onChange={(e) => {
                      userEditedAddressRef.current = true;
                      setShowAddrSuggestions(true);
                      onBookingChange(e);
                    }}
                    required
                    minLength={5}
                    placeholder={
                      locating && !booking.address
                        ? isVi
                          ? 'Đang tự động lấy vị trí hiện tại...'
                          : 'Automatically detecting current location...'
                        : isVi
                        ? 'Số nhà, hẻm, tên đường, phường, quận'
                        : 'Street, ward, district'
                    }
                    style={{ width: '100%' }}
                  />
                  {showAddrSuggestions && addrSuggestions.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        background: '#ffffff',
                        border: '1px solid #bfe3e3',
                        borderRadius: 12,
                        boxShadow: '0 12px 28px rgba(15, 41, 41, 0.14)',
                        zIndex: 50,
                        maxHeight: 210,
                        overflowY: 'auto',
                      }}
                    >
                      {addrSuggestions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onMouseDown={async (e) => {
                            e.preventDefault();
                            userEditedAddressRef.current = true;
                            setBooking((b) => ({ ...b, address: item.shortLabel }));
                            setShowAddrSuggestions(false);
                            setAddrSuggestions([]);
                            const detail = await resolvePlaceDetailVN(item);
                            if (detail && typeof detail.lat === 'number' && typeof detail.lng === 'number') {
                              setLocationFromAddress({
                                lat: detail.lat,
                                lng: detail.lng,
                                address: item.shortLabel || detail.address,
                              });
                            }
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '9px 12px',
                            border: 'none',
                            borderBottom: '1px solid #f1f5f9',
                            background: 'transparent',
                            fontSize: 13,
                            color: '#0f2929',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 8,
                          }}
                        >
                          <IconPin size={15} style={{ color: '#069494', marginTop: 2 }} />
                          <span>{item.shortLabel}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {(locError || locWarning) && !usableUserLocation && (
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: '#92400e', background: '#fef3c7', padding: '6px 10px', borderRadius: 8, border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <IconAlert size={14} /> <span>{locError || locWarning}</span>
                  </p>
                )}

                <div style={{ marginTop: 14, marginBottom: 14 }}>
                  <label className="sp-label" style={{ marginBottom: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <IconScale size={15} style={{ color: '#069494' }} />
                    <span>{isVi ? 'Ước lượng ký đồ' : 'Estimated weight'}</span>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginBottom: 14 }}>
                    {WEIGHT_OPTIONS.map((opt) => {
                      const active = (booking.estimatedWeight || WEIGHT_OPTIONS[0].value) === opt.value;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBooking((b) => ({ ...b, estimatedWeight: opt.value }))}
                          aria-pressed={active}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            padding: '9px 12px',
                            borderRadius: 12,
                            border: active ? '1.5px solid #069494' : '1.5px solid #d5ebeb',
                            background: active ? '#e6f8f8' : '#ffffff',
                            color: active ? '#046e6e' : '#1e293b',
                            fontWeight: active ? 700 : 500,
                            fontSize: 13.5,
                            cursor: 'pointer',
                          }}
                        >
                          <OptionIconChip Icon={opt.Icon} active={active} />
                          <span>{isVi ? opt.vi : opt.en}</span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="sp-label" style={{ marginBottom: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <IconBottle size={15} style={{ color: '#069494' }} />
                    <span>{isVi ? 'Chọn nước giặt' : 'Choose detergent'}</span>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8, marginBottom: 14 }}>
                    {DETERGENT_OPTIONS.map((opt) => {
                      const active = (booking.detergent || DETERGENT_OPTIONS[0].value) === opt.value;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBooking((b) => ({ ...b, detergent: opt.value }))}
                          aria-pressed={active}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            padding: '9px 12px',
                            borderRadius: 12,
                            border: active ? '1.5px solid #069494' : '1.5px solid #d5ebeb',
                            background: active ? '#e6f8f8' : '#ffffff',
                            color: active ? '#046e6e' : '#1e293b',
                            fontWeight: active ? 700 : 500,
                            fontSize: 13,
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                        >
                          <OptionIconChip Icon={opt.Icon} active={active} />
                          <span style={{ lineHeight: 1.25 }}>{isVi ? opt.vi : opt.en}</span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="sp-label" style={{ marginBottom: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <IconFlower size={15} style={{ color: '#069494' }} />
                    <span>{isVi ? 'Chọn nước xả vải' : 'Choose fabric softener'}</span>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
                    {SOFTENER_OPTIONS.map((opt) => {
                      const active = (booking.softener || SOFTENER_OPTIONS[0].value) === opt.value;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBooking((b) => ({ ...b, softener: opt.value }))}
                          aria-pressed={active}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            padding: '9px 12px',
                            borderRadius: 12,
                            border: active ? '1.5px solid #069494' : '1.5px solid #d5ebeb',
                            background: active ? '#e6f8f8' : '#ffffff',
                            color: active ? '#046e6e' : '#1e293b',
                            fontWeight: active ? 700 : 500,
                            fontSize: 13,
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                        >
                          <OptionIconChip Icon={opt.Icon} active={active} muted={Boolean(opt.muted)} />
                          <span style={{ lineHeight: 1.25 }}>{isVi ? opt.vi : opt.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="sp-label">{isVi ? 'Ghi chú' : 'Notes'}</label>
                <textarea name="notes" rows={3} value={booking.notes} onChange={onBookingChange} placeholder={isVi ? 'Yêu cầu đặc biệt, loại vải cần lưu ý...' : 'Special requests...'} />

                <div
                  style={{
                    marginTop: 14,
                    marginBottom: 14,
                    padding: '14px 16px',
                    borderRadius: 14,
                    background: 'linear-gradient(135deg, #f0fdfa 0%, #f8fafc 100%)',
                    border: '1.5px solid #99e2e2',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 15,
                      color: '#0f766e',
                      fontWeight: 800,
                    }}
                  >
                    <span>{isVi ? 'Tổng chi phí' : 'Total cost'}</span>
                    <span>{totalShippingFee.toLocaleString('vi-VN')}₫</span>
                  </div>
                  {!shippingInfo.hasDistance && (
                    <button
                      type="button"
                      onClick={() => detectCurrentLocation({ silent: false })}
                      disabled={locating}
                      style={{
                        alignSelf: 'flex-start',
                        padding: '7px 12px',
                        borderRadius: 10,
                        border: '1px solid #0ab8b8',
                        background: '#ffffff',
                        color: '#0f766e',
                        fontWeight: 700,
                        fontSize: 12.5,
                        cursor: locating ? 'wait' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      {locating ? (
                        <>
                          <IconSpinner size={13} />
                          <span>{isVi ? 'Đang định vị...' : 'Locating...'}</span>
                        </>
                      ) : (
                        <>
                          <IconPin size={13} />
                          <span>{isVi ? 'Lấy vị trí hiện tại để tính phí' : 'Detect location for fee'}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <button type="submit" className="sp-btn sp-btn-primary sp-btn-block" disabled={loading}>
                  {Ic.calendar}<span>{loading ? (isVi ? 'Đang gửi...' : 'Sending...') : (isVi ? 'Xác nhận đặt lịch' : 'Confirm booking')}</span>
                </button>
              </form>
            ) : !isAuthenticated || !user ? (
              <div
                style={{
                  padding: '28px 20px',
                  borderRadius: 16,
                  background: '#f4fbfb',
                  border: '1.5px dashed #99e2e2',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: 52,
                    height: 52,
                    margin: '0 auto 12px',
                    borderRadius: '50%',
                    background: '#e0f5f5',
                    color: '#069494',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconLock size={24} />
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: 17.5, fontWeight: 800, color: '#0f2929' }}>
                  {isVi ? 'Đăng nhập để liên hệ cửa hàng' : 'Sign in to contact store'}
                </h3>
                <p style={{ margin: '0 auto 18px', maxWidth: 380, fontSize: 13.5, color: '#475569', lineHeight: 1.55 }}>
                  {isVi
                    ? `Vui lòng đăng nhập hoặc đăng ký tài khoản để gửi lời nhắn và nhận phản hồi trực tiếp từ ${name}.`
                    : `Please sign in or create an account to send messages and receive replies from ${name}.`}
                </p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <Link
                    to="/login"
                    state={{
                      from: `/stores/${store.id}`,
                      requireAuthNotice: true,
                      authNotice: isVi
                        ? 'Vui lòng đăng nhập hoặc đăng ký tài khoản để liên hệ cửa hàng.'
                        : 'Please sign in or register to contact the store.',
                    }}
                    className="sp-btn sp-btn-primary"
                    style={{ textDecoration: 'none' }}
                  >
                    <span>{isVi ? 'Đăng nhập' : 'Sign in'}</span>
                  </Link>
                  <Link
                    to="/register"
                    state={{ from: `/stores/${store.id}` }}
                    className="sp-btn"
                    style={{
                      textDecoration: 'none',
                      border: '1.5px solid #0d9488',
                      background: '#ffffff',
                      color: '#0d9488',
                      fontWeight: 700,
                    }}
                  >
                    <span>{isVi ? 'Đăng ký tài khoản' : 'Create account'}</span>
                  </Link>
                </div>
              </div>
            ) : (
              <form className="sp-form" onSubmit={submitContact}>
                <p className="sp-form-note">
                  {isVi ? 'Gửi lời nhắn tới' : 'Sending message to'} <strong>{name}</strong>
                </p>
                <label className="sp-label">{isVi ? 'Họ và tên *' : 'Full name *'}</label>
                <input name="name" value={contact.name} onChange={onContactChange} required minLength={2} />
                <div className="sp-row">
                  <div>
                    <label className="sp-label">Email *</label>
                    <input type="email" name="email" value={contact.email} onChange={onContactChange} required />
                  </div>
                  <div>
                    <label className="sp-label">{isVi ? 'Số điện thoại' : 'Phone'}</label>
                    <input type="tel" name="phone" value={contact.phone} onChange={onContactChange} />
                  </div>
                </div>
                <label className="sp-label">{isVi ? 'Nội dung *' : 'Message *'}</label>
                <textarea name="message" rows={6} value={contact.message} onChange={onContactChange} required placeholder={isVi ? `Bạn cần ${store.name} hỗ trợ điều gì?` : `How can ${store.nameEn} help?`} />
                <button type="submit" className="sp-btn sp-btn-primary sp-btn-block" disabled={loading}>
                  {Ic.chat}<span>{loading ? (isVi ? 'Đang gửi...' : 'Sending...') : (isVi ? 'Gửi liên hệ' : 'Send message')}</span>
                </button>
              </form>
            )}

            {result && !(result.type === 'ok' && tab === 'booking') && (
              <div className={`sp-feedback ${result.type === 'ok' ? 'is-ok' : 'is-err'}`}>{result.text}</div>
            )}

            {tab === 'contact' && isAuthenticated && user && (
              <div className="sp-thread-box">
                <div className="sp-thread-head">
                  <h3>{isVi ? `Phản hồi từ ${name}` : `Replies from ${name}`}</h3>
                  <button
                    type="button"
                    className="sp-thread-refresh"
                    onClick={() => loadStoreContactThread(true)}
                    disabled={threadLoading}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <IconRefresh size={13} />
                    <span>{threadLoading ? (isVi ? 'Đang tải...' : 'Loading...') : (isVi ? 'Làm mới' : 'Refresh')}</span>
                  </button>
                </div>

                {storeThread.length === 0 ? (
                  <p className="sp-thread-empty">
                    {isVi
                      ? 'Khi bạn gửi lời nhắn tới cửa hàng, câu trả lời của cửa hàng sẽ hiển thị trực tiếp tại đây.'
                      : 'Once you send a message, replies from the store will appear right here.'}
                  </p>
                ) : (
                  <div className="sp-thread-list">
                    {storeThread.map((item) => {
                      const replies = Array.isArray(item.replies) ? item.replies : [];
                      return (
                        <div key={item._id} className="sp-thread-item">
                          <div className="sp-thread-msg">
                            <div className="sp-thread-meta">
                              <strong>{isVi ? 'Bạn đã gửi' : 'You sent'}</strong>
                              <span>{item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : ''}</span>
                            </div>
                            <p>{item.message}</p>
                            <span className={`sp-thread-status ${replies.length > 0 || item.status === 'PROCESSED' ? 'is-replied' : 'is-pending'}`}>
                              {replies.length > 0
                                ? (isVi ? `Đã phản hồi (${replies.length})` : `Replied (${replies.length})`)
                                : item.status === 'PROCESSED'
                                  ? (isVi ? 'Cửa hàng đã xem / xử lý' : 'Processed')
                                  : (isVi ? 'Đang chờ cửa hàng trả lời' : 'Waiting for store reply')}
                            </span>
                          </div>

                          {replies.length > 0 && (
                            <div className="sp-thread-replies">
                              {replies.map((r) => (
                                <div key={r.id || r.createdAt} className="sp-thread-reply">
                                  <div className="sp-thread-meta">
                                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                      <IconStore size={13} /> {r.senderName || name}
                                    </strong>
                                    <span>{r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN') : ''}</span>
                                  </div>
                                  <p>{r.text}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ===== HÌNH ẢNH CỬA HÀNG ===== */}
          {gallery.length > 0 && (
            <div className="sp-card sp-gallery-card">
              <div className="sp-gallery-head">
                <h2 className="sp-h2">{isVi ? 'Hình ảnh cửa hàng' : 'Store photos'}</h2>
                <span className="sp-gallery-count">
                  {activePhotoIdx + 1} / {gallery.length}
                </span>
              </div>

              <div className="sp-gallery-main">
                <img
                  src={gallery[activePhotoIdx] || gallery[0]}
                  alt={`${name} - ${activePhotoIdx + 1}`}
                />
              </div>

              <div className="sp-gallery-thumbs">
                {gallery.map((photoUrl, idx) => (
                  <button
                    key={photoUrl}
                    type="button"
                    className={`sp-gallery-thumb${idx === activePhotoIdx ? ' active' : ''}`}
                    onClick={() => setActivePhotoIdx(idx)}
                    aria-label={`${isVi ? 'Xem ảnh' : 'View photo'} ${idx + 1}`}
                  >
                    <img src={photoUrl} alt={`${name} ${idx + 1}`} loading="lazy" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===== ĐÁNH GIÁ CỬA HÀNG (CHỈ KHI ĐÃ NHẬN ÁO QUẦN GIẶT XONG) ===== */}
      <section className="sp-container srv-section">
        <div className="srv-section-head">
          <div>
            <h2 className="sp-h2" style={{ marginBottom: 4 }}>
              {isVi ? `Đánh giá khách hàng về ${name}` : `Verified Reviews for ${name}`}
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: '#64748b' }}>
              {isVi
                ? 'Chỉ những khách hàng đã nhận được áo quần giặt xong tại cửa hàng mới có thể gửi đánh giá.'
                : 'Only customers who have received their completed laundry from this store can submit a review.'}
            </p>
          </div>
          <span className="srv-summary-pill">
            ★ {reviewMeta.averageRating ?? store.rating ?? (isVi ? 'Mới' : 'New')} · {reviewMeta.count || store.reviewsCount || 0}{' '}
            {isVi ? 'đánh giá' : 'reviews'}
          </span>
        </div>

        {reviewEligibility.canReview ? (
          <StoreReviewBox
            storeName={name}
            eligibleBookings={reviewEligibility.eligibleBookings}
            onSubmitted={loadStoreReviews}
            isVi={isVi}
          />
        ) : (
          <div className="srv-locked" style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <IconStar size={16} style={{ marginTop: 2, color: '#d97706' }} />
            <span>
            {!isAuthenticated
              ? isVi
                ? 'Vui lòng đăng nhập tài khoản khách hàng và hoàn tất đơn giặt tại cửa hàng để có thể đánh giá.'
                : 'Please sign in as a customer with a completed order at this store to leave a review.'
              : reviewEligibility.completedCount > 0
              ? isVi
                ? 'Bạn đã gửi đánh giá cho toàn bộ đơn hàng đã nhận đồ xong tại cửa hàng này.'
                : 'You have already reviewed all of your completed orders at this store.'
              : isVi
              ? `Bạn chỉ có thể đánh giá ${name} sau khi đơn giặt chuyển sang Hoàn thành và bạn đã nhận lại áo quần.`
              : `You can review ${name} once your laundry order is completed and delivered back to you.`}
            </span>
          </div>
        )}

        <div className="srv-controls">
          <div className="srv-filter-group" role="tablist" aria-label={isVi ? 'Lọc theo số sao' : 'Filter by star rating'}>
            <button
              type="button"
              role="tab"
              aria-selected={reviewFilter === 'ALL'}
              className={`srv-pill${reviewFilter === 'ALL' ? ' active' : ''}`}
              onClick={() => setReviewFilter('ALL')}
            >
              {isVi ? `Tất cả (${reviewStats.all})` : `All (${reviewStats.all})`}
            </button>
            {[5, 4, 3, 2, 1].map((star) => (
              <button
                key={star}
                type="button"
                role="tab"
                aria-selected={reviewFilter === star}
                className={`srv-pill${reviewFilter === star ? ' active' : ''}`}
                onClick={() => setReviewFilter(star)}
              >
                <span className="srv-pill-star" aria-hidden="true">★</span>
                <span>{isVi ? `${star} sao (${reviewStats[star]})` : `${star}★ (${reviewStats[star]})`}</span>
              </button>
            ))}
          </div>
        </div>

        {storeReviews.length === 0 ? (
          <p style={{ color: '#64748b', fontSize: 13.5, marginTop: 16 }}>
            {isVi ? 'Chưa có đánh giá nào được gửi sau khi nhận đồ.' : 'No completed-order reviews yet.'}
          </p>
        ) : displayedReviews.length === 0 ? (
          <p className="srv-empty-filter">
            {isVi
              ? `Chưa có đánh giá ${reviewFilter} sao nào.`
              : `No ${reviewFilter}-star reviews yet.`}
          </p>
        ) : (
          <div className="srv-list">
            {displayedReviews.map((rev) => {
              const score = Math.min(5, Math.max(1, Number(rev.rating) || 5));
              const sentiment =
                score >= 4
                  ? { cls: 'is-good', text: isVi ? 'Đánh giá tốt' : 'Good' }
                  : score === 3
                  ? { cls: 'is-medium', text: isVi ? 'Trung bình' : 'Average' }
                  : { cls: 'is-bad', text: isVi ? 'Đánh giá xấu' : 'Poor' };
              return (
                <article key={rev._id} className="srv-item">
                  <div className="srv-item-top">
                    <div className="srv-author">
                      <div className="srv-avatar">
                        {rev.customerAvatar ? (
                          <img src={rev.customerAvatar} alt={rev.customerName} />
                        ) : (
                          (rev.customerName || 'K').charAt(0).toUpperCase()
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: 13.5, color: '#0f2929' }}>{rev.customerName}</strong>
                        <span style={{ fontSize: 11.5, color: '#64748b' }}>
                          ✓ {rev.orderCode} • {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                        </span>
                      </div>
                    </div>
                    <div className="srv-rating-col">
                      <span className="srv-done-stars" aria-label={`${score}/5 sao`}>
                        {'★'.repeat(score)}
                        <span className="srv-empty-stars">{'☆'.repeat(5 - score)}</span>
                      </span>
                      <span className={`srv-sentiment ${sentiment.cls}`}>{sentiment.text}</span>
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#334155', lineHeight: 1.55 }}>{rev.comment}</p>
                  {rev.serviceType && (
                    <span style={{ fontSize: 11.5, color: '#069494', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <IconBasket size={13} /> {rev.serviceType}
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== CHI NHÁNH ĐỀ XUẤT CHO BẠN ===== */}
      <section className="sp-container sp-others">
        <h2 className="sp-h2">
          {isVi ? 'Chi nhánh đề xuất cho bạn' : 'Recommended stores'}
        </h2>
        <div className="sp-others-grid">
          {otherStores.map((s) => {
            const otherDist = formatDistance(s.distanceKm);
            return (
              <Link key={s.id} to={`/stores/${s.id}`} className="sp-other">
                {s.img ? (
                  <img src={s.img} alt={isVi ? s.name : s.nameEn} loading="lazy" />
                ) : (
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 12,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#e6f6f6',
                      color: '#069494',
                    }}
                  >
                    <IconStore size={24} />
                  </div>
                )}
                <div>
                  <strong>{isVi ? s.name : s.nameEn}</strong>
                  <span>{(isVi ? s.area : s.areaEn) || s.address}</span>
                  <em>
                    ★ {s.rating ?? (isVi ? 'Mới' : 'New')}
                    {otherDist ? ` • ${otherDist}` : ''}
                  </em>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
};

export default StorePage;
