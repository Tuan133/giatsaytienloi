import { useState, useEffect } from 'react';
import { STORES, mergeApprovedStores } from '../data/stores';
import { getPublicStoresAPI } from '../services/api';

let cachedStores = STORES;
let lastSignature = '';
let lastFetchedAt = 0;
let inFlightPromise = null;
let pollTimer = null;
const subscribers = new Set();

try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('tlaundry_chosen_branch');
  }
} catch {
  /* ignore */
}

const computeStoresSignature = (list = []) =>
  list
    .map((s) =>
      [
        s.storeId || s.id || '',
        s.updatedAt || '',
        s.storeName || s.name || '',
        s.rating ?? '',
        s.reviewsCount ?? 0,
        s.isOpen === false ? '0' : '1',
        s.storeImage ? s.storeImage.length : 0,
        Array.isArray(s.gallery) ? s.gallery.length : 0,
      ].join(':')
    )
    .join('|');

const fetchAndBroadcastStores = async ({ force = false } = {}) => {
  const now = Date.now();
  if (!force && lastFetchedAt > 0 && now - lastFetchedAt < 45000) {
    return cachedStores;
  }
  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    try {
      const res = await getPublicStoresAPI();
      lastFetchedAt = Date.now();
      if (res?.success && Array.isArray(res.data)) {
        const nextSig = computeStoresSignature(res.data);
        if (nextSig !== lastSignature) {
          lastSignature = nextSig;
          cachedStores = mergeApprovedStores(res.data);
          subscribers.forEach((listener) => listener(cachedStores));
        }
      }
    } catch {
      /* fallback to cachedStores / static STORES */
    } finally {
      inFlightPromise = null;
    }
    return cachedStores;
  })();

  return inFlightPromise;
};

const handleVisibilityOrFocus = () => {
  if (typeof document === 'undefined' || document.visibilityState === 'visible') {
    fetchAndBroadcastStores({ force: false });
  }
};

const attachGlobalSync = () => {
  if (pollTimer !== null || typeof window === 'undefined') return;
  window.addEventListener('focus', handleVisibilityOrFocus, { passive: true });
  document.addEventListener('visibilitychange', handleVisibilityOrFocus);
  pollTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      fetchAndBroadcastStores({ force: true });
    }
  }, 120000);
};

const detachGlobalSyncIfIdle = () => {
  if (subscribers.size > 0 || pollTimer === null || typeof window === 'undefined') return;
  window.removeEventListener('focus', handleVisibilityOrFocus);
  document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
  window.clearInterval(pollTimer);
  pollTimer = null;
};

/**
 * Tải & đồng bộ danh sách cửa hàng từ Firebase (/api/stores) với bộ nhớ đệm dùng chung:
 * - Chuyển trang tức thì (0ms) không nháy dữ liệu.
 * - Gộp request trùng nhau & chỉ re-render khi dữ liệu cửa hàng thực sự thay đổi.
 */
export function usePublicStores() {
  const [stores, setStores] = useState(() => cachedStores);

  useEffect(() => {
    setStores(cachedStores);
    subscribers.add(setStores);
    attachGlobalSync();
    fetchAndBroadcastStores({ force: lastFetchedAt === 0 });

    return () => {
      subscribers.delete(setStores);
      detachGlobalSyncIfIdle();
    };
  }, []);

  return stores;
}
