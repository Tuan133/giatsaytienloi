import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { reverseGeocodeVN } from '../utils/geocoding';
import { calculateDistanceKm } from '../data/stores';

const LocationContext = createContext(null);
const STORAGE_KEY = 'tlaundry_gps_v2';

export const LocationProvider = ({ children }) => {
  const [userLocation, setUserLocation] = useState(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');

  const isMountedRef = useRef(true);
  const runIdRef = useRef(0);
  const watchIdRef = useRef(null);
  const settleTimerRef = useRef(null);
  const hardTimeoutRef = useRef(null);
  const autoTriedRef = useRef(false);
  const lastGeocodedRef = useRef(null);

  const clearTimersAndWatch = useCallback((resetLocating = false) => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (hardTimeoutRef.current) {
      clearTimeout(hardTimeoutRef.current);
      hardTimeoutRef.current = null;
    }
    if (resetLocating && isMountedRef.current) {
      setLocating(false);
    }
  }, []);

  const saveLocationState = useCallback((locObj) => {
    if (!isMountedRef.current) return;
    setUserLocation(locObj);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(locObj));
    } catch {
      // ignore storage errors
    }
  }, []);

  /**
   * Định vị trực tiếp từ thiết bị (chạy song song GPS chính xác cao + Wi-Fi/OS nhanh):
   * - Không bị kẹt trạng thái locating dưới React StrictMode nhờ runIdRef & cleanup chuẩn.
   * - Giải phóng trạng thái locating ngay khi có tọa độ (tối đa <= 5.5s), không block UI chờ reverse geocode.
   */
  const detectCurrentLocation = useCallback(
    ({ silent = false } = {}) =>
      new Promise((resolve) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          if (!silent && isMountedRef.current) {
            setLocError('Trình duyệt của bạn không hỗ trợ định vị GPS.');
          }
          resolve(null);
          return;
        }

        const myRunId = ++runIdRef.current;
        clearTimersAndWatch(false);
        if (isMountedRef.current) {
          setLocating(true);
          setLocError('');
        }

        let bestCoords = null;
        let settled = false;
        let fastFailed = false;
        let watchFailed = false;

        const finishFailure = (errCode) => {
          if (settled || myRunId !== runIdRef.current) return;
          settled = true;
          clearTimersAndWatch(true);
          if (!silent && isMountedRef.current) {
            if (errCode === 1) {
              setLocError(
                'Trình duyệt đang chặn quyền Vị trí. Hãy bấm biểu tượng ổ khoá/cài đặt bên trái thanh địa chỉ để Cho phép Vị trí.'
              );
            } else {
              setLocError(
                'Thiết bị chưa lấy được vị trí (hãy bật Dịch vụ vị trí / Location trên máy hoặc nhập tên đường của bạn).'
              );
            }
          }
          resolve(null);
        };

        const commitCoords = async (coords, stopWatch = true) => {
          if (myRunId !== runIdRef.current) return;
          if (stopWatch) {
            clearTimersAndWatch(false);
          }

          const lat = coords.latitude;
          const lng = coords.longitude;
          const acc = Math.max(5, Math.round(coords.accuracy || 50));

          const prev = lastGeocodedRef.current;
          const movedKm = prev ? calculateDistanceKm(prev.lat, prev.lng, lat, lng) : 999;
          const cachedAddr = prev?.address && movedKm !== null && movedKm <= 0.01 ? prev.address : '';

          const initialLoc = {
            lat,
            lng,
            accuracy: acc,
            address: cachedAddr,
            source: 'gps',
            updatedAt: Date.now(),
          };

          // Có tọa độ -> lưu & ngừng spinner ngay để sắp xếp tiệm gần nhất tức thì
          saveLocationState(initialLoc);
          if (!settled && myRunId === runIdRef.current) {
            settled = true;
            if (isMountedRef.current) setLocating(false);
          }

          if (cachedAddr) {
            resolve(initialLoc);
            return;
          }

          // Chờ tối đa 2s để lấy địa chỉ chữ cho form đặt lịch; nếu chậm hơn vẫn trả về tọa độ và cập nhật nốt ở nền
          const geocodePromise = reverseGeocodeVN(lat, lng).catch(() => '');
          const quickAddr = await Promise.race([
            geocodePromise,
            new Promise((r) => setTimeout(() => r(null), 2000)),
          ]);

          if (myRunId !== runIdRef.current || !isMountedRef.current) {
            resolve(initialLoc);
            return;
          }

          if (quickAddr) {
            lastGeocodedRef.current = { lat, lng, address: quickAddr };
            const updatedLoc = { ...initialLoc, address: quickAddr };
            saveLocationState(updatedLoc);
            resolve(updatedLoc);
          } else {
            resolve(initialLoc);
            geocodePromise.then((lateAddr) => {
              if (!lateAddr || myRunId !== runIdRef.current || !isMountedRef.current) return;
              lastGeocodedRef.current = { lat, lng, address: lateAddr };
              saveLocationState({ ...initialLoc, address: lateAddr });
            });
          }
        };

        const handleSample = (coords) => {
          if (myRunId !== runIdRef.current) return;
          const isSharper = !bestCoords || coords.accuracy < bestCoords.accuracy;
          if (!isSharper) return;
          bestCoords = coords;

          // Chính xác cao (<= 100m): chốt ngay
          if (coords.accuracy <= 100) {
            if (settleTimerRef.current) {
              clearTimeout(settleTimerRef.current);
              settleTimerRef.current = null;
            }
            commitCoords(coords, true);
            return;
          }

          // Đã có mẫu Wi-Fi/OS: chờ tối đa 900ms xem GPS có mẫu nét hơn không rồi chốt luôn
          if (!settleTimerRef.current) {
            settleTimerRef.current = setTimeout(() => {
              if (bestCoords && !settled && myRunId === runIdRef.current) {
                commitCoords(bestCoords, true);
              }
            }, 900);
          }
        };

        // 1. Đường nhanh qua Wi-Fi / Location Service của hệ điều hành
        navigator.geolocation.getCurrentPosition(
          (pos) => handleSample(pos.coords),
          (err) => {
            if (myRunId !== runIdRef.current) return;
            if (err.code === 1) {
              finishFailure(1);
              return;
            }
            fastFailed = true;
            if (watchFailed && !bestCoords) {
              finishFailure(err.code);
            }
          },
          { enableHighAccuracy: false, maximumAge: 60000, timeout: 4500 }
        );

        // 2. Song song: GPS chính xác cao (nếu thiết bị hỗ trợ)
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => handleSample(pos.coords),
          (err) => {
            if (myRunId !== runIdRef.current) return;
            if (bestCoords) {
              commitCoords(bestCoords, true);
              return;
            }
            if (err.code === 1) {
              finishFailure(1);
              return;
            }
            watchFailed = true;
            if (fastFailed && !bestCoords) {
              finishFailure(err.code);
            }
          },
          { enableHighAccuracy: true, maximumAge: 15000, timeout: 5500 }
        );

        // 3. Hard timeout bảo vệ: tối đa 5.5s chắc chắn tắt "Đang định vị..."
        hardTimeoutRef.current = setTimeout(() => {
          if (myRunId !== runIdRef.current || settled) return;
          if (bestCoords) {
            commitCoords(bestCoords, true);
          } else {
            finishFailure(3);
          }
        }, 5500);
      }),
    [clearTimersAndWatch, saveLocationState]
  );

  const setLocationFromAddress = useCallback(
    ({ lat, lng, address }) => {
      runIdRef.current += 1;
      clearTimersAndWatch(true);
      if (isMountedRef.current) setLocError('');
      const locObj = {
        lat,
        lng,
        accuracy: 10,
        address,
        source: 'address',
        updatedAt: Date.now(),
      };
      lastGeocodedRef.current = { lat, lng, address };
      saveLocationState(locObj);
      return locObj;
    },
    [clearTimersAndWatch, saveLocationState]
  );

  // Tự động lấy vị trí thẳng từ thiết bị khi khởi động (an toàn với React StrictMode)
  useEffect(() => {
    isMountedRef.current = true;
    if (!autoTriedRef.current) {
      autoTriedRef.current = true;
      const isFresh =
        userLocation &&
        (userLocation.accuracy || 999) <= 150 &&
        Date.now() - (userLocation.updatedAt || 0) < 5 * 60 * 1000;

      if (!isFresh) {
        detectCurrentLocation({ silent: true });
      } else {
        setLocating(false);
      }
    }

    return () => {
      runIdRef.current += 1;
      autoTriedRef.current = false;
      clearTimersAndWatch(true);
      isMountedRef.current = false;
    };
    // Chỉ chạy theo vòng đời mount/unmount của LocationProvider
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const contextValue = useMemo(
    () => ({
      userLocation,
      locating,
      locError,
      detectCurrentLocation,
      setLocationFromAddress,
    }),
    [userLocation, locating, locError, detectCurrentLocation, setLocationFromAddress]
  );

  return (
    <LocationContext.Provider value={contextValue}>
      {children}
    </LocationContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useUserLocation = () => {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useUserLocation phải được dùng bên trong LocationProvider!');
  return ctx;
};
