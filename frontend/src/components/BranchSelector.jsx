import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useUserLocation } from '../context/LocationContext';
import { enrichAndSortStoresByDistance, formatDistance } from '../data/stores';
import { usePublicStores } from '../hooks/usePublicStores';
import './BranchSelector.css';

const BranchSelector = () => {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const isVi = lang !== 'en';

  const { userLocation } = useUserLocation();
  const stores = usePublicStores();

  const usableLocation = userLocation && !userLocation.isLowAccuracy ? userLocation : null;

  const sortedStores = useMemo(
    () => enrichAndSortStoresByDistance(stores, usableLocation),
    [stores, usableLocation]
  );

  const displayedStores = sortedStores.slice(0, 8);

  const title = usableLocation
    ? isVi ? 'Tiệm Giặt Sấy Gần Bạn Nhất' : 'Nearest Laundry Stores to You'
    : t?.branchSelector?.title || (isVi ? 'Hệ Thống Tiệm Giặt Nổi Bật' : 'Popular Laundry Locations');
  const subtitle = usableLocation
    ? isVi
      ? 'Danh sách đã được tự động tính khoảng cách và sắp xếp từ gần đến xa theo vị trí của bạn.'
      : 'Automatically sorted from nearest to farthest based on your current location.'
    : t?.branchSelector?.subtitle || (isVi ? 'Không gian giặt sấy chuẩn cao cấp, tiện lợi và gần bạn nhất.' : 'Handpicked places for your premium laundry experience.');
  const rawViewAll = t?.branchSelector?.viewAll || (isVi ? 'Xem tất cả' : 'View all');
  const viewAllLabel = rawViewAll.replace(/[→←]/g, '').trim();

  const openStore = (store) => navigate(`/stores/${store.id}`);

  return (
    <section className="branch-section-wrap" id="stores">
      <div className="branch-container">
        <div className="branch-header">
          <div className="branch-header-left">
            <h2 className="branch-title">{title}</h2>
            <p className="branch-subtitle">{subtitle}</p>
          </div>

          <button
            type="button"
            className="branch-view-all-btn"
            onClick={() => navigate('/stores')}
          >
            <span>{viewAllLabel}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        <div className="branch-cards-grid">
          {displayedStores.map((store, idx) => {
            const storeName = isVi ? store.name : store.nameEn;
            const storeArea = isVi ? store.area : store.areaEn;
            const distLabel = formatDistance(store.distanceKm);
            const isNearest = idx === 0 && distLabel !== null;

            return (
              <div
                key={store.id}
                className="branch-card"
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
                <div className="branch-card-media">
                  <img src={store.img} alt={storeName} className="branch-card-img" loading="lazy" decoding="async" />
                  <span
                    className="branch-card-badge"
                    style={store.isOpen === false ? { background: '#fef3c7', color: '#b45309' } : undefined}
                  >
                    {store.isOpen === false
                      ? `● ${isVi ? 'Tạm nghỉ' : 'Closed'}`
                      : `● ${isVi ? 'Đang mở' : 'Open'}`}
                  </span>
                  {distLabel && (
                    <span className={`branch-dist-badge${isNearest ? ' is-nearest' : ''}`}>
                      {distLabel}
                    </span>
                  )}
                </div>

                <div className="branch-card-body">
                  <h3 className="branch-card-name" title={storeName}>{storeName}</h3>
                  <p className="branch-card-area">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>{storeArea}</span>
                  </p>

                  <div className="branch-card-footer">
                    <div className="branch-card-meta">
                      <span className="branch-card-rating">
                        <span className="branch-star-icon">★</span>
                        <span className="branch-rating-score">{store.rating}</span>
                      </span>
                      <span className="branch-meta-dot">•</span>
                      <span className="branch-card-hours">{store.hours}</span>
                    </div>

                    <span className="branch-circle-btn" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default BranchSelector;
