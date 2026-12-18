import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { reverseGeocodeVN } from '../utils/geocoding';
import { calculateDistanceKm } from '../data/stores';

const LocationContext = createContext(null);
const SESSION_KEY = 'tlaundry_gps_v2';
const PERSIST_KEY = 'giatsaytienloi_saved_loc_v1';

// Ngưỡng phân loại độ chính xác tọa độ thiết bị (mét)
const PINPOINT_ACCURACY_M = 85;
const ACCEPTABLE_ACCURACY_M = 1500; // > 1.5km thường là định vị theo IP nhà mạng (dễ lệch sang tỉnh/quận khác)
const MAX_PERSIST_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const readStoredLocation = () => {
  try {
    const sess = sessionStorage.getItem(SESSION_KEY);
    if (sess) {
      const parsed = JSON.parse(sess);
      if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore session errors
  }
  try {
    const saved = localStorage.getItem(PERSIST_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const freshEnough = Date.now() - (parsed?.updatedAt || 0) < MAX_PERSIST_AGE_MS;
      if (parsed && freshEnough && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
};

const classifyQuality = (accuracy, source) => {
  if (source === 'map' || source === 'address') return 'pin';
  const acc = Number(accuracy) || 9999;
  if (acc <= 100) return 'gps';
  if (acc <= ACCEPTABLE_ACCURACY_M) return 'wifi';
  return 'coarse';
};

export const LocationProvider = ({ children }) => {
  const [userLocation, setUserLocation] = useState(() => readStoredLocation());
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [locWarning, setLocWarning] = useState('');

  const isMountedRef = useRef(true);
  const runIdRef = useRef(0);
  const watchIdRef = useRef(null);
  const settleTimerRef = useRef(null);
  const refineTimerRef = useRef(null);
  const hardTimeoutRef = useRef(null);
  const autoTriedRef = useRef(false);
  const lastGeocodedRef = useRef(null);
  const userLocationRef = useRef(userLocation);

  useEffect(() => {
    userLocationRef.current = userLocation;
  }, [userLocation]);

  const clearTimersAndWatch = useCallback((resetLocating = false) => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (refineTimerRef.current) {
      clearTimeout(refineTimerRef.current);
      refineTimerRef.current = null;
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
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(locObj));
    } catch {
      // ignore storage errors
    }
    // Chỉ lưu dài hạn (localStorage) nếu là vị trí đáng tin cậy (chọn tay, ghim bản đồ hoặc GPS nét)
    if (locObj && (locObj.source === 'address' || locObj.source === 'map' || (locObj.accuracy || 9999) <= 250)) {
      try {
        localStorage.setItem(PERSIST_KEY, JSON.stringify(locObj));
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  /**
   * Định vị thông minh đa tầng:
   * 1. Chờ phần cứng GPS/Wi-Fi khóa mẫu chính xác trước khi chốt, không cắt ngang ở 900ms như cũ.
   * 2. Sau khi hiển thị nhanh mẫu phố/phường, vẫn tiếp tục tinh chỉnh ngầm tối đa 7s để đạt sai số < 50m.
   * 3. Phát hiện vị trí mạng thô (> 1.5km, hay nhảy về IP nhà mạng Đà Nẵng/tỉnh khác) để cảnh báo rõ
   *    và không ghi đè địa chỉ chuẩn mà khách đã chọn trước đó.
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
          if (!silent) setLocWarning('');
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
                'Trình duyệt đang chặn quyền Vị trí. Hãy bấm biểu tượng ổ khoá bên cạnh thanh địa chỉ để Cho phép Vị trí, hoặc chọn địa chỉ / ghim bản đồ.'
              );
            } else {
              setLocError(
                'Thiết bị chưa lấy được tọa độ GPS chính xác. Bạn hãy gõ tên đường hoặc bấm "Chọn trên bản đồ" để định vị tận nhà.'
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
          const isCoarse = acc > ACCEPTABLE_ACCURACY_M;
          const quality = classifyQuality(acc, 'gps');

          // Nếu chạy tự động ngầm (silent) mà thiết bị PC chỉ trả về IP thô > 1.5km:
          // tuyệt đối không ghi đè địa chỉ xịn có sẵn và không tự điền địa chỉ sai tỉnh vào form!
          if (silent && isCoarse) {
            if (!settled && myRunId === runIdRef.current) {
              settled = true;
              clearTimersAndWatch(true);
              if (isMountedRef.current && !userLocationRef.current) {
                const kmApprox = Math.max(1, Math.round(acc / 1000));
                setLocWarning(
                  `Định vị trên thiết bị hiện chỉ ước lượng theo mạng (~${kmApprox} km). Hãy nhập tên đường hoặc chọn trên bản đồ để chính xác 100%.`
                );
              }
            }
            resolve(null);
            return;
          }

          const prev = lastGeocodedRef.current;
          const movedKm = prev ? calculateDistanceKm(prev.lat, prev.lng, lat, lng) : 999;
          const cachedAddr = prev?.address && movedKm !== null && movedKm <= 0.015 ? prev.address : '';

          const initialLoc = {
            lat,
            lng,
            accuracy: acc,
            quality,
            isLowAccuracy: isCoarse,
            address: cachedAddr,
            source: 'gps',
            updatedAt: Date.now(),
          };

          saveLocationState(initialLoc);
          if (isMountedRef.current) {
            if (isCoarse) {
              const kmApprox = Math.max(1, Math.round(acc / 1000));
              setLocWarning(
                `Định vị PC/mạng đang có sai số lớn (~${kmApprox} km). Bạn nên gõ địa chỉ hoặc bấm "Chọn trên bản đồ" để đặt ghim đúng nhà.`
              );
            } else {
              setLocWarning('');
            }
          }

          if (!settled && myRunId === runIdRef.current) {
            settled = true;
            if (isMountedRef.current) setLocating(false);
          }

          if (cachedAddr) {
            resolve(initialLoc);
            return;
          }

          // Giải mã địa chỉ qua backend Google/Goong/Hybrid VN (chờ tối đa 2.5s cho lần phản hồi nhanh)
          const geocodePromise = reverseGeocodeVN(lat, lng).catch(() => '');
          const quickAddr = await Promise.race([
            geocodePromise,
            new Promise((r) => setTimeout(() => r(null), 2500)),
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
              const current = userLocationRef.current;
              if (current && current.source !== 'gps') return;
              lastGeocodedRef.current = { lat, lng, address: lateAddr };
              saveLocationState({ ...initialLoc, address: lateAddr });
            });
          }
        };

        const handleSample = (coords) => {
          if (myRunId !== runIdRef.current) return;
          const prevAcc = bestCoords?.accuracy || Infinity;
          const isSharper = !bestCoords || coords.accuracy < prevAcc * 0.85;
          if (!isSharper) return;
          bestCoords = coords;

          // GPS cực nét (<= 85m): chốt ngay và dừng theo dõi
          if (coords.accuracy <= PINPOINT_ACCURACY_M) {
            commitCoords(coords, true);
            return;
          }

          // Nếu đã settled với mẫu Wi-Fi/tương đối, nhưng mẫu mới nét hơn rõ rệt -> cập nhật nâng cấp
          if (settled) {
            commitCoords(coords, coords.accuracy <= PINPOINT_ACCURACY_M);
            return;
          }

          if (settleTimerRef.current) clearTimeout(settleTimerRef.current);

          // Nếu mẫu tạm thời ở mức phố/quận (<= 1.5km): chờ thêm 1.6s xem GPS có khóa sát hơn không, nhưng KHÔNG tắt watch ngay
          // Nếu mẫu quá thô (> 1.5km, IP nhà mạng): ráng đợi thêm 3.6s cho GPS/Wi-Fi thật kịp lên
          const waitMs = coords.accuracy <= ACCEPTABLE_ACCURACY_M ? 1600 : 3600;
          settleTimerRef.current = setTimeout(() => {
            if (bestCoords && !settled && myRunId === runIdRef.current) {
              const keepRefining = bestCoords.accuracy > PINPOINT_ACCURACY_M;
              commitCoords(bestCoords, !keepRefining);
              if (keepRefining && !refineTimerRef.current) {
                refineTimerRef.current = setTimeout(() => {
                  if (myRunId === runIdRef.current) {
                    clearTimersAndWatch(false);
                  }
                }, 6500);
              }
            }
          }, waitMs);
        };

        // 1. Lấy mẫu nhanh (nếu user bấm thủ công -> maximumAge: 0 để không dùng lại cache cũ)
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
          { enableHighAccuracy: false, maximumAge: silent ? 10000 : 0, timeout: 4500 }
        );

        // 2. Song song: GPS/Wi-Fi độ chính xác cao
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => handleSample(pos.coords),
          (err) => {
            if (myRunId !== runIdRef.current) return;
            if (bestCoords && !settled) {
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
          { enableHighAccuracy: true, maximumAge: 0, timeout: 7500 }
        );

        // 3. Hard timeout bảo vệ: tối đa 6.5s chắc chắn tắt trạng thái "Đang định vị..."
        hardTimeoutRef.current = setTimeout(() => {
          if (myRunId !== runIdRef.current || settled) return;
          if (bestCoords) {
            commitCoords(bestCoords, true);
          } else {
            finishFailure(3);
          }
        }, 6500);
      }),
    [clearTimersAndWatch, saveLocationState]
  );

  const setLocationFromAddress = useCallback(
    ({ lat, lng, address, source = 'address', accuracy = 10 }) => {
      runIdRef.current += 1;
      clearTimersAndWatch(true);
      if (isMountedRef.current) {
        setLocError('');
        setLocWarning('');
      }
      const locObj = {
        lat,
        lng,
        accuracy,
        quality: classifyQuality(accuracy, source),
        isLowAccuracy: false,
        address,
        source,
        updatedAt: Date.now(),
      };
      lastGeocodedRef.current = { lat, lng, address };
      saveLocationState(locObj);
      return locObj;
    },
    [clearTimersAndWatch, saveLocationState]
  );

  const setLocationFromMap = useCallback(
    ({ lat, lng, address }) =>
      setLocationFromAddress({ lat, lng, address, source: 'map', accuracy: 5 }),
    [setLocationFromAddress]
  );

  // Tự động định vị vị trí hiện tại ngay khi mở trang, khi cấp quyền vị trí, hoặc khi quay lại tab sau một khoảng thời gian
  useEffect(() => {
    isMountedRef.current = true;
    if (!autoTriedRef.current) {
      autoTriedRef.current = true;
      detectCurrentLocation({ silent: true });
    }

    let permStatus = null;
    const handlePermChange = () => {
      if (permStatus?.state === 'granted' && isMountedRef.current) {
        detectCurrentLocation({ silent: true });
      }
    };
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (!isMountedRef.current) return;
          permStatus = status;
          permStatus.addEventListener?.('change', handlePermChange);
        })
        .catch(() => {});
    }

    const handleVisibility = () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
      const cur = userLocationRef.current;
      const ageMs = Date.now() - (cur?.updatedAt || 0);
      if (!cur || ageMs > 2 * 60 * 1000) {
        detectCurrentLocation({ silent: true });
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      runIdRef.current += 1;
      autoTriedRef.current = false;
      if (permStatus?.removeEventListener) {
        permStatus.removeEventListener('change', handlePermChange);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      clearTimersAndWatch(true);
      isMountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const contextValue = useMemo(
    () => ({
      userLocation,
      locating,
      locError,
      locWarning,
      detectCurrentLocation,
      setLocationFromAddress,
      setLocationFromMap,
    }),
    [userLocation, locating, locError, locWarning, detectCurrentLocation, setLocationFromAddress, setLocationFromMap]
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
