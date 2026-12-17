import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePublicStores } from '../hooks/usePublicStores';
import { compressImageFile } from '../utils/imageCompress';
import {
  getShipperBookingsAPI,
  claimShipperBookingAPI,
  updateBookingPhotosAPI,
  updateBookingStatusAPI,
  updateProfileAPI,
} from '../services/api';
import {
  IconStore,
  IconCheck,
  IconPhone,
  IconBasket,
  IconScale,
  IconClock,
  IconTruck,
  IconCheckCircle,
  IconSpinner,
  IconCard,
  IconScooter,
  IconPin,
  IconMap,
  IconCamera,
  IconMail,
  IconAlert,
} from '../components/AppIcons';
import './ShipperPortalPage.css';

const buildGoogleMapsUrl = (lat, lng, address) => {
  const hasCoords =
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng);
  if (hasCoords) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  const cleanAddr = String(address || '').trim();
  if (cleanAddr) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddr)}`;
  }
  return '';
};

const STATUS_MAP = {
  PENDING:    { label: 'Chờ xác nhận',  bg: '#fef3c7', color: '#92400e' },
  CONFIRMED:  { label: 'Đang nhận đồ',  bg: '#dbeafe', color: '#1e40af' },
  PICKED_UP:  { label: 'Đã nhận hàng',  bg: '#e0e7ff', color: '#3730a3' },
  WASHING:    { label: 'Đã đến tiệm',   bg: '#cffafe', color: '#0e7490' },
  DELIVERING: { label: 'Đang giao trả', bg: '#f3e8ff', color: '#6b21a8' },
  COMPLETED:  { label: 'Hoàn thành',    bg: '#d1fae5', color: '#065f46' },
  CANCELLED:  { label: 'Đã huỷ',        bg: '#fee2e2', color: '#991b1b' },
};

export default function ShipperPortalPage() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const stores = usePublicStores();
  const [savingAvatar, setSavingAvatar] = useState(false);

  const resolveStoreDetails = useCallback(
    (b) => {
      const matched =
        stores.find((s) => s.id && b.storeId && s.id === b.storeId) ||
        stores.find(
          (s) =>
            b.storeName &&
            (s.name?.trim().toLowerCase() === b.storeName.trim().toLowerCase() ||
              s.nameEn?.trim().toLowerCase() === b.storeName.trim().toLowerCase())
        ) ||
        null;

      return {
        storeAddress: b.storeAddress || matched?.address || '',
        storeLat:
          typeof b.storeLat === 'number' && !Number.isNaN(b.storeLat)
            ? b.storeLat
            : typeof matched?.lat === 'number'
              ? matched.lat
              : null,
        storeLng:
          typeof b.storeLng === 'number' && !Number.isNaN(b.storeLng)
            ? b.storeLng
            : typeof matched?.lng === 'number'
              ? matched.lng
              : null,
        storePhone: b.storePhone || matched?.phone || '',
      };
    },
    [stores]
  );

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [tab, setTab] = useState('all'); // 'all' | 'unclaimed' | 'mine'
  const [storeFilter, setStoreFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState(null);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const loadBookings = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await getShipperBookingsAPI();
      setBookings(res?.data || []);
    } catch (err) {
      if (!silent) showNotice('err', err.message || 'Không thể tải danh sách đơn hàng.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadBookings({ silent: true });
      }
    }, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadBookings({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadBookings]);

  const storeOptions = useMemo(() => {
    const map = new Map();
    bookings.forEach((b) => {
      if (b.storeId || b.storeName) {
        const key = b.storeId || b.storeName;
        if (!map.has(key)) map.set(key, b.storeName || b.storeId);
      }
    });
    return Array.from(map.entries());
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (tab === 'unclaimed' && (b.shipperId || b.status === 'COMPLETED' || b.status === 'CANCELLED')) {
        return false;
      }
      if (tab === 'mine' && b.shipperId !== user?.id) return false;
      if (storeFilter && (b.storeId || b.storeName) !== storeFilter) return false;
      if (statusFilter && b.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${b.orderCode} ${b.firstName} ${b.lastName} ${b.phone} ${b.address} ${b.storeName}`.toLowerCase();
      return hay.includes(q);
    });
  }, [bookings, tab, storeFilter, statusFilter, search, user?.id]);

  const kpis = useMemo(() => {
    const available = bookings.filter(
      (b) => !b.shipperId && b.status !== 'COMPLETED' && b.status !== 'CANCELLED'
    ).length;
    const mineActive = bookings.filter(
      (b) => b.shipperId === user?.id && b.status !== 'COMPLETED' && b.status !== 'CANCELLED'
    ).length;
    const mineDone = bookings.filter(
      (b) => b.shipperId === user?.id && b.status === 'COMPLETED'
    ).length;
    return { available, mineActive, mineDone };
  }, [bookings, user?.id]);

  const handleClaim = async (booking) => {
    setBusyId(booking._id);
    try {
      const res = await claimShipperBookingAPI(booking._id);
      showNotice('ok', res?.message || `Đã nhận đơn ${booking.orderCode}!`);
      await loadBookings();
    } catch (err) {
      showNotice('err', err.message || 'Không thể nhận đơn!');
    } finally {
      setBusyId('');
    }
  };

  const handleUploadPhoto = async (booking, field, file) => {
    if (!file) return;
    setBusyId(booking._id);
    try {
      const dataUrl = await compressImageFile(file, 900, 0.72);
      await updateBookingPhotosAPI(booking._id, { [field]: dataUrl });

      // Tự động cập nhật trạng thái tương ứng cho khách hàng thấy ngay
      const autoStatus = field === 'pickupPhoto' ? 'PICKED_UP' : 'WASHING';
      const orderSeq = ['PENDING', 'CONFIRMED', 'PICKED_UP', 'WASHING', 'DELIVERING', 'COMPLETED'];
      if (orderSeq.indexOf(booking.status) < orderSeq.indexOf(autoStatus) && booking.status !== 'CANCELLED') {
        await updateBookingStatusAPI(booking._id, autoStatus);
      }

      showNotice(
        'ok',
        field === 'pickupPhoto'
          ? '📸 Đã tải ảnh nhận hàng & thông báo cho khách hàng!'
          : '🏪 Đã tải ảnh đưa hàng đến tiệm & thông báo cho khách hàng!'
      );
      await loadBookings();
    } catch (err) {
      showNotice('err', err.message || 'Tải ảnh thất bại!');
    } finally {
      setBusyId('');
    }
  };

  const handleRemovePhoto = async (booking, field) => {
    setBusyId(booking._id);
    try {
      await updateBookingPhotosAPI(booking._id, { [field]: '' });
      showNotice('ok', 'Đã xoá ảnh đính kèm.');
      await loadBookings();
    } catch (err) {
      showNotice('err', err.message || 'Không thể xoá ảnh!');
    } finally {
      setBusyId('');
    }
  };

  const handleQuickStatus = async (booking, nextStatus) => {
    setBusyId(booking._id);
    try {
      await updateBookingStatusAPI(booking._id, nextStatus);
      showNotice('ok', `Đã cập nhật đơn ${booking.orderCode} sang "${STATUS_MAP[nextStatus]?.label}".`);
      await loadBookings();
    } catch (err) {
      showNotice('err', err.message || 'Cập nhật trạng thái thất bại!');
    } finally {
      setBusyId('');
    }
  };

  const handleShipperAvatar = async (file) => {
    if (!file) return;
    setSavingAvatar(true);
    try {
      const dataUrl = await compressImageFile(file, 320, 0.78);
      const res = await updateProfileAPI({ avatar: dataUrl });
      if (res?.data) updateUser(res.data);
      showNotice('ok', '📸 Đã lưu ảnh đại diện Shipper thẳng lên Firebase (shippers)!');
    } catch (err) {
      showNotice('err', err.message || 'Cập nhật ảnh Shipper thất bại!');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="shp-page">
      <div className="shp-container">
        {/* Header */}
        <header className="shp-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <label
              title="Bấm để đổi ảnh đại diện Shipper"
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                overflow: 'hidden',
                background: 'rgba(255,255,255,0.2)',
                border: '2px solid rgba(255,255,255,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                fontWeight: 800,
                color: '#fff',
                cursor: savingAvatar ? 'wait' : 'pointer',
                flexShrink: 0,
                position: 'relative',
              }}
            >
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={savingAvatar}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  handleShipperAvatar(f);
                }}
              />
              {user?.avatar ? (
                <img src={user.avatar} alt={user?.name || 'Shipper'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                (user?.name || 'S').charAt(0).toUpperCase()
              )}
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  background: 'rgba(0,0,0,0.55)',
                  fontSize: 10,
                  textAlign: 'center',
                  padding: '2px 0',
                }}
              >
                {savingAvatar ? '...' : <IconCamera size={12} />}
              </span>
            </label>
            <div>
              <div className="shp-eyebrow">Cổng Giao Nhận Shipper • Toàn Hệ Thống</div>
              <h1 className="shp-title">Xin chào, {user?.name || 'Shipper giatsaytienloi'}</h1>
              <div className="shp-meta">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <IconMail size={14} /> {user?.email}
                </span>
                {user?.phone && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <IconPhone size={14} /> {user.phone}
                  </span>
                )}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <IconScooter size={15} /> Đơn khách đặt chuyển thẳng tới bạn ngay lập tức • Tự làm mới mỗi 8s
                </span>
              </div>
            </div>
          </div>

          <div className="shp-header-actions">
            <button type="button" className="shp-hbtn" onClick={() => loadBookings()}>
              ↻ Làm mới đơn
            </button>
            <button type="button" className="shp-hbtn danger" onClick={handleLogout}>
              Đăng xuất
            </button>
          </div>
        </header>

        {/* KPIs */}
        <section className="shp-kpis">
          <div className="shp-kpi">
            <div className="shp-kpi-label">Đơn chưa có shipper</div>
            <div className="shp-kpi-val" style={{ color: '#d97706' }}>{kpis.available}</div>
          </div>
          <div className="shp-kpi">
            <div className="shp-kpi-label">Đơn tôi đang phụ trách</div>
            <div className="shp-kpi-val" style={{ color: '#069494' }}>{kpis.mineActive}</div>
          </div>
          <div className="shp-kpi">
            <div className="shp-kpi-label">Đơn tôi đã hoàn thành</div>
            <div className="shp-kpi-val" style={{ color: '#059669' }}>{kpis.mineDone}</div>
          </div>
        </section>

        {feedback && (
          <div className={`shp-alert ${feedback.type}`} role="status">
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              style={{ border: 'none', background: 'none', fontWeight: 800, cursor: 'pointer', color: 'inherit' }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Main Panel */}
        <section className="shp-panel">
          <div className="shp-tabs">
            <button
              type="button"
              className={`shp-tab${tab === 'all' ? ' active' : ''}`}
              onClick={() => setTab('all')}
            >
              Tất cả đơn mọi cửa hàng ({bookings.length})
            </button>
            <button
              type="button"
              className={`shp-tab${tab === 'unclaimed' ? ' active' : ''}`}
              onClick={() => setTab('unclaimed')}
            >
              Đơn chờ nhận ({kpis.available})
            </button>
            <button
              type="button"
              className={`shp-tab${tab === 'mine' ? ' active' : ''}`}
              onClick={() => setTab('mine')}
            >
              Đơn tôi đã nhận ({bookings.filter((b) => b.shipperId === user?.id).length})
            </button>
          </div>

          <div className="shp-filters">
            <input
              type="text"
              className="shp-input"
              placeholder="Tìm mã đơn, tên khách, SĐT, địa chỉ, cửa hàng..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="shp-select"
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
            >
              <option value="">Tất cả cửa hàng</option>
              {storeOptions.map(([key, name]) => (
                <option key={key} value={key}>{name}</option>
              ))}
            </select>
            <select
              className="shp-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(STATUS_MAP).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <p style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải đơn hàng...</p>
          ) : filtered.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
              Chưa có đơn hàng phù hợp với bộ lọc hiện tại.
            </p>
          ) : (
            <div className="shp-list">
              {filtered.map((b) => {
                const st = STATUS_MAP[b.status] || STATUS_MAP.PENDING;
                const isMine = b.shipperId === user?.id;
                const canEditPhotos = isMine && b.status !== 'COMPLETED';
                const busy = busyId === b._id;
                const storeInfo = resolveStoreDetails(b);
                const hasCustomerGps =
                  typeof b.customerLat === 'number' &&
                  typeof b.customerLng === 'number' &&
                  !Number.isNaN(b.customerLat) &&
                  !Number.isNaN(b.customerLng);
                const customerMapUrl = buildGoogleMapsUrl(b.customerLat, b.customerLng, b.address);
                const storeMapUrl = buildGoogleMapsUrl(
                  storeInfo.storeLat,
                  storeInfo.storeLng,
                  storeInfo.storeAddress || b.storeName
                );

                return (
                  <article key={b._id} className={`shp-card${isMine ? ' is-mine' : ''}`}>
                    <div className="shp-card-top">
                      <div>
                        <div className="shp-code-row">
                          <span className="shp-code">{b.orderCode}</span>
                          <span className="shp-badge" style={{ background: st.bg, color: st.color }}>
                            {st.label}
                          </span>
                          <span className="shp-store-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <IconStore size={13} /> {b.storeName || 'Hệ thống giatsaytienloi'}
                          </span>
                          {isMine && (
                            <span className="shp-badge" style={{ background: '#046e6e', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <IconCheck size={12} /> Đơn của tôi
                            </span>
                          )}
                        </div>

                        <div className="shp-info">
                          <strong>{b.lastName} {b.firstName}</strong> ·{' '}
                          <a href={`tel:${b.phone}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <IconPhone size={13} /> {b.phone}
                          </a>
                          <br />
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <IconBasket size={13} /> Dịch vụ: {b.serviceType}
                          </span>
                          {b.estimatedWeight && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 8 }}>
                              • <IconScale size={13} /> {b.estimatedWeight}
                            </span>
                          )}
                          {b.pickupDate && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 6 }}>
                              · <IconClock size={13} /> {b.pickupDate} {b.pickupTime ? `(${b.pickupTime})` : ''}
                            </span>
                          )}
                          {(b.shippingFee > 0 || b.totalAmount > 0 || typeof b.distanceKm === 'number') && (
                            <>
                              <br />
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <IconTruck size={13} /> Phí giao nhận: <strong>{(b.totalAmount || b.shippingFee || 0).toLocaleString('vi-VN')}₫</strong>
                              </span>
                              {typeof b.distanceKm === 'number' ? ` (${b.distanceKm.toFixed(1)} km)` : ''}
                              {' · '}
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                {b.paymentStatus === 'PAID' ? (
                                  <>
                                    <IconCheckCircle size={13} style={{ color: '#059669' }} /> Đã TT QR
                                  </>
                                ) : b.paymentStatus === 'UNDERPAID' ? (
                                  <>
                                    <IconAlert size={13} style={{ color: '#dc2626' }} /> Nhận thiếu ({(b.paymentAmountPaid || 0).toLocaleString('vi-VN')}₫)
                                  </>
                                ) : b.paymentStatus === 'CUSTOMER_CONFIRMED' ? (
                                  <>
                                    <IconSpinner size={12} /> Chờ SePay CK
                                  </>
                                ) : (
                                  <>
                                    <IconCard size={13} /> Chưa TT QR
                                  </>
                                )}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="shp-actions">
                        {!b.shipperId && b.status !== 'COMPLETED' && b.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            className="shp-btn primary"
                            disabled={busy}
                            onClick={() => handleClaim(b)}
                            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                          >
                            <IconScooter size={15} />
                            <span>{busy ? 'Đang nhận...' : 'Nhận đơn này'}</span>
                          </button>
                        )}
                        {isMine && b.status === 'WASHING' && (
                          <button
                            type="button"
                            className="shp-btn secondary"
                            disabled={busy}
                            onClick={() => handleQuickStatus(b, 'DELIVERING')}
                            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                          >
                            <IconTruck size={15} />
                            <span>Bắt đầu giao trả</span>
                          </button>
                        )}
                        {isMine && b.status === 'DELIVERING' && (
                          <button
                            type="button"
                            className="shp-btn success"
                            disabled={busy}
                            onClick={() => handleQuickStatus(b, 'COMPLETED')}
                            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                          >
                            <IconCheck size={14} />
                            <span>Xác nhận hoàn thành</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* ĐỊA CHỈ KHÁCH HÀNG & CỬA HÀNG + NÚT CHỈ ĐƯỜNG GOOGLE MAPS */}
                    <div className="shp-route-grid">
                      <div className="shp-loc-card customer">
                        <div className="shp-loc-text">
                          <div className="shp-loc-label">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <IconPin size={14} style={{ color: '#069494' }} /> Địa chỉ khách hàng
                            </span>
                            {hasCustomerGps && (
                              <span className="shp-loc-gps-tag">✓ Tọa độ chính xác</span>
                            )}
                          </div>
                          <div className="shp-loc-addr">{b.address || 'Chưa có địa chỉ'}</div>
                        </div>
                        {customerMapUrl && (
                          <a
                            href={customerMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shp-map-btn customer"
                            aria-label={`Chỉ đường Google Maps tới khách ${b.address}`}
                          >
                            <IconMap size={14} /> Chỉ đường Google Maps
                          </a>
                        )}
                      </div>

                      <div className="shp-loc-card store">
                        <div className="shp-loc-text">
                          <div className="shp-loc-label">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <IconStore size={14} style={{ color: '#046e6e' }} /> Địa chỉ cửa hàng ({b.storeName || 'giatsaytienloi'})
                            </span>
                          </div>
                          <div className="shp-loc-addr">
                            {storeInfo.storeAddress || b.storeName || 'Chưa cập nhật địa chỉ cửa hàng'}
                          </div>
                        </div>
                        {storeMapUrl && (
                          <a
                            href={storeMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shp-map-btn store"
                            aria-label={`Chỉ đường Google Maps tới cửa hàng ${b.storeName || ''}`}
                          >
                            <IconMap size={14} /> Chỉ đường Google Maps
                          </a>
                        )}
                      </div>
                    </div>

                    {/* 2 Ô CHỤP / UP ẢNH SHIPPER NHẬN HÀNG & GIAO ĐẾN TIỆM (CHỈ HIỆN SAU KHI SHIPPER NHẬN ĐƠN) */}
                    {isMine && b.status !== 'CANCELLED' && (
                      <div className="shp-photos">
                        {[
                          { field: 'pickupPhoto', label: 'Ảnh shipper nhận hàng', Icon: IconCamera },
                          { field: 'storeArrivalPhoto', label: 'Ảnh giao đến tiệm', Icon: IconStore },
                        ].map(({ field, label, Icon }) => (
                          <div key={field} className="shp-photo-box">
                            <span className="shp-photo-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Icon size={14} style={{ color: '#069494' }} /> {label}
                            </span>
                            {b[field] ? (
                              <div className="shp-preview">
                                <a href={b[field]} target="_blank" rel="noopener noreferrer">
                                  <img src={b[field]} alt={label} />
                                </a>
                                {canEditPhotos && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleRemovePhoto(b, field)}
                                  >
                                    Xoá
                                  </button>
                                )}
                              </div>
                            ) : b.status === 'COMPLETED' ? (
                              <div className="shp-upload-zone" style={{ opacity: 0.65, cursor: 'default' }}>
                                Đơn đã hoàn thành
                              </div>
                            ) : (
                              <label className="shp-upload-zone" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                                <input
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  disabled={busy}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    e.target.value = '';
                                    handleUploadPhoto(b, field, f);
                                  }}
                                />
                                {busy ? (
                                  <>
                                    <IconSpinner size={14} /> Đang tải ảnh...
                                  </>
                                ) : (
                                  'Chụp / Tải ảnh lên'
                                )}
                              </label>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
