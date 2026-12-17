import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getMyOrdersAPI, trackOrderAPI } from '../services/api';
import StoreReviewBox from '../components/StoreReviewBox';
import { IconAlert, IconCheckCircle, IconSpinner, IconCard, IconScooter, IconPhone, IconScale, IconStore, IconClock, IconStar } from '../components/AppIcons';
import './TrackOrderPage.css';

const formatVNDate = (iso) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || 'Theo lịch hẹn';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/* ─── 6 GIAI ĐOẠN NGÔN TỪ TỰ NHIÊN, DỄ HIỂU VỚI KHÁCH HÀNG ─── */
const ORDER_STAGES = [
  {
    key: 'PENDING',
    tabLabel: 'Chờ nhận đơn',
    stepLabel: 'Đặt lịch',
    headline: 'Đơn hàng đã được gửi trực tiếp tới đội ngũ Shipper',
    nextHint: 'Hệ thống đã thông báo đơn tới Shipper để nhận đơn và liên hệ lấy đồ theo khung giờ của bạn.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15.5 14" />
      </svg>
    ),
  },
  {
    key: 'CONFIRMED',
    tabLabel: 'Đang nhận',
    stepLabel: 'Đang nhận đồ',
    headline: 'Shipper đã nhận đơn — Đang trên đường đến lấy đồ',
    nextHint: 'Vui lòng chuẩn bị sẵn đồ giặt theo khung giờ hẹn. Khi nhận đồ, shipper sẽ chụp ảnh xác nhận.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="5.5" cy="17.5" r="2.5" />
        <circle cx="18.5" cy="17.5" r="2.5" />
        <path d="M15 6h4l3 5v6.5h-1" />
        <path d="M3 17.5h10V6H3v11.5Z" />
      </svg>
    ),
  },
  {
    key: 'PICKED_UP',
    tabLabel: 'Đã nhận',
    stepLabel: 'Đã nhận đồ',
    headline: 'Shipper đã nhận đồ của bạn và đang mang về tiệm',
    nextHint: 'Bạn có thể kiểm tra ảnh gói đồ lúc shipper nhận ngay bên dưới.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="9 12 11.2 14.2 15.5 9.8" />
      </svg>
    ),
  },
  {
    key: 'WASHING',
    tabLabel: 'Đã đến tiệm',
    stepLabel: 'Giặt tại tiệm',
    headline: 'Đơn hàng đã đến tiệm và đang được giặt sấy',
    nextHint: 'Quần áo đang được phân loại, giặt sạch và sấy thơm trước khi giao trả.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="2" width="18" height="20" rx="3" />
        <circle cx="12" cy="13" r="4.5" />
        <path d="M8.5 13c1-1.2 2.5-1.2 3.5 0s2.5 1.2 3.5 0" />
      </svg>
    ),
  },
  {
    key: 'DELIVERING',
    tabLabel: 'Đang giao',
    stepLabel: 'Đang giao trả',
    headline: 'Đồ đã giặt sạch — Shipper đang giao trả tận nơi',
    nextHint: 'Vui lòng để ý điện thoại để nhận lại đồ sạch từ shipper.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    ),
  },
  {
    key: 'COMPLETED',
    tabLabel: 'Hoàn thành',
    stepLabel: 'Hoàn thành',
    headline: 'Đơn hàng đã giao trả hoàn tất',
    nextHint: 'Cảm ơn bạn đã tin tưởng dịch vụ giặt sấy giatsaytienloi!',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
  },
];

const STAGE_MAP = Object.fromEntries(ORDER_STAGES.map((s) => [s.key, s]));

