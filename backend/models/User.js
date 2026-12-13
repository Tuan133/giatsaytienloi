import { QueryBuilder } from '../config/firestoreModel.js';
import Customer from './Customer.js';
import Shipper from './Shipper.js';
import Store from './Store.js';
import Admin from './Admin.js';

const ALL_ACCOUNT_MODELS = [Customer, Shipper, Store, Admin];

export const getModelByRole = (role) => {
  switch (role) {
    case 'STORE':
      return Store;
    case 'SHIPPER':
      return Shipper;
    case 'ADMIN':
    case 'STAFF':
      return Admin;
    case 'CUSTOMER':
    default:
      return Customer;
  }
};

const getModelsForFilter = (filter = {}) => {
  if (typeof filter?.role === 'string') {
    return [getModelByRole(filter.role)];
  }
  if (filter?.role && typeof filter.role === 'object' && Array.isArray(filter.role.$in)) {
    const unique = new Set(filter.role.$in.map(getModelByRole));
    return unique.size > 0 ? Array.from(unique) : ALL_ACCOUNT_MODELS;
  }
  return ALL_ACCOUNT_MODELS;
};

/**
 * Facade điều hướng tự động tới đúng collection riêng trên Firebase Firestore:
 * - CUSTOMER -> `customers`
 * - SHIPPER  -> `shippers`
 * - STORE    -> `stores`
 * - ADMIN / STAFF -> `admins`
 */
const User = {
  create(data) {
    const Model = getModelByRole(data?.role);
    return Model.create(data);
  },

  findById(id, roleHint = null) {
    return new QueryBuilder(async () => {
      if (!id) return [];
      if (roleHint) {
        const HintedModel = getModelByRole(roleHint);
        const hintedDoc = await HintedModel.findById(id);
        if (hintedDoc) return [hintedDoc];
        const rest = ALL_ACCOUNT_MODELS.filter((M) => M !== HintedModel);
        const fallbackResults = await Promise.all(rest.map((M) => M.findById(id)));
        const fallbackDoc = fallbackResults.find(Boolean);
        return fallbackDoc ? [fallbackDoc] : [];
      }
      const results = await Promise.all(ALL_ACCOUNT_MODELS.map((M) => M.findById(id)));
      const found = results.find(Boolean);
      return found ? [found] : [];
    }, true);
  },

  findOne(filter = {}) {
    return new QueryBuilder(async () => {
      const models = getModelsForFilter(filter);
      const results = await Promise.all(models.map((M) => M.findOne(filter)));
      const found = results.find(Boolean);
      return found ? [found] : [];
    }, true);
  },

  find(filter = {}) {
    return new QueryBuilder(async () => {
      const models = getModelsForFilter(filter);
      const lists = await Promise.all(models.map((M) => M.find(filter)));
      return lists.flat();
    }, false);
  },

  async countDocuments(filter = {}) {
    const models = getModelsForFilter(filter);
    const counts = await Promise.all(models.map((M) => M.countDocuments(filter)));
    return counts.reduce((sum, n) => sum + n, 0);
  },

  async countSummary() {
    const [customers, shippers, stores, admins] = await Promise.all(
      ALL_ACCOUNT_MODELS.map((M) => M.countDocuments())
    );
    return {
      totalCustomers: customers,
      totalUsers: customers + shippers + stores + admins,
    };
  },

  findByIdAndUpdate(id, update = {}, opts = {}) {
    return new QueryBuilder(async () => {
      if (!id) return [];
      for (const M of ALL_ACCOUNT_MODELS) {
        const existing = await M.findById(id);
        if (existing) {
          const updated = await M.findByIdAndUpdate(id, update, opts);
          return updated ? [updated] : [];
        }
      }
      return [];
    }, true);
  },
};

export default User;
