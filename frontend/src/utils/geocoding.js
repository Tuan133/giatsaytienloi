const reverseCache = new Map();
const inflightReverse = new Map();

const fetchWithTimeout = async (url, timeoutMs = 4500) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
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

/**
 * Đổi ngược tọa độ GPS (lat, lng) sang địa chỉ số nhà, tên đường, phường/xã, quận/huyện tiếng Việt.
 * Chỉ giải mã từ tọa độ GPS thực của thiết bị (không dùng định vị IP gây sai tỉnh/thành).
 */
export const reverseGeocodeVN = async (lat, lng) => {
  if (typeof lat !== 'number' || typeof lng !== 'number') return '';
  const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  if (reverseCache.has(cacheKey)) return reverseCache.get(cacheKey);
  if (inflightReverse.has(cacheKey)) return inflightReverse.get(cacheKey);

  const task = (async () => {
    const queryNominatim = async () => {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&accept-language=vi&zoom=18&addressdetails=1`;
      const res = await fetchWithTimeout(url, 3200);
      if (!res.ok) throw new Error('nominatim_fail');
      const data = await res.json();
      const addr = data?.address || {};
      const roadLine = [addr.house_number, addr.road || addr.pedestrian || addr.residential]
        .filter(Boolean)
        .join(' ');
      const ward = addr.suburb || addr.quarter || addr.neighbourhood || addr.village || addr.hamlet;
      const district = addr.city_district || addr.district || addr.county || addr.town || addr.municipality;
      const city = addr.city || addr.state;

      const parts = cleanAddressParts([roadLine || data?.name, ward, district, city]);
      if (parts.length >= 2) return parts.join(', ');
      if (data?.display_name) {
        const formatted = cleanAddressParts(data.display_name.split(',').slice(0, 4)).join(', ');
        if (formatted) return formatted;
      }
      throw new Error('nominatim_empty');
    };

    const queryPhoton = async () => {
      const pUrl = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
      const pRes = await fetchWithTimeout(pUrl, 3000);
      if (!pRes.ok) throw new Error('photon_fail');
      const pData = await pRes.json();
      const prop = pData?.features?.[0]?.properties;
      if (!prop) throw new Error('photon_empty');
      const roadLine = [prop.housenumber, prop.street].filter(Boolean).join(' ');
      const parts = cleanAddressParts([
        roadLine || prop.name,
        prop.locality || prop.district,
        prop.city || prop.county || prop.state,
      ]);
      if (parts.length >= 2) return parts.join(', ');
      throw new Error('photon_short');
    };

    const queryBigDataCloud = async () => {
      const bUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lng)}&localityLanguage=vi`;
      const bRes = await fetchWithTimeout(bUrl, 2800);
      if (!bRes.ok) throw new Error('bdc_fail');
      const bData = await bRes.json();
      const parts = cleanAddressParts([bData?.locality, bData?.city, bData?.principalSubdivision]);
      if (parts.length >= 1) return parts.join(', ');
      throw new Error('bdc_empty');
    };

    // Ưu tiên Nominatim (chi tiết số nhà + tên đường), nếu lỗi hoặc chậm chạy song song 2 nguồn dự phòng
    try {
      const formatted = await queryNominatim();
      reverseCache.set(cacheKey, formatted);
      return formatted;
    } catch {
      try {
        const formatted = await Promise.any([queryPhoton(), queryBigDataCloud()]);
        reverseCache.set(cacheKey, formatted);
        return formatted;
      } catch {
        return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      }
    }
  })();

  inflightReverse.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightReverse.delete(cacheKey);
  }
};

/**
 * Gợi ý địa chỉ nhanh tại Việt Nam khi người dùng gõ số nhà / tên đường
 */
export const searchAddressVN = async (query, biasCoords = { lat: 10.7769, lng: 106.7009 }) => {
  const q = (query || '').trim();
  if (q.length < 3) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      q
    )}&countrycodes=vn&accept-language=vi&addressdetails=1&limit=5`;
    const res = await fetchWithTimeout(url, 3800);
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        return list.map((item) => {
          const addr = item.address || {};
          const roadLine = [addr.house_number, addr.road].filter(Boolean).join(' ');
          const shortParts = cleanAddressParts([
            roadLine || item.name,
            addr.suburb || addr.quarter || addr.neighbourhood || addr.village,
            addr.city_district || addr.district || addr.county || addr.town,
            addr.city || addr.state,
          ]);
          return {
            id: String(item.place_id),
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
            shortLabel:
              shortParts.length >= 2
                ? shortParts.join(', ')
                : item.display_name.split(',').slice(0, 4).join(', '),
          };
        });
      }
    }
  } catch {
    // Fallback Photon
  }

  try {
    const bLat = biasCoords?.lat ?? 10.7769;
    const bLng = biasCoords?.lng ?? 106.7009;
    const pUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      q
    )}&lat=${bLat}&lon=${bLng}&limit=5`;
    const pRes = await fetchWithTimeout(pUrl, 3500);
    if (pRes.ok) {
      const pData = await pRes.json();
      return (pData?.features || []).map((f, idx) => {
        const [lon, lat] = f.geometry?.coordinates || [0, 0];
        const p = f.properties || {};
        const roadLine = [p.housenumber, p.street].filter(Boolean).join(' ');
        const parts = cleanAddressParts([
          roadLine || p.name,
          p.district || p.locality,
          p.city || p.state,
        ]);
        return {
          id: `photon-${p.osm_id || idx}`,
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
