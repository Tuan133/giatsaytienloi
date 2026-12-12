import { createAccountModel } from './accountModelFactory.js';

/**
 * Collection `customers` trên Firebase Cloud Firestore (chỉ lưu Khách hàng)
 */
const Customer = createAccountModel('customers', () => ({
  phone: '',
  avatar: '',
  address: '',
  gender: '',
  birthday: '',
  role: 'CUSTOMER',
  approvalStatus: 'APPROVED',
  isActive: true,
  refreshToken: null,
}));

export default Customer;
