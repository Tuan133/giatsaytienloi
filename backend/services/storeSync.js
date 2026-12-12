import { FieldValue } from 'firebase-admin/firestore';
import { getDB } from '../config/db.js';
import { getModelByRole } from '../models/User.js';

export const STORE_PROFILE_KEYS = [
  'storeId',
  'storeName',
  'storeNameEn',
  'storeArea',
  'storeAreaEn',
  'storeAddress',
  'storeLat',
  'storeLng',
  'storeEmail',
  'storeHours',
  'storeDesc',
  'storeDescEn',
  'storeImg',
  'storeGallery',
  'servicesVi',
  'servicesEn',
  'enabledServiceTypes',
  'fixedTimeSlot',
  'expressFee',
  'isOpen',
];

const pickCleanDoc = (data, allowedToKeepStoreFields) => {
  const clean = { ...data };
  delete clean._id;
  if (!allowedToKeepStoreFields) {
    for (const k of STORE_PROFILE_KEYS) {
      delete clean[k];
    }
    delete clean.ownerUserId;
    delete clean.ownerEmail;
  }
  return clean;
};

/**
 * Tách và đồng bộ dữ liệu sang 4 collection riêng biệt trên Firebase Cloud Firestore:
 * - `customers` (Khách hàng)
 * - `shippers`  (Shipper)
 * - `stores`    (Cửa hàng)
 * - `admins`    (Admin / Staff)
 * Đồng thời di chuyển các document cũ từ collection hỗn hợp `users` sang đúng collection tương ứng
 * (giữ nguyên document ID để không làm gãy booking/token cũ) rồi xoá khỏi `users`.
 */
