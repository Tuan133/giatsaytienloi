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
  storeHours: '07:00 - 22:00',
  storeDesc: '',
  storeDescEn: '',
  storeImg: '',
  storeGallery: [],
  servicesVi: [],
  servicesEn: [],
  enabledServiceTypes: ['clothes', 'shoes', 'bedding', 'dryclean', 'ironing', 'express'],
  fixedTimeSlot: '09:00 nhận - 17:00 trả',
  expressFee: 30000,
  rating: null,
  reviewsCount: 0,
  isOpen: true,
  approvalStatus: 'APPROVED',
  isActive: true,
  refreshToken: null,
}));

export default Store;