export default function TrackOrderPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const codeFromUrl = (searchParams.get('code') || '').trim();

  const [allOrders, setAllOrders] = useState([]);
  const [stageFilter, setStageFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState('');
  const [lookupInput, setLookupInput] = useState(codeFromUrl);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxImg, setLightboxImg] = useState(null);

  const normalizeTrackedOrder = (d) =>
    d
      ? {
          ...d,
          address: d.address || d.area || 'Đã xác nhận',
        }
      : null;

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        if (isAuthenticated) {
          const res = await getMyOrdersAPI({ limit: 30 });
          const activeOrDone = (res?.data || []).filter((o) => o.status !== 'CANCELLED');
          let finalList = activeOrDone.length > 0 ? activeOrDone : res?.data || [];

          if (codeFromUrl) {
            const matchedInList = finalList.find(
              (o) => String(o.orderCode || '').toUpperCase() === codeFromUrl.toUpperCase()
            );
            if (!matchedInList) {
              try {
                const trackedRes = await trackOrderAPI(codeFromUrl);
                const trackedDoc = normalizeTrackedOrder(trackedRes?.data);
                if (trackedDoc) {
                  finalList = [trackedDoc, ...finalList];
                }
              } catch {
                /* ignore if code not found */
              }
            }
          }

          setAllOrders(finalList);
          setSelectedId((prev) => {
            if (codeFromUrl) {
              const matched = finalList.find(
                (o) => String(o.orderCode || '').toUpperCase() === codeFromUrl.toUpperCase()
              );
              if (matched) return matched._id;
            }
            return prev && finalList.some((o) => o._id === prev) ? prev : '';
          });
        } else if (codeFromUrl) {
          const trackedRes = await trackOrderAPI(codeFromUrl);
          const trackedDoc = normalizeTrackedOrder(trackedRes?.data);
          const list = trackedDoc ? [trackedDoc] : [];
          setAllOrders(list);
          setSelectedId(trackedDoc?._id || '');
        } else {
          setAllOrders([]);
          setSelectedId('');
        }
      } catch (err) {
        if (!silent) {
          setError(err.message || 'Không thể tải thông tin đơn hàng.');
          if (!isAuthenticated) setAllOrders([]);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isAuthenticated, codeFromUrl]
  );

  useEffect(() => {
    setLookupInput(codeFromUrl);
    if (codeFromUrl) setStageFilter('ALL');
  }, [codeFromUrl]);

  useEffect(() => {
    loadOrders({ silent: false });
  }, [loadOrders]);

  // Tự động đồng bộ tiến độ & ảnh Shipper mỗi 25s khi tab đang mở (+ cập nhật ngay khi quay lại tab)
  useEffect(() => {
    if (!isAuthenticated && !codeFromUrl) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadOrders({ silent: true });
      }
    }, 25000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadOrders({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, codeFromUrl, loadOrders]);

  const handleCodeLookupSubmit = (e) => {
    e.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (!cleaned) return;
    const normalized = /^TL\d{6}$/i.test(cleaned) ? `TL-${cleaned.slice(2)}` : cleaned;
    setSearchParams({ code: normalized });
  };

  const stageCounts = useMemo(() => {
    const counts = { ALL: allOrders.length };
    ORDER_STAGES.forEach((s) => {
      counts[s.key] = allOrders.filter((o) => o.status === s.key).length;
    });
    return counts;
  }, [allOrders]);

  const visibleOrders = useMemo(() => {
    if (stageFilter === 'ALL') return allOrders;
    return allOrders.filter((o) => o.status === stageFilter);
  }, [allOrders, stageFilter]);

  const currentOrder = useMemo(() => {
    if (!selectedId) return null;
    return allOrders.find((o) => o._id === selectedId) || null;
  }, [allOrders, selectedId]);

  const currentStageIdx = currentOrder
    ? ORDER_STAGES.findIndex((s) => s.key === currentOrder.status)
    : -1;

  const currentStageMeta = currentOrder
    ? currentOrder.status === 'CANCELLED'
      ? {
          key: 'CANCELLED',
          tabLabel: 'Đã huỷ',
          stepLabel: 'Đã huỷ',
          headline: 'Đơn hàng này đã bị huỷ',
          nextHint: 'Bạn có thể chọn cửa hàng khác để đặt lịch giặt mới bất cứ lúc nào.',
          icon: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          ),
        }
      : STAGE_MAP[currentOrder.status] || ORDER_STAGES[0]
    : null;

  const hasPickupDone =
    currentOrder &&
    (Boolean(currentOrder.pickupPhoto) || currentStageIdx >= 2);

  const hasStoreArrivalDone =
    currentOrder &&
    (Boolean(currentOrder.storeArrivalPhoto) || currentStageIdx >= 3);

  // Tách ghi chú sạch sẽ (bỏ tiền tố "[Chi nhánh: ...]" trùng lặp nếu đã hiện tên chi nhánh)
  const cleanCustomerNote = useMemo(() => {
    if (!currentOrder?.notes) return '';
    return currentOrder.notes.replace(/^\[Chi nhánh:[^\]]+\]\s*/i, '').trim();
  }, [currentOrder?.notes]);

  return (
    <main className="cto-page">
      <div className="cto-container">
        {/* ─── 1. TIÊU ĐỀ & THANH BUTTON LỌC GIAI ĐOẠN ĐƠN HÀNG ─── */}
        <section className="cto-hero">
          <h1 className="cto-title">Theo Dõi Đơn Hàng</h1>
          <p className="cto-subtitle">
            Kiểm tra nhanh đơn giặt đang ở giai đoạn nào và xem hình ảnh xác nhận khi shipper nhận đồ &amp; đưa về tiệm.
          </p>

          {isAuthenticated && allOrders.length > 0 && (
            <div className="cto-stage-tabs" role="tablist" aria-label="Chọn giai đoạn đơn hàng">
              <button
                type="button"
                role="tab"
                aria-selected={stageFilter === 'ALL'}
                className={`cto-stage-tab${stageFilter === 'ALL' ? ' is-active' : ''}`}
                onClick={() => {
                  setStageFilter('ALL');
                  setSelectedId('');
                }}
              >
                <span>Tất cả</span>
                <span className="cto-tab-badge">{stageCounts.ALL}</span>
              </button>

              {ORDER_STAGES.map((stage) => {
                const count = stageCounts[stage.key] || 0;
                const isActive = stageFilter === stage.key;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`cto-stage-tab${isActive ? ' is-active' : ''}`}
                    onClick={() => {
                      setStageFilter(stage.key);
                      setSelectedId('');
                    }}
                  >
                    {stage.icon}
                    <span>{stage.tabLabel}</span>
                    {count > 0 && <span className="cto-tab-badge">{count}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* ─── TRẠNG THÁI ĐĂNG NHẬP / TẢI / RỖNG ─── */}
        {loading ? (
          <div className="cto-state-card">
            <h3>Đang tải đơn hàng...</h3>
            <p>Vui lòng đợi trong giây lát.</p>
          </div>
        ) : !isAuthenticated && allOrders.length === 0 ? (
          <div className="cto-state-card">
            <h3>Theo dõi đơn bằng mã đơn hoặc đăng nhập</h3>
            <p>
              Nhập mã đơn hàng (VD: <strong>TL-123456</strong>) để tra cứu ngay, hoặc đăng nhập để tự động xem toàn bộ đơn giặt của bạn.
            </p>
            {error && (
              <p style={{ color: '#dc2626', fontWeight: 600, marginBottom: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <IconAlert size={15} /> {error}
              </p>
            )}
            <form
              onSubmit={handleCodeLookupSubmit}
              style={{
                display: 'flex',
                gap: 8,
                justifyContent: 'center',
                flexWrap: 'wrap',
                margin: '0 auto 16px',
                maxWidth: 420,
              }}
            >
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Nhập mã đơn (VD: TL-123456)"
                style={{
                  flex: '1 1 200px',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1.5px solid #99e2e2',
                  fontSize: 14,
                }}
              />
              <button type="submit" className="cto-btn cto-btn-primary">
                Tra cứu đơn
              </button>
            </form>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="cto-btn cto-btn-ghost" onClick={() => navigate('/login')}>
                Đăng nhập tài khoản
              </button>
              <Link to="/stores" className="cto-btn cto-btn-ghost">
                Chọn tiệm đặt lịch
              </Link>
            </div>
          </div>
        ) : error ? (
          <div className="cto-state-card">
            <h3>Không thể tải dữ liệu</h3>
            <p>{error}</p>
            <button type="button" className="cto-btn cto-btn-primary" onClick={() => loadOrders({ silent: false })}>
              Thử lại
            </button>
          </div>
        ) : allOrders.length === 0 ? (
          <div className="cto-state-card">
            <h3>Bạn chưa có đơn hàng nào</h3>
            <p>Chọn chi nhánh gần bạn để đặt dịch vụ giặt sấy giao nhận tận nơi.</p>
            <Link to="/stores" className="cto-btn cto-btn-primary">
              Đặt dịch vụ ngay →
            </Link>
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="cto-state-card">
            <h3>Chưa có đơn ở mục “{STAGE_MAP[stageFilter]?.tabLabel}”</h3>
            <p>Các đơn hàng hiện tại của bạn đang nằm ở giai đoạn khác.</p>
            <button type="button" className="cto-btn cto-btn-primary" onClick={() => setStageFilter('ALL')}>
              Xem tất cả đơn ({allOrders.length})
            </button>
          </div>
        ) : !currentOrder ? (
          <>
            {/* ─── 2. DANH SÁCH ĐƠN HÀNG GỌN GÀNG (NHẤN VÀO MỚI MỞ CHI TIẾT) ─── */}
            <div className="cto-orders-grid" aria-label="Danh sách đơn hàng của bạn">
              {visibleOrders.map((o) => {
                const st = STAGE_MAP[o.status] || ORDER_STAGES[0];
                const total = Number(o.totalAmount || o.shippingFee || 0);
                const isPaid = o.paymentStatus === 'PAID';
                return (
                  <button
                    key={o._id}
                    type="button"
                    className="cto-order-list-card"
                    onClick={() => {
                      setSelectedId(o._id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <div className="cto-olc-top">
                      <div className="cto-olc-title-wrap">
                        <strong className="cto-olc-service">{o.serviceType}</strong>
                        <span className="cto-code-tag">{o.orderCode}</span>
                      </div>
                      <span
                        className={`cto-olc-status ${
                          o.status === 'COMPLETED'
                            ? 'is-done'
                            : o.status === 'PENDING'
                            ? 'is-pending'
                            : 'is-active'
                        }`}
                      >
                        {st.tabLabel}
                      </span>
                    </div>

                    <div className="cto-olc-meta">
                      <span>
                        <IconStore size={13} /> {o.storeName || 'giatsaytienloi'}
                      </span>
                      <span>
                        <IconClock size={13} />{' '}
                        {new Date(o.createdAt).toLocaleDateString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="cto-olc-bottom">
                      <div className="cto-olc-price">
                        <strong>{total > 0 ? `${total.toLocaleString('vi-VN')}₫` : 'Miễn phí'}</strong>
                        <span className={isPaid ? 'is-paid' : 'is-unpaid'}>
                          {isPaid ? 'Đã thanh toán' : 'Chưa TT QR'}
                        </span>
                      </div>
                      <span className="cto-olc-action">Xem chi tiết →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {isAuthenticated && (
              <div className="cto-detail-topbar">
                <button
                  type="button"
                  className="cto-back-list-btn"
                  onClick={() => {
                    setSelectedId('');
                    if (codeFromUrl) setSearchParams({});
                  }}
                >
                  ← Quay lại danh sách đơn hàng ({visibleOrders.length})
                </button>
              </div>
            )}

            {/* ─── 3. THẺ CHI TIẾT ĐƠN HÀNG ─── */}
            {currentOrder && currentStageMeta && (
              <article className="cto-card">
                {/* Khối A: Tên dịch vụ + 3 thông tin quan trọng nhất thấy ngay lập tức */}
                <header className="cto-summary-top">
                  <div className="cto-summary-row">
                    <div>
                      <h2 className="cto-service-heading">{currentOrder.serviceType}</h2>
                      <div className="cto-code-meta">
                        <span className="cto-code-tag">{currentOrder.orderCode}</span>
                        <span>
                          Đặt lúc{' '}
                          {new Date(currentOrder.createdAt).toLocaleDateString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </span>
                        {currentOrder.deliverySpeed === 'express' && (
                          <span style={{ color: '#b45309', fontWeight: 700 }}>
                            • Giao siêu tốc
                          </span>
                        )}
                        {currentOrder.estimatedWeight && (
                          <span style={{ color: '#046e6e', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            • <IconScale size={13} /> {currentOrder.estimatedWeight}
                          </span>
                        )}
                      </div>
                    </div>

                    <button type="button" className="cto-sync-btn" onClick={() => loadOrders({ silent: false })}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="23 4 23 10 17 10" />
                        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                      </svg>
                      <span>Cập nhật mới nhất</span>
                    </button>
                  </div>

                  <div className="cto-quick-facts">
                    <div className="cto-fact-item">
                      <span className="cto-fact-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                          <polyline points="9 22 9 12 15 12 15 22" />
                        </svg>
                      </span>
                      <div className="cto-fact-text">
                        <small>Cửa hàng phụ trách</small>
                        <strong>{currentOrder.storeName || 'Hệ thống giatsaytienloi'}</strong>
                      </div>
                    </div>

                    <div className="cto-fact-item">
                      <span className="cto-fact-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="4" width="18" height="18" rx="2" />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                      </span>
                      <div className="cto-fact-text">
                        <small>Lịch hẹn nhận &amp; trả</small>
                        <strong>
                          {formatVNDate(currentOrder.pickupDate)}
                          {currentOrder.pickupTime ? ` • ${currentOrder.pickupTime}` : ''}
                        </strong>
                      </div>
                    </div>

                    <div className="cto-fact-item">
                      <span className="cto-fact-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                      </span>
                      <div className="cto-fact-text">
                        <small>Địa chỉ nhận &amp; giao đồ</small>
                        <strong>{currentOrder.address || 'Đã xác nhận'}</strong>
                      </div>
                    </div>

                    {(currentOrder.shippingFee > 0 || currentOrder.totalAmount > 0 || typeof currentOrder.distanceKm === 'number') && (
                      <div className="cto-fact-item">
                        <span className="cto-fact-icon">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="1" y="3" width="15" height="13" rx="2" />
                            <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                            <circle cx="5.5" cy="18.5" r="2.5" />
                            <circle cx="18.5" cy="18.5" r="2.5" />
                          </svg>
                        </span>
                        <div className="cto-fact-text">
                          <small>
                            Phí giao nhận
                            {typeof currentOrder.distanceKm === 'number' ? ` (${currentOrder.distanceKm.toFixed(1)} km)` : ''}
                          </small>
                          <strong>
                            {(currentOrder.totalAmount || currentOrder.shippingFee || 0).toLocaleString('vi-VN')}₫
                            {currentOrder.expressFee > 0 && currentOrder.shippingFee > 0
                              ? ` (Ship ${currentOrder.shippingFee.toLocaleString('vi-VN')}₫ + Siêu tốc ${currentOrder.expressFee.toLocaleString('vi-VN')}₫)`
                              : ''}
                          </strong>
                        </div>
                      </div>
                    )}

                    <div className="cto-fact-item">
                      <span className="cto-fact-icon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="5" width="20" height="14" rx="2" />
                          <line x1="2" y1="10" x2="22" y2="10" />
                        </svg>
                      </span>
                      <div className="cto-fact-text">
                        <small>Thanh toán VietQR</small>
                        <strong
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            color:
                              currentOrder.paymentStatus === 'PAID'
                                ? '#059669'
                                : currentOrder.paymentStatus === 'UNDERPAID'
                                  ? '#dc2626'
                                  : currentOrder.paymentStatus === 'CUSTOMER_CONFIRMED'
                                    ? '#d97706'
                                    : '#475569',
                          }}
                        >
                          {currentOrder.paymentStatus === 'PAID' ? (
                            <>
                              <IconCheckCircle size={15} /> Đã thanh toán thành công
                            </>
                          ) : currentOrder.paymentStatus === 'UNDERPAID' ? (
                            <>
                              <IconAlert size={15} /> Đã nhận thiếu ({(currentOrder.paymentAmountPaid || 0).toLocaleString('vi-VN')}₫ / {(currentOrder.totalAmount || currentOrder.shippingFee || 0).toLocaleString('vi-VN')}₫)
                            </>
                          ) : currentOrder.paymentStatus === 'CUSTOMER_CONFIRMED' ? (
                            <>
                              <IconSpinner size={14} /> Chờ SePay xác nhận tiền vào
                            </>
                          ) : (
                            <>
                              <IconCard size={15} /> Chờ chuyển khoản QR
                            </>
                          )}
                        </strong>
                      </div>
                    </div>
                  </div>
                </header>

                {/* Khối B: Sơ đồ 6 bước nối mạch dễ nhìn (không trùng lặp dạng button với thanh trên) */}
                {currentOrder.status === 'CANCELLED' ? (
                  <section className="cto-journey-section">
                    <div className="cto-live-message" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
                      <span className="cto-live-message-icon" style={{ color: '#dc2626', background: '#fee2e2' }}>
                        {currentStageMeta.icon}
                      </span>
                      <div className="cto-live-message-body">
                        <strong style={{ color: '#991b1b' }}>{currentStageMeta.headline}</strong>
                        <p style={{ color: '#7f1d1d' }}>{currentStageMeta.nextHint}</p>
                      </div>
                    </div>
                  </section>
                ) : (
                  <section className="cto-journey-section">
                    <h3 className="cto-block-title">Hành trình xử lý đơn hàng</h3>

                    <div className="cto-stepper">
                      {ORDER_STAGES.map((stage, idx) => {
                        const isDone = idx < currentStageIdx;
                        const isNow = idx === currentStageIdx;
                        return (
                          <div
                            key={stage.key}
                            className={`cto-step${isDone ? ' is-done' : ''}${isNow ? ' is-now' : ''}`}
                          >
                            <div className="cto-step-circle">
                              {isDone ? (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              ) : (
                                idx + 1
                              )}
                            </div>
                            <span className="cto-step-label">{stage.stepLabel}</span>
                            {isNow && <span className="cto-step-now-pill">Đang ở đây</span>}
                          </div>
                        );
                      })}
                    </div>

                    <div className="cto-live-message">
                      <span className="cto-live-message-icon">{currentStageMeta.icon}</span>
                      <div className="cto-live-message-body">
                        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {currentOrder.shipperName ? (
                            <>
                              <IconScooter size={16} style={{ color: '#069494' }} />
                              <span>{currentOrder.shipperName.replace(/^shipper\s+/i, 'Shipper ')} đang phụ trách đơn của bạn</span>
                            </>
                          ) : (
                            currentStageMeta.headline
                          )}
                        </strong>
                        <p>
                          {currentOrder.shipperMessage || currentStageMeta.nextHint}
                          {currentOrder.shipperPhone && (
                            <>
                              {' '}
                              {currentOrder.shipperPhone.includes('*') ? (
                                <span style={{ color: '#046e6e', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <IconPhone size={13} /> SĐT shipper: {currentOrder.shipperPhone} (đăng nhập để xem đầy đủ)
                                </span>
                              ) : (
                                <a
                                  href={`tel:${currentOrder.shipperPhone}`}
                                  style={{ color: '#046e6e', fontWeight: 800, textDecoration: 'underline' }}
                                >
                                  Gọi shipper: {currentOrder.shipperPhone}
                                </a>
                              )}
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  </section>
                )}

                {/* Khối C: Hình ảnh xác nhận tại 2 mốc bàn giao */}
                <section className="cto-proofs-section">
                  <h3 className="cto-block-title">Hình ảnh bàn giao đơn hàng</h3>

                  <div className="cto-proofs-grid">
                    {/* Mốc 1: Ship đến lấy hàng */}
                    <div className={`cto-proof-card${currentOrder.pickupPhoto ? ' has-photo' : ''}`}>
                      <div className="cto-proof-header">
                        <h4 className="cto-proof-title">Shipper đã đến lấy hàng</h4>
                        <span className={`cto-proof-status ${hasPickupDone ? 'is-done' : 'is-pending'}`}>
                          {hasPickupDone ? '✓ Đã lấy hàng' : 'Chưa lấy'}
                        </span>
                      </div>

                      {currentOrder.pickupPhoto ? (
                        <>
                          <div
                            className="cto-proof-img-wrap"
                            onClick={() =>
                              setLightboxImg({
                                src: currentOrder.pickupPhoto,
                                title: 'Shipper đã đến lấy hàng',
                              })
                            }
                          >
                            <img src={currentOrder.pickupPhoto} alt="Shipper đã đến lấy hàng" />
                            <span className="cto-proof-zoom">Xem ảnh lớn</span>
                          </div>
                          {currentOrder.pickupPhotoAt && (
                            <span className="cto-proof-time">
                              Chụp lúc: {new Date(currentOrder.pickupPhotoAt).toLocaleString('vi-VN')}
                            </span>
                          )}
                        </>
                      ) : (
                        <div className="cto-proof-waiting">
                          <span className="cto-proof-waiting-ic">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                              <circle cx="12" cy="13" r="4" />
                            </svg>
                          </span>
                          <p>
                            {hasPickupDone
                              ? 'Shipper đã nhận đồ của bạn.'
                              : 'Ảnh gói đồ sẽ tự động hiện ở đây ngay khi shipper đến nhận.'}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Mốc 2: Đưa hàng đến tiệm */}
                    <div className={`cto-proof-card${currentOrder.storeArrivalPhoto ? ' has-photo' : ''}`}>
                      <div className="cto-proof-header">
                        <h4 className="cto-proof-title">Đơn hàng đã được đưa đến tiệm</h4>
                        <span className={`cto-proof-status ${hasStoreArrivalDone ? 'is-done' : 'is-pending'}`}>
                          {hasStoreArrivalDone ? '✓ Đã tới tiệm' : 'Chưa tới tiệm'}
                        </span>
                      </div>

                      {currentOrder.storeArrivalPhoto ? (
                        <>
                          <div
                            className="cto-proof-img-wrap"
                            onClick={() =>
                              setLightboxImg({
                                src: currentOrder.storeArrivalPhoto,
                                title: 'Đơn hàng đã được đưa đến tiệm',
                              })
                            }
                          >
                            <img
                              src={currentOrder.storeArrivalPhoto}
                              alt="Đơn hàng đã được đưa đến tiệm"
                            />
                            <span className="cto-proof-zoom">Xem ảnh lớn</span>
                          </div>
                          {currentOrder.storeArrivalPhotoAt && (
                            <span className="cto-proof-time">
                              Chụp lúc: {new Date(currentOrder.storeArrivalPhotoAt).toLocaleString('vi-VN')}
                            </span>
                          )}
                        </>
                      ) : (
                        <div className="cto-proof-waiting">
                          <span className="cto-proof-waiting-ic">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                              <polyline points="9 22 9 12 15 12 15 22" />
                            </svg>
                          </span>
                          <p>
                            {hasStoreArrivalDone
                              ? 'Đơn hàng đã được bàn giao tới tiệm.'
                              : 'Ảnh xác nhận tại tiệm sẽ hiện ở đây ngay khi shipper đưa đồ về tới nơi.'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {cleanCustomerNote && (
                  <div className="cto-note-bar">
                    <strong>Ghi chú của bạn:</strong> {cleanCustomerNote}
                  </div>
                )}

                {/* Khối đánh giá cửa hàng: CHỈ mở khi đơn đã COMPLETED (đã nhận áo quần giặt xong) */}
                {currentOrder.status === 'COMPLETED' ? (
                  currentOrder.reviewId ? (
                    <div className="srv-done-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                        <strong style={{ color: '#166534', fontSize: 14 }}>
                          ✓ Bạn đã đánh giá {currentOrder.storeName || 'cửa hàng'}
                        </strong>
                        <span className="srv-done-stars">
                          {'★'.repeat(currentOrder.reviewRating || 5)} ({currentOrder.reviewRating || 5}/5)
                        </span>
                      </div>
                      {currentOrder.reviewComment && (
                        <p style={{ margin: 0, fontSize: 13.5, color: '#1e293b' }}>
                          “{currentOrder.reviewComment}”
                        </p>
                      )}
                    </div>
                  ) : (
                    <StoreReviewBox
                      storeName={currentOrder.storeName || 'cửa hàng'}
                      fixedBookingId={currentOrder._id}
                      onSubmitted={loadOrders}
                    />
                  )
                ) : currentOrder.status !== 'CANCELLED' ? (
                  <div className="srv-locked" style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <IconStar size={16} style={{ marginTop: 2, color: '#d97706' }} />
                    <span>
                      Bạn chỉ có thể đánh giá <strong>{currentOrder.storeName || 'cửa hàng'}</strong> sau khi đơn chuyển sang trạng thái <strong>Hoàn thành</strong> và bạn đã nhận được áo quần giặt xong.
                    </span>
                  </div>
                ) : null}

                {/* Khối D: Footer gọn nhẹ */}
                <footer className="cto-card-footer">
                  <span style={{ fontSize: 13, color: '#527070' }}>
                    Hỗ trợ đơn hàng:{' '}
                    <a href="tel:0789958308" style={{ color: '#046e6e', fontWeight: 800 }}>
                      0789 958 308
                    </a>
                    {' · '}
                    <a href="tel:0843511797" style={{ color: '#046e6e', fontWeight: 800 }}>
                      0843 511 797
                    </a>
                  </span>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Link to="/" className="cto-btn cto-btn-ghost">
                      Về trang chủ
                    </Link>
                    <Link to="/stores" className="cto-btn cto-btn-primary">
                      + Đặt đơn mới
                    </Link>
                  </div>
                </footer>
              </article>
            )}
          </>
        )}
      </div>

      {lightboxImg && (
        <div className="cto-lightbox" onClick={() => setLightboxImg(null)}>
          <div className="cto-lightbox-title">{lightboxImg.title}</div>
          <img src={lightboxImg.src} alt={lightboxImg.title} />
          <button
            type="button"
            className="cto-btn cto-btn-ghost"
            style={{ marginTop: 14 }}
            onClick={() => setLightboxImg(null)}
          >
            Đóng ảnh
          </button>
        </div>
      )}
    </main>
  );
}
