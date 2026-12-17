// Danh sách chi nhánh giatsaytienloi (dữ liệu mẫu — thay bằng thông tin thật)
export const STORES = [
  {
    id: 'store-1',
    name: 'giatsaytienloi Bến Nghé',
    nameEn: 'giatsaytienloi Ben Nghe',
    area: 'Quận 1, TP. Hồ Chí Minh',
    areaEn: 'District 1, Ho Chi Minh City',
    address: '42 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM',
    lat: 10.7738,
    lng: 106.7041,
    rating: 4.8,
    reviewsCount: 142,
    phone: '0901 234 567',
    hours: '07:00 - 22:00',
    servicesVi: ['Giặt sấy thông minh', 'Giặt hấp cao cấp', 'Giao nhận siêu tốc 2h'],
    servicesEn: ['Smart Wash & Dry', 'Premium Dry Clean', 'Express 2H Delivery'],
    enabledServiceTypes: ['clothes', 'dryclean', 'ironing', 'express'],
    img: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'store-2',
    name: 'giatsaytienloi Thảo Điền',
    nameEn: 'giatsaytienloi Thao Dien',
    area: 'TP. Thủ Đức, TP. Hồ Chí Minh',
    areaEn: 'Thu Duc City, Ho Chi Minh City',
    address: '28 Thảo Điền, P. Thảo Điền, TP. Thủ Đức, TP.HCM',
    lat: 10.8034,
    lng: 106.7336,
    rating: 4.7,
    reviewsCount: 98,
    phone: '0901 234 568',
    hours: '07:00 - 22:00',
    servicesVi: ['Giặt sấy tự phục vụ', 'Nước giặt hữu cơ Eco', 'Giao nhận tận nơi'],
    servicesEn: ['Self-Service Laundry', 'Eco Detergents', 'Doorstep Pickup & Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'shoes'],
    img: 'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'store-3',
    name: 'giatsaytienloi Phú Mỹ Hưng',
    nameEn: 'giatsaytienloi Phu My Hung',
    area: 'Quận 7, TP. Hồ Chí Minh',
    areaEn: 'District 7, Ho Chi Minh City',
    address: '102 Nguyễn Đức Cảnh, P. Tân Phong, Quận 7, TP.HCM',
    lat: 10.7224,
    lng: 106.7098,
    rating: 4.9,
    reviewsCount: 215,
    phone: '0901 234 569',
    hours: '07:00 - 22:00',
    servicesVi: ['Chăm sóc đồ hiệu & vest', 'Khử khuẩn bằng tia UV', 'Giao nhận tận nơi'],
    servicesEn: ['Designer & Suit Care', 'UV Sanitization', 'Doorstep Delivery'],
    enabledServiceTypes: ['clothes', 'dryclean', 'shoes', 'ironing'],
    img: 'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'store-4',
    name: 'giatsaytienloi Tân Bình',
    nameEn: 'giatsaytienloi Tan Binh',
    area: 'Tân Bình, TP. Hồ Chí Minh',
    areaEn: 'Tan Binh Dist., Ho Chi Minh City',
    address: '76 Trường Sơn, P. 2, Q. Tân Bình, TP.HCM',
    lat: 10.8106,
    lng: 106.6664,
    rating: 4.8,
    reviewsCount: 164,
    phone: '0901 234 570',
    hours: '07:00 - 22:00',
    servicesVi: ['Giặt sấy lấy nhanh 1h', 'Giặt chăn ga gối đệm', 'Dịch vụ doanh nghiệp'],
    servicesEn: ['1-Hour Express', 'Duvet & Bedding Care', 'Commercial Services'],
    enabledServiceTypes: ['clothes', 'bedding', 'ironing', 'express'],
    img: 'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=700&auto=format&fit=crop&q=80',
  },
  {
    id: 'store-5',
    name: 'giatsaytienloi Võ Thị Sáu',
    nameEn: 'giatsaytienloi Vo Thi Sau',
    area: 'Quận 3, TP. Hồ Chí Minh',
    areaEn: 'District 3, Ho Chi Minh City',
    address: '184 Võ Thị Sáu, P. Võ Thị Sáu, Quận 3, TP.HCM',
    lat: 10.7852,
    lng: 106.6881,
    rating: 4.8,
    reviewsCount: 120,
    phone: '0901 234 571',
    hours: '07:00 - 22:00',
    servicesVi: ['Giặt sấy diệt khuẩn', 'Hấp ủi cao cấp', 'Giao nhận 24h'],
    servicesEn: ['Antibacterial Wash', 'Steam Ironing', '24H Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'dryclean', 'ironing'],
    img: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=700&auto=format&fit=crop&q=80',
  },
  {
    id: 'store-6',
    name: 'giatsaytienloi Landmark 81',
    nameEn: 'giatsaytienloi Landmark 81',
    area: 'Bình Thạnh, TP. Hồ Chí Minh',
    areaEn: 'Binh Thanh Dist., Ho Chi Minh City',
    address: '208 Nguyễn Hữu Cảnh, P. 22, Q. Bình Thạnh, TP.HCM',
    lat: 10.7950,
    lng: 106.7218,
    rating: 4.9,
    reviewsCount: 188,
    phone: '0901 234 572',
    hours: '07:00 - 22:00',
    servicesVi: ['Giặt sấy căn hộ cao cấp', 'Chăm sóc đồ len lụa', 'Giao nhận tận cửa'],
    servicesEn: ['Luxury Apartment Care', 'Silk & Wool Care', 'Doorstep Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'shoes', 'dryclean', 'express'],
    img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'store-7',
    name: 'giatsaytienloi Phú Nhuận',
    nameEn: 'giatsaytienloi Phu Nhuan',
    area: 'Phú Nhuận, TP. Hồ Chí Minh',
    areaEn: 'Phu Nhuan Dist., Ho Chi Minh City',
    address: '148 Phan Xích Long, P. 2, Q. Phú Nhuận, TP.HCM',
    lat: 10.7995,
    lng: 106.6887,
    rating: 4.8,
    reviewsCount: 112,
    phone: '0901 234 573',
    hours: '07:00 - 22:00',
    servicesVi: ['Giặt sấy thơm lâu', 'Vệ sinh giày sneaker', 'Giao nhận tận nơi'],
    servicesEn: ['Long-Lasting Scent', 'Sneaker Care', 'Doorstep Pickup & Delivery'],
    enabledServiceTypes: ['clothes', 'shoes', 'bedding', 'ironing'],
    img: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'store-8',
    name: 'giatsaytienloi Gò Vấp',
    nameEn: 'giatsaytienloi Go Vap',
    area: 'Gò Vấp, TP. Hồ Chí Minh',
    areaEn: 'Go Vap Dist., Ho Chi Minh City',
    address: '215 Phan Văn Trị, P. 11, Q. Gò Vấp, TP.HCM',
    lat: 10.8245,
    lng: 106.6932,
    rating: 4.7,
    reviewsCount: 95,
    phone: '0901 234 574',
    hours: '07:00 - 22:00',
    servicesVi: ['Giặt chăn ga gối', 'Giặt sấy gia đình', 'Giao nhận siêu tốc'],
    servicesEn: ['Bedding & Duvet Wash', 'Family Wash & Fold', 'Express Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'dryclean', 'express'],
    img: 'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=600&auto=format&fit=crop&q=80',
  },
];

export const getStoreById = (id, list = STORES) => list.find((s) => s.id === id) || null;

export const mergeApprovedStores = (apiStores = []) => {
  const apiById = new Map();
  (apiStores || []).forEach((s) => {
    if (s?.storeId) apiById.set(s.storeId, s);
  });

  const mergedBase = STORES.map((base) => {
    const ov = apiById.get(base.id);
    if (!ov) return { ...base, isOpen: true };
    apiById.delete(base.id);
    return {
      ...base,
      name: ov.storeName || base.name,
      nameEn: ov.storeNameEn || ov.storeName || base.nameEn,
      area: ov.storeArea || base.area,
      areaEn: ov.storeAreaEn || ov.storeArea || base.areaEn,
      address: ov.storeAddress || base.address,
      lat: typeof ov.storeLat === 'number' && !Number.isNaN(ov.storeLat) ? ov.storeLat : base.lat,
      lng: typeof ov.storeLng === 'number' && !Number.isNaN(ov.storeLng) ? ov.storeLng : base.lng,
      phone: ov.phone || base.phone,
      email: ov.storeEmail || '',
      hours: ov.storeHours || base.hours,
      desc: ov.storeDesc || '',
      descEn: ov.storeDescEn || '',
      img: ov.storeImg || base.img,
      gallery: Array.isArray(ov.storeGallery) && ov.storeGallery.length > 0 ? ov.storeGallery : undefined,
      servicesVi: Array.isArray(ov.servicesVi) && ov.servicesVi.length > 0 ? ov.servicesVi : base.servicesVi,
      servicesEn: Array.isArray(ov.servicesEn) && ov.servicesEn.length > 0 ? ov.servicesEn : base.servicesEn,
      enabledServiceTypes: Array.isArray(ov.enabledServiceTypes) && ov.enabledServiceTypes.length > 0 ? ov.enabledServiceTypes : undefined,
      fixedTimeSlot: ov.fixedTimeSlot || undefined,
      expressFee: typeof ov.expressFee === 'number' ? ov.expressFee : undefined,
      rating: typeof ov.rating === 'number' && ov.rating > 0 ? ov.rating : base.rating,
      reviewsCount: typeof ov.reviewsCount === 'number' && ov.reviewsCount > 0 ? ov.reviewsCount : base.reviewsCount,
      isOpen: ov.isOpen !== false,
    };
  });

  const dynamic = Array.from(apiById.values()).map((s, idx) => ({
    id: s.storeId,
    name: s.storeName || 'giatsaytienloi Partner',
    nameEn: s.storeNameEn || s.storeName || 'giatsaytienloi Partner',
    area: s.storeArea || s.storeAddress || 'TP. Hồ Chí Minh',
    areaEn: s.storeAreaEn || s.storeArea || s.storeAddress || 'Ho Chi Minh City',
    address: s.storeAddress || 'TP. Hồ Chí Minh',
    lat: typeof s.storeLat === 'number' && !Number.isNaN(s.storeLat) ? s.storeLat : null,
    lng: typeof s.storeLng === 'number' && !Number.isNaN(s.storeLng) ? s.storeLng : null,
    phone: s.phone || '0789 958 308',
    email: s.storeEmail || '',
    hours: s.storeHours || '07:00 - 22:00',
    desc: s.storeDesc || '',
    descEn: s.storeDescEn || '',
    servicesVi:
      Array.isArray(s.servicesVi) && s.servicesVi.length > 0
        ? s.servicesVi
        : ['Giặt sấy thông minh', 'Giặt hấp cao cấp', 'Giao nhận tận nơi'],
    servicesEn:
      Array.isArray(s.servicesEn) && s.servicesEn.length > 0
        ? s.servicesEn
        : ['Smart Wash & Dry', 'Premium Dry Clean', 'Doorstep Delivery'],
    img: s.storeImg || GALLERY_POOL[idx % GALLERY_POOL.length],
    gallery: Array.isArray(s.storeGallery) && s.storeGallery.length > 0 ? s.storeGallery : undefined,
    enabledServiceTypes: Array.isArray(s.enabledServiceTypes) && s.enabledServiceTypes.length > 0 ? s.enabledServiceTypes : undefined,
    fixedTimeSlot: s.fixedTimeSlot || undefined,
    expressFee: typeof s.expressFee === 'number' ? s.expressFee : undefined,
    rating: typeof s.rating === 'number' && s.rating > 0 ? s.rating : 5.0,
    reviewsCount: typeof s.reviewsCount === 'number' ? s.reviewsCount : 0,
    isOpen: s.isOpen !== false,
  }));

  return [...mergedBase, ...dynamic];
};

const GALLERY_POOL = [
  'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=80',
];

export const getStoreGallery = (store) => {
  if (!store) return [];
  if (Array.isArray(store.gallery) && store.gallery.length > 0) return store.gallery;
  const extras = GALLERY_POOL.filter((url) => !url.startsWith(store.img.split('?')[0])).slice(0, 3);
  return [store.img, ...extras];
};

export const telHref = (phone) => `tel:${phone.replace(/\s+/g, '')}`;
export const zaloHref = (phone) => `https://zalo.me/${phone.replace(/\s+/g, '')}`;
export const mapsHref = (address, userLoc = null) => {
  if (userLoc && typeof userLoc.lat === 'number' && typeof userLoc.lng === 'number') {
    return `https://www.google.com/maps/dir/?api=1&origin=${userLoc.lat},${userLoc.lng}&destination=${encodeURIComponent(address)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
};
export const mapsEmbed = (address) => `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=15&output=embed`;

/**
 * Công thức Haversine tính khoảng cách thực tế (km) giữa 2 tọa độ GPS
 */
export const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Bán kính Trái Đất (km)
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const formatDistance = (km) => {
  if (typeof km !== 'number' || Number.isNaN(km)) return null;
  if (km < 1) {
    const meters = Math.max(20, Math.round((km * 1000) / 10) * 10);
    return `${meters} m`;
  }
  return `${km.toFixed(1)} km`;
};

/**
 * Tính phí giao nhận theo khoảng cách từ vị trí hiện tại tới cửa hàng:
 * - 1 đến 2 km đầu: 15.000₫
 * - Mỗi 1 km tiếp theo (> 2 km): +5.000₫/km
 */
export const calculateDistanceShippingFee = (distanceKm) => {
  const baseFee = 15000;
  if (typeof distanceKm !== 'number' || Number.isNaN(distanceKm) || distanceKm < 0) {
    return { fee: baseFee, baseFee, extraKm: 0, extraFee: 0, hasDistance: false };
  }
  const extraKm = distanceKm > 2 ? Math.ceil(distanceKm - 2) : 0;
  const extraFee = extraKm * 5000;
  return {
    fee: baseFee + extraFee,
    baseFee,
    extraKm,
    extraFee,
    hasDistance: true,
  };
};

/**
 * Sắp xếp danh sách tiệm theo khoảng cách từ vị trí người dùng (gần -> xa)
 */
export const enrichAndSortStoresByDistance = (stores, userLoc) => {
  if (!userLoc || typeof userLoc.lat !== 'number' || typeof userLoc.lng !== 'number') {
    return stores.map((s) => ({ ...s, distanceKm: null }));
  }
  const withDist = stores.map((s) => ({
    ...s,
    distanceKm:
      typeof s.lat === 'number' && typeof s.lng === 'number'
        ? calculateDistanceKm(userLoc.lat, userLoc.lng, s.lat, s.lng)
        : null,
  }));
  return [...withDist].sort((a, b) => {
    if (a.distanceKm === null && b.distanceKm === null) return 0;
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  });
};
