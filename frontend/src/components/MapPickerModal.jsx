import { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { reverseGeocodeVN, searchAddressVN, resolvePlaceDetailVN } from '../utils/geocoding';
import { useUserLocation } from '../context/LocationContext';
import { IconMap, IconPin, IconCrosshair, IconSpinner, IconCheck } from './AppIcons';
import './MapPickerModal.css';

const DEFAULT_CENTER = { lat: 10.7769, lng: 106.7009 }; // Trung tâm TP.HCM

const createMainPinIcon = () =>
  L.divIcon({
    className: 'mpm-pin-marker',
    html: `<svg width="38" height="46" viewBox="0 0 38 46" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(15,41,41,0.35))">
      <path d="M19 2C9.611 2 2 9.611 2 19c0 12.1 17 25 17 25s17-12.9 17-25C36 9.611 28.389 2 19 2Z" fill="#069494" stroke="#ffffff" stroke-width="2.5"/>
      <circle cx="19" cy="18.5" r="6.5" fill="#ffffff"/>
    </svg>`,
    iconSize: [38, 46],
    iconAnchor: [19, 45],
  });

const createStoreDotIcon = () =>
  L.divIcon({
    className: 'mpm-pin-marker',
    html: '<div class="mpm-store-dot"></div>',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

const MapPickerModal = ({
  open,
  onClose,
  onConfirm,
  initialLat,
  initialLng,
  initialAddress = '',
  stores = [],
  isVi = true,
  title = '',
}) => {
  const { userLocation, locating, detectCurrentLocation } = useUserLocation();

  const validInit =
    typeof initialLat === 'number' &&
    typeof initialLng === 'number' &&
    !Number.isNaN(initialLat) &&
    !Number.isNaN(initialLng);

  const usableUserLoc =
    userLocation &&
    typeof userLocation.lat === 'number' &&
    typeof userLocation.lng === 'number' &&
    !userLocation.isLowAccuracy
      ? userLocation
      : null;

  const startLat = validInit ? initialLat : usableUserLoc?.lat ?? DEFAULT_CENTER.lat;
  const startLng = validInit ? initialLng : usableUserLoc?.lng ?? DEFAULT_CENTER.lng;

  const [coords, setCoords] = useState({ lat: startLat, lng: startLng });
  const [address, setAddress] = useState(initialAddress || usableUserLoc?.address || '');
  const [resolvingAddr, setResolvingAddr] = useState(false);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const reverseTimerRef = useRef(null);
  const revSeqRef = useRef(0);

  const runReverse = useCallback(async (lat, lng) => {
    const seq = ++revSeqRef.current;
    setResolvingAddr(true);
    try {
      const addr = await reverseGeocodeVN(lat, lng);
      if (seq === revSeqRef.current && addr) {
        setAddress(addr);
      }
    } finally {
      if (seq === revSeqRef.current) {
        setResolvingAddr(false);
      }
    }
  }, []);

  const movePinTo = useCallback(
    (lat, lng, { reverse = true, knownAddress = '', zoom = null } = {}) => {
      const nextLat = Number(lat.toFixed(6));
      const nextLng = Number(lng.toFixed(6));
      setCoords({ lat: nextLat, lng: nextLng });

      if (markerRef.current) {
        markerRef.current.setLatLng([nextLat, nextLng]);
      }
      if (mapRef.current) {
        const targetZoom = zoom ?? Math.max(mapRef.current.getZoom(), 16);
        mapRef.current.flyTo([nextLat, nextLng], targetZoom, { duration: 0.45 });
      }

      if (knownAddress) {
        revSeqRef.current += 1;
        setAddress(knownAddress);
        setResolvingAddr(false);
        return;
      }

      if (reverse) {
        if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current);
        reverseTimerRef.current = setTimeout(() => runReverse(nextLat, nextLng), 180);
      }
    },
    [runReverse]
  );

  // Khởi tạo Leaflet Map khi mở modal
  useEffect(() => {
    if (!open || !mapContainerRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: validInit || usableUserLoc ? 16 : 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    // Hiển thị các chi nhánh cửa hàng gần đó để dễ đối chiếu
    if (Array.isArray(stores) && stores.length > 0) {
      const storeIcon = createStoreDotIcon();
      stores.forEach((s) => {
        if (typeof s.lat === 'number' && typeof s.lng === 'number') {
          L.marker([s.lat, s.lng], { icon: storeIcon, interactive: true })
            .bindTooltip(s.name || 'giatsaytienloi', { direction: 'top' })
            .addTo(map);
        }
      });
    }

    const pin = L.marker([startLat, startLng], {
      icon: createMainPinIcon(),
      draggable: true,
    }).addTo(map);

    pin.on('dragend', () => {
      const pos = pin.getLatLng();
      movePinTo(pos.lat, pos.lng, { reverse: true });
    });

    map.on('click', (e) => {
      movePinTo(e.latlng.lat, e.latlng.lng, { reverse: true });
    });

    mapRef.current = map;
    markerRef.current = pin;

    setCoords({ lat: startLat, lng: startLng });
    if (initialAddress) {
      setAddress(initialAddress);
    } else if (usableUserLoc?.address && !validInit) {
      setAddress(usableUserLoc.address);
    } else {
      runReverse(startLat, startLng);
    }

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Đóng khi nhấn Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Gợi ý tìm địa chỉ trên bản đồ
  useEffect(() => {
    if (!open || !showDropdown) return;
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchAddressVN(q, coords);
        if (!cancelled) setSuggestions(res);
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, showDropdown, coords]);

  if (!open) return null;

  const handleSelectSuggestion = async (item) => {
    setShowDropdown(false);
    setSuggestions([]);
    setQuery(item.shortLabel || '');
    setResolvingAddr(true);
    const detail = await resolvePlaceDetailVN(item);
    if (detail && typeof detail.lat === 'number' && typeof detail.lng === 'number') {
      movePinTo(detail.lat, detail.lng, {
        reverse: false,
        knownAddress: detail.address || item.shortLabel,
        zoom: 17,
      });
    } else {
      setResolvingAddr(false);
    }
  };

  const handleLocateMe = async () => {
    const loc = await detectCurrentLocation({ silent: false });
    if (loc && typeof loc.lat === 'number' && typeof loc.lng === 'number') {
      movePinTo(loc.lat, loc.lng, {
        reverse: !loc.address,
        knownAddress: loc.address || '',
        zoom: loc.isLowAccuracy ? 13 : 17,
      });
    }
  };

  const handleConfirm = () => {
    onConfirm?.({
      lat: coords.lat,
      lng: coords.lng,
      address: (address || '').trim() || `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`,
    });
    onClose?.();
  };

  return (
    <div
      className="mpm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title || (isVi ? 'Chọn vị trí trên bản đồ' : 'Pick location on map')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="mpm-dialog">
        <div className="mpm-header">
          <div className="mpm-title-wrap">
            <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <IconMap size={18} style={{ color: '#069494' }} />
              <span>{title || (isVi ? 'Chọn vị trí chính xác trên bản đồ' : 'Pin your exact location')}</span>
            </h3>
            <p>
              {isVi
                ? 'Tìm tên đường hoặc chạm / kéo ghim xanh tới đúng nhà bạn để tính khoảng cách chuẩn.'
                : 'Search a street or tap / drag the pin to your exact doorstep.'}
            </p>
          </div>
          <button type="button" className="mpm-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="mpm-search-bar">
          <div className="mpm-search-input-wrap">
            <input
              type="text"
              className="mpm-search-input"
              value={query}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 180)}
              onChange={(e) => {
                setShowDropdown(true);
                setQuery(e.target.value);
              }}
              placeholder={
                isVi ? 'Tìm số nhà, hẻm, tên đường, tòa nhà...' : 'Search street, building, district...'
              }
            />
            {query && (
              <button
                type="button"
                className="mpm-search-clear"
                onClick={() => {
                  setQuery('');
                  setSuggestions([]);
                }}
                aria-label="Clear"
              >
                ✕
              </button>
            )}

            {showDropdown && (suggestions.length > 0 || searching) && (
              <div className="mpm-suggestions">
                {searching && suggestions.length === 0 ? (
                  <div className="mpm-suggestion-item" style={{ color: '#64748b' }}>
                    <IconSpinner size={14} />
                    <span>{isVi ? 'Đang tìm địa chỉ...' : 'Searching...'}</span>
                  </div>
                ) : (
                  suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="mpm-suggestion-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSuggestion(item);
                      }}
                    >
                      <IconPin size={15} style={{ color: '#069494' }} />
                      <span>{item.shortLabel}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="mpm-locate-btn"
            onClick={handleLocateMe}
            disabled={locating}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            {locating ? (
              <>
                <IconSpinner size={14} />
                <span>{isVi ? 'Đang định vị...' : 'Locating...'}</span>
              </>
            ) : (
              <>
                <IconCrosshair size={15} />
                <span>{isVi ? 'Vị trí của tôi' : 'Locate me'}</span>
              </>
            )}
          </button>
        </div>

        <div className="mpm-map-stage">
          <div className="mpm-map-tip">
            {isVi ? 'Kéo ghim hoặc chạm bản đồ để chọn đúng điểm nhận đồ' : 'Drag pin or click map to adjust'}
          </div>
          <div ref={mapContainerRef} className="mpm-map-canvas" />
        </div>

        <div className="mpm-footer">
          <div className="mpm-picked-box">
            <div className="mpm-picked-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {resolvingAddr ? (
                <>
                  <IconSpinner size={13} />
                  <span>{isVi ? 'Đang giải mã địa chỉ tại điểm ghim...' : 'Resolving address...'}</span>
                </>
              ) : (
                <>
                  <IconPin size={14} style={{ color: '#069494' }} />
                  <span>{isVi ? 'Địa chỉ đã chọn' : 'Selected location'}</span>
                </>
              )}
            </div>
            <div className="mpm-picked-addr">
              {address || `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`}
            </div>
            <div className="mpm-picked-coords">
              {isVi ? 'Tọa độ' : 'Coords'}: {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
            </div>
          </div>

          <div className="mpm-actions">
            <button type="button" className="mpm-btn-cancel" onClick={onClose}>
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              className="mpm-btn-confirm"
              onClick={handleConfirm}
              disabled={resolvingAddr}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <IconCheck size={14} />
              <span>{isVi ? 'Xác nhận vị trí này' : 'Confirm this location'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPickerModal;
