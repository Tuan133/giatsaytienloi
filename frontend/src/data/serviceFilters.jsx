export const SERVICE_FILTERS = [
  {
    id: 'ALL',
    vi: 'Tất cả dịch vụ',
    en: 'All Services',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'clothes',
    vi: 'Giặt áo quần',
    en: 'Clothes Laundry',
    keywords: ['quần áo', 'áo quần', 'giặt sấy', 'wash'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
      </svg>
    ),
  },
  {
    id: 'bedding',
    vi: 'Giặt chăn ga gối',
    en: 'Bedding & Pillows',
    keywords: ['chăn', 'ga', 'gối', 'nệm', 'đệm', 'bedding', 'duvet'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 4v16" />
        <path d="M2 8h18a2 2 0 0 1 2 2v10" />
        <path d="M2 17h20" />
        <path d="M6 8v9" />
      </svg>
    ),
  },
  {
    id: 'shoes',
    vi: 'Giặt giày & túi',
    en: 'Shoes & Bags',
    keywords: ['giày', 'túi', 'sneaker', 'shoe', 'bag'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 16c0 1.66 1.34 3 3 3h13a2 2 0 0 0 2-2v-1a3 3 0 0 0-2.4-2.94l-3.6-.72-2.6-4.34A2 2 0 0 0 10.68 7H8a2 2 0 0 0-1.92 1.45L4.4 14.3A2 2 0 0 0 3 16z" />
        <path d="M7 19h12" />
      </svg>
    ),
  },
  {
    id: 'dryclean',
    vi: 'Giặt hấp / Đồ hiệu',
    en: 'Dry Cleaning & Suits',
    keywords: ['giặt hấp', 'giặt khô', 'đồ hiệu', 'vest', 'lụa', 'len', 'dry clean', 'suit', 'silk'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 6a2 2 0 1 0-2-2c0 1.1.9 2 2 2Z" />
        <path d="M12 6v2l8.5 5.1a1.5 1.5 0 0 1-.8 2.8H4.3a1.5 1.5 0 0 1-.8-2.8L12 8Z" />
        <path d="M6 16v4h12v-4" />
      </svg>
    ),
  },
  {
    id: 'ironing',
    vi: 'Ủi hơi nước',
    en: 'Steam Ironing',
    keywords: ['ủi', 'là', 'iron'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 17h18l-2-7H9a6 6 0 0 0-6 6v1z" />
        <path d="M9 10V7a2 2 0 0 1 2-2h4" />
        <path d="M7 21h10" />
      </svg>
    ),
  },
];

export const getServiceMetaById = (serviceId) =>
  SERVICE_FILTERS.find((item) => item.id === serviceId) || null;

/**
 * Kiểm tra một cửa hàng có cung cấp dịch vụ `serviceId` hay không
 */
export const storeSupportsService = (store, serviceId) => {
  if (!serviceId || serviceId === 'ALL') return true;
  if (!store) return false;

  if (Array.isArray(store.enabledServiceTypes) && store.enabledServiceTypes.length > 0) {
    return store.enabledServiceTypes.includes(serviceId);
  }

  const meta = getServiceMetaById(serviceId);
  if (!meta?.keywords) return true;
  const haystack = [
    ...(store.servicesVi || []),
    ...(store.servicesEn || []),
    store.desc || '',
    store.descEn || '',
  ]
    .join(' ')
    .toLowerCase();

  return meta.keywords.some((kw) => haystack.includes(kw));
};
