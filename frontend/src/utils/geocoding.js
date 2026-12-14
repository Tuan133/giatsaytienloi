const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
  ? `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/api`
  : 'http://localhost:5001/api';

const reverseCache = new Map();
const inflightReverse = new Map();
const searchCache = new Map();
const inflightSearch = new Map();

let cachedStatus = null;

const fetchJsonWithTimeout = async (url, timeoutMs = 4500) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, data: null };
    const data = await res.json().catch(() => null);
    return { ok: true, data };
  } finally {
    clearTimeout(id);
  }
};

const cleanAddressParts = (parts) => {
  const seen = new Set();
  const out = [];
  for (const raw of parts) {
    const p = (raw || '').trim();
    if (!p) continue;
    const key = p.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
};

export const getLocationProviderStatusVN = async () => {
  if (cachedStatus) return cachedStatus;
  try {
    const { ok, data } = await fetchJsonWithTimeout(`${API_BASE_URL}/location/status`, 2500);
    if (ok && data?.success) {
      cachedStatus = data;
      return data;
    }
  } catch {
    // ignore
  }
  return { provider: 'hybrid-vn', googleEnabled: false, goongEnabled: false };
};

// Direct browser fallback nếu backend đang sleep/cold-start
const directReverseFallbackVN = async (lat, lng) => {
  const arcgis = async () => {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=pjson&location=${encodeURIComponent(
      `${lng},${lat}`
    )}&langCode=vi`;
    const { ok, data } = await fetchJsonWithTimeout(url, 2800);
    const label = data?.address?.LongLabel || data?.address?.Match_addr;
    if (ok && label) return String(label).replace(/,\s*(VNM|Việt Nam|Vietnam)\s*$/i, '').trim();
    throw new Error('arcgis_empty');
  };

  const photon = async () => {
    const url = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const { ok, data } = await fetchJsonWithTimeout(url, 2800);
    const prop = data?.features?.[0]?.properties;
    if (!ok || !prop) throw new Error('photon_empty');
    const roadLine = [prop.housenumber, prop.street].filter(Boolean).join(' ');
    const parts = cleanAddressParts([
      roadLine || prop.name,
      prop.locality || prop.district,
      prop.city || prop.county || prop.state,
    ]);
    if (parts.length >= 2) return parts.join(', ');
    throw new Error('photon_short');
  };

  try {
    return await Promise.any([arcgis(), photon()]);
  } catch {
    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }
};

/**
 * Đổi ngược tọa độ GPS (lat, lng) sang địa chỉ số nhà, tên đường tiếng Việt.
 * Ưu tiên đi qua backend (/api/location/reverse) để sử dụng Google Maps / Goong / Hybrid VN có cache.
 */
export const reverseGeocodeVN = async (lat, lng) => {
  if (typeof lat !== 'number' || typeof lng !== 'number') return '';
  const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  if (reverseCache.has(cacheKey)) return reverseCache.get(cacheKey);
  if (inflightReverse.has(cacheKey)) return inflightReverse.get(cacheKey);

  const task = (async () => {
    try {
      const url = `${API_BASE_URL}/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`;
      const { ok, data } = await fetchJsonWithTimeout(url, 4200);
      if (ok && data?.success && data?.address) {
        reverseCache.set(cacheKey, data.address);
        return data.address;
      }
    } catch {
      // Fallback sang client direct nếu backend chưa wake
    }

    const fallbackAddr = await directReverseFallbackVN(lat, lng);
    if (fallbackAddr) reverseCache.set(cacheKey, fallbackAddr);
    return fallbackAddr;
  })();

  inflightReverse.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightReverse.delete(cacheKey);
  }
};

// Direct browser fallback tìm địa chỉ khi backend tạm nghẽn
const directSearchFallbackVN = async (q, bias) => {
  const extent = `${(bias.lng - 0.35).toFixed(4)},${(bias.lat - 0.35).toFixed(4)},${(
    bias.lng + 0.35
  ).toFixed(4)},${(bias.lat + 0.35).toFixed(4)}`;

  try {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(
      q
    )}&countryCode=VNM&location=${bias.lng},${bias.lat}&searchExtent=${extent}&outFields=LongLabel,ShortLabel&maxLocations=5&f=pjson&langCode=vi`;
    const { ok, data } = await fetchJsonWithTimeout(url, 3200);
    if (ok && Array.isArray(data?.candidates) && data.candidates.length > 0) {
      return data.candidates
        .filter((c) => typeof c?.location?.y === 'number')
        .map((c, idx) => ({
          id: `arc-fb-${idx}`,
          lat: c.location.y,
          lng: c.location.x,
          shortLabel: String(c.attributes?.LongLabel || c.address || '')
            .replace(/,\s*(VNM|Việt Nam|Vietnam)\s*$/i, '')
            .trim(),
        }));
    }
  } catch {
    // fallback Photon
  }

  try {
    const pUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${bias.lat}&lon=${bias.lng}&limit=5`;
    const { ok, data } = await fetchJsonWithTimeout(pUrl, 3200);
    if (ok && Array.isArray(data?.features)) {
      return data.features.map((f, idx) => {
        const [lon, lat] = f.geometry?.coordinates || [0, 0];
        const p = f.properties || {};
        const roadLine = [p.housenumber, p.street].filter(Boolean).join(' ');
        const parts = cleanAddressParts([roadLine || p.name, p.district || p.locality, p.city || p.state]);
        return {
          id: `photon-fb-${p.osm_id || idx}`,
          lat,
          lng: lon,
          shortLabel: parts.join(', ') || `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
        };
      });
    }
  } catch {
    // ignore
  }

  return [];
};

