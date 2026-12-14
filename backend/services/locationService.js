const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 giờ
const MAX_CACHE_SIZE = 2000;
const HCMC_CENTER = { lat: 10.7769, lng: 106.7009 };

// Tâm các quận/TP tại TP.HCM (hỗ trợ cả địa danh cũ lẫn địa giới phường mới sau 2025)
const HCMC_DISTRICT_CENTROIDS = [
  { pattern: /\b(quan\s*1|q\.?\s*1|ben nghe|ben thanh|da kao)\b/, lat: 10.7757, lng: 106.7004 },
  { pattern: /\b(quan\s*3|q\.?\s*3|nhieu loc|vo thi sau)\b/, lat: 10.7844, lng: 106.6844 },
  { pattern: /\b(quan\s*4|q\.?\s*4|khanh hoi|vinh hoi)\b/, lat: 10.7578, lng: 106.7013 },
  { pattern: /\b(quan\s*5|q\.?\s*5|cho lon|an dong)\b/, lat: 10.7540, lng: 106.6634 },
  { pattern: /\b(quan\s*6|q\.?\s*6|binh tien|binh phu)\b/, lat: 10.7481, lng: 106.6352 },
  { pattern: /\b(quan\s*7|q\.?\s*7|tan phong|phu my hung|tan hung|tan thuan)\b/, lat: 10.7340, lng: 106.7218 },
  { pattern: /\b(quan\s*8|q\.?\s*8|chinh hung|binh dong)\b/, lat: 10.7241, lng: 106.6286 },
  { pattern: /\b(quan\s*10|q\.?\s*10|dien hong|vuon lai)\b/, lat: 10.7746, lng: 106.6679 },
  { pattern: /\b(quan\s*11|q\.?\s*11|phu tho|hoa binh)\b/, lat: 10.7626, lng: 106.6501 },
  { pattern: /\b(quan\s*12|q\.?\s*12|thoi an|tan thoi hiep)\b/, lat: 10.8671, lng: 106.6413 },
  { pattern: /\b(tan binh|truong son|tan son nhat|tan son hoa|bay hien)\b/, lat: 10.8015, lng: 106.6526 },
  { pattern: /\b(binh thanh|thanh my tay|gia dinh)\b/, lat: 10.8106, lng: 106.7091 },
  { pattern: /\b(go vap|quang trung|hanh thong)\b/, lat: 10.8387, lng: 106.6653 },
  { pattern: /\b(phu nhuan|duc nhuan|cau kieu)\b/, lat: 10.7992, lng: 106.6803 },
  { pattern: /\b(tan phu|tay thanh|tan son nhi)\b/, lat: 10.7901, lng: 106.6281 },
  { pattern: /\b(binh tan|an lac|binh tri dong)\b/, lat: 10.7652, lng: 106.6038 },
  { pattern: /\b(thu duc|thao dien|an phu|linh trung|hiep binh)\b/, lat: 10.8494, lng: 106.7537 },
  { pattern: /\b(nha be)\b/, lat: 10.6952, lng: 106.7049 },
  { pattern: /\b(binh chanh)\b/, lat: 10.6874, lng: 106.5939 },
  { pattern: /\b(hoc mon)\b/, lat: 10.8863, lng: 106.5924 },
];

const detectDistrictBias = (rawQuery = '', fallbackBias = HCMC_CENTER) => {
  const norm = stripVN(rawQuery);
  for (const item of HCMC_DISTRICT_CENTROIDS) {
    if (item.pattern.test(norm)) {
      return { lat: item.lat, lng: item.lng, matchedDistrict: item.pattern, radiusDeg: 0.08 };
    }
  }
  return { ...fallbackBias, matchedDistrict: null, radiusDeg: 0.25 };
};

const responseCache = new Map();
const inflightRequests = new Map();

const getGoogleApiKey = () => (process.env.GOOGLE_MAPS_API_KEY || '').trim();
const getGoongApiKey = () => (process.env.GOONG_API_KEY || '').trim();

export const getLocationProviderStatus = () => {
  const googleEnabled = Boolean(getGoogleApiKey());
  const goongEnabled = Boolean(getGoongApiKey());
  return {
    provider: googleEnabled ? 'google' : goongEnabled ? 'goong' : 'hybrid-vn',
    googleEnabled,
    goongEnabled,
    hybridFreeEnabled: true,
  };
};

