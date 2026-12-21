import bcrypt from 'bcryptjs';
import { createFirestoreModel } from '../config/firestoreModel.js';

export const hashIfPlain = async (password) => {
  if (!password || /^\$2[aby]\$\d+\$/.test(password)) return password;
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

const mutationListeners = new Set();

export const onAccountMutate = (listener) => {
  mutationListeners.add(listener);
  return () => mutationListeners.delete(listener);
};

/**
 * Factory dùng chung cho 4 CSDL tài khoản tách biệt trên Firebase Firestore:
 * `customers`, `shippers`, `stores`, `admins`
 */
export const createAccountModel = (collectionName, defaultsFn) =>
  createFirestoreModel(collectionName, {
    defaults: defaultsFn,
    onMutate: (id) => {
      for (const fn of mutationListeners) fn(id);
    },
    beforeCreate: async (payload) => {
      const out = { ...payload };
      if (out.email) out.email = out.email.trim().toLowerCase();
      if (out.password) out.password = await hashIfPlain(out.password);
      return out;
    },
    beforeSave: async (payload, target) => {
      if (payload.email) payload.email = payload.email.trim().toLowerCase();
      if (payload.password) {
        payload.password = await hashIfPlain(payload.password);
        target.password = payload.password;
      }
    },
    methods: {
      async matchPassword(enteredPassword) {
        return bcrypt.compare(enteredPassword, this.password);
      },
    },
  });