export const migrateAndSeparateRoleCollectionsOnFirebase = async () => {
  const db = getDB();
  const legacySnap = await db.collection('users').get();
  let migratedCount = 0;

  if (!legacySnap.empty) {
    const storesCol = db.collection('stores');
    const existingStoresSnap = await storesCol.get();
    const storesByStoreId = new Map();
    existingStoresSnap.docs.forEach((d) => {
      const sd = d.data() || {};
      if (sd.storeId) storesByStoreId.set(sd.storeId, { id: d.id, data: sd, ref: d.ref });
    });

    for (const docSnap of legacySnap.docs) {
      const raw = docSnap.data() || {};
      const role = raw.role || 'CUSTOMER';
      const targetColName =
        role === 'STORE'
          ? 'stores'
          : role === 'SHIPPER'
          ? 'shippers'
          : role === 'ADMIN' || role === 'STAFF'
          ? 'admins'
          : 'customers';

      let payload;
      if (role === 'STORE') {
        // Nếu trước đó `stores` đã có bản sync tạm (khác docId), hợp nhất dữ liệu rồi xoá bản tạm
        const existingTemp = raw.storeId ? storesByStoreId.get(raw.storeId) : null;
        const merged = existingTemp ? { ...existingTemp.data, ...raw } : { ...raw };
        delete merged.ownerUserId;
        delete merged.ownerEmail;
        payload = pickCleanDoc(merged, true);
        if (existingTemp && existingTemp.id !== docSnap.id) {
          await existingTemp.ref.delete();
        }
      } else {
        payload = pickCleanDoc(raw, false);
      }

      const targetRef = db.collection(targetColName).doc(docSnap.id);
      const targetExists = (await targetRef.get()).exists;
      if (!targetExists || role === 'STORE') {
        await targetRef.set(payload, { merge: true });
      }
      await docSnap.ref.delete();
      migratedCount += 1;
    }

    if (migratedCount > 0) {
      console.log(`🔄 Migrated ${migratedCount} accounts from legacy [users] into separate Firebase collections (customers/shippers/stores/admins)`);
    }
  }

  // Dọn trường store* thừa nếu còn sót trên customers / shippers / admins
  for (const colName of ['customers', 'shippers', 'admins']) {
    const snap = await db.collection(colName).get();
    if (snap.empty) continue;
    const batch = db.batch();
    let patched = 0;
    snap.docs.forEach((d) => {
      const data = d.data() || {};
      const patch = {};
      for (const k of STORE_PROFILE_KEYS) {
        if (Object.prototype.hasOwnProperty.call(data, k)) {
          patch[k] = FieldValue.delete();
        }
      }
      for (const extra of ['ownerUserId', 'ownerEmail']) {
        if (Object.prototype.hasOwnProperty.call(data, extra)) {
          patch[extra] = FieldValue.delete();
        }
      }
      if (Object.keys(patch).length > 0) {
        batch.update(d.ref, patch);
        patched += 1;
      }
    });
    if (patched > 0) {
      await batch.commit();
      console.log(`🧹 Cleaned store fields from ${patched} docs in [${colName}]`);
    }
  }

  // Loại bỏ các doc không hợp lệ (thiếu email đăng nhập hoặc trùng storeId) trong `stores`
  const storesSnap = await db.collection('stores').get();
  const groupedByStoreId = new Map();
  storesSnap.docs.forEach((d) => {
    const sd = d.data() || {};
    const key = sd.storeId || d.id;
    if (!groupedByStoreId.has(key)) groupedByStoreId.set(key, []);
    groupedByStoreId.get(key).push({ id: d.id, data: sd, ref: d.ref });
  });

  for (const [, list] of groupedByStoreId.entries()) {
    if (list.length <= 1) continue;
    // Giữ lại document có đầy đủ email + password nhất
    list.sort((a, b) => {
      const aScore = (a.data.email ? 2 : 0) + (a.data.password ? 2 : 0) + (a.data.ownerUserId ? 0 : 1);
      const bScore = (b.data.email ? 2 : 0) + (b.data.password ? 2 : 0) + (b.data.ownerUserId ? 0 : 1);
      return bScore - aScore;
    });
    for (let i = 1; i < list.length; i += 1) {
      await list[i].ref.delete();
    }
  }

  // Xoá dữ liệu thừa từ collection `newsletters` (nếu còn sót từ phiên bản cũ)
  const nlSnap = await db.collection('newsletters').get();
  if (!nlSnap.empty) {
    const nlBatch = db.batch();
    nlSnap.docs.forEach((d) => nlBatch.delete(d.ref));
    await nlBatch.commit();
  }

  // Đồng bộ rating & reviewsCount chuẩn từ `reviews` sang toàn bộ `stores`
  const reviewsSnap = await db.collection('reviews').get();
  const reviewsList = reviewsSnap.docs.map((d) => ({ _id: d.id, ...d.data() }));
  const latestStoresSnap = await db.collection('stores').get();
  const storeBatch = db.batch();
  let storeUpdated = 0;

  latestStoresSnap.docs.forEach((d) => {
    const s = d.data() || {};
    const matched = reviewsList.filter(
      (r) =>
        (s.storeId && r.storeId === s.storeId) ||
        (s.storeName && r.storeName === s.storeName)
    );
    const nextCount = matched.length;
    const nextRating =
      nextCount > 0
        ? Number((matched.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / nextCount).toFixed(1))
        : null;
    if (s.rating !== nextRating || s.reviewsCount !== nextCount) {
      storeBatch.update(d.ref, { rating: nextRating, reviewsCount: nextCount });
      storeUpdated += 1;
    }
  });
  if (storeUpdated > 0) {
    await storeBatch.commit();
  }

  // Chuẩn hoá trường mặc định mới cho `customers` và `bookings` trên Firebase
  const custSnap = await db.collection('customers').get();
  if (!custSnap.empty) {
    const cBatch = db.batch();
    let cPatched = 0;
    custSnap.docs.forEach((d) => {
      const c = d.data() || {};
      const patch = {};
      for (const k of ['avatar', 'address', 'gender', 'birthday']) {
        if (c[k] === undefined) patch[k] = '';
      }
      if (Object.prototype.hasOwnProperty.call(c, 'defaultNotes')) {
        patch.defaultNotes = FieldValue.delete();
      }
      if (Object.keys(patch).length > 0) {
        cBatch.update(d.ref, patch);
        cPatched += 1;
      }
    });
    if (cPatched > 0) await cBatch.commit();
  }

  const bookSnap = await db.collection('bookings').get();
  if (!bookSnap.empty) {
    const bBatch = db.batch();
    let bPatched = 0;
    bookSnap.docs.forEach((d) => {
      const b = d.data() || {};
      const patch = {};
      if (b.pickupPhoto === undefined) patch.pickupPhoto = '';
      if (b.storeArrivalPhoto === undefined) patch.storeArrivalPhoto = '';
      if (b.shipperId === undefined) patch.shipperId = '';
      if (b.shipperName === undefined) patch.shipperName = '';
      if (b.shipperPhone === undefined) patch.shipperPhone = '';
      if (b.shipperMessage === undefined) patch.shipperMessage = '';
      if (b.reviewId === undefined) patch.reviewId = '';
      if (b.reviewRating === undefined) patch.reviewRating = null;
      if (b.reviewComment === undefined) patch.reviewComment = '';
      if (Object.keys(patch).length > 0) {
        bBatch.update(d.ref, patch);
        bPatched += 1;
      }
    });
    if (bPatched > 0) await bBatch.commit();
  }
};

export { getModelByRole };
