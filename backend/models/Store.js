import { createAccountModel } from './accountModelFactory.js';

/**
 * Collection `stores` trên Firebase Cloud Firestore (chỉ lưu Cửa hàng & thông tin cửa hàng)
 */
const Store = createAccountModel('stores', () => ({
  phone: '',
  role: 'STORE',
  storeId: '',
  storeName: '',
  storeNameEn: '',
  storeArea: '',
  storeAreaEn: '',
  storeAddress: '',
  storeLat: null,
  storeLng: null,
  storeEmail: '',
  storeHours: '',
  storeDesc: '',
  storeDescEn: '',
  storeImg: '',
  storeGallery: [],
  servicesVi: [],
  servicesEn: [],
  enabledServiceTypes: [],
  fixedTimeSlot: '',
  expressFee: null,
  rating: null,
  reviewsCount: 0,
  isOpen: true,
  approvalStatus: 'APPROVED',
  isActive: true,
  refreshToken: null,
}));

export default Store;
