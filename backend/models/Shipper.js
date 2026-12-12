import { createAccountModel } from './accountModelFactory.js';

/**
 * Collection `shippers` trên Firebase Cloud Firestore (chỉ lưu Shipper)
 */
const Shipper = createAccountModel('shippers', () => ({
  phone: '',
  role: 'SHIPPER',
  approvalStatus: 'APPROVED',
  isActive: true,
  refreshToken: null,
}));

export default Shipper;
