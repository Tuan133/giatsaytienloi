import { getDB } from '../config/db.js';

export const ROLE_COLLECTION_MAP = {
  CUSTOMER: 'customers',
  ADMIN: 'admins',
  STAFF: 'admins',
  STORE: 'stores',
  SHIPPER: 'shippers',
};

export const getRoleCollectionName = (role) => ROLE_COLLECTION_MAP[role] || 'customers';

export const isValidMediaSource = (val) => {
  if (typeof val !== 'string' || !val.trim()) return false;
  const s = val.trim();
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return true;
  if (/^https:\/\//i.test(s)) return true;
  if (process.env.NODE_ENV !== 'production' && /^http:\/\//i.test(s)) return true;
  return false;
};

/**
 * Lưu hình ảnh thẳng lên Firebase Cloud Firestore vào đúng phân vùng của vai trò sở hữu:
 * - Khách hàng -> customers/{id}/media
 * - Admin      -> admins/{id}/media
 * - Cửa hàng   -> stores/{id}/media
 * - Shipper    -> shippers/{id}/media
 */
export const saveRoleMediaOnFirebase = async ({
  role,
  ownerId,
  category,
  docId,
  dataUrl,
  extra = {},
}) => {
  if (!ownerId || !isValidMediaSource(dataUrl)) return null;
  const clean = dataUrl.trim();
  if (Buffer.byteLength(clean, 'utf8') > 850 * 1024) {
    throw new Error('Dung lượng ảnh vượt quá giới hạn lưu trữ Firebase (tối đa ~850KB).');
  }

  const colName = getRoleCollectionName(role);
  const mediaCol = getDB().collection(colName).doc(String(ownerId)).collection('media');
  const now = new Date().toISOString();
  const safeDocId = String(docId || category || `img_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');

  const payload = {
    role,
    ownerId: String(ownerId),
    collectionScope: colName,
    category: category || 'general',
    dataUrl: clean,
    ...extra,
    updatedAt: now,
  };

  const ref = mediaCol.doc(safeDocId);
  const snap = await ref.get();
  if (!snap.exists) {
    payload.createdAt = now;
  }
  await ref.set(payload, { merge: true });
  return { _id: ref.id, ...payload };
};

export const deleteRoleMediaOnFirebase = async ({ role, ownerId, docId, category }) => {
  if (!ownerId) return;
  const colName = getRoleCollectionName(role);
  const mediaCol = getDB().collection(colName).doc(String(ownerId)).collection('media');

  if (docId) {
    const safeDocId = String(docId).replace(/[^a-zA-Z0-9_-]/g, '_');
    await mediaCol.doc(safeDocId).delete().catch(() => {});
    return;
  }

  if (category) {
    const snap = await mediaCol.where('category', '==', category).get();
    if (snap.empty) return;
    const batch = getDB().batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
};

export const listRoleMediaOnFirebase = async ({ role, ownerId }) => {
  if (!ownerId) return [];
  const colName = getRoleCollectionName(role);
  const snap = await getDB()
    .collection(colName)
    .doc(String(ownerId))
    .collection('media')
    .get();
  return snap.docs
    .map((d) => ({ _id: d.id, ...d.data() }))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
};
