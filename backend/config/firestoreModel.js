import { getDB } from './db.js';

const toDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val?.toDate === 'function') return val.toDate();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const normalizeValue = (v) => {
  if (v && typeof v === 'object' && typeof v.toDate === 'function') {
    return v.toDate().toISOString();
  }
  if (v instanceof Date) return v.toISOString();
  return v;
};

const normalizeDoc = (snap, attachMethods) => {
  const raw = snap.data() || {};
  const doc = { _id: snap.id };
  for (const [k, v] of Object.entries(raw)) {
    doc[k] = normalizeValue(v);
  }
  return attachMethods ? attachMethods(doc) : doc;
};

const matchesCondition = (actual, cond) => {
  if (cond === null || cond === undefined) return actual === cond;
  if (cond instanceof RegExp) return typeof actual === 'string' && cond.test(actual);

  if (typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
    if ('$in' in cond) return cond.$in.includes(actual);
    if ('$ne' in cond) return actual !== cond.$ne;
    if ('$gte' in cond || '$lte' in cond || '$gt' in cond || '$lt' in cond) {
      const actualDate = toDate(actual);
      const val = actualDate ? actualDate.getTime() : actual;
      if ('$gte' in cond) {
        const bound = cond.$gte instanceof Date ? cond.$gte.getTime() : cond.$gte;
        if (!(val >= bound)) return false;
      }
      if ('$lte' in cond) {
        const bound = cond.$lte instanceof Date ? cond.$lte.getTime() : cond.$lte;
        if (!(val <= bound)) return false;
      }
      if ('$gt' in cond) {
        const bound = cond.$gt instanceof Date ? cond.$gt.getTime() : cond.$gt;
        if (!(val > bound)) return false;
      }
      if ('$lt' in cond) {
        const bound = cond.$lt instanceof Date ? cond.$lt.getTime() : cond.$lt;
        if (!(val < bound)) return false;
      }
      return true;
    }
    if ('$regex' in cond) {
      const rx =
        cond.$regex instanceof RegExp
          ? (cond.$options ? new RegExp(cond.$regex.source, cond.$options) : cond.$regex)
          : new RegExp(cond.$regex, cond.$options || '');
      return typeof actual === 'string' && rx.test(actual);
    }
  }
  return actual === cond;
};

export const matchesFilter = (doc, filter = {}) => {
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (key === '$and' && Array.isArray(cond)) {
      if (!cond.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (!matchesCondition(doc[key], cond)) return false;
  }
  return true;
};

const applySelect = (doc, selectStr) => {
  if (!selectStr || !doc) return doc;
  const parts = selectStr.trim().split(/\s+/).filter(Boolean);
  const excludes = parts.filter((p) => p.startsWith('-')).map((p) => p.slice(1));
  const includes = parts.filter((p) => !p.startsWith('-'));

  if (includes.length > 0) {
    const out = { _id: doc._id };
    for (const key of includes) {
      if (key in doc) out[key] = doc[key];
    }
    return out;
  }
  if (excludes.length > 0) {
    const out = { ...doc };
    for (const key of excludes) delete out[key];
    return out;
  }
  return doc;
};

export class QueryBuilder {
  constructor(runFn, single = false) {
    this._runFn = runFn;
    this._single = single;
    this._sort = null;
    this._skip = 0;
    this._limit = null;
    this._select = null;
  }
  sort(obj) { this._sort = obj; return this; }
  skip(n) { this._skip = Math.max(0, Number(n) || 0); return this; }
  limit(n) { this._limit = Number(n) || null; return this; }
  select(str) { this._select = str; return this; }
  async exec() {
    let items = await this._runFn();
    if (this._sort) {
      const entries = Object.entries(this._sort);
      items = [...items].sort((a, b) => {
        for (const [field, dir] of entries) {
          const av = a[field] ?? '';
          const bv = b[field] ?? '';
          if (av < bv) return dir >= 0 ? -1 : 1;
          if (av > bv) return dir >= 0 ? 1 : -1;
        }
        return 0;
      });
    }
    if (this._single) {
      const first = items[0] || null;
      return applySelect(first, this._select);
    }
    if (this._skip) items = items.slice(this._skip);
    if (this._limit) items = items.slice(0, this._limit);
    return this._select ? items.map((d) => applySelect(d, this._select)) : items;
  }
  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }
}

export const createFirestoreModel = (collectionName, options = {}) => {
  const { defaults = () => ({}), beforeCreate, beforeSave, methods } = options;

  const col = () => getDB().collection(collectionName);

  const attach = (doc) => {
    if (!doc) return null;
    const target = { ...doc };
    if (methods) {
      for (const [k, fn] of Object.entries(methods)) {
        Object.defineProperty(target, k, {
          value: (...args) => fn.call(target, ...args),
          enumerable: false,
        });
      }
    }
    Object.defineProperty(target, 'save', {
      value: async () => {
        const payload = { ...target };
        delete payload._id;
        payload.updatedAt = new Date().toISOString();
        if (beforeSave) await beforeSave(payload, target);
        await col().doc(target._id).set(payload, { merge: true });
        return target;
      },
      enumerable: false,
    });
    return target;
  };

  const fetchAll = async () => {
    const snap = await col().get();
    return snap.docs.map((d) => normalizeDoc(d, attach));
  };

  return {
    async create(data) {
      const now = new Date().toISOString();
      const customId = data?._id ? String(data._id) : null;
      let payload = {
        ...defaults(),
        ...data,
        createdAt: data.createdAt || now,
        updatedAt: data.updatedAt || now,
      };
      delete payload._id;
      if (beforeCreate) payload = await beforeCreate(payload);
      if (customId) {
        await col().doc(customId).set(payload);
        return attach({ _id: customId, ...payload });
      }
      const ref = await col().add(payload);
      return attach({ _id: ref.id, ...payload });
    },

    async insertMany(list) {
      const results = [];
      for (const item of list) {
        results.push(await this.create(item));
      }
      return results;
    },

    findById(id) {
      return new QueryBuilder(async () => {
        if (!id) return [];
        const snap = await col().doc(String(id)).get();
        if (!snap.exists) return [];
        return [normalizeDoc(snap, attach)];
      }, true);
    },

    findOne(filter = {}) {
      return new QueryBuilder(async () => {
        const all = await fetchAll();
        return all.filter((d) => matchesFilter(d, filter));
      }, true);
    },

    find(filter = {}) {
      return new QueryBuilder(async () => {
        const all = await fetchAll();
        return all.filter((d) => matchesFilter(d, filter));
      }, false);
    },

    async countDocuments(filter = {}) {
      const all = await fetchAll();
      return all.filter((d) => matchesFilter(d, filter)).length;
    },

    findByIdAndUpdate(id, update = {}, _opts = {}) {
      return new QueryBuilder(async () => {
        if (!id) return [];
        const ref = col().doc(String(id));
        const snap = await ref.get();
        if (!snap.exists) return [];
        const cleanUpdate = { ...update, updatedAt: new Date().toISOString() };
        delete cleanUpdate._id;
        await ref.update(cleanUpdate);
        const updated = await ref.get();
        return [normalizeDoc(updated, attach)];
      }, true);
    },
  };
};