const getCached = (key) => {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
};

const setCached = (key, value) => {
  if (responseCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

const withInflight = async (key, fn) => {
  if (inflightRequests.has(key)) return inflightRequests.get(key);
  const promise = (async () => {
    try {
      return await fn();
    } finally {
      inflightRequests.delete(key);
    }
  })();
  inflightRequests.set(key, promise);
  return promise;
};

const fetchJson = async (url, { method = 'GET', headers = {}, body = null, timeoutMs = 3500 } = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
      ...(body ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, data: json };
  } finally {
    clearTimeout(timer);
  }
};

export const stripVN = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const normalizeSearchQueryVN = (raw = '') => {
  let q = String(raw || '').trim().replace(/\s+/g, ' ');
  q = q
    .replace(/\b(tp\.?\s*hcm|tphcm|hcm)\b/gi, 'Hồ Chí Minh')
    .replace(/\bsg\b/gi, 'Sài Gòn')
    .replace(/\b(q\.?|quan)\s*(\d{1,2})\b/gi, 'Quận $2')
    .replace(/\b(p\.?|phuong)\s*(\d{1,2})\b/gi, 'Phường $2')
    .replace(/\bq\.?\s*/gi, 'Quận ')
    .replace(/\bp\.?\s*/gi, 'Phường ');
  return q.replace(/\s+/g, ' ').trim();
};

const cleanAddressParts = (parts = []) => {
  const seen = new Set();
  const out = [];
  for (const raw of parts) {
    const p = String(raw || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!p) continue;
    const norm = stripVN(p)
      .replace(/^(phuong|xa|quan|huyen|thanh pho|tp\.?)\s+/g, '')
      .trim();
    if (!norm || norm === 'viet nam' || norm === 'vietnam' || norm === 'vnm' || /^\d{5,6}$/.test(norm)) {
      continue;
    }
    if (seen.has(stripVN(p)) || seen.has(norm)) continue;
    seen.add(stripVN(p));
    seen.add(norm);
    out.push(p);
  }
  return out;
};

const cleanFormattedAddressVN = (rawAddress = '') => {
  if (!rawAddress) return '';
  const segments = String(rawAddress)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => {
      const low = stripVN(s);
      return s && low !== 'viet nam' && low !== 'vietnam' && low !== 'vnm' && !/^\d{5,6}$/.test(low);
    });
  return cleanAddressParts(segments).join(', ');
};

const approxKm = (lat1, lng1, lat2, lng2) => {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// ═════════════════════════════════════════════════════════════════════════════
// 1. GOOGLE MAPS PLATFORM (Geocoding + Places API New & Legacy)
// ═════════════════════════════════════════════════════════════════════════════
const reverseWithGoogle = async (lat, lng, apiKey) => {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
    `${lat},${lng}`
  )}&language=vi&region=vn&key=${encodeURIComponent(apiKey)}`;
  const { ok, data } = await fetchJson(url, { timeoutMs: 3200 });
  if (!ok || data?.status !== 'OK' || !Array.isArray(data?.results) || data.results.length === 0) {
    return null;
  }

  const preferredOrder = ['street_address', 'premise', 'subpremise', 'route', 'neighborhood', 'sublocality'];
  let chosen = data.results[0];
  for (const targetType of preferredOrder) {
    const found = data.results.find((r) => Array.isArray(r.types) && r.types.includes(targetType));
    if (found) {
      chosen = found;
      break;
    }
  }

  const addr = cleanFormattedAddressVN(chosen.formatted_address);
  if (!addr) return null;
  return { address: addr, provider: 'google' };
};

const searchWithGooglePlacesNew = async (query, bias, apiKey) => {
  const { ok, data } = await fetchJson('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    timeoutMs: 2800,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
    },
    body: {
      input: query,
      languageCode: 'vi',
      includedRegionCodes: ['VN'],
      locationBias: {
        circle: {
          center: { latitude: bias.lat, longitude: bias.lng },
          radius: 45000.0,
        },
      },
    },
  });

  if (!ok || !Array.isArray(data?.suggestions) || data.suggestions.length === 0) {
    return null;
  }

  return data.suggestions
    .map((s) => s.placePrediction)
    .filter((p) => p?.placeId && p?.text?.text)
    .slice(0, 6)
    .map((p) => ({
      id: `google:${p.placeId}`,
      placeId: p.placeId,
      provider: 'google',
      lat: null,
      lng: null,
      shortLabel: cleanFormattedAddressVN(p.text.text) || p.text.text,
      mainText: p.structuredFormat?.mainText?.text || '',
      secondaryText: p.structuredFormat?.secondaryText?.text || '',
    }));
};

const searchWithGoogleLegacyPlaces = async (query, bias, apiKey) => {
  const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
    query
  )}&language=vi&components=country:vn&location=${bias.lat},${bias.lng}&radius=45000&key=${encodeURIComponent(apiKey)}`;
  const { ok, data } = await fetchJson(url, { timeoutMs: 2800 });
  if (!ok || data?.status !== 'OK' || !Array.isArray(data?.predictions) || data.predictions.length === 0) {
    return null;
  }
  return data.predictions.slice(0, 6).map((p) => ({
    id: `google:${p.place_id}`,
    placeId: p.place_id,
    provider: 'google',
    lat: null,
    lng: null,
    shortLabel: cleanFormattedAddressVN(p.description) || p.description,
    mainText: p.structured_formatting?.main_text || '',
    secondaryText: p.structured_formatting?.secondary_text || '',
  }));
};

