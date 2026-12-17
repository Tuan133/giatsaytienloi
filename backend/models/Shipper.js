import { createAccountModel } from './accountModelFactory.js';

/**
 * Collection `shippers` trên Firebase Cloud Firestore (chỉ lưu Shipper)
 */
const Shipper = createAccountModel('shippers', () => ({
  phone: '',
  avatar: '',
  address: '',
  vehiclePlate: '',
  role: 'SHIPPER',
  approvalStatus: 'PENDING',
  isActive: true,
  refreshToken: null,
}));

export default Shipper;
