import { useState, useMemo, lazy, Suspense } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useUserLocation } from '../context/LocationContext';
import { enrichAndSortStoresByDistance, formatDistance } from '../data/stores';
import { SERVICE_FILTERS, storeSupportsService } from '../data/serviceFilters';
import { usePublicStores } from '../hooks/usePublicStores';
import { IconMap, IconPin, IconAlert } from '../components/AppIcons';
import './AllStoresPage.css';

const MapPickerModal = lazy(() => import('../components/MapPickerModal'));

const AllStoresPage = () => {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const {
    userLocation,
    locating,
    locError,
    locWarning,
    detectCurrentLocation,
    setLocationFromMap,
  } = useUserLocation();
  const isVi = lang !== 'en';

  const stores = usePublicStores();
  const [search, setSearch] = useState('');
  const [selectedService, setSelectedService] = useState('ALL');
  const [sortBy, setSortBy] = useState('AUTO'); // 'AUTO' | 'NEAREST' | 'RATING'
  const [mapOpen, setMapOpen] = useState(false);

  const usableLocation = userLocation && !userLocation.isLowAccuracy ? userLocation : null;

  const enrichedStores = useMemo(
    () => enrichAndSortStoresByDistance(stores, usableLocation),
    [stores, usableLocation]
  );

  const effectiveSort = sortBy === 'AUTO' ? (usableLocation ? 'NEAREST' : 'DEFAULT') : sortBy;

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedStores.filter((s) => {
      const sName = (isVi ? s.name : s.nameEn) || '';
      const sArea = (isVi ? s.area : s.areaEn) || '';
      const sAddr = s.address || '';
      const sSvcs = ((isVi ? s.servicesVi : s.servicesEn) || []).join(' ');

      if (!storeSupportsService(s, selectedService)) return false;
      if (!q) return true;
      return (
        sName.toLowerCase().includes(q) ||
        sArea.toLowerCase().includes(q) ||
        sAddr.toLowerCase().includes(q) ||
        sSvcs.toLowerCase().includes(q)
      );
    });

    if (effectiveSort === 'RATING') {
      return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    if (effectiveSort === 'NEAREST') {
      return [...list].sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }
    return list;
  }, [enrichedStores, search, selectedService, effectiveSort, isVi]);

  const openStore = (store) =>
    navigate(
      `/stores/${store.id}`,
      selectedService !== 'ALL' ? { state: { preselectedService: selectedService } } : undefined
    );

  return (
    <main className="all-stores-page">
      {/* ===== HERO ===== */}
      <section className="asp-hero">
        <div className="asp-container">
          <Link to="/" className="asp-back-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>{isVi ? 'Quay về trang chủ' : 'Back to home'}</span>
          </Link>

          <span className="asp-eyebrow">
            {isVi ? 'HỆ THỐNG TOÀN BỘ CHI NHÁNH • SÀI GÒN' : 'ALL STORE LOCATIONS • SAI GON'}
          </span>
          <h1 className="asp-title">
            {isVi ? 'Tất Cả Tiệm Giặt giatsaytienloi' : 'All giatsaytienloi Locations'}
          </h1>
          <p className="asp-subtitle">
            {isVi
              ? `Khám phá ${stores.length} cơ sở giặt sấy tiêu chuẩn cao cấp và chọn tiệm thuận tiện nhất cho bạn.`
              : `Explore ${stores.length} premium laundry locations and pick the most convenient store near you.`}
          </p>
        </div>
      </section>

      {/* ===== SEARCH & FILTER BAR ===== */}
      <div className="asp-container">
        <div className="asp-toolbar">
          <div className="asp-search-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isVi
                  ? 'Tìm theo tên tiệm, dịch vụ (chăn gối, áo quần, giày...), đường hoặc quận...'
                  : 'Search by store name, service (bedding, clothes, shoes...), street, or district...'
              }
            />
            {search && (
              <button type="button" className="asp-clear-btn" onClick={() => setSearch('')} aria-label="Clear search">
                ✕
              </button>
            )}
          </div>

          <div className="asp-service-filter-section">
            <span className="asp-service-filter-heading">
              {isVi ? 'Chọn dịch vụ bạn cần:' : 'Choose a service:'}
            </span>
            <div className="asp-filter-pills">
              {SERVICE_FILTERS.map((svc) => {
                const isActive = selectedService === svc.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    className={`asp-pill asp-svc-pill${isActive ? ' active' : ''}`}
                    onClick={() => setSelectedService(svc.id)}
                  >
                    <span className="asp-pill-icon">{svc.icon}</span>
                    <span>{isVi ? svc.vi : svc.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="asp-geo-row">
            <div className="asp-sort-group">
              <span className="asp-geo-label">{isVi ? 'Sắp xếp:' : 'Sort:'}</span>
              <button
                type="button"
                className={`asp-pill sm${effectiveSort === 'NEAREST' ? ' active' : ''}`}
                onClick={() => {
                  if (!userLocation) {
                    detectCurrentLocation({ silent: false });
                  }
                  setSortBy('NEAREST');
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>
                  {locating
                    ? isVi
                      ? 'Đang lấy vị trí...'
                      : 'Locating...'
                    : isVi
                    ? 'Gần đến xa'
                    : 'Nearest first'}
                </span>
              </button>
              <button
                type="button"
                className="asp-pill sm"
                onClick={() => setMapOpen(true)}
              >
                <IconMap size={14} style={{ color: '#069494' }} />
                <span>{isVi ? 'Chọn trên bản đồ' : 'Pick on map'}</span>
              </button>
              <button
                type="button"
                className={`asp-pill sm${effectiveSort === 'RATING' ? ' active' : ''}`}
                onClick={() => setSortBy('RATING')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                <span>{isVi ? 'Đánh giá cao' : 'Top rated'}</span>
              </button>
            </div>
          </div>

          {usableLocation?.address && (
            <div
              style={{
                margin: '10px 0 0',
                padding: '9px 13px',
                borderRadius: '10px',
                background: '#f0fdfa',
                color: '#0f766e',
                fontSize: '0.85rem',
                fontWeight: 600,
                border: '1px solid #cceeee',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <IconPin size={15} style={{ color: '#069494' }} />
                <span>{isVi ? 'Vị trí hiện tại' : 'Location'}: <strong>{usableLocation.address}</strong></span>
              </span>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                style={{
                  border: 'none',
                  background: '#ccfbf1',
                  color: '#046e6e',
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isVi ? 'Đổi vị trí' : 'Change'}
              </button>
            </div>
          )}

          {(locError || locWarning) && !usableLocation && (
            <p
              role="status"
              style={{
                margin: '10px 0 0',
                padding: '9px 13px',
                borderRadius: '10px',
                background: '#fef3c7',
                color: '#92400e',
                fontSize: '0.86rem',
                fontWeight: 600,
                border: '1px solid #fde68a',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <IconAlert size={15} />
              <span>{locError || locWarning}</span>
            </p>
          )}
        </div>

        {/* ===== STORES GRID ===== */}
        {filteredStores.length === 0 ? (
          <div className="asp-empty">
            <p>{isVi ? 'Không tìm thấy tiệm giặt nào có dịch vụ hoặc bộ lọc này.' : 'No stores match your current service filter.'}</p>
            <button
              type="button"
              className="asp-reset-btn"
              onClick={() => { setSearch(''); setSelectedService('ALL'); }}
            >
              {isVi ? 'Xem lại tất cả tiệm' : 'Show all stores'}
            </button>
          </div>
        ) : (
          <div className="asp-grid">
            {filteredStores.map((store, idx) => {
              const storeName = isVi ? store.name : store.nameEn;
              const matchedCategories = SERVICE_FILTERS.filter(
                (svc) => svc.id !== 'ALL' && storeSupportsService(store, svc.id)
              );
              const distLabel = formatDistance(store.distanceKm);
              const isNearest = idx === 0 && effectiveSort === 'NEAREST' && distLabel !== null;

              return (
                <article
                  key={store.id}
                  className="asp-card"
                  onClick={() => openStore(store)}
                  role="link"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openStore(store);
                    }
                  }}
                >
                  <div className="asp-card-media">
                    <img src={store.img} alt={storeName} loading="lazy" />
                    <span
                      className="asp-card-badge"
                      style={store.isOpen === false ? { background: '#fef3c7', color: '#b45309' } : undefined}
                    >
                      {store.isOpen === false
                        ? `● ${isVi ? 'Tạm nghỉ' : 'Closed'}`
                        : `● ${isVi ? 'Đang mở' : 'Open'}`}
                    </span>
                    {distLabel && (
                      <span className={`asp-dist-badge${isNearest ? ' is-nearest' : ''}`}>
                        {distLabel}
                      </span>
                    )}
                  </div>

                  <div className="asp-card-body">
                    <h2 className="asp-card-name">{storeName}</h2>

                    <p className="asp-card-addr">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      <span>{store.address}</span>
                    </p>

                    {matchedCategories.length > 0 && (
                      <div className="asp-card-tags">
                        {matchedCategories.map((svc) => (
                          <span
                            key={svc.id}
                            className={`asp-tag${selectedService === svc.id ? ' is-highlighted' : ''}`}
                          >
                            <span className="asp-tag-icon">{svc.icon}</span>
                            <span>{isVi ? svc.vi : svc.en}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="asp-card-footer">
                      <div className="asp-card-meta">
                        <span className="asp-rating">
                          <span className="asp-star">★</span>
                          <strong>{store.rating}</strong>
                          <small>({store.reviewsCount})</small>
                        </span>
                        <span className="asp-dot">•</span>
                        <span className="asp-hours">{store.hours}</span>
                      </div>

                      <span className="asp-cta">
                        <span>{isVi ? 'Đặt lịch' : 'Book'}</span>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {mapOpen && (
        <Suspense fallback={null}>
          <MapPickerModal
            open={mapOpen}
            onClose={() => setMapOpen(false)}
            stores={stores}
            isVi={isVi}
            onConfirm={({ lat, lng, address }) => setLocationFromMap({ lat, lng, address })}
          />
        </Suspense>
      )}
    </main>
  );
};

export default AllStoresPage;