const searchWithGoogleGeocode = async (query, bias, apiKey) => {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
    query
  )}&components=country:VN&language=vi&region=vn&bounds=${(bias.lat - 0.35).toFixed(4)},${(bias.lng - 0.35).toFixed(
    4
  )}|${(bias.lat + 0.35).toFixed(4)},${(bias.lng + 0.35).toFixed(4)}&key=${encodeURIComponent(apiKey)}`;
  const { ok, data } = await fetchJson(url, { timeoutMs: 3000 });
  if (!ok || data?.status !== 'OK' || !Array.isArray(data?.results) || data.results.length === 0) {
    return null;
  }
  return data.results.slice(0, 6).map((r) => ({
    id: `google-geo:${r.place_id}`,
    placeId: r.place_id,
    provider: 'google',
    lat: r.geometry?.location?.lat,
    lng: r.geometry?.location?.lng,
    shortLabel: cleanFormattedAddressVN(r.formatted_address) || r.formatted_address,
  }));
};

const detailWithGoogle = async (placeId, apiKey) => {
  const cleanId = String(placeId).replace(/^places\//, '');
  // 1. Try Places API (New)
  const newUrl = `https://places.googleapis.com/v1/places/${encodeURIComponent(cleanId)}?languageCode=vi`;
  const newRes = await fetchJson(newUrl, {
    timeoutMs: 3000,
    headers: {
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'id,formattedAddress,displayName,location',
    },
  });
  if (newRes.ok && typeof newRes.data?.location?.latitude === 'number') {
    return {
      lat: newRes.data.location.latitude,
      lng: newRes.data.location.longitude,
      address: cleanFormattedAddressVN(newRes.data.formattedAddress) || newRes.data.displayName?.text || '',
      provider: 'google',
    };
  }

  // 2. Fallback Classic Place Details
  const oldUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
    cleanId
  )}&fields=formatted_address,name,geometry&language=vi&key=${encodeURIComponent(apiKey)}`;
  const oldRes = await fetchJson(oldUrl, { timeoutMs: 3000 });
  const result = oldRes.data?.result;
  if (oldRes.ok && oldRes.data?.status === 'OK' && typeof result?.geometry?.location?.lat === 'number') {
    return {
      lat: result.geometry.location.lat,
      lng: result.geometry.location.lng,
      address: cleanFormattedAddressVN(result.formatted_address) || result.name || '',
      provider: 'google',
    };
  }
  return null;
};

// ═════════════════════════════════════════════════════════════════════════════
// 2. GOONG MAPS API (Vietnam-specialized Maps & Alleyway Geocoding)
// ═════════════════════════════════════════════════════════════════════════════
const reverseWithGoong = async (lat, lng, apiKey) => {
  const url = `https://rsapi.goong.io/Geocode?latlng=${encodeURIComponent(
    `${lat},${lng}`
  )}&api_key=${encodeURIComponent(apiKey)}`;
  const { ok, data } = await fetchJson(url, { timeoutMs: 3000 });
  const first = Array.isArray(data?.results) ? data.results[0] : null;
  if (!ok || !first?.formatted_address) return null;
  return {
    address: cleanFormattedAddressVN(first.formatted_address),
    provider: 'goong',
  };
};

const searchWithGoong = async (query, bias, apiKey) => {
  const url = `https://rsapi.goong.io/Place/AutoComplete?api_key=${encodeURIComponent(
    apiKey
  )}&input=${encodeURIComponent(query)}&location=${bias.lat},${bias.lng}&radius=50&limit=6`;
  const { ok, data } = await fetchJson(url, { timeoutMs: 3000 });
  if (!ok || data?.status !== 'OK' || !Array.isArray(data?.predictions) || data.predictions.length === 0) {
    return null;
  }
  return data.predictions.slice(0, 6).map((p) => ({
    id: `goong:${p.place_id}`,
    placeId: p.place_id,
    provider: 'goong',
    lat: null,
    lng: null,
    shortLabel: cleanFormattedAddressVN(p.description) || p.description,
    mainText: p.structured_formatting?.main_text || '',
    secondaryText: p.structured_formatting?.secondary_text || '',
  }));
};

const detailWithGoong = async (placeId, apiKey) => {
  const url = `https://rsapi.goong.io/Place/Detail?place_id=${encodeURIComponent(
    placeId
  )}&api_key=${encodeURIComponent(apiKey)}`;
  const { ok, data } = await fetchJson(url, { timeoutMs: 3000 });
  const loc = data?.result?.geometry?.location;
  if (!ok || data?.status !== 'OK' || typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') {
    return null;
  }
  return {
    lat: loc.lat,
    lng: loc.lng,
    address: cleanFormattedAddressVN(data.result.formatted_address) || data.result.name || '',
    provider: 'goong',
  };
};

// ═════════════════════════════════════════════════════════════════════════════
// 3. HYBRID VIETNAM FREE ENGINE (ArcGIS + Nominatim + Photon Parallel & Ranked)
// ═════════════════════════════════════════════════════════════════════════════
const reverseFreeHybrid = async (lat, lng) => {
  const arcgisPromise = async () => {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=pjson&location=${encodeURIComponent(
      `${lng},${lat}`
    )}&langCode=vi`;
    const { ok, data } = await fetchJson(url, { timeoutMs: 2600 });
    const a = data?.address;
    if (!ok || !a) return null;
    const rawLine = a.Address || (a.PlaceName ? `${a.PlaceName}${a.StAddr ? ', ' + a.StAddr : ''}` : '');
    const parts = cleanAddressParts([
      rawLine || a.LongLabel || a.ShortLabel,
      a.Neighborhood,
      a.District || a.Subregion,
      a.City || a.Region,
    ]);
    const label = a.LongLabel ? cleanFormattedAddressVN(a.LongLabel) : parts.join(', ');
    if (!label) return null;
    let score = 40;
    if (/\d/.test(a.AddNum || a.Address || '')) score += 35;
    if (a.Addr_type === 'PointAddress' || a.Addr_type === 'StreetAddress') score += 30;
    else if (a.Addr_type === 'POI') score += 15;
    return { label, score, src: 'arcgis' };
  };

  const nominatimPromise = async () => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&accept-language=vi&zoom=18&addressdetails=1`;
    const { ok, data } = await fetchJson(url, {
      timeoutMs: 2800,
      headers: { 'User-Agent': 'giatsaytienloi-backend/1.0 (https://www.giatsaytienloi.com)' },
    });
    if (!ok || !data) return null;
    const addr = data.address || {};
    const roadLine = [addr.house_number, addr.road || addr.pedestrian || addr.residential].filter(Boolean).join(' ');
    const ward = addr.suburb || addr.quarter || addr.neighbourhood || addr.village || addr.hamlet;
    const district = addr.city_district || addr.district || addr.county || addr.town || addr.municipality;
    const city = addr.city || addr.state;
    const parts = cleanAddressParts([roadLine || data.name, ward, district, city]);
    const label =
      parts.length >= 2
        ? parts.join(', ')
        : cleanFormattedAddressVN(data.display_name || '');
    if (!label) return null;
    let score = 45;
    if (addr.house_number && addr.road) score += 40;
    else if (addr.road) score += 20;
    if (ward) score += 10;
    return { label, score, src: 'nominatim' };
  };

  const photonPromise = async () => {
    const url = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const { ok, data } = await fetchJson(url, { timeoutMs: 2500 });
    const prop = data?.features?.[0]?.properties;
    if (!ok || !prop) return null;
    const roadLine = [prop.housenumber, prop.street].filter(Boolean).join(' ');
    const parts = cleanAddressParts([
      roadLine || prop.name,
      prop.locality || prop.district,
      prop.city || prop.county || prop.state,
    ]);
    if (parts.length < 2) return null;
    let score = 38;
    if (prop.housenumber && prop.street) score += 35;
    else if (prop.street) score += 18;
    return { label: parts.join(', '), score, src: 'photon' };
  };

  const settled = await Promise.allSettled([arcgisPromise(), nominatimPromise(), photonPromise()]);
  const candidates = settled
    .filter((r) => r.status === 'fulfilled' && r.value?.label)
    .map((r) => r.value)
    .sort((a, b) => b.score - a.score);

  if (candidates.length === 0) return null;
  return {
    address: candidates[0].label,
    provider: `hybrid-vn:${candidates[0].src}`,
  };
};

const STOP_ADDR_TOKENS = new Set(['quan', 'phuong', 'duong', 'hem', 'ngo', 'ngach', 'thanh', 'pho', 'viet', 'nam', 'tp', 'so']);

const scoreSearchCandidate = (candidate, query, bias, districtBias) => {
  const normQuery = stripVN(normalizeSearchQueryVN(query));
  const queryTokens = normQuery
    .split(/[\s,./-]+/)
    .filter((t) => t.length >= 2 && !STOP_ADDR_TOKENS.has(t));
  const normLabel = stripVN(candidate.shortLabel);

  // Phần tên đường/địa điểm cốt lõi sau khi bỏ số nhà đầu & tên quận
  const coreStreet = stripVN(
    normalizeSearchQueryVN(query)
      .replace(/^\d+[a-zA-Z0-9/]*\s+/, '')
      .replace(/\b(hẻm|hem|ngõ|ngo|đường|duong|quận|quan|q\.?|phường|phuong|p\.?)\s*[\d\p{L}\s]*$/iu, '')
  )
    .replace(/\b(quận|quan|hồ chí minh|ho chi minh|sài gòn|sai gon)\b/g, '')
    .trim();

  let score = 0;

  // 0. Thưởng rất cao nếu khớp nguyên cụm tên đường/địa danh (vd "nguyen hue", "truong son", "le van sy")
  if (coreStreet.length >= 4 && normLabel.includes(coreStreet)) {
    score += 65;
  }

  // 1. Khớp từng token quan trọng từ câu tìm kiếm
  let matchedCount = 0;
  for (const tok of queryTokens) {
    if (normLabel.includes(tok)) {
      score += /^\d+$/.test(tok) ? 14 : 20;
      matchedCount += 1;
    }
  }
  if (queryTokens.length >= 2 && matchedCount <= 1) {
    score -= 25;
  }

  // 2. Nếu user chỉ định quận/khu vực TP.HCM: thưởng đậm cho vị trí nằm gần tâm quận đó (<4.5km), phạt nặng nếu trôi sang Đồng Nai/Tây Ninh
  if (districtBias?.matchedDistrict) {
    const dKm = approxKm(districtBias.lat, districtBias.lng, candidate.lat, candidate.lng);
    if (dKm <= 4.5) score += 55;
    else if (dKm <= 9) score += 25;
    else score -= 45;
  }

  const districtMatch = normQuery.match(/quan\s+(\d+|binh thanh|tan binh|go vap|phu nhuan|tan phu|binh tan|thu duc)/);
  if (districtMatch && !districtBias?.matchedDistrict) {
    if (normLabel.includes(districtMatch[0]) || normLabel.includes(districtMatch[1])) {
      score += 35;
    } else {
      score -= 30;
    }
  }

  // 3. Khớp số nhà (nếu user bắt đầu bằng số nhà)
  const leadingNum = normQuery.match(/^(\d+[a-z]?)\b/);
  if (leadingNum) {
    const numTok = leadingNum[1];
    if (normLabel.startsWith(`${numTok} `) || normLabel.includes(` ${numTok} `)) {
      score += 30;
    }
  }

  // 4. Độ chi tiết bản đồ
  if (candidate.addrType === 'PointAddress' || candidate.addrType === 'house') score += 22;
  else if (candidate.addrType === 'StreetAddress' || candidate.addrType === 'street') score += 12;

  // 5. Khoảng cách tới vị trí bias (ưu tiên khu vực quanh người dùng / TP.HCM)
  const ref = districtBias?.matchedDistrict ? districtBias : bias;
  const distKm = approxKm(ref.lat, ref.lng, candidate.lat, candidate.lng);
  if (distKm < 5) score += 28;
  else if (distKm < 15) score += 18;
  else if (distKm < 30) score += 8;
  else if (distKm > 100) score -= 35;

  if (normLabel.includes('ho chi minh') || normLabel.includes('sai gon')) {
    score += 18;
  } else if (/(dong nai|tay ninh|trang bom|long an|khanh hoa|hue|da nang)/.test(normLabel) && !/(dong nai|tay ninh|da nang|hue)/.test(normQuery)) {
    score -= 40;
  }

  return score;
};

const searchFreeHybrid = async (rawQuery, bias) => {
  const query = normalizeSearchQueryVN(rawQuery);
  const normQ = stripVN(query);
  const districtBias = detectDistrictBias(rawQuery, bias);
  const focal = districtBias.matchedDistrict ? districtBias : bias;
  const radiusDeg = districtBias.radiusDeg || 0.25;
  const extent = `${(focal.lng - radiusDeg).toFixed(4)},${(focal.lat - radiusDeg).toFixed(4)},${(
    focal.lng + radiusDeg
  ).toFixed(4)},${(focal.lat + radiusDeg).toFixed(4)}`;

  const hasCityHint = /(ho chi minh|sai gon|ha noi|da nang|binh duong|can tho)/.test(normQ);
  const hcmcBiasClose = approxKm(focal.lat, focal.lng, HCMC_CENTER.lat, HCMC_CENTER.lng) < 40;
  // Loại bỏ chữ "Quận X" dễ làm lệch ArcGIS/OSM sang vùng khác khi đã ép tọa độ vào đúng quận
  const strippedDistrictQ = query
    .replace(/\b(quận|q\.?)\s*\d+\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s]+|[,\s]+$/g, '')
    .trim();
  const queryWithoutDistrict =
    districtBias.matchedDistrict && strippedDistrictQ.length >= 4
      ? `${strippedDistrictQ}, Hồ Chí Minh`
      : !hasCityHint && hcmcBiasClose
      ? `${query}, Hồ Chí Minh`
      : query;

  const fetchArcgis = async (qStr) => {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(
      qStr
    )}&countryCode=VNM&location=${focal.lng},${focal.lat}&searchExtent=${extent}&outFields=Match_addr,LongLabel,ShortLabel,Addr_type,District,City&maxLocations=7&f=pjson&langCode=vi`;
    const { ok, data } = await fetchJson(url, { timeoutMs: 2400 });
    if (!ok || !Array.isArray(data?.candidates)) return [];
    return data.candidates
      .filter((c) => typeof c?.location?.y === 'number' && typeof c?.location?.x === 'number')
      .map((c, idx) => ({
        id: `arcgis-${idx}-${c.location.y.toFixed(5)}`,
        provider: 'arcgis',
        lat: c.location.y,
        lng: c.location.x,
        addrType: c.attributes?.Addr_type || '',
        shortLabel: cleanFormattedAddressVN(c.attributes?.LongLabel || c.address || c.attributes?.ShortLabel),
      }));
  };

  const fetchNominatim = async (qStr) => {
    const viewbox = `${(focal.lng - radiusDeg).toFixed(4)},${(focal.lat + radiusDeg).toFixed(4)},${(
      focal.lng + radiusDeg
    ).toFixed(4)},${(focal.lat - radiusDeg).toFixed(4)}`;
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      qStr
    )}&countrycodes=vn&viewbox=${viewbox}&bounded=1&accept-language=vi&addressdetails=1&limit=6`;
    const { ok, data } = await fetchJson(url, {
      timeoutMs: 2500,
      headers: { 'User-Agent': 'giatsaytienloi-backend/1.0 (https://www.giatsaytienloi.com)' },
    });
    if (!ok || !Array.isArray(data)) return [];
    return data
      .map((item) => {
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
        const addr = item.address || {};
        const roadLine = [addr.house_number, addr.road || addr.pedestrian].filter(Boolean).join(' ');
        const parts = cleanAddressParts([
          roadLine || item.name,
          addr.suburb || addr.quarter || addr.neighbourhood || addr.village,
          addr.city_district || addr.district || addr.county || addr.town,
          addr.city || addr.state,
        ]);
        const shortLabel =
          parts.length >= 2 ? parts.join(', ') : cleanFormattedAddressVN(item.display_name || '');
        return {
          id: `nom-${item.place_id}`,
          provider: 'nominatim',
          lat,
          lng,
          addrType: addr.house_number ? 'house' : addr.road ? 'street' : item.type || '',
          shortLabel,
        };
      })
      .filter(Boolean);
  };

  const fetchPhoton = async (qStr) => {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(qStr)}&lat=${focal.lat}&lon=${
      focal.lng
    }&location_bias_scale=0.8&limit=6`;
    const { ok, data } = await fetchJson(url, { timeoutMs: 2300 });
    if (!ok || !Array.isArray(data?.features)) return [];
    return data.features
      .filter((f) => {
        const cc = (f?.properties?.countrycode || '').toUpperCase();
        return !cc || cc === 'VN';
      })
      .map((f, idx) => {
        const [lng, lat] = f.geometry?.coordinates || [];
        if (typeof lat !== 'number' || typeof lng !== 'number') return null;
        const p = f.properties || {};
        const roadLine = [p.housenumber, p.street].filter(Boolean).join(' ');
        const parts = cleanAddressParts([
          roadLine || p.name,
          p.locality || p.district,
          p.city || p.state,
        ]);
        const shortLabel = parts.join(', ');
        if (!shortLabel) return null;
        return {
          id: `photon-${p.osm_id || idx}`,
          provider: 'photon',
          lat,
          lng,
          addrType: p.type || (p.housenumber ? 'house' : 'street'),
          shortLabel,
        };
      })
      .filter(Boolean);
  };

  const tasks = [fetchArcgis(query), fetchPhoton(query), fetchNominatim(query)];
  if (queryWithoutDistrict !== query) {
    tasks.push(fetchArcgis(queryWithoutDistrict), fetchPhoton(strippedDistrictQ || queryWithoutDistrict));
  }

  const settled = await Promise.allSettled(tasks);
  const all = settled.flatMap((r) => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));

  // Chấm điểm & loại trùng địa chỉ gần nhau
  const scored = all
    .filter((c) => c.shortLabel && typeof c.lat === 'number' && typeof c.lng === 'number')
    .map((c) => ({
      ...c,
      _score: scoreSearchCandidate(c, rawQuery, bias, districtBias),
    }))
    .sort((a, b) => b._score - a._score);

  const deduped = [];
  const seenLabels = new Set();
  for (const item of scored) {
    const key = stripVN(item.shortLabel);
    const tooCloseSameLabel = deduped.some(
      (d) => stripVN(d.shortLabel) === key || (approxKm(d.lat, d.lng, item.lat, item.lng) < 0.04 && key.slice(0, 18) === stripVN(d.shortLabel).slice(0, 18))
    );
    if (seenLabels.has(key) || tooCloseSameLabel) continue;
    seenLabels.add(key);
    deduped.push({
      id: item.id,
      provider: 'hybrid-vn',
      lat: Number(item.lat.toFixed(6)),
      lng: Number(item.lng.toFixed(6)),
      shortLabel: item.shortLabel,
    });
    if (deduped.length >= 6) break;
  }

  return deduped;
};

