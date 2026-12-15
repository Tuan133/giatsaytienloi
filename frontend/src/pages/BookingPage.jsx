import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useUserLocation } from '../context/LocationContext';
import { searchAddressVN, resolvePlaceDetailVN } from '../utils/geocoding';
import { enrichAndSortStoresByDistance, calculateDistanceKm, formatDistance, calculateDistanceShippingFee } from '../data/stores';
import { submitBookingAPI } from '../services/api';
import { usePublicStores } from '../hooks/usePublicStores';
import PaymentQRPanel from '../components/PaymentQRPanel';
import {
  IconPin,
  IconCrosshair,
  IconMap,
  IconAlert,
  IconSpinner,
  IconBottle,
  IconLeaf,
  IconFlower,
  IconShield,
  IconBubbles,
  IconGift,
  IconSun,
  IconBabyCare,
  IconBan,
  IconBolt,
  IconTruck,
  IconClock,
} from '../components/AppIcons';

const MapPickerModal = lazy(() => import('../components/MapPickerModal'));

const BookingPage = () => {
  const location = useLocation();
  const branchFromState = location.state?.selectedBranch;
  const { t, lang } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const {
    userLocation,
    locating,
    locError,
    locWarning,
    detectCurrentLocation,
    setLocationFromAddress,
    setLocationFromMap,
  } = useUserLocation();
  const usableUserLocation = userLocation && !userLocation.isLowAccuracy ? userLocation : null;
  const userEditedAddressRef = useRef(false);
  const autoLocateStepRef = useRef(false);
  const [addrSuggestions, setAddrSuggestions] = useState([]);
  const [showAddrSuggestions, setShowAddrSuggestions] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const stores = usePublicStores();
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [orderCode, setOrderCode] = useState('');
  const [createdPaymentMeta, setCreatedPaymentMeta] = useState({ amount: 0, storeName: '' });
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const vnTodayStr = vnNow.toISOString().slice(0, 10);
  const vnTomorrowStr = new Date(vnNow.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const vnMaxDateStr = new Date(vnNow.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const vnNowMin = vnNow.getUTCHours() * 60 + vnNow.getUTCMinutes();

  const SCHEDULE_SLOTS = [
    { value: '08:00 - 11:00', startMin: 8 * 60 },
    { value: '11:00 - 14:00', startMin: 11 * 60 },
    { value: '14:00 - 17:00', startMin: 14 * 60 },
    { value: '17:00 - 20:00', startMin: 17 * 60 },
  ];
  const nextTodaySlot = SCHEDULE_SLOTS.find((s) => s.startMin > vnNowMin + 15);
  const defaultScheduleDate = nextTodaySlot ? vnTodayStr : vnTomorrowStr;
  const defaultScheduleSlot = nextTodaySlot ? nextTodaySlot.value : SCHEDULE_SLOTS[0].value;

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: usableUserLocation?.address || '',
    pickupDate: defaultScheduleDate,
    pickupTime: defaultScheduleSlot,
    detergent: '',
    softener: '',
    deliverySpeed: 'standard',
    expressFee: 0,
    notes: '',
  });

  const sortedStores = enrichAndSortStoresByDistance(stores, usableUserLocation);
  const firstOpenStore = sortedStores.find((s) => s.isOpen !== false) || sortedStores[0] || stores[0];
  const activeStore = stores.find((s) => s.id === selectedStoreId) || firstOpenStore;
  const activeExpressRate = typeof activeStore?.expressFee === 'number' ? activeStore.expressFee : 30000;
  const activeDistanceKm =
    usableUserLocation && typeof activeStore?.lat === 'number' && typeof activeStore?.lng === 'number'
      ? calculateDistanceKm(usableUserLocation.lat, usableUserLocation.lng, activeStore.lat, activeStore.lng)
      : typeof activeStore?.distanceKm === 'number'
        ? activeStore.distanceKm
        : null;
  const activeDistLabel = formatDistance(activeDistanceKm);
  const shippingInfo = calculateDistanceShippingFee(activeDistanceKm);
  const expressSurcharge = form.deliverySpeed === 'express' ? activeExpressRate : 0;
  const totalFee = shippingInfo.fee + expressSurcharge;

  useEffect(() => {
    if (selectedStoreId) return;
    if (branchFromState) {
      const matched = stores.find(
        (s) =>
          (s.id === branchFromState || s.name === branchFromState || s.nameEn === branchFromState) &&
          s.isOpen !== false
      );
      if (matched) {
        setSelectedStoreId(matched.id);
        return;
      }
    }
    if (firstOpenStore?.id) {
      setSelectedStoreId(firstOpenStore.id);
    }
  }, [branchFromState, stores, firstOpenStore, selectedStoreId]);

  useEffect(() => {
    if (!userEditedAddressRef.current && usableUserLocation?.address) {
      setForm((f) => (f.address === usableUserLocation.address ? f : { ...f, address: usableUserLocation.address }));
    }
  }, [usableUserLocation?.address]);

  useEffect(() => {
    if (step !== 1) {
      autoLocateStepRef.current = false;
      return;
    }
    if (!autoLocateStepRef.current && !usableUserLocation?.address && !locating && !userEditedAddressRef.current) {
      autoLocateStepRef.current = true;
      detectCurrentLocation({ silent: true });
    }
  }, [step, usableUserLocation?.address, locating, detectCurrentLocation]);

  // Gợi ý địa chỉ nhanh khi người dùng gõ tay
  useEffect(() => {
    if (!showAddrSuggestions) return;
    const q = (form.address || '').trim();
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
  }, [form.address, showAddrSuggestions, usableUserLocation]);
  // Track which fields were auto-filled from account
  const [autoFilledFields, setAutoFilledFields] = useState([]);

  const STEPS = [t.bookingPage.step1, t.bookingPage.step2, t.bookingPage.step3];

  const serviceTypes = [
    {
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="2" width="18" height="20" rx="3"/>
          <circle cx="12" cy="13" r="5"/>
          <path d="M12 10a3 3 0 0 0-3 3"/>
          <circle cx="7" cy="5" r="1" fill="currentColor"/>
          <circle cx="10" cy="5" r="1" fill="currentColor"/>
        </svg>
      ),
      label: t.header.domestic
    },
    {
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>
          <path d="m12 11 2 2 4-4"/>
        </svg>
      ),
      label: t.header.dryCleaning
    },
    {
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 4v16"/>
          <path d="M2 8h18a2 2 0 0 1 2 2v10"/>
          <path d="M2 17h20"/>
          <path d="M6 8v9"/>
        </svg>
      ),
      label: t.header.linen
    },
  ];

  const detergentOptions = [
    {
      id: 'eco',
      icon: <IconLeaf size={20} style={{ color: '#069494' }} />,
      nameVi: 'Nước Giặt Organic Sinh Học',
      nameEn: 'Eco-Friendly Bio Detergent',
      descVi: 'Chiết xuất thực vật tự nhiên, an toàn cho da nhạy cảm & em bé, bảo vệ môi trường.',
      descEn: 'Plant-based botanical formula, 100% hypoallergenic and gentle for all sensitive skins.',
      badgeVi: 'Khuyên Dùng',
      badgeEn: 'Recommended',
    },
    {
      id: 'perfume',
      icon: <IconFlower size={20} style={{ color: '#069494' }} />,
      nameVi: 'Nước Giặt Hương Nước Hoa Cao Cấp',
      nameEn: 'Luxury Perfume Scent Detergent',
      descVi: 'Công nghệ vi nang lưu hương, lưu giữ hương thơm quý phái, thanh lịch suốt cả tuần.',
      descEn: 'Micro-encapsulated fragrance beads infusing long-lasting luxury perfume into fabrics.',
      badgeVi: 'Thơm Lâu',
      badgeEn: 'Long-Lasting',
    },
    {
      id: 'antibacterial',
      icon: <IconShield size={20} style={{ color: '#069494' }} />,
      nameVi: 'Nước Giặt Kháng Khuẩn Khử Mùi',
      nameEn: 'Antibacterial & Active Shield',
      descVi: 'Khử sạch 99.9% vi khuẩn và mùi ẩm mốc, tối ưu chuyên dụng cho đồ thể thao & văn phòng.',
      descEn: 'Eliminates 99.9% bacteria & deep sweat odors, ideal for activewear and daily office clothes.',
      badgeVi: 'Kháng Khuẩn',
      badgeEn: 'Active Shield',
    },
    {
      id: 'gentle',
      icon: <IconBubbles size={20} style={{ color: '#069494' }} />,
      nameVi: 'Nước Giặt Dịu Nhẹ Tiêu Chuẩn',
      nameEn: 'Classic Gentle Clean',
      descVi: 'Làm sạch sâu sợi vải êm dịu, giữ bền màu sắc ban đầu và mềm mại tự nhiên.',
      descEn: 'Deep gentle cleaning formula preserving natural fabric vibrancy and softness.',
      badgeVi: 'Tiêu Chuẩn',
      badgeEn: 'Standard',
    },
    {
      id: 'random-det',
      icon: <IconGift size={20} style={{ color: '#046e6e' }} />,
      nameVi: 'Bóc Túi Mù Ngẫu Nhiên',
      nameEn: 'Mystery Detergent (Surprise)',
      descVi: 'Hãy để giatsaytienloi chọn giúp bạn! Chúng tôi sẽ chọn loại phù hợp nhất với từng lần giặt.',
      descEn: 'Let giatsaytienloi surprise you! We pick the best formula tailored to each wash cycle.',
      badgeVi: 'Ngẫu Nhiên',
      badgeEn: 'Surprise',
      isMystery: true,
    },
  ];

  const softenerOptions = [
    {
      id: 'lavender',
      icon: <IconFlower size={18} style={{ color: '#069494' }} />,
      nameVi: 'Hương Oải Hương (Lavender Relax)',
      nameEn: 'Lavender French Relax',
      scentVi: 'Thảo mộc thư thái & dễ chịu',
      scentEn: 'Calming French botanical note',
    },
    {
      id: 'morning',
      icon: <IconSun size={18} style={{ color: '#069494' }} />,
      nameVi: 'Hương Nắng Ban Mai (Morning Fresh)',
      nameEn: 'Morning Sunlight Fresh',
      scentVi: 'Tươi mát, rạng rỡ ngày mới',
      scentEn: 'Crisp, uplifting morning scent',
    },
    {
      id: 'baby',
      icon: <IconBabyCare size={18} style={{ color: '#069494' }} />,
      nameVi: 'Dịu Nhẹ Em Bé (Baby Hypoallergenic)',
      nameEn: 'Baby Soft (Hypoallergenic)',
      scentVi: 'Không hương liệu, dịu êm tuyệt đối',
      scentEn: 'Fragrance-free, zero irritation',
    },
    {
      id: 'none',
      icon: <IconBan size={18} style={{ color: '#64748b' }} />,
      nameVi: 'Không Sử Dụng Nước Xả Vải',
      nameEn: 'No Fabric Softener',
      scentVi: 'Giữ nguyên độ tự nhiên của vải',
      scentEn: 'Pure natural wash only',
    },
    {
      id: 'random-soft',
      icon: <IconGift size={18} style={{ color: '#046e6e' }} />,
      nameVi: 'Bóc Túi Mù Ngẫu Nhiên',
      nameEn: 'Mystery Softener (Surprise)',
      scentVi: 'giatsaytienloi sẽ chọn mùi hương bất ngờ cho bạn',
      scentEn: 'giatsaytienloi picks a surprise scent just for you',
      isMystery: true,
    },
  ];

  const deliveryOptions = [
    {
      id: 'express',
      icon: <IconBolt size={18} style={{ color: '#069494' }} />,
      nameVi: 'Ưu tiên',
      nameEn: 'Priority Express',
      timeVi: '4 - 6 Giờ',
      timeEn: '4 - 6 Hours',
      descVi: 'Cam kết giao hàng đúng hẹn • Ưu tiên xử lý riêng biệt',
      descEn: 'Guaranteed on-time delivery • Priority dedicated processing',
      isHighlightDesc: true,
      feeVi: `+${activeExpressRate.toLocaleString('vi-VN')}₫`,
      feeEn: `+${activeExpressRate.toLocaleString('vi-VN')}₫`,
      isFree: false,
    },
    {
      id: 'standard',
      icon: <IconTruck size={18} style={{ color: '#069494' }} />,
      nameVi: 'Tiêu chuẩn',
      nameEn: 'Standard',
      timeVi: '24 Giờ',
      timeEn: '24 Hours',
      descVi: 'Giặt sấy, là phẳng & giao trả tận nơi chuẩn 24H',
      descEn: 'Washed, dried, folded & delivered to your door in 24H',
      isHighlightDesc: false,
      feeVi: 'Miễn phí',
      feeEn: 'Free',
      isFree: true,
    },
    {
      id: 'scheduled',
      icon: <IconClock size={18} style={{ color: '#069494' }} />,
      nameVi: 'Đặt giao sau',
      nameEn: 'Schedule For Later',
      timeVi: 'Theo lịch hẹn',
      timeEn: 'Custom Time Slot',
      descVi: 'Linh hoạt hẹn giờ lấy & giao đồ theo lịch rảnh của bạn',
      descEn: 'Choose pickup and delivery time slots that fit your day',
      isHighlightDesc: false,
      feeVi: 'Miễn phí',
      feeEn: 'Free',
      isFree: true,
    },
  ];

  // ── Auto-fill khi user đã đăng nhập và chuyển sang step 1 ──
  useEffect(() => {
    if (step === 1 && isAuthenticated && user) {
      const nameParts = (user.name || '').trim().split(' ');
      const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : nameParts[0] || '';
      const lastName  = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
      const filled = [];

      setForm(f => {
        const updated = { ...f };
        if (!f.firstName && firstName) { updated.firstName = firstName; filled.push('firstName'); }
        if (!f.lastName  && lastName)  { updated.lastName  = lastName;  filled.push('lastName');  }
        if (!f.email     && user.email) { updated.email    = user.email; filled.push('email');     }
        if (!f.phone     && user.phone) { updated.phone    = user.phone; filled.push('phone');     }
        if (!f.address   && !userEditedAddressRef.current && user.address) {
          updated.address = user.address;
          filled.push('address');
        }
        return updated;
      });

      if (filled.length > 0) setAutoFilledFields(filled);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isAuthenticated, user]);

  const handle = (e) => {
    const { name, value } = e.target;
    if (autoFilledFields.includes(name)) {
      setAutoFilledFields(prev => prev.filter(f => f !== name));
    }
    setForm((f) => {
      const next = { ...f, [name]: value };
      if (name === 'pickupDate' && value === vnTodayStr) {
        const curSlot = SCHEDULE_SLOTS.find((s) => s.value === f.pickupTime);
        if (!curSlot || curSlot.startMin <= vnNowMin) {
          if (nextTodaySlot) {
            next.pickupTime = nextTodaySlot.value;
          } else {
            next.pickupDate = vnTomorrowStr;
          }
        }
      }
      return next;
    });
  };

  // Toggle: click lại item đã chọn → bỏ chọn (tùy chọn, không bắt buộc)
  const setDetergent = (name) => setForm(f => ({ ...f, detergent: f.detergent === name ? '' : name }));
  const setSoftener  = (name) => setForm(f => ({ ...f, softener:  f.softener  === name ? '' : name }));
  const setDelivery = (speed) => setForm(f => ({
    ...f,
    deliverySpeed: speed,
    expressFee: speed === 'express' ? activeExpressRate : 0
  }));

  const submitBooking = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    const chosenStore = stores.find((s) => s.id === selectedStoreId) || firstOpenStore;
    if (chosenStore && chosenStore.isOpen === false) {
      setErrorMessage(
        lang === 'vi'
          ? 'Chi nhánh này hiện đang tạm nghỉ nhận đơn trực tuyến, vui lòng chọn chi nhánh khác!'
          : 'This branch is temporarily paused for online orders, please select another branch!'
      );
      return;
    }
    setLoading(true);
    const chosenExpressRate = typeof chosenStore?.expressFee === 'number' ? chosenStore.expressFee : 30000;
    try {
      let finalLat = typeof usableUserLocation?.lat === 'number' ? usableUserLocation.lat : null;
      let finalLng = typeof usableUserLocation?.lng === 'number' ? usableUserLocation.lng : null;
      let finalDistKm = activeDistanceKm;
      let finalShippingFee = shippingInfo.fee;

      const typedAddr = (form.address || '').trim();
      if (
        typedAddr.length >= 6 &&
        (!usableUserLocation || (userEditedAddressRef.current && usableUserLocation.address !== typedAddr))
      ) {
        try {
          const candidates = await searchAddressVN(
            typedAddr,
            typeof chosenStore?.lat === 'number' ? { lat: chosenStore.lat, lng: chosenStore.lng } : undefined
          );
          if (candidates?.length > 0) {
            const detail = await resolvePlaceDetailVN(candidates[0]);
            if (detail && typeof detail.lat === 'number' && typeof detail.lng === 'number') {
              finalLat = detail.lat;
              finalLng = detail.lng;
              finalDistKm =
                typeof chosenStore?.lat === 'number' && typeof chosenStore?.lng === 'number'
                  ? calculateDistanceKm(finalLat, finalLng, chosenStore.lat, chosenStore.lng)
                  : null;
              finalShippingFee = calculateDistanceShippingFee(finalDistKm).fee;
              setLocationFromAddress({ lat: finalLat, lng: finalLng, address: typedAddr });
            }
          }
        } catch {
          // ignore
        }
      }

      const res = await submitBookingAPI({
        serviceType: selected || (lang === 'vi' ? 'Giặt Ủi Gia Đình' : 'Domestic Laundry'),
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        address: typedAddr,
        pickupDate: form.deliverySpeed === 'scheduled' ? form.pickupDate : '',
        pickupTime:
          form.deliverySpeed === 'scheduled'
            ? form.pickupTime
            : form.deliverySpeed === 'express'
              ? 'Giao ưu tiên (4 - 6 giờ)'
              : 'Giao tiêu chuẩn (trong 24 giờ)',
        detergent: form.detergent,
        softener: form.softener,
        deliverySpeed: form.deliverySpeed,
        expressFee: form.deliverySpeed === 'express' ? chosenExpressRate : 0,
        customerLat: finalLat,
        customerLng: finalLng,
        distanceKm: typeof finalDistKm === 'number' ? Number(finalDistKm.toFixed(2)) : null,
        shippingFee: finalShippingFee,
        storeId: chosenStore?.id || 'store-1',
        storeName: chosenStore?.name || branchFromState || 'giatsaytienloi Bến Nghé',
        notes: chosenStore?.name
          ? (form.notes ? `[Chi nhánh: ${chosenStore.name}] ${form.notes}` : `[Chi nhánh: ${chosenStore.name}]`)
          : form.notes
      });
      if (res && res.orderCode) {
        setOrderCode(res.orderCode);
      }
      setCreatedPaymentMeta({
        confirmToken: res?.paymentConfirmToken || '',
        amount: typeof res?.data?.totalAmount === 'number' ? res.data.totalAmount : totalFee,
        storeName: chosenStore?.name || branchFromState || '',
      });
      setDone(true);
    } catch (err) {
      setErrorMessage(err.message || (lang === 'vi' ? 'Gửi yêu cầu thất bại. Vui lòng thử lại!' : 'Failed to submit quote request. Please try again!'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="booking-page">
      <div className="page-hero" style={{ padding: '50px 0', marginBottom: 0 }}>
        <div className="container">
          <h1 style={{ fontSize: '2rem', marginBottom: 8 }}>{t.bookingPage.heroTitle}</h1>
          <p>{t.bookingPage.heroSubtitle}</p>
        </div>
      </div>

      <div className="booking-container" style={{ paddingTop: 40 }}>
        {done ? (
          <div className="booking-card">
            <PaymentQRPanel
              orderCode={orderCode}
              confirmToken={createdPaymentMeta.confirmToken}
              amount={createdPaymentMeta.amount}
              storeName={createdPaymentMeta.storeName}
              lang={lang}
              onBookAnother={() => {
                setDone(false);
                setStep(0);
                setSelected('');
                setOrderCode('');
              }}
            />
          </div>
        ) : (
          <div className="booking-card">
            {branchFromState && (
              <div style={{
                background: '#f0fbfb',
                border: '1px solid #b3e0e0',
                color: '#046e6e',
                padding: '10px 16px',
                borderRadius: '12px',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                <IconPin size={16} style={{ color: '#069494' }} />
                <span>{lang === 'vi' ? 'Chi nhánh phục vụ:' : 'Selected Store:'} <strong>{branchFromState}</strong></span>
              </div>
            )}
            {/* Step indicators */}
            <div className="booking-steps">
              {STEPS.map((s, i) => (
                <div key={s} className="booking-step-indicator">
                  <div className={`step-dot ${i < step ? 'done' : i === step ? 'active' : ''}`}>
                    {i < step ? '✓' : i + 1}
                  </div>
                  {i < STEPS.length - 1 && <div className={`step-line ${i < step ? 'done' : ''}`} />}
                </div>
              ))}
            </div>

            {/* Step 0: Service Type */}
            {step === 0 && (
              <div>
                <h2>{t.bookingPage.selectServiceTitle}</h2>
                <p className="subtitle">{t.bookingPage.selectServiceSubtitle}</p>
                <div className="service-type-label">{t.bookingPage.step1}</div>
                <div className="service-options">
                  {serviceTypes.map(s => (
                    <div
                      key={s.label}
                      className={`service-option ${selected === s.label ? 'selected' : ''}`}
                      onClick={() => setSelected(s.label)}
                    >
                      <span className="service-option-icon">{s.icon}</span>
                      <span>{s.label}</span>
                    </div>
                  ))}
                </div>
                <div className="form-actions">
                  <button
                    className="btn-next"
                    onClick={() => selected && setStep(1)}
                    style={{ opacity: selected ? 1 : 0.5 }}
                  >
                    {t.bookingPage.btnContinue}
                  </button>
                </div>
              </div>
            )}

            {/* Step 1: Details & Options */}
            {step === 1 && (
              <form onSubmit={(e) => { e.preventDefault(); setStep(2); }}>
                <h2>{t.bookingPage.detailsTitle}</h2>
                <p className="subtitle">{t.bookingPage.detailsSubtitle}</p>

                {/* Auto-fill banner */}
                {isAuthenticated && autoFilledFields.length > 0 && (
                  <div style={{
                    display: 'flex', alignItems: 'flex-start', gap: 10,
                    background: 'linear-gradient(135deg, rgba(10,184,184,0.1), rgba(10,184,184,0.05))',
                    border: '1px solid rgba(10,184,184,0.3)', borderRadius: 12,
                    padding: '12px 16px', marginBottom: 24
                  }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}>
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--primary)', marginBottom: 2 }}>
                        {lang === 'vi' ? '✓ Đã tự động điền từ tài khoản của bạn' : '✓ Auto-filled from your account'}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-gray)', lineHeight: 1.5 }}>
                        {lang === 'vi'
                          ? 'Thông tin cá nhân đã được điền sẵn. Vui lòng kiểm tra lại trước khi tiếp tục.'
                          : 'Your personal details have been pre-filled. Please review them before continuing.'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Personal Information */}
                <div className="form-row">
                  <div className="form-group">
                    <label>
                      {t.bookingPage.firstName} <span className="required-star">*</span>
                      {autoFilledFields.includes('firstName') && (
                        <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--primary)', fontWeight: 600, verticalAlign: 'middle' }}>⚡ Tự động điền</span>
                      )}
                    </label>
                    <input
                      name="firstName" value={form.firstName} onChange={handle} required placeholder="John"
                      style={autoFilledFields.includes('firstName') ? { borderColor: 'var(--primary)', background: 'rgba(10,184,184,0.04)' } : {}}
                    />
                  </div>
                  <div className="form-group">
                    <label>
                      {t.bookingPage.lastName} <span className="required-star">*</span>
                      {autoFilledFields.includes('lastName') && (
                        <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--primary)', fontWeight: 600, verticalAlign: 'middle' }}>⚡ Tự động điền</span>
                      )}
                    </label>
                    <input
                      name="lastName" value={form.lastName} onChange={handle} required placeholder="Smith"
                      style={autoFilledFields.includes('lastName') ? { borderColor: 'var(--primary)', background: 'rgba(10,184,184,0.04)' } : {}}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>
                      {t.bookingPage.email} <span className="required-star">*</span>
                      {autoFilledFields.includes('email') && (
                        <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--primary)', fontWeight: 600, verticalAlign: 'middle' }}>⚡ Tự động điền</span>
                      )}
                    </label>
                    <input
                      name="email" type="email" value={form.email} onChange={handle} required placeholder="john@example.com"
                      style={autoFilledFields.includes('email') ? { borderColor: 'var(--primary)', background: 'rgba(10,184,184,0.04)' } : {}}
                    />
                  </div>
                  <div className="form-group">
                    <label>
                      {t.bookingPage.phone} <span className="required-star">*</span>
                      {autoFilledFields.includes('phone') && (
                        <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--primary)', fontWeight: 600, verticalAlign: 'middle' }}>⚡ Tự động điền</span>
                      )}
                    </label>
                    <input
                      name="phone" type="tel" value={form.phone} onChange={handle} required placeholder="0901 234 567"
                      style={autoFilledFields.includes('phone') ? { borderColor: 'var(--primary)', background: 'rgba(10,184,184,0.04)' } : {}}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>{lang === 'vi' ? 'Chi nhánh phục vụ' : 'Service Branch'}</label>
                  <select
                    value={selectedStoreId}
                    onChange={(e) => setSelectedStoreId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1.5px solid #d5ebeb',
                      fontSize: 14,
                      background: '#ffffff',
                      color: '#0f2929',
                    }}
                  >
                    {sortedStores.map((s) => {
                      const d = formatDistance(s.distanceKm);
                      const closed = s.isOpen === false;
                      return (
                        <option key={s.id} value={s.id} disabled={closed}>
                          {lang === 'vi' ? s.name : s.nameEn}
                          {d ? ` (${d})` : ''}
                          {closed ? (lang === 'vi' ? ' — Tạm nghỉ' : ' — Closed') : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <label style={{ margin: 0 }}>{t.bookingPage.address} <span className="required-star">*</span></label>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={locating}
                        onClick={async () => {
                          const loc = await detectCurrentLocation({ silent: false });
                          if (loc && !loc.isLowAccuracy && loc.address) {
                            userEditedAddressRef.current = false;
                            setForm((f) => ({ ...f, address: loc.address }));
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
                            <span>{lang === 'vi' ? 'Đang định vị...' : 'Locating...'}</span>
                          </>
                        ) : (
                          <>
                            <IconCrosshair size={13} />
                            <span>{lang === 'vi' ? 'Định vị' : 'Locate'}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapOpen(true)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '5px 11px',
                          borderRadius: 999,
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#0f2929',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <IconMap size={13} style={{ color: '#069494' }} />
                        <span>{lang === 'vi' ? 'Bản đồ' : 'Map'}</span>
                      </button>
                    </div>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      name="address"
                      value={form.address}
                      autoComplete="off"
                      onFocus={() => {
                        if ((form.address || '').trim().length >= 2) {
                          setShowAddrSuggestions(true);
                        }
                      }}
                      onBlur={() => setTimeout(() => setShowAddrSuggestions(false), 180)}
                      onChange={(e) => {
                        userEditedAddressRef.current = true;
                        setShowAddrSuggestions(true);
                        handle(e);
                      }}
                      required
                      placeholder={
                        locating && !form.address
                          ? lang === 'vi'
                            ? 'Đang tự động lấy vị trí hiện tại...'
                            : 'Automatically detecting current location...'
                          : lang === 'vi'
                          ? 'Số 123 Đường Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP.HCM'
                          : '123 Main Street, Suite 400, Central City'
                      }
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
                              setForm((f) => ({ ...f, address: item.shortLabel }));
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
                </div>

                {/* 1. Detergent Selection */}
                <div className="form-section-block">
                  <div className="form-section-title">
                    <IconBottle size={18} style={{ color: '#069494' }} /> {t.bookingPage.detergentTitle}
                    <span className="form-section-optional">{lang === 'vi' ? 'Tùy chọn' : 'Optional'}</span>
                  </div>
                  <div className="form-section-subtitle">{t.bookingPage.detergentSubtitle}</div>

                  <div className="laundry-grid-cards">
                    {detergentOptions.map(item => {
                      const itemName = lang === 'vi' ? item.nameVi : item.nameEn;
                      const itemDesc = lang === 'vi' ? item.descVi : item.descEn;
                      const itemBadge = lang === 'vi' ? item.badgeVi : item.badgeEn;
                      const isSelected = form.detergent === itemName;

                      return (
                        <div
                          key={item.id}
                          className={`laundry-card-choice ${isSelected ? 'active' : ''} ${item.isMystery ? 'mystery' : ''}`}
                          onClick={() => setDetergent(itemName)}
                        >
                          <span className="laundry-card-icon">{item.icon}</span>
                          <div className="laundry-card-header">
                            <span className="laundry-card-name">{itemName}</span>
                            <p className="laundry-card-desc">{itemDesc}</p>
                            {itemBadge && (
                              <span className={item.isMystery ? 'laundry-badge-mystery' : 'laundry-badge-recommend'}>{itemBadge}</span>
                            )}
                          </div>
                          <div className="laundry-card-check">
                            {isSelected ? '✓' : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Softener Fragrance Selection */}
                <div className="form-section-block">
                  <div className="form-section-title">
                    <IconFlower size={18} style={{ color: '#069494' }} /> {t.bookingPage.softenerTitle}
                    <span className="form-section-optional">{lang === 'vi' ? 'Tùy chọn' : 'Optional'}</span>
                  </div>
                  <div className="form-section-subtitle">{t.bookingPage.softenerSubtitle}</div>

                  <div className="softener-chips-grid">
                    {softenerOptions.map(item => {
                      const itemName = lang === 'vi' ? item.nameVi : item.nameEn;
                      const itemScent = lang === 'vi' ? item.scentVi : item.scentEn;
                      const isSelected = form.softener === itemName;

                      return (
                        <div
                          key={item.id}
                          className={`softener-chip ${isSelected ? 'active' : ''} ${item.isMystery ? 'mystery' : ''}`}
                          onClick={() => setSoftener(itemName)}
                        >
                          <span className="softener-chip-icon">{item.icon}</span>
                          <div className="softener-chip-text">
                            <span className="softener-chip-name">{itemName}</span>
                            <span className="softener-chip-scent">{itemScent}</span>
                          </div>
                          <div className="laundry-card-check">
                            {isSelected ? '✓' : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Delivery Method (Grab-style options list) */}
                <div className="form-section-block">
                  <div className="form-section-title">
                    <IconTruck size={18} style={{ color: '#069494' }} /> {t.bookingPage.deliveryTitle}
                  </div>
                  <div className="form-section-subtitle">{t.bookingPage.deliverySubtitle}</div>

                  <div className="grab-delivery-list">
                    {deliveryOptions.map(item => {
                      const itemName = lang === 'vi' ? item.nameVi : item.nameEn;
                      const itemTime = lang === 'vi' ? item.timeVi : item.timeEn;
                      const itemDesc = lang === 'vi' ? item.descVi : item.descEn;
                      const itemFee = lang === 'vi' ? item.feeVi : item.feeEn;
                      const isSelected = form.deliverySpeed === item.id;

                      return (
                        <div
                          key={item.id}
                          className={`grab-delivery-item ${isSelected ? 'active' : ''} ${item.id === 'express' ? 'grab-delivery--express' : ''}`}
                          onClick={() => setDelivery(item.id)}
                        >
                          <div className="grab-delivery-left">
                            <div className="grab-delivery-heading">
                              <span className="grab-delivery-name">{itemName}</span>
                              <span className="grab-delivery-icon">{item.icon}</span>
                              <span className="grab-delivery-dot">•</span>
                              <span className="grab-delivery-time">{itemTime}</span>
                              <span className="grab-delivery-info" title={itemDesc}>i</span>
                            </div>
                            {itemDesc && (
                              <div className={`grab-delivery-subtitle ${item.isHighlightDesc ? 'highlight' : ''}`}>
                                {itemDesc}
                              </div>
                            )}
                          </div>

                          <div className="grab-delivery-right">
                            <span className={`grab-delivery-fee ${item.isFree ? 'free' : ''}`}>
                              {itemFee}
                            </span>
                            <div className="grab-delivery-radio">
                              {isSelected ? '✓' : ''}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {form.deliverySpeed === 'scheduled' && (
                    <div
                      className="form-row"
                      style={{
                        marginTop: 14,
                        padding: '14px 16px',
                        borderRadius: 12,
                        background: '#f0fdfa',
                        border: '1px solid #99e2e2',
                      }}
                    >
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>{lang === 'vi' ? 'Ngày hẹn lấy đồ *' : 'Pickup Date *'}</label>
                        <input
                          type="date"
                          name="pickupDate"
                          min={nextTodaySlot ? vnTodayStr : vnTomorrowStr}
                          max={vnMaxDateStr}
                          value={form.pickupDate}
                          onChange={handle}
                          required
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>{lang === 'vi' ? 'Khung giờ hẹn *' : 'Time Slot *'}</label>
                        <select
                          name="pickupTime"
                          value={form.pickupTime}
                          onChange={handle}
                          style={{
                            width: '100%',
                            padding: '12px 14px',
                            borderRadius: 10,
                            border: '1.5px solid #d5ebeb',
                            background: '#ffffff',
                          }}
                        >
                          {SCHEDULE_SLOTS.map((sl) => {
                            const slotPast = form.pickupDate === vnTodayStr && sl.startMin <= vnNowMin;
                            return (
                              <option key={sl.value} value={sl.value} disabled={slotPast}>
                                {sl.value}{slotPast ? (lang === 'vi' ? ' (Đã qua)' : ' (Passed)') : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Distance-based shipping fee */}
                <div
                  style={{
                    marginBottom: 18,
                    padding: '14px 16px',
                    borderRadius: 14,
                    background: 'linear-gradient(135deg, #f0fdfa 0%, #f8fafc 100%)',
                    border: '1.5px solid #99e2e2',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 14, color: '#0f2929' }}>
                      🚚 {lang === 'vi' ? 'Phí giao nhận theo khoảng cách' : 'Distance Delivery Fee'}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        padding: '3px 10px',
                        borderRadius: 999,
                        background: activeDistLabel ? '#ccfbf1' : '#f1f5f9',
                        color: activeDistLabel ? '#0f766e' : '#64748b',
                      }}
                    >
                      {activeDistLabel ? `📍 ${activeDistLabel}` : (lang === 'vi' ? 'Chưa định vị' : 'No GPS')}
                    </span>
                  </div>

                  {shippingInfo.hasDistance ? (
                    <div style={{ fontSize: 13, color: '#334155', display: 'grid', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{lang === 'vi' ? '1 – 2 km đầu' : 'First 1 – 2 km'}</span>
                        <strong>{shippingInfo.baseFee.toLocaleString('vi-VN')}₫</strong>
                      </div>
                      {shippingInfo.extraKm > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>
                            {lang === 'vi'
                              ? `+ ${shippingInfo.extraKm} km tiếp theo (5.000₫/km)`
                              : `+ ${shippingInfo.extraKm} extra km (5,000₫/km)`}
                          </span>
                          <strong>+{shippingInfo.extraFee.toLocaleString('vi-VN')}₫</strong>
                        </div>
                      )}
                      {expressSurcharge > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b45309' }}>
                          <span>{lang === 'vi' ? 'Phụ phí giao siêu tốc' : 'Express surcharge'}</span>
                          <strong>+{expressSurcharge.toLocaleString('vi-VN')}₫</strong>
                        </div>
                      )}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          paddingTop: 7,
                          marginTop: 3,
                          borderTop: '1px dashed #99e2e2',
                          fontSize: 14,
                          color: '#0f766e',
                          fontWeight: 800,
                        }}
                      >
                        <span>{lang === 'vi' ? 'Tổng phí giao nhận' : 'Total delivery fee'}</span>
                        <span>{totalFee.toLocaleString('vi-VN')}₫</span>
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: 13, color: '#475569', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0f766e', fontWeight: 700 }}>
                        <span>{lang === 'vi' ? 'Tạm tính phí cơ bản (1 – 2 km đầu)' : 'Base rate (first 1 – 2 km)'}</span>
                        <span>{totalFee.toLocaleString('vi-VN')}₫</span>
                      </div>
                      <span>
                        {lang === 'vi'
                          ? 'Bảng giá: 1 – 2 km đầu 15.000₫, mỗi 1 km tiếp theo +5.000₫.'
                          : 'Rate: First 1 – 2 km is 15,000₫, each extra km +5,000₫.'}
                      </span>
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
                        }}
                      >
                        {locating
                          ? (lang === 'vi' ? '⏳ Đang định vị...' : '⏳ Locating...')
                          : (lang === 'vi' ? '📍 Lấy vị trí hiện tại để tính phí' : '📍 Detect location for fee')}
                      </button>
                    </div>
                  )}
                </div>

                {/* Additional Notes */}
                <div className="form-group">
                  <label>{t.bookingPage.notes}</label>
                  <textarea
                    name="notes"
                    value={form.notes}
                    onChange={handle}
                    placeholder={t.bookingPage.notesPlaceholder}
                  />
                </div>

                <div className="form-actions">
                  <button type="button" className="btn-back" onClick={() => setStep(0)}>{t.bookingPage.btnBack}</button>
                  <button type="submit" className="btn-next">{t.bookingPage.btnReview}</button>
                </div>
              </form>
            )}

            {/* Step 2: Confirm */}
            {step === 2 && (
              <form onSubmit={submitBooking}>
                <h2>{t.bookingPage.confirmTitle}</h2>
                <p className="subtitle">{t.bookingPage.confirmSubtitle}</p>

                <div style={{ background: 'var(--bg-light)', borderRadius: 'var(--radius)', padding: '20px 18px', marginBottom: 24 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 18 }}>
                    {[
                      [t.bookingPage.confirmService, selected || (lang === 'vi' ? 'Giặt Ủi Gia Đình' : 'Domestic Laundry')],
                      [t.bookingPage.confirmCustomer, `${form.firstName} ${form.lastName}`],
                      [t.bookingPage.confirmEmail, form.email],
                      [t.bookingPage.confirmPhone, form.phone],
                      [t.bookingPage.confirmAddress, form.address],
                      [t.bookingPage.confirmDetergent, form.detergent],
                      [t.bookingPage.confirmSoftener, form.softener],
                      [
                        t.bookingPage.confirmDelivery,
                        form.deliverySpeed === 'express' ? (
                          <span key="express" style={{ color: '#d97706', fontWeight: 800 }}>
                            ⚡ {lang === 'vi' ? 'Ưu Tiên (4 - 6 Giờ)' : 'Priority Express (4 - 6 Hours)'} (+{activeExpressRate.toLocaleString('vi-VN')}₫)
                          </span>
                        ) : form.deliverySpeed === 'scheduled' ? (
                          <span key="scheduled" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                            ⏰ {lang === 'vi' ? `Đặt Giao Sau (${form.pickupDate} • ${form.pickupTime})` : `Scheduled (${form.pickupDate} • ${form.pickupTime})`}
                          </span>
                        ) : (
                          <span key="standard" style={{ color: '#059669', fontWeight: 700 }}>
                            🚚 {lang === 'vi' ? 'Tiêu Chuẩn (24 Giờ)' : 'Standard Delivery (24 Hours)'} ({lang === 'vi' ? 'Miễn phí' : 'Free'})
                          </span>
                        )
                      ],
                      [
                        lang === 'vi' ? 'Phí ship theo khoảng cách' : 'Distance shipping fee',
                        shippingInfo.hasDistance
                          ? `${shippingInfo.fee.toLocaleString('vi-VN')}₫ (${activeDistLabel})`
                          : (lang === 'vi' ? `${shippingInfo.baseFee.toLocaleString('vi-VN')}₫ (Tạm tính 1–2km đầu)` : `${shippingInfo.baseFee.toLocaleString('vi-VN')}₫ (Base rate)`)
                      ],
                      [
                        lang === 'vi' ? 'Tổng phí giao nhận' : 'Total delivery fee',
                        <span key="total-fee" style={{ color: '#0f766e', fontWeight: 800 }}>
                          {totalFee.toLocaleString('vi-VN')}₫
                        </span>
                      ],
                    ].map(([k, v]) => (
                      <div key={k} style={{ borderBottom: '1px solid rgba(0,0,0,0.05)', paddingBottom: 10 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-gray)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 4 }}>{k}</div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--primary-dark)' }}>{v || '—'}</div>
                      </div>
                    ))}
                  </div>

                  {form.notes && (
                    <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px dashed #cbd5e1' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-gray)', textTransform: 'uppercase', marginBottom: 4 }}>{t.bookingPage.confirmNotes}</div>
                      <div style={{ fontSize: 14, color: 'var(--text-body)', fontStyle: 'italic' }}>"{form.notes}"</div>
                    </div>
                  )}
                </div>

                {errorMessage && (
                  <div style={{ color: 'var(--color-error, #dc2626)', background: '#fee2e2', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
                    ⚠️ {errorMessage}
                  </div>
                )}

                <div className="form-actions">
                  <button type="button" className="btn-back" disabled={loading} onClick={() => setStep(1)}>{t.bookingPage.btnBack}</button>
                  <button type="submit" className="btn-next" disabled={loading}>
                    {loading ? (lang === 'vi' ? 'Đang gửi dữ liệu...' : 'Submitting...') : t.bookingPage.btnSubmit}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
      {mapOpen && (
        <Suspense fallback={null}>
          <MapPickerModal
            open={mapOpen}
            onClose={() => setMapOpen(false)}
            initialLat={usableUserLocation?.lat ?? activeStore?.lat}
            initialLng={usableUserLocation?.lng ?? activeStore?.lng}
            initialAddress={form.address || ''}
            stores={stores}
            isVi={lang === 'vi'}
            onConfirm={({ lat, lng, address }) => {
              userEditedAddressRef.current = true;
              setLocationFromMap({ lat, lng, address });
              setForm((f) => ({ ...f, address }));
            }}
          />
        </Suspense>
      )}
    </main>
  );
};

export default BookingPage;

