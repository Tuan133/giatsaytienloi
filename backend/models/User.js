import { QueryBuilder } from '../config/firestoreModel.js';
import { onAccountMutate } from './accountModelFactory.js';
import Customer from './Customer.js';
import Shipper from './Shipper.js';
import Store from './Store.js';
import Admin from './Admin.js';

const ALL_ACCOUNT_MODELS = [Customer, Shipper, Store, Admin];
const USER_CACHE_TTL_MS = 45 * 1000;
const USER_CACHE_MAX = 500;
const userByIdCache = new Map();

export const invalidateUserCache = (id) => {
  if (!id) {
    userByIdCache.clear();
    return;
  }
  userByIdCache.delete(String(id));
};

onAccountMutate((id) => invalidateUserCache(id));

const getCachedUser = (id) => {
  const entry = userByIdCache.get(String(id));
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    userByIdCache.delete(String(id));
    return null;
  }
  return entry.doc;
};

const setCachedUser = (id, doc) => {
  if (!id || !doc) return;
  if (userByIdCache.size >= USER_CACHE_MAX) {
    const oldestKey = userByIdCache.keys().next().value;
    if (oldestKey) userByIdCache.delete(oldestKey);
  }
  userByIdCache.set(String(id), { doc, expiresAt: Date.now() + USER_CACHE_TTL_MS });
};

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
      const cached = getCachedUser(id);
      if (cached) return [cached];

      let found = null;
      if (roleHint) {
        const HintedModel = getModelByRole(roleHint);
        found = await HintedModel.findById(id);
        if (!found) {
          const rest = ALL_ACCOUNT_MODELS.filter((M) => M !== HintedModel);
          const fallbackResults = await Promise.all(rest.map((M) => M.findById(id)));
          found = fallbackResults.find(Boolean) || null;
        }
      } else {
        const results = await Promise.all(ALL_ACCOUNT_MODELS.map((M) => M.findById(id)));
        found = results.find(Boolean) || null;
      }

      if (found) setCachedUser(id, found);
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
      const existingList = await Promise.all(ALL_ACCOUNT_MODELS.map((M) => M.findById(id)));
      const matchedIdx = existingList.findIndex(Boolean);
      if (matchedIdx === -1) return [];
      const updated = await ALL_ACCOUNT_MODELS[matchedIdx].findByIdAndUpdate(id, update, opts);
      if (updated) setCachedUser(id, updated);
      return updated ? [updated] : [];
    }, true);
  },
};

export default User;