// ═════════════════════════════════════════════════════════════════════════════
// PUBLIC ORCHESTRATOR EXPORTS
// ═════════════════════════════════════════════════════════════════════════════
export const reverseGeocodeLocation = async (lat, lng) => {
  const key = `rev:${lat.toFixed(5)},${lng.toFixed(5)}`;
  const cached = getCached(key);
  if (cached) return { ...cached, cached: true };

  return withInflight(key, async () => {
    const googleKey = getGoogleApiKey();
    if (googleKey) {
      try {
        const res = await reverseWithGoogle(lat, lng, googleKey);
        if (res?.address) {
          setCached(key, res);
          return { ...res, cached: false };
        }
      } catch {
        // Fallback xuống Goong / Hybrid
      }
    }

    const goongKey = getGoongApiKey();
    if (goongKey) {
      try {
        const res = await reverseWithGoong(lat, lng, goongKey);
        if (res?.address) {
          setCached(key, res);
          return { ...res, cached: false };
        }
      } catch {
        // Fallback xuống Hybrid
      }
    }

    const freeRes = await reverseFreeHybrid(lat, lng);
    if (freeRes?.address) {
      setCached(key, freeRes);
      return { ...freeRes, cached: false };
    }

    return {
      address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      provider: 'coords-fallback',
      cached: false,
    };
  });
};

