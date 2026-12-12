import { createAccountModel } from './accountModelFactory.js';

/**
 * Collection `admins` trên Firebase Cloud Firestore (chỉ lưu Admin & Staff)
 */
const Admin = createAccountModel('admins', () => ({
  phone: '',
  role: 'ADMIN',
  approvalStatus: 'APPROVED',
  isActive: true,
  refreshToken: null,
}));

export default Admin;