/**
 * Gợi ý địa chỉ nhanh & chính xác tại Việt Nam (Google Places / Goong / Hybrid VN)
 */
export const searchAddressVN = async (query, biasCoords = { lat: 10.7769, lng: 106.7009 }) => {
  const q = (query || '').trim();
  if (q.length < 2) return [];

  const safeBias = {
    lat: typeof biasCoords?.lat === 'number' && !Number.isNaN(biasCoords.lat) ? biasCoords.lat : 10.7769,
    lng: typeof biasCoords?.lng === 'number' && !Number.isNaN(biasCoords.lng) ? biasCoords.lng : 106.7009,
  };
  const cacheKey = `${q.toLowerCase()}@${safeBias.lat.toFixed(2)},${safeBias.lng.toFixed(2)}`;
  if (searchCache.has(cacheKey)) return searchCache.get(cacheKey);
  if (inflightSearch.has(cacheKey)) return inflightSearch.get(cacheKey);

  const task = (async () => {
    try {
      const url = `${API_BASE_URL}/location/search?q=${encodeURIComponent(q)}&lat=${encodeURIComponent(
        safeBias.lat
      )}&lng=${encodeURIComponent(safeBias.lng)}`;
      const { ok, data } = await fetchJsonWithTimeout(url, 4500);
      if (ok && data?.success && Array.isArray(data?.results)) {
        searchCache.set(cacheKey, data.results);
        return data.results;
      }
    } catch {
      // Fallback
    }

    const fb = await directSearchFallbackVN(q, safeBias);
    if (fb.length > 0) searchCache.set(cacheKey, fb);
    return fb;
  })();

  inflightSearch.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightSearch.delete(cacheKey);
  }
};

/**
 * Giải mã chi tiết tọa độ (lat, lng) khi người dùng chọn 1 gợi ý Google Places / Goong AutoComplete.
 * Nếu item đã có sẵn lat/lng thì trả về ngay lập tức (0 request thêm).
 */
export const resolvePlaceDetailVN = async (item) => {
  if (!item) return null;
  if (typeof item.lat === 'number' && typeof item.lng === 'number') {
    return {
      lat: item.lat,
      lng: item.lng,
      address: item.shortLabel || item.address || '',
      provider: item.provider || 'hybrid-vn',
    };
  }

  if (item.placeId && (item.provider === 'google' || item.provider === 'goong')) {
    try {
      const url = `${API_BASE_URL}/location/place-detail?placeId=${encodeURIComponent(
        item.placeId
      )}&provider=${encodeURIComponent(item.provider)}`;
      const { ok, data } = await fetchJsonWithTimeout(url, 4000);
      if (ok && data?.success && typeof data.lat === 'number' && typeof data.lng === 'number') {
        return {
          lat: data.lat,
          lng: data.lng,
          address: item.shortLabel || data.address || '',
          provider: data.provider || item.provider,
        };
      }
    } catch {
      // Fallback sang tìm lại theo text
    }
  }

  if (item.shortLabel) {
    const results = await searchAddressVN(item.shortLabel);
    const matched = results.find((r) => typeof r.lat === 'number' && typeof r.lng === 'number');
    if (matched) {
      return {
        lat: matched.lat,
        lng: matched.lng,
        address: item.shortLabel || matched.shortLabel,
        provider: matched.provider || 'hybrid-vn',
      };
    }
  }

  return null;
};