export const searchLocationAddresses = async (rawQuery, bias = HCMC_CENTER) => {
  const safeBias = {
    lat: typeof bias?.lat === 'number' && !Number.isNaN(bias.lat) ? bias.lat : HCMC_CENTER.lat,
    lng: typeof bias?.lng === 'number' && !Number.isNaN(bias.lng) ? bias.lng : HCMC_CENTER.lng,
  };
  const cacheKey = `search:${stripVN(rawQuery)}@${safeBias.lat.toFixed(2)},${safeBias.lng.toFixed(2)}`;
  const cached = getCached(cacheKey);
  if (cached) return { ...cached, cached: true };

  return withInflight(cacheKey, async () => {
    const googleKey = getGoogleApiKey();
    if (googleKey) {
      try {
        const placesNew = await searchWithGooglePlacesNew(rawQuery, safeBias, googleKey);
        if (placesNew && placesNew.length > 0) {
          const payload = { provider: 'google', results: placesNew };
          setCached(cacheKey, payload);
          return { ...payload, cached: false };
        }
        const placesLegacy = await searchWithGoogleLegacyPlaces(rawQuery, safeBias, googleKey);
        if (placesLegacy && placesLegacy.length > 0) {
          const payload = { provider: 'google', results: placesLegacy };
          setCached(cacheKey, payload);
          return { ...payload, cached: false };
        }
        const geoRes = await searchWithGoogleGeocode(rawQuery, safeBias, googleKey);
        if (geoRes && geoRes.length > 0) {
          const payload = { provider: 'google', results: geoRes };
          setCached(cacheKey, payload);
          return { ...payload, cached: false };
        }
      } catch {
        // Fallback xuống Goong / Hybrid
      }
    }

    const goongKey = getGoongApiKey();
    if (goongKey) {
      try {
        const goongRes = await searchWithGoong(rawQuery, safeBias, goongKey);
        if (goongRes && goongRes.length > 0) {
          const payload = { provider: 'goong', results: goongRes };
          setCached(cacheKey, payload);
          return { ...payload, cached: false };
        }
      } catch {
        // Fallback xuống Hybrid
      }
    }

    const hybridRes = await searchFreeHybrid(rawQuery, safeBias);
    const payload = { provider: 'hybrid-vn', results: hybridRes };
    if (hybridRes.length > 0) setCached(cacheKey, payload);
    return { ...payload, cached: false };
  });
};

export const getLocationPlaceDetail = async (placeId, provider = 'google') => {
  const safeProvider = provider === 'goong' ? 'goong' : 'google';
  const cacheKey = `detail:${safeProvider}:${placeId}`;
  const cached = getCached(cacheKey);
  if (cached) return { ...cached, cached: true };

  return withInflight(cacheKey, async () => {
    if (safeProvider === 'google') {
      const googleKey = getGoogleApiKey();
      if (!googleKey) return null;
      const res = await detailWithGoogle(placeId, googleKey);
      if (res) {
        setCached(cacheKey, res);
        return { ...res, cached: false };
      }
      return null;
    }

    if (safeProvider === 'goong') {
      const goongKey = getGoongApiKey();
      if (!goongKey) return null;
      const res = await detailWithGoong(placeId, goongKey);
      if (res) {
        setCached(cacheKey, res);
        return { ...res, cached: false };
      }
      return null;
    }

    return null;
  });
};
