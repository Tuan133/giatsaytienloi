import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';

import connectDB, { getDB } from './config/db.js';
import Contact from './models/Contact.js';
import Booking from './models/Booking.js';
import User from './models/User.js';
import Store from './models/Store.js';
import Service from './models/Service.js';
import Review from './models/Review.js';
import {
  protect,
  authorize,
  selfOrAdmin,
  generateAccessToken,
  generateRefreshToken
} from './middleware/auth.js';
import {
  validate,
  registerSchema,
  loginSchema,
  changePasswordSchema,
  bookingSchema,
  contactSchema,
  adminCreateUserSchema,
  normalizeVNPhone,
  isValidNormalizedVNPhone,
} from './middleware/validate.js';
import errorHandler from './middleware/errorHandler.js';
import { seedServices, seedDemoUsers } from './seedData.js';
import {
  saveRoleMediaOnFirebase,
  deleteRoleMediaOnFirebase,
  listRoleMediaOnFirebase,
  isValidMediaSource,
} from './services/mediaStorage.js';
import { hashIfPlain } from './models/accountModelFactory.js';
import {
  sendForgotPasswordEmail,   // Gửi mật khẩu mới về Gmail khách hàng khi quên mật khẩu
  sendAdminContactNotification, // Gửi thông báo liên hệ tới Gmail Admin
  sendStoreReplyEmail,       // Gửi email khi cửa hàng trả lời liên hệ khách hàng
} from './services/emailService.js';
import {
  getLocationProviderStatus,
  reverseGeocodeLocation,
  searchLocationAddresses,
  getLocationPlaceDetail,
} from './services/locationService.js';


dotenv.config();

// ══════════════════════════════════════════════════════════════════════════════
// ENV GUARD — Kiểm tra secrets bắt buộc ngay khi khởi động
// ══════════════════════════════════════════════════════════════════════════════
const REQUIRED_ENV = [
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'EMAIL_USER',
  'EMAIL_PASS',
];

const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`\n❌ [ENV ERROR] Thiếu biến môi trường bắt buộc: ${missing.join(', ')}`);
  console.error('   → Sao chép backend/.env.example thành backend/.env và điền đầy đủ.\n');
  process.exit(1);
}

// Kiểm tra secrets yếu / placeholder
const PLACEHOLDER_PATTERNS = ['<replace_with', 'your_jwt_secret', 'xxx', '<new_'];
const weakEnvs = ['JWT_SECRET', 'JWT_REFRESH_SECRET'].filter((key) => {
  const val = process.env[key] || '';
  const tooShort = val.length < 32;
  const isPlaceholder = PLACEHOLDER_PATTERNS.some((p) => val.toLowerCase().includes(p));
  return tooShort || isPlaceholder;
});

if (weakEnvs.length > 0) {
  const isProd = process.env.NODE_ENV === 'production';
  const msg = `⚠️  [ENV WARNING] Secrets quá yếu hoặc placeholder: ${weakEnvs.join(', ')}\n`
    + '   → Tạo secret mạnh: node backend/generate-secrets.js';
  if (isProd) {
    console.error('\n❌ ' + msg + '\n');
    process.exit(1); // Crash cứng ở production
  } else {
    console.warn('\n' + msg + '\n'); // Chỉ cảnh báo ở dev
  }
}

// Chặn dùng secrets đã bị lộ công khai — luôn crash bất kể môi trường
const KNOWN_LEAKED = [
  'tlaundry_super_secret_jwt_key_2026_secured_889922',
  'tlaundry_refresh_super_secret_key_2026_rt_009988',
];
if (KNOWN_LEAKED.includes(process.env.JWT_SECRET) || KNOWN_LEAKED.includes(process.env.JWT_REFRESH_SECRET)) {
  console.error('\n🚨 [SECURITY ALERT] Đang dùng JWT secret đã bị lộ! Server từ chối khởi động.');
  console.error('   → Chạy: node backend/generate-secrets.js để tạo secrets mới.\n');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // Cần thiết khi chạy sau reverse proxy (Render, Nginx, Cloudflare)
const PORT = process.env.PORT || 5001;

// 2. Bảo mật HTTP Headers (Helmet)
app.use(helmet());

// 3. Parse JSON & URL-encoded body trước khi lọc key nguy hiểm
app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// 4. Làm sạch key nguy hiểm ($, __proto__, constructor, prototype) trong dữ liệu đầu vào
const stripUnsafeKeys = (val) => {
  if (!val || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(stripUnsafeKeys);
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (k.startsWith('$') || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = stripUnsafeKeys(v);
  }
  return out;
};
app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') req.body = stripUnsafeKeys(req.body);
  if (req.query && typeof req.query === 'object') {
    for (const k of Object.keys(req.query)) {
      if (k.startsWith('$') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
        delete req.query[k];
      }
    }
  }
  next();
});

// 4. Cấu hình CORS an toàn (Hỗ trợ nhiều tên miền Vercel & Localhost)
const clientUrls = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map(url => url.trim().replace(/\/$/, ''))
  : [];

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'https://giatsaytienloi.com',
  'https://www.giatsaytienloi.com',
  'https://giatsaytienloi.vercel.app',
  ...clientUrls
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Tên miền không được cấp quyền bởi CORS policy!'));
    }
  },
  credentials: true
}));

// 5. Giới hạn số lượng Request (Rate Limiting - Bỏ qua localhost trong môi trường dev)
const isDev = process.env.NODE_ENV !== 'production';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Quá nhiều yêu cầu từ IP này. Vui lòng thử lại sau 15 phút!' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skipSuccessfulRequests: true,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Quá nhiều lần thử đăng nhập thất bại. Vui lòng thử lại sau 15 phút!' }
});

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Quá nhiều yêu cầu khôi phục mật khẩu. Vui lòng thử lại sau 15 phút!' }
});

const trackLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 40,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Bạn tra cứu quá nhanh, vui lòng đợi ít phút!' }
});

const paymentActionLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Quá nhiều thao tác xác nhận thanh toán, vui lòng thử lại sau!' }
});

const publicWriteLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Gửi yêu cầu quá nhanh, vui lòng thử lại sau ít phút!' }
});

const locationLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 180,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Quá nhiều yêu cầu tra cứu vị trí, vui lòng đợi ít giây!' }
});

const paymentStatusLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 180,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1',
  message: { success: false, message: 'Quá nhiều yêu cầu kiểm tra trạng thái thanh toán, vui lòng đợi ít phút!' }
});

app.use('/api', limiter);

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: "Welcome to giatsaytienloi Secured Backend API Server 🚀" });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: "giatsaytienloi Backend API Server Running & Secured" });
});


// ═══════════════════════════════════════════════════════════════════════════════
// AUTH APIS - Đăng ký / Đăng nhập / Refresh Token / Đăng xuất / Profile
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/auth/register
 * Đăng ký tài khoản mới (Khách hàng)
 * Public - Không cần token
 */
const publicApiCache = {
  stores: { data: null, expiresAt: 0 },
  services: { data: null, expiresAt: 0 },
};

const invalidatePublicStoresCache = () => {
  publicApiCache.stores.data = null;
  publicApiCache.stores.expiresAt = 0;
};

const getCachedApprovedStores = async () => {
  const now = Date.now();
  if (publicApiCache.stores.data && publicApiCache.stores.expiresAt > now) {
    return publicApiCache.stores.data;
  }
  const storeDocs = await Store.find({
    approvalStatus: 'APPROVED',
    isActive: true,
  }).sort({ createdAt: 1 });
  const data = storeDocs.map((u) => ({
    ...buildStoreProfile(u),
    createdAt: u.createdAt,
  }));
  publicApiCache.stores = { data, expiresAt: now + 30000 };
  return data;
};

const enrichBookingWithStoreLocation = (doc, storeList = []) => {
  if (!doc || typeof doc !== 'object') return doc;
  if (doc.storeAddress && typeof doc.storeLat === 'number' && typeof doc.storeLng === 'number') {
    return doc;
  }
  const matched =
    storeList.find((s) => s.storeId && doc.storeId && s.storeId === doc.storeId) ||
    storeList.find(
      (s) =>
        s.storeName &&
        doc.storeName &&
        s.storeName.trim().toLowerCase() === doc.storeName.trim().toLowerCase()
    ) ||
    null;
  if (!matched) return doc;
  return {
    ...doc,
    storeAddress: doc.storeAddress || matched.storeAddress || '',
    storeLat:
      typeof doc.storeLat === 'number' && !Number.isNaN(doc.storeLat)
        ? doc.storeLat
        : typeof matched.storeLat === 'number'
          ? matched.storeLat
          : null,
    storeLng:
      typeof doc.storeLng === 'number' && !Number.isNaN(doc.storeLng)
        ? doc.storeLng
        : typeof matched.storeLng === 'number'
          ? matched.storeLng
          : null,
    storePhone: doc.storePhone || matched.phone || '',
  };
};

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildStoreProfile = (user) => ({
  storeId: user.storeId || '',
  storeName: user.storeName || '',
  storeNameEn: user.storeNameEn || '',
  storeArea: user.storeArea || '',
  storeAreaEn: user.storeAreaEn || '',
  storeAddress: user.storeAddress || '',
  storeLat: typeof user.storeLat === 'number' && !Number.isNaN(user.storeLat) ? user.storeLat : null,
  storeLng: typeof user.storeLng === 'number' && !Number.isNaN(user.storeLng) ? user.storeLng : null,
  storeEmail: user.storeEmail || '',
  phone: user.phone || '',
  storeHours: user.storeHours || '',
  storeDesc: user.storeDesc || '',
  storeDescEn: user.storeDescEn || '',
  storeImg: user.storeImg || '',
  storeGallery: Array.isArray(user.storeGallery) ? user.storeGallery : [],
  servicesVi: Array.isArray(user.servicesVi) ? user.servicesVi : [],
  servicesEn: Array.isArray(user.servicesEn) ? user.servicesEn : [],
  enabledServiceTypes: Array.isArray(user.enabledServiceTypes) ? user.enabledServiceTypes : [],
  fixedTimeSlot: user.fixedTimeSlot || '',
  expressFee: typeof user.expressFee === 'number' ? user.expressFee : null,
  rating: typeof user.rating === 'number' ? user.rating : null,
  reviewsCount: typeof user.reviewsCount === 'number' ? user.reviewsCount : 0,
  isOpen: user.isOpen !== false,
});

const buildUserPayload = (user) => {
  const base = {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    avatar: user.avatar || '',
    address: user.address || '',
    gender: user.gender || '',
    birthday: user.birthday || '',
    role: user.role,
    approvalStatus: user.approvalStatus || 'APPROVED',
  };
  if (user.role === 'STORE') {
    return { ...base, ...buildStoreProfile(user) };
  }
  if (user.role === 'SHIPPER') {
    return { ...base, vehiclePlate: user.vehiclePlate || '' };
  }
  return base;
};

const buildStoreFilter = (user, queryStoreId) => {
  if (user.role === 'STORE') {
    if (user.storeId) {
      const conds = [{ storeId: user.storeId }];
      if (user.storeName) {
        conds.push({ storeId: '', storeName: user.storeName });
      }
      return { $or: conds };
    }
    if (user.storeName) return { storeName: user.storeName };
    return { storeId: '__none__' };
  }
  if (queryStoreId) return { storeId: queryStoreId };
  return {};
};

const isOwnedByStore = (doc, user) => {
  if (user.role !== 'STORE') return true;
  if (user.storeId) {
    if (doc.storeId) return doc.storeId === user.storeId;
    return Boolean(user.storeName && doc.storeName === user.storeName);
  }
  if (user.storeName && doc.storeName === user.storeName) return true;
  return false;
};

const isBookingOwnedByCustomer = (booking, user) => {
  if (!booking || !user) return false;
  if (booking.userId) return booking.userId === user._id;
  return Boolean(
    booking.email &&
      user.email &&
      booking.email.toLowerCase() === user.email.toLowerCase()
  );
};

const findUserByEmail = async (rawEmail) => {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) return null;
  const exact = await User.findOne({ email });
  if (exact) return exact;
  return User.findOne({
    email: { $regex: new RegExp(`^${escapeRegex(email)}$`, 'i') },
  });
};

const findBookingByOrderCode = async (rawCode) => {
  const cleanCode = String(rawCode || '').trim();
  if (!cleanCode) return null;
  const upperCode = cleanCode.toUpperCase();
  const exact = await Booking.findOne({ orderCode: upperCode });
  if (exact) return exact;
  return Booking.findOne({
    orderCode: { $regex: new RegExp(`^${escapeRegex(cleanCode)}$`, 'i') },
  });
};

const fetchCustomerOwnedBookings = async (user) => {
  if (!user) return [];
  const lowerEmail = user.email ? String(user.email).trim().toLowerCase() : '';
  const [byUserId, byEmail] = await Promise.all([
    user._id ? Booking.find({ userId: user._id }) : Promise.resolve([]),
    lowerEmail ? Booking.find({ email: lowerEmail }) : Promise.resolve([]),
  ]);

  const seen = new Set();
  const merged = [];
  for (const b of [...byUserId, ...byEmail]) {
    if (!b || seen.has(b._id)) continue;
    seen.add(b._id);
    if (isBookingOwnedByCustomer(b, user)) {
      merged.push(b);
    }
  }
  merged.sort((a, b) => {
    const av = a.createdAt || '';
    const bv = b.createdAt || '';
    return av < bv ? 1 : av > bv ? -1 : 0;
  });
  return merged;
};

const resolveOptionalUserFromReq = async (req) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id, decoded.role).select('-password -refreshToken');
    if (!user || !user.isActive) return null;
    if ((user.role === 'STORE' || user.role === 'SHIPPER') && user.approvalStatus !== 'APPROVED') {
      return null;
    }
    return user;
  } catch {
    return null;
  }
};

const stripBookingSecrets = (doc) => {
  if (!doc || typeof doc !== 'object') return doc;
  const copy = { ...doc };
  delete copy.paymentConfirmToken;
  return copy;
};

const sanitizeBookingForShipper = (doc) => {
  const copy = stripBookingSecrets(doc);
  if (!copy || typeof copy !== 'object') return copy;
  delete copy.email;
  delete copy.paymentTransactionId;
  return copy;
};

const maskPhone = (phone = '') => {
  const clean = String(phone || '').trim();
  if (clean.length < 7) return clean ? '***' : '';
  return `${clean.slice(0, 3)}***${clean.slice(-3)}`;
};

const formatShipperLabel = (rawName) => {
  const clean = (rawName || '').trim().replace(/^shipper\s+/i, '').trim();
  return clean ? `Shipper ${clean}` : 'Shipper giatsaytienloi';
};

const isOwnedOrClaimableByShipper = (doc, user) => {
  if (user.role !== 'SHIPPER') return true;
  if (doc.shipperId && doc.shipperId !== user._id) return false;
  return true;
};

const buildStatusShipperMessage = (status, doc, actorUser) => {
  const sLabel = doc.shipperName
    ? formatShipperLabel(doc.shipperName)
    : actorUser?.role === 'SHIPPER'
    ? formatShipperLabel(actorUser.name)
    : 'Shipper giatsaytienloi';
  const phone = doc.shipperPhone || (actorUser?.role === 'SHIPPER' ? actorUser.phone : '') || '';
  const phonePart = phone ? ` (${phone})` : '';

  switch (status) {
    case 'CONFIRMED':
      return doc.shipperId
        ? `${sLabel}${phonePart} đã nhận đơn hàng của bạn và đang trên đường đến lấy đồ!`
        : 'Cửa hàng đã xác nhận đơn hàng và đang điều phối shipper tới lấy đồ.';
    case 'PICKED_UP':
      return `${sLabel}${phonePart} đã đến lấy hàng và đang vận chuyển về tiệm.`;
    case 'WASHING':
      return `Đơn hàng đã được đưa đến ${doc.storeName || 'tiệm'} và đang tiến hành giặt sấy.`;
    case 'DELIVERING':
      return `${sLabel}${phonePart} đang trên đường giao trả quần áo sạch tận nơi cho bạn!`;
    case 'COMPLETED':
      return `Đơn hàng đã giao trả hoàn tất bởi ${sLabel}. Cảm ơn bạn đã sử dụng giatsaytienloi!`;
    case 'CANCELLED':
      return 'Đơn hàng này đã bị huỷ.';
    default:
      return doc.shipperMessage || '';
  }
};

app.post('/api/auth/register', authLimiter, validate(registerSchema), async (req, res, next) => {
  try {
    // req.body đã được validate & sanitize bởi Zod (registerSchema)
    const { name, password, phone, accountType, storeName, storeAddress } = req.body;
    const email = String(req.body.email || '').trim().toLowerCase();

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Email này đã được sử dụng!' });
    }

    if (accountType === 'STORE') {
      const assignedStoreId = `store-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
      const storeUser = await User.create({
        name,
        email,
        password,
        phone: phone || '',
        role: 'STORE',
        storeId: assignedStoreId,
        storeName,
        storeAddress,
        approvalStatus: 'PENDING',
      });

      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: 'Đăng ký cửa hàng thành công! Tài khoản đang chờ Admin phê duyệt để hoạt động.',
        user: buildUserPayload(storeUser),
      });
    }

    const assignedRole = accountType === 'SHIPPER' ? 'SHIPPER' : 'CUSTOMER';
    if (assignedRole === 'SHIPPER') {
      const shipperUser = await User.create({
        name,
        email,
        password,
        phone: phone || '',
        role: 'SHIPPER',
        approvalStatus: 'PENDING',
      });

      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: 'Đăng ký tài khoản Shipper thành công! Tài khoản đang chờ Admin phê duyệt để nhận đơn.',
        user: buildUserPayload(shipperUser),
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      phone: phone || '',
      role: 'CUSTOMER',
      approvalStatus: 'APPROVED',
    });

    // Cấp phát cả Access Token & Refresh Token
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Lưu refresh token vào DB
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    res.status(201).json({
      success: true,
      pendingApproval: false,
      message: 'Đăng ký tài khoản thành công!',
      accessToken,
      refreshToken,
      user: buildUserPayload(user),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/login
 * Đăng nhập (Khách hàng, Cửa hàng & Admin)
 * Public - Không cần token
 */
app.post('/api/auth/login', authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    // req.body đã được validate & sanitize bởi Zod (loginSchema)
    const password = req.body.password;
    const email = String(req.body.email || '').trim().toLowerCase();

    const user = await findUserByEmail(email);
    let matchedPassword = false;
    let activatedTempPassword = false;

    if (user) {
      if (await user.matchPassword(password)) {
        matchedPassword = true;
      } else if (
        user.pendingTempPasswordHash &&
        user.pendingTempPasswordExpiresAt &&
        new Date(user.pendingTempPasswordExpiresAt).getTime() > Date.now() &&
        (await bcrypt.compare(password, user.pendingTempPasswordHash))
      ) {
        matchedPassword = true;
        activatedTempPassword = true;
      }
    }

    if (!user || !matchedPassword) {
      return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác!' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Tài khoản đã bị khoá! Vui lòng liên hệ Admin.' });
    }

    if ((user.role === 'STORE' || user.role === 'SHIPPER') && user.approvalStatus !== 'APPROVED') {
      const roleLabel = user.role === 'SHIPPER' ? 'Shipper' : 'cửa hàng';
      return res.status(403).json({
        success: false,
        message: user.approvalStatus === 'REJECTED'
          ? `Yêu cầu đăng ký tài khoản ${roleLabel} của bạn đã bị từ chối. Vui lòng liên hệ Admin!`
          : `Tài khoản ${roleLabel} đang chờ Admin phê duyệt để hoạt động!`,
      });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Kích hoạt mật khẩu tạm (nếu đăng nhập bằng mã khôi phục) + cập nhật refresh token
    if (activatedTempPassword) {
      user.password = user.pendingTempPasswordHash;
      user.pendingTempPasswordHash = null;
      user.pendingTempPasswordExpiresAt = null;
    }
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      message: 'Đăng nhập thành công!',
      accessToken,
      refreshToken,
      user: buildUserPayload(user),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/refresh-token
 * Làm mới Access Token bằng Refresh Token
 * Public - Dùng refreshToken từ body
 */
app.post('/api/auth/refresh-token', authLimiter, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'Refresh token không được cung cấp!' });
    }

    // Xác minh refresh token
    let decoded;
    try {
      decoded = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh'
      );
    } catch {
      return res.status(401).json({ success: false, message: 'Refresh token không hợp lệ hoặc đã hết hạn!' });
    }

    // Tìm user và kiểm tra refresh token có khớp với DB không (token rotation)
    const user = await User.findById(decoded.id);
    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token đã bị thu hồi hoặc không hợp lệ!' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Tài khoản đã bị khoá!' });
    }

    if ((user.role === 'STORE' || user.role === 'SHIPPER') && user.approvalStatus !== 'APPROVED') {
      const roleLabel = user.role === 'SHIPPER' ? 'Shipper' : 'cửa hàng';
      return res.status(403).json({
        success: false,
        message: user.approvalStatus === 'REJECTED'
          ? `Tài khoản ${roleLabel} đã bị từ chối phê duyệt.`
          : `Tài khoản ${roleLabel} đang chờ Admin phê duyệt!`,
      });
    }

    // Cấp phát Access Token mới + Rotate Refresh Token
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    user.refreshToken = newRefreshToken;
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      message: 'Làm mới token thành công!',
      accessToken: newAccessToken,
      refreshToken: newRefreshToken
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/logout
 * Đăng xuất - Xoá refresh token khỏi DB
 * Protected - Cần Access Token
 */
app.post('/api/auth/logout', protect, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { refreshToken: null });
    res.json({ success: true, message: 'Đăng xuất thành công!' });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/auth/me
 * Lấy thông tin profile của người dùng đang đăng nhập
 * Protected - Cần Access Token
 */
app.get('/api/auth/me', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password -refreshToken');
    res.json({ success: true, data: buildUserPayload(user) });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/auth/me
 * Cập nhật thông tin profile cá nhân
 * Protected - Cần Access Token
 */
app.put('/api/auth/me', protect, async (req, res, next) => {
  try {
    const { name, phone, avatar, address, gender, birthday, vehiclePlate } = req.body || {};
    const updateData = {};

    if (typeof name === 'string') {
      const cleanName = name.trim();
      if (cleanName.length < 2 || cleanName.length > 80) {
        return res.status(400).json({ success: false, message: 'Họ và tên phải từ 2 đến 80 ký tự!' });
      }
      updateData.name = cleanName;
    }

    if (phone !== undefined) {
      const rawPhone = String(phone || '').trim();
      if (!rawPhone) {
        updateData.phone = '';
      } else {
        const normalizedPhone = normalizeVNPhone(rawPhone);
        if (!isValidNormalizedVNPhone(normalizedPhone)) {
          return res.status(400).json({
            success: false,
            message: 'Số điện thoại không hợp lệ! Vui lòng nhập số Việt Nam (VD: 0901234567, +84901234567 hoặc 843511797).',
          });
        }
        updateData.phone = normalizedPhone;
      }
    }

    if (typeof avatar === 'string') {
      const cleanAvatar = avatar.trim();
      if (cleanAvatar && !isValidMediaSource(cleanAvatar)) {
        return res.status(400).json({ success: false, message: 'Định dạng ảnh đại diện không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF hoặc HTTPS URL)!' });
      }
      if (Buffer.byteLength(cleanAvatar, 'utf8') > 300 * 1024) {
        return res.status(400).json({ success: false, message: 'Ảnh đại diện quá lớn (tối đa 300KB)!' });
      }
      updateData.avatar = cleanAvatar;
    }

    if (typeof address === 'string') {
      updateData.address = address.trim().slice(0, 250);
    }

    if (typeof vehiclePlate === 'string') {
      updateData.vehiclePlate = vehiclePlate.trim().slice(0, 80);
    }

    if (typeof gender === 'string') {
      updateData.gender = ['', 'male', 'female', 'other'].includes(gender) ? gender : '';
    }

    if (typeof birthday === 'string') {
      const cleanBirthday = birthday.trim().slice(0, 20);
      if (cleanBirthday && !/^\d{4}-\d{2}-\d{2}$/.test(cleanBirthday)) {
        return res.status(400).json({ success: false, message: 'Ngày sinh không hợp lệ (YYYY-MM-DD)!' });
      }
      updateData.birthday = cleanBirthday;
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password -refreshToken');

    if (typeof avatar === 'string') {
      if (updateData.avatar) {
        await saveRoleMediaOnFirebase({
          role: user.role,
          ownerId: user._id,
          category: 'avatar',
          docId: 'avatar',
          dataUrl: updateData.avatar,
        });
      } else {
        await deleteRoleMediaOnFirebase({
          role: user.role,
          ownerId: user._id,
          docId: 'avatar',
        });
      }
    }

    res.json({ success: true, message: 'Cập nhật trang cá nhân thành công!', data: buildUserPayload(user) });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/auth/change-password
 * Đổi mật khẩu
 * Protected - Cần Access Token
 */
app.put('/api/auth/change-password', protect, validate(changePasswordSchema), async (req, res, next) => {
  try {
    // req.body đã được validate bởi Zod (changePasswordSchema)
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không chính xác!' });
    }

    user.password = newPassword;
    user.pendingTempPasswordHash = null;
    user.pendingTempPasswordExpiresAt = null;
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);
    user.refreshToken = newRefreshToken;
    await user.save();

    res.json({
      success: true,
      message: 'Đổi mật khẩu thành công!',
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/forgot-password
 * Tạo mật khẩu mới và gửi tự động từ Gmail của dự án (thinhvatuan05@gmail.com) về Gmail khách hàng
 * Public
 */
app.post('/api/auth/forgot-password', forgotPasswordLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập địa chỉ Email hợp lệ!' });
    }

    const genericSuccessMsg =
      'Nếu email tồn tại và đang hoạt động trong hệ thống, mật khẩu tạm thời đã được gửi tới hộp thư của bạn (có hiệu lực 15 phút).';

    const user = await findUserByEmail(email);
    if (!user || !user.isActive) {
      return res.json({ success: true, message: genericSuccessMsg });
    }

    const tempPassword = `Gstl@${crypto.randomInt(100000, 999999)}`;
    const mailResult = await sendForgotPasswordEmail({
      to: user.email,
      name: user.name,
      newPassword: tempPassword,
    });

    if (!mailResult.success) {
      return res.status(mailResult.notConfigured ? 503 : 502).json({
        success: false,
        message: mailResult.notConfigured
          ? 'Dịch vụ gửi email khôi phục mật khẩu hiện tạm thời chưa sẵn sàng. Vui lòng thử lại sau!'
          : 'Không thể gửi email khôi phục lúc này, vui lòng thử lại sau!',
      });
    }

    // Lưu mật khẩu tạm (TTL 15 phút) — KHÔNG ghi đè mật khẩu cũ cho đến khi chủ tài khoản đăng nhập thành công
    user.pendingTempPasswordHash = await hashIfPlain(tempPassword);
    user.pendingTempPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      message: genericSuccessMsg,
    });
  } catch (error) {
    next(error);
  }
});


// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN AUTH - Tạo tài khoản Admin/Staff (Chỉ Admin mới làm được)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/admin/users
 * Admin tạo tài khoản Staff/Admin mới
 * Protected - ADMIN only
 */
app.post('/api/admin/users', protect, authorize('ADMIN'), validate(adminCreateUserSchema), async (req, res, next) => {
  try {
    // req.body đã được validate bởi Zod (adminCreateUserSchema)
    const { name, password, phone, role, storeId, storeName, storeAddress } = req.body;
    const email = String(req.body.email || '').trim().toLowerCase();

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Email này đã được sử dụng!' });
    }

    const userData = {
      name,
      email,
      password,
      phone: phone || '',
      role,
      approvalStatus: 'APPROVED',
    };
    if (role === 'STORE') {
      const cleanStoreId = String(storeId || '').trim();
      if (cleanStoreId) {
        const conflictStore = await Store.findOne({ storeId: cleanStoreId });
        if (conflictStore) {
          return res.status(409).json({
            success: false,
            message: `Mã cửa hàng (${cleanStoreId}) đã thuộc về một tài khoản cửa hàng khác!`,
          });
        }
      }
      userData.storeId = cleanStoreId || `store-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
      userData.storeName = storeName || '';
      userData.storeAddress = storeAddress || '';
    }

    const user = await User.create(userData);
    if (role === 'STORE') invalidatePublicStoresCache();

    res.status(201).json({
      success: true,
      message: `Tạo tài khoản ${role} thành công!`,
      data: buildUserPayload(user),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/admin/users
 * Lấy danh sách tất cả users
 * Protected - ADMIN only
 */
app.get('/api/admin/users', protect, authorize('ADMIN'), async (req, res, next) => {
  try {
    const { role, approvalStatus, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (approvalStatus) filter.approvalStatus = approvalStatus;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const allMatched = await User.find(filter)
      .select('-password -refreshToken')
      .sort({ createdAt: -1 });
    const total = allMatched.length;
    const start = (pageNum - 1) * limitNum;
    const users = allMatched.slice(start, start + limitNum);

    res.json({
      success: true,
      count: users.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      data: users
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/admin/users/:id/approve
 * Admin phê duyệt tài khoản cửa hàng đăng ký mới
 * Protected - ADMIN only
 */
app.patch('/api/admin/users/:id/approve', protect, authorize('ADMIN'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản!' });

    user.approvalStatus = 'APPROVED';
    user.isActive = true;
    await user.save({ validateBeforeSave: false });
    if (user.role === 'STORE') invalidatePublicStoresCache();

    const approvedLabel =
      user.role === 'SHIPPER'
        ? `tài khoản Shipper ${user.name}`
        : `cửa hàng ${user.storeName || user.name}`;

    res.json({
      success: true,
      message: `Đã phê duyệt ${approvedLabel}!`,
      data: buildUserPayload(user),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/admin/users/:id/reject
 * Admin từ chối tài khoản cửa hàng / shipper đăng ký mới
 * Protected - ADMIN only
 */
app.patch('/api/admin/users/:id/reject', protect, authorize('ADMIN'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản!' });

    user.approvalStatus = 'REJECTED';
    await user.save({ validateBeforeSave: false });
    if (user.role === 'STORE') invalidatePublicStoresCache();

    const rejectedLabel =
      user.role === 'SHIPPER'
        ? `tài khoản Shipper ${user.name}`
        : `cửa hàng ${user.storeName || user.name}`;

    res.json({
      success: true,
      message: `Đã từ chối ${rejectedLabel}.`,
      data: buildUserPayload(user),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/admin/users/:id/toggle-active
 * Khoá / Mở khoá tài khoản người dùng
 * Protected - ADMIN only
 */
app.put('/api/admin/users/:id/toggle-active', protect, authorize('ADMIN'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng!' });

    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });
    if (user.role === 'STORE') invalidatePublicStoresCache();

    res.json({
      success: true,
      message: `Tài khoản đã được ${user.isActive ? 'mở khoá' : 'khoá'} thành công!`,
      data: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
    });
  } catch (error) {
    next(error);
  }
});


// ═══════════════════════════════════════════════════════════════════════════════
// BOOKING APIS
// ═══════════════════════════════════════════════════════════════════════════════

const calculateHaversineKm = (lat1, lng1, lat2, lng2) => {
  if ([lat1, lng1, lat2, lng2].some((v) => typeof v !== 'number' || Number.isNaN(v))) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Tính phí giao nhận theo khoảng cách từ vị trí hiện tại tới cửa hàng:
 * - 1 đến 2 km đầu: 15.000₫
 * - Mỗi 1 km tiếp theo (> 2 km): +5.000₫/km
 */
const calculateDistanceShippingFee = (distanceKm) => {
  if (typeof distanceKm !== 'number' || Number.isNaN(distanceKm) || distanceKm < 0) {
    return 0;
  }
  const extraKm = distanceKm > 2 ? Math.ceil(distanceKm - 2) : 0;
  return 15000 + extraKm * 5000;
};

/**
 * POST /api/bookings
 * Tạo đơn đặt dịch vụ mới
 * Public - Không cần đăng nhập (hoặc tự động liên kết nếu có token)
 */
app.post('/api/bookings', publicWriteLimiter, validate(bookingSchema), async (req, res, next) => {
  try {
    // req.body đã được validate & sanitize bởi Zod (bookingSchema)
    const { serviceType } = req.body;

    const authUser = await resolveOptionalUserFromReq(req);
    const userId = authUser ? authUser._id : null;

    let randomOrderCode = 'TL-' + crypto.randomInt(100000, 1000000);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const conflict = await Booking.findOne({ orderCode: randomOrderCode });
      if (!conflict) break;
      randomOrderCode = 'TL-' + crypto.randomInt(100000, 1000000);
    }

    // Tính khoảng cách & phí ship phía server (1-2km đầu: 15.000₫, mỗi 1km tiếp theo: +5.000₫)
    const customerLat =
      typeof req.body.customerLat === 'number' && !Number.isNaN(req.body.customerLat)
        ? Number(req.body.customerLat.toFixed(6))
        : null;
    const customerLng =
      typeof req.body.customerLng === 'number' && !Number.isNaN(req.body.customerLng)
        ? Number(req.body.customerLng.toFixed(6))
        : null;

    let storeDoc = null;
    if (req.body.storeId) {
      storeDoc = await Store.findOne({ storeId: req.body.storeId });
      if (!storeDoc) {
        return res.status(400).json({
          success: false,
          message: 'Chi nhánh bạn chọn không tồn tại trên hệ thống!',
        });
      }
    }
    if (!storeDoc && req.body.storeName) {
      storeDoc = await Store.findOne({ storeName: req.body.storeName });
    }

    if (
      storeDoc &&
      (storeDoc.isOpen === false ||
        storeDoc.isActive === false ||
        storeDoc.approvalStatus !== 'APPROVED')
    ) {
      return res.status(400).json({
        success: false,
        message: 'Chi nhánh này hiện đang tạm nghỉ nhận đơn trực tuyến, vui lòng chọn chi nhánh khác!',
      });
    }

    let computedDistanceKm = null;
    if (
      customerLat !== null &&
      customerLng !== null &&
      storeDoc &&
      typeof storeDoc.storeLat === 'number' &&
      typeof storeDoc.storeLng === 'number'
    ) {
      computedDistanceKm = calculateHaversineKm(
        customerLat,
        customerLng,
        storeDoc.storeLat,
        storeDoc.storeLng
      );
    }

    const distanceKm =
      computedDistanceKm !== null ? Number(computedDistanceKm.toFixed(2)) : null;
    const shippingFee =
      distanceKm !== null ? calculateDistanceShippingFee(distanceKm) : 15000;
    const storeExpressRate =
      typeof storeDoc?.expressFee === 'number' ? storeDoc.expressFee : 30000;
    const expressSurcharge =
      req.body.deliverySpeed === 'express' ? storeExpressRate : 0;
    const totalAmount = shippingFee + expressSurcharge;
    const normalizedEmail = String(req.body.email || '').trim().toLowerCase();
    const paymentConfirmToken = crypto.randomBytes(24).toString('hex');

    const newBooking = await Booking.create({
      ...req.body,
      email: normalizedEmail,
      storeId: storeDoc?.storeId || req.body.storeId || '',
      storeName: storeDoc?.storeName || req.body.storeName || '',
      storeAddress: storeDoc?.storeAddress || '',
      storeLat: typeof storeDoc?.storeLat === 'number' && !Number.isNaN(storeDoc.storeLat) ? storeDoc.storeLat : null,
      storeLng: typeof storeDoc?.storeLng === 'number' && !Number.isNaN(storeDoc.storeLng) ? storeDoc.storeLng : null,
      storePhone: storeDoc?.phone || '',
      customerLat,
      customerLng,
      distanceKm,
      shippingFee,
      expressFee: expressSurcharge,
      totalAmount,
      paymentMethod: 'VIETQR',
      paymentStatus: 'UNPAID',
      paymentConfirmedAt: null,
      paymentAmountPaid: 0,
      paymentTransactionId: '',
      paymentGateway: '',
      paymentNote: '',
      paymentConfirmToken,
      orderCode: randomOrderCode,
      serviceType: serviceType || 'Giặt Ủi Gia Đình',
      userId // sẽ là null nếu khách chưa đăng nhập
    });

    console.log(`✅ New Booking Saved: OrderCode [${newBooking.orderCode}] UserID [${userId || 'guest'}]`);

    res.status(201).json({
      success: true,
      message: 'Đặt lịch thành công! Mã đơn hàng của bạn là: ' + newBooking.orderCode,
      orderCode: newBooking.orderCode,
      paymentConfirmToken,
      data: stripBookingSecrets(newBooking)
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/bookings/my-orders
 * Khách hàng xem đơn hàng riêng của chính tài khoản mình
 * Protected - CUSTOMER only
 */
app.get('/api/bookings/my-orders', protect, authorize('CUSTOMER'), async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

    let matched = await fetchCustomerOwnedBookings(req.user);
    if (status) {
      matched = matched.filter((b) => b.status === status);
    }

    const total = matched.length;
    const start = (pageNum - 1) * limitNum;
    const bookings = matched.slice(start, start + limitNum).map(stripBookingSecrets);

    res.json({
      success: true,
      count: bookings.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      data: bookings
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/bookings/:orderCode/track
 * Theo dõi trạng thái đơn giặt theo mã đơn
 * Public - Có thể xem bằng mã đơn (không cần đăng nhập)
 */
app.get('/api/bookings/:orderCode/track', trackLimiter, async (req, res, next) => {
  try {
    const rawCode = (req.params.orderCode || '').trim();
    const booking = await findBookingByOrderCode(rawCode);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng với mã này!' });
    }

    const viewer = await resolveOptionalUserFromReq(req);
    const canSeeFullPhone = Boolean(
      viewer &&
        (['ADMIN', 'STAFF'].includes(viewer.role) ||
          (viewer.role === 'SHIPPER' && booking.shipperId === viewer._id) ||
          isBookingOwnedByCustomer(booking, viewer))
    );

    // Trả về thông tin trạng thái và dịch vụ cần thiết (bảo mật không lộ email/sđt đầy đủ khi tra cứu công khai)
    const {
      _id, orderCode, serviceType, status, pickupDate, pickupTime,
      createdAt, firstName, lastName, deliverySpeed, detergent, softener, estimatedWeight,
      address, suburb, state, notes, storeName,
      distanceKm, shippingFee, expressFee, totalAmount,
      paymentMethod, paymentStatus, paymentConfirmedAt, paymentAmountPaid,
      pickupPhoto, pickupPhotoAt, storeArrivalPhoto, storeArrivalPhotoAt,
      shipperName, shipperPhone, shipperMessage
    } = booking;

    // Ẩn bớt số nhà/địa chỉ cụ thể để bảo mật riêng tư khi tra cứu public
    const safeAddress = suburb ? `${suburb}, ${state || ''}`.trim() : (address ? '*** (Đã xác nhận địa chỉ)' : '—');

    res.json({
      success: true,
      data: {
        _id,
        orderCode,
        serviceType,
        status,
        pickupDate,
        pickupTime,
        createdAt,
        customerName: `${firstName || ''} ${lastName || ''}`.trim() || 'Khách hàng',
        deliverySpeed,
        detergent,
        softener,
        estimatedWeight: estimatedWeight || '',
        area: safeAddress,
        storeName: storeName || '',
        distanceKm: typeof distanceKm === 'number' ? distanceKm : null,
        shippingFee: Number(shippingFee || 0),
        expressFee: Number(expressFee || 0),
        totalAmount: Number(totalAmount || shippingFee || 0),
        paymentMethod: paymentMethod || 'VIETQR',
        paymentStatus: paymentStatus || 'UNPAID',
        paymentConfirmedAt: paymentConfirmedAt || null,
        paymentAmountPaid: Number(paymentAmountPaid || 0),
        notes: notes || '',
        pickupPhoto: pickupPhoto || '',
        pickupPhotoAt: pickupPhotoAt || null,
        storeArrivalPhoto: storeArrivalPhoto || '',
        storeArrivalPhotoAt: storeArrivalPhotoAt || null,
        shipperName: shipperName || '',
        shipperPhone: canSeeFullPhone ? (shipperPhone || '') : maskPhone(shipperPhone || ''),
        shipperMessage: shipperMessage || '',
      }
    });
  } catch (error) {
    next(error);
  }
});

const buildPaymentStatusPayload = (booking) => {
  const totalAmount = Number(booking.totalAmount || booking.shippingFee || 0);
  const paymentAmountPaid = Number(booking.paymentAmountPaid || 0);
  return {
    orderCode: booking.orderCode,
    paymentMethod: booking.paymentMethod || 'VIETQR',
    paymentStatus: booking.paymentStatus || 'UNPAID',
    totalAmount,
    shippingFee: Number(booking.shippingFee || 0),
    expressFee: Number(booking.expressFee || 0),
    paymentAmountPaid,
    remainingAmount: Math.max(0, totalAmount - paymentAmountPaid),
    paymentConfirmedAt: booking.paymentConfirmedAt || null,
    paymentGateway: booking.paymentGateway || '',
    paymentNote: booking.paymentNote || '',
  };
};

const extractOrderCodeFromTransferContent = (text = '') => {
  const raw = String(text || '');
  const strictMatch = raw.match(/(?:^|[^A-Z0-9])TL[-\s]?(\d{6})(?=$|[^0-9])/i);
  if (strictMatch) return `TL-${strictMatch[1]}`;
  // Fallback: trường hợp ngân hàng ghép mã tham chiếu dính liền trước TL (VD: "...2026TL527553- Ma GD...")
  const looseMatch = raw.match(/TL[-\s]?(\d{6})(?=$|[^0-9])/i);
  if (looseMatch) return `TL-${looseMatch[1]}`;
  return null;
};

const safeSecretEquals = (provided, expected) => {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided), 'utf8');
  const b = Buffer.from(String(expected), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

/**
 * GET /api/bookings/:orderCode/payment-status
 * Frontend polling kiểm tra đơn đã nhận tiền chuyển khoản QR chưa
 * Public
 */
app.get('/api/bookings/:orderCode/payment-status', paymentStatusLimiter, async (req, res, next) => {
  try {
    const rawCode = (req.params.orderCode || '').trim();
    const booking = await findBookingByOrderCode(rawCode);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng!' });
    }
    res.json({ success: true, data: buildPaymentStatusPayload(booking) });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/bookings/:orderCode/customer-confirm-transfer
 * Khách bấm "Đã chuyển khoản" -> xác nhận thanh toán thành công ngay (không cần Admin duyệt)
 * Public
 */
app.post('/api/bookings/:orderCode/customer-confirm-transfer', paymentActionLimiter, async (req, res, next) => {
  try {
    const rawCode = (req.params.orderCode || '').trim();
    const booking = await findBookingByOrderCode(rawCode);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng!' });
    }

    const providedToken = String(req.body?.confirmToken || '').trim();
    const hasValidConfirmToken =
      Boolean(booking.paymentConfirmToken) &&
      safeSecretEquals(providedToken, booking.paymentConfirmToken);
    const caller = await resolveOptionalUserFromReq(req);
    const isAuthorizedOwnerOrStaff = Boolean(
      caller &&
        (['ADMIN', 'STAFF'].includes(caller.role) || isBookingOwnedByCustomer(booking, caller))
    );

    if (!hasValidConfirmToken && !isAuthorizedOwnerOrStaff) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền xác nhận thanh toán cho đơn hàng này!',
      });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ success: false, message: 'Đơn hàng đã bị hủy, không thể xác nhận chuyển khoản!' });
    }
    if (booking.paymentStatus === 'PAID') {
      return res.json({
        success: true,
        verified: true,
        message: 'Đã nhận đủ tiền chuyển khoản!',
        data: buildPaymentStatusPayload(booking),
      });
    }
    // Không tự đổi sang PAID từ nút bấm client — giữ chờ SePay Webhook hoặc Admin đối soát
    if (booking.paymentStatus === 'UNPAID') {
      booking.paymentStatus = 'CUSTOMER_CONFIRMED';
      booking.paymentNote = 'Khách hàng báo đã chuyển khoản · Đang chờ SePay xác nhận';
      await booking.save();
    }
    res.json({
      success: true,
      verified: false,
      message: 'Chưa nhận được biến động số dư từ SePay. Vui lòng đợi 3–5 giây rồi kiểm tra lại!',
      data: buildPaymentStatusPayload(booking),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/bookings/:id/confirm-payment
 * Admin / Staff xác nhận đã nhận tiền chuyển khoản cho đơn hàng
 * Protected - ADMIN, STAFF
 */
app.post('/api/bookings/:id/confirm-payment', protect, authorize('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng!' });
    }
    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ success: false, message: 'Đơn hàng đã bị hủy, không thể xác nhận thanh toán!' });
    }
    const expectedAmount = Number(booking.totalAmount || booking.shippingFee || 0);
    booking.paymentStatus = 'PAID';
    booking.paymentGateway = 'ADMIN';
    booking.paymentAmountPaid = Number(req.body?.amount) || expectedAmount;
    booking.paymentTransactionId = booking.paymentTransactionId || `ADMIN-${booking.orderCode}`;
    booking.paymentConfirmedAt = booking.paymentConfirmedAt || new Date().toISOString();
    booking.paymentNote = `Xác nhận thủ công bởi ${req.user?.name || req.user?.email || 'Admin'}`;
    await booking.save();

    res.json({
      success: true,
      message: `Đã xác nhận nhận tiền cho đơn ${booking.orderCode}!`,
      data: booking,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/payments/webhook
 * Webhook nhận thông báo biến động số dư tự động từ SePay / Casso
 * Yêu cầu header bí mật khớp PAYMENT_WEBHOOK_SECRET trong .env
 */
app.post('/api/payments/webhook', async (req, res, next) => {
  try {
    const expectedSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!expectedSecret) {
      return res.status(503).json({
        success: false,
        message: 'Server chưa cấu hình PAYMENT_WEBHOOK_SECRET trong .env để xác thực webhook.',
      });
    }

    const authHeader = String(req.headers.authorization || '').trim();
    // Chấp nhận cả trường hợp lỡ dán thừa "Apikey " trong ô API Key trên SePay (gửi thành "Apikey Apikey <secret>")
    const bearerOrApikey = authHeader.replace(/^(?:(?:Apikey|Api-Key|Bearer)\s+)+/i, '').trim();
    const candidateSecret =
      bearerOrApikey ||
      String(req.headers['x-api-key'] || '').trim() ||
      String(req.headers['x-webhook-secret'] || '').trim() ||
      String(req.headers['secure-token'] || '').trim();

    if (!safeSecretEquals(candidateSecret, expectedSecret)) {
      console.warn(`⚠️ [Webhook] Rejected 401: invalid secret (authHeaderPresent=${Boolean(authHeader)}, len=${candidateSecret.length})`);
      return res.status(401).json({ success: false, message: 'Webhook secret không hợp lệ!' });
    }

    // Chuẩn hóa payload từ Casso (mảng data), SePay (1 object transferType='in') hoặc JSON trực tiếp
    const body = req.body || {};
    let txList = [];
    if (Array.isArray(body.data)) {
      txList = body.data.map((tx) => ({
        content: tx.description || tx.content || '',
        amount: Number(tx.amount || tx.transferAmount || 0),
        txId: String(tx.tid || tx.id || tx.referenceCode || ''),
        gateway: 'CASSO',
      }));
    } else {
      if (body.transferType && String(body.transferType).toLowerCase() !== 'in') {
        return res.json({ success: true, ignored: true, message: 'Bỏ qua giao dịch tiền ra.' });
      }
      txList = [{
        content: [body.orderCode, body.code, body.content, body.description].filter(Boolean).join(' '),
        amount: Number(body.transferAmount || body.amount || 0),
        txId: String(body.referenceCode || body.id || body.transactionId || ''),
        gateway: String(body.gateway || (body.transferType ? 'SEPAY' : 'WEBHOOK')).toUpperCase(),
      }];
    }

    const matched = [];
    for (const tx of txList) {
      if (tx.amount <= 0) continue;
      const orderCode = extractOrderCodeFromTransferContent(tx.content);
      if (!orderCode) {
        console.log(`ℹ️ [Webhook:${tx.gateway}] No TL-xxxxxx code found in content="${String(tx.content).slice(0, 120)}" amount=${tx.amount}`);
        continue;
      }

      const booking = await findBookingByOrderCode(orderCode);
      if (!booking || booking.status === 'CANCELLED') {
        console.log(`ℹ️ [Webhook:${tx.gateway}] Booking not found or cancelled for orderCode=${orderCode}`);
        continue;
      }

      const seenTxIds = Array.isArray(booking.paymentTxIds) ? booking.paymentTxIds : [];
      if (tx.txId && seenTxIds.includes(tx.txId)) {
        matched.push({
          orderCode: booking.orderCode,
          status: booking.paymentStatus || 'PAID',
          duplicate: true,
          amount: Number(booking.paymentAmountPaid || 0),
        });
        continue;
      }

      const expectedAmount = Number(booking.totalAmount || booking.shippingFee || 0);
      const cumulativePaid = Number(booking.paymentAmountPaid || 0) + tx.amount;
      booking.paymentAmountPaid = cumulativePaid;
      if (tx.txId) {
        booking.paymentTxIds = [...seenTxIds, tx.txId].slice(-20);
      }

      if (expectedAmount > 0 && cumulativePaid < expectedAmount) {
        const shortfall = expectedAmount - cumulativePaid;
        booking.paymentStatus = 'UNDERPAID';
        booking.paymentGateway = tx.gateway;
        booking.paymentNote = `Đã nhận ${cumulativePaid.toLocaleString('vi-VN')}₫ / ${expectedAmount.toLocaleString('vi-VN')}₫ (còn thiếu ${shortfall.toLocaleString('vi-VN')}₫)`;
        await booking.save();
        console.log(`⚠️ [Webhook:${tx.gateway}] UNDERPAID for [${booking.orderCode}] paid=${cumulativePaid}/${expectedAmount}`);
        matched.push({
          orderCode: booking.orderCode,
          status: 'UNDERPAID',
          amount: tx.amount,
          totalPaid: cumulativePaid,
          expectedAmount,
          remainingAmount: shortfall,
        });
        continue;
      }

      booking.paymentStatus = 'PAID';
      booking.paymentTransactionId = tx.txId || booking.paymentTransactionId || `TX-${Date.now()}`;
      booking.paymentGateway = tx.gateway;
      booking.paymentConfirmedAt = booking.paymentConfirmedAt || new Date().toISOString();
      booking.paymentNote = `Đã nhận đủ ${cumulativePaid.toLocaleString('vi-VN')}₫ tự động qua ${tx.gateway}`;
      await booking.save();

      console.log(`💰 [Webhook:${tx.gateway}] Payment PAID for [${booking.orderCode}] totalPaid=${cumulativePaid}`);
      matched.push({ orderCode: booking.orderCode, status: 'PAID', amount: tx.amount, totalPaid: cumulativePaid });
    }

    res.status(200).json({ success: true, matched });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/bookings
 * Admin/Staff xem tất cả đơn hàng (có filter, phân trang)
 * Protected - ADMIN, STAFF only
 */
app.get('/api/bookings', protect, authorize('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, storeId, startDate, endDate } = req.query;
    const filter = buildStoreFilter(req.user, storeId);

    if (status) filter.status = status;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate + 'T23:59:59');
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const allMatched = await Booking.find(filter).sort({ createdAt: -1 });
    const total = allMatched.length;
    const start = (pageNum - 1) * limitNum;
    const bookings = allMatched.slice(start, start + limitNum).map(stripBookingSecrets);

    res.json({
      success: true,
      count: bookings.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      data: bookings
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/bookings/:id/status
 * Cập nhật trạng thái đơn hàng
 * Protected - ADMIN, STAFF, SHIPPER
 */
app.put('/api/bookings/:id/status', protect, authorize('ADMIN', 'STAFF', 'SHIPPER'), async (req, res, next) => {
  try {
    const { status } = req.body;
    const validStatuses = ['PENDING', 'CONFIRMED', 'PICKED_UP', 'WASHING', 'DELIVERING', 'COMPLETED', 'CANCELLED'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ!' });
    }

    if (req.user.role === 'SHIPPER' && (!req.user.phone || !String(req.user.phone).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cập nhật Số điện thoại liên hệ trong mục "Hồ sơ Shipper" trước khi nhận đơn!',
      });
    }

    const existing = await Booking.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng!' });
    if (existing.status === 'CANCELLED') {
      return res.status(400).json({ success: false, message: 'Đơn hàng đã bị hủy, không thể chuyển tiếp trạng thái!' });
    }
    if (req.user.role === 'SHIPPER') {
      if (status === 'CANCELLED') {
        return res.status(403).json({ success: false, message: 'Chỉ Admin hoặc nhân viên hệ thống mới có quyền hủy đơn!' });
      }
      if (existing.status === 'COMPLETED') {
        return res.status(400).json({ success: false, message: 'Đơn hàng đã hoàn thành, không thể thay đổi trạng thái!' });
      }
    }
    if (!isOwnedByStore(existing, req.user)) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền cập nhật đơn hàng của chi nhánh khác!' });
    }
    if (!isOwnedOrClaimableByShipper(existing, req.user)) {
      return res.status(403).json({
        success: false,
        message: `Đơn hàng này đang do ${formatShipperLabel(existing.shipperName)} phụ trách!`,
      });
    }

    if (req.user.role === 'SHIPPER' && !existing.shipperId && status !== 'CANCELLED') {
      existing.shipperId = req.user._id;
      existing.shipperName = formatShipperLabel(req.user.name);
      existing.shipperPhone = req.user.phone || '';
      existing.shipperAssignedAt = new Date().toISOString();
    }

    existing.status = status;
    existing.shipperMessage = buildStatusShipperMessage(status, existing, req.user);
    await existing.save();

    const safeBooking =
      req.user.role === 'SHIPPER' ? sanitizeBookingForShipper(existing) : stripBookingSecrets(existing);
    res.json({ success: true, message: 'Cập nhật trạng thái thành công!', data: safeBooking });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/bookings/:id/photos
 * Cập nhật hình ảnh xác nhận giao nhận của đơn hàng (ship đến lấy hàng / đưa hàng đến tiệm)
 * Protected - ADMIN, STAFF, SHIPPER
 */
app.put('/api/bookings/:id/photos', protect, authorize('ADMIN', 'STAFF', 'SHIPPER'), async (req, res, next) => {
  try {
    const { pickupPhoto, storeArrivalPhoto } = req.body || {};
    if (req.user.role === 'SHIPPER' && (!req.user.phone || !String(req.user.phone).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cập nhật Số điện thoại liên hệ trong mục "Hồ sơ Shipper" trước khi nhận đơn!',
      });
    }

    const existing = await Booking.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng!' });
    if (existing.status === 'CANCELLED') {
      return res.status(400).json({ success: false, message: 'Đơn hàng đã bị hủy, không thể cập nhật ảnh!' });
    }
    if (req.user.role === 'SHIPPER' && existing.status === 'COMPLETED') {
      return res.status(400).json({ success: false, message: 'Đơn hàng đã hoàn thành, không thể chỉnh sửa ảnh!' });
    }
    if (!isOwnedByStore(existing, req.user)) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền cập nhật ảnh đơn hàng của chi nhánh khác!' });
    }
    if (req.user.role === 'SHIPPER') {
      if (!existing.shipperId) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng nhấn "Nhận đơn này" trước khi tải ảnh xác nhận!',
        });
      }
      if (existing.shipperId !== req.user._id) {
        return res.status(403).json({
          success: false,
          message: `Đơn hàng này đang do ${formatShipperLabel(existing.shipperName)} phụ trách!`,
        });
      }
    }

    const sLabel = formatShipperLabel(req.user.name);

    if (typeof pickupPhoto === 'string') {
      const clean = pickupPhoto.trim();
      if (clean && !isValidMediaSource(clean)) {
        return res.status(400).json({ success: false, message: 'Định dạng ảnh lấy hàng không hợp lệ!' });
      }
      if (Buffer.byteLength(clean, 'utf8') > 450 * 1024) {
        return res.status(400).json({ success: false, message: 'Ảnh lấy hàng quá lớn, vui lòng chọn ảnh nhỏ hơn!' });
      }
      existing.pickupPhoto = clean;
      existing.pickupPhotoAt = clean ? new Date().toISOString() : null;
      if (clean && req.user.role === 'SHIPPER') {
        existing.shipperId = existing.shipperId || req.user._id;
        existing.shipperName = existing.shipperName || sLabel;
        existing.shipperPhone = existing.shipperPhone || req.user.phone || '';
        existing.shipperAssignedAt = existing.shipperAssignedAt || new Date().toISOString();
        existing.shipperMessage = `${sLabel} đã đến lấy hàng và đính kèm ảnh xác nhận.`;
      }
    }

    if (typeof storeArrivalPhoto === 'string') {
      const clean = storeArrivalPhoto.trim();
      if (clean && !isValidMediaSource(clean)) {
        return res.status(400).json({ success: false, message: 'Định dạng ảnh đưa hàng đến tiệm không hợp lệ!' });
      }
      if (Buffer.byteLength(clean, 'utf8') > 450 * 1024) {
        return res.status(400).json({ success: false, message: 'Ảnh đưa hàng đến tiệm quá lớn, vui lòng chọn ảnh nhỏ hơn!' });
      }
      existing.storeArrivalPhoto = clean;
      existing.storeArrivalPhotoAt = clean ? new Date().toISOString() : null;
      if (clean && req.user.role === 'SHIPPER') {
        existing.shipperId = existing.shipperId || req.user._id;
        existing.shipperName = existing.shipperName || sLabel;
        existing.shipperPhone = existing.shipperPhone || req.user.phone || '';
        existing.shipperAssignedAt = existing.shipperAssignedAt || new Date().toISOString();
        existing.shipperMessage = `${sLabel} đã đưa đơn hàng đến ${existing.storeName || 'tiệm'} và đính kèm ảnh xác nhận.`;
      }
    }

    await existing.save();

    if (typeof pickupPhoto === 'string') {
      const docId = `booking_${existing._id}_pickup`;
      if (existing.pickupPhoto) {
        await saveRoleMediaOnFirebase({
          role: req.user.role,
          ownerId: req.user._id,
          category: 'pickupPhoto',
          docId,
          dataUrl: existing.pickupPhoto,
          extra: { bookingId: existing._id, orderCode: existing.orderCode, storeName: existing.storeName || '' },
        });
      } else {
        await deleteRoleMediaOnFirebase({
          role: req.user.role,
          ownerId: req.user._id,
          docId,
        });
      }
    }

    if (typeof storeArrivalPhoto === 'string') {
      const docId = `booking_${existing._id}_store_arrival`;
      if (existing.storeArrivalPhoto) {
        await saveRoleMediaOnFirebase({
          role: req.user.role,
          ownerId: req.user._id,
          category: 'storeArrivalPhoto',
          docId,
          dataUrl: existing.storeArrivalPhoto,
          extra: { bookingId: existing._id, orderCode: existing.orderCode, storeName: existing.storeName || '' },
        });
      } else {
        await deleteRoleMediaOnFirebase({
          role: req.user.role,
          ownerId: req.user._id,
          docId,
        });
      }
    }

    const safeBooking =
      req.user.role === 'SHIPPER' ? sanitizeBookingForShipper(existing) : stripBookingSecrets(existing);
    res.json({ success: true, message: 'Đã cập nhật hình ảnh đơn hàng lên Firebase!', data: safeBooking });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/shipper/bookings
 * Shipper xem đơn hàng của khách hàng từ TẤT CẢ các cửa hàng
 * Protected - SHIPPER, ADMIN
 */
app.get('/api/shipper/bookings', protect, authorize('SHIPPER', 'ADMIN'), async (req, res, next) => {
  try {
    const { storeId, status, mine } = req.query;
    const filter = {};
    if (storeId) filter.storeId = storeId;
    if (status) filter.status = status;
    if (mine === 'true') filter.shipperId = req.user._id;

    let rawBookings;
    if (req.user.role === 'SHIPPER' && mine !== 'true' && !filter.shipperId) {
      const [mineList, unassignedList] = await Promise.all([
        Booking.find({ ...filter, shipperId: req.user._id }),
        Booking.find({ ...filter, shipperId: '' }),
      ]);
      const seen = new Set();
      rawBookings = [];
      for (const b of [...mineList, ...unassignedList]) {
        if (!b || seen.has(b._id)) continue;
        seen.add(b._id);
        rawBookings.push(b);
      }
      rawBookings.sort((a, b) => {
        const av = a.createdAt || '';
        const bv = b.createdAt || '';
        return av < bv ? 1 : av > bv ? -1 : 0;
      });
      rawBookings = rawBookings.slice(0, 200);
    } else {
      rawBookings = await Booking.find(filter).sort({ createdAt: -1 }).limit(200);
    }

    const storeList = await getCachedApprovedStores().catch(() => []);

    // Mỗi Shipper chỉ thấy: (1) đơn của riêng mình, và (2) đơn mới chưa có shipper nào nhận
    const bookings =
      req.user.role === 'SHIPPER'
        ? rawBookings
            .filter(
              (b) =>
                b.shipperId === req.user._id ||
                (!b.shipperId && b.status !== 'COMPLETED' && b.status !== 'CANCELLED')
            )
            .map((b) => sanitizeBookingForShipper(enrichBookingWithStoreLocation(b, storeList)))
        : rawBookings.map((b) => stripBookingSecrets(enrichBookingWithStoreLocation(b, storeList)));

    res.json({ success: true, count: bookings.length, data: bookings.slice(0, 150) });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/shipper/bookings/:id/claim
 * Shipper nhận đơn -> gán shipper & gửi thông báo trạng thái cho khách hàng
 * Protected - SHIPPER
 */
app.post('/api/shipper/bookings/:id/claim', protect, authorize('SHIPPER'), async (req, res, next) => {
  try {
    if (req.user.role === 'SHIPPER' && (!req.user.phone || !String(req.user.phone).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cập nhật Số điện thoại liên hệ trong mục "Hồ sơ Shipper" trước khi nhận đơn!',
      });
    }

    const existing = await Booking.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng!' });
    }
    if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') {
      return res.status(400).json({ success: false, message: 'Đơn hàng này đã đóng, không thể nhận!' });
    }
    if (existing.shipperId && existing.shipperId !== req.user._id) {
      return res.status(409).json({
        success: false,
        message: `Đơn hàng đã được nhận bởi shipper ${existing.shipperName || 'khác'}.`,
      });
    }

    const sLabel = formatShipperLabel(req.user.name);
    existing.shipperId = req.user._id;
    existing.shipperName = sLabel;
    existing.shipperPhone = req.user.phone || '';
    existing.shipperAssignedAt = new Date().toISOString();
    existing.shipperMessage = `${sLabel}${
      existing.shipperPhone ? ` (${existing.shipperPhone})` : ''
    } đã nhận đơn hàng của bạn và đang trên đường đến lấy đồ!`;

    if (existing.status === 'PENDING') {
      existing.status = 'CONFIRMED';
    }

    await existing.save();

    const storeList = await getCachedApprovedStores().catch(() => []);
    res.json({
      success: true,
      message: `Bạn đã nhận đơn ${existing.orderCode}! Đã gửi thông báo cho khách hàng.`,
      data: sanitizeBookingForShipper(enrichBookingWithStoreLocation(existing, storeList)),
    });
  } catch (error) {
    next(error);
  }
});


// ═══════════════════════════════════════════════════════════════════════════════
// CONTACT APIS
// ═══════════════════════════════════════════════════════════════════════════════

app.post('/api/contact', protect, publicWriteLimiter, validate(contactSchema), async (req, res, next) => {
  try {
    // req.body đã được validate & sanitize bởi Zod (contactSchema)
    const identity = buildIdentityFromUser(req.user);
    if (!identity) {
      return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập tài khoản để gửi liên hệ!' });
    }

    const senderEmail = String(req.body.email || req.user.email || '').trim().toLowerCase();
    const senderName = String(req.body.name || req.user.name || 'Khách hàng').trim();

    const newContact = await Contact.create({
      ...req.body,
      name: senderName,
      email: senderEmail,
      userId: req.user._id,
      sessionId: '',
      replies: [],
      lastReplyAt: null,
    });

    // Nếu là tin nhắn gửi từ trang Liên Hệ (không gắn riêng storeId) -> đẩy thẳng cho Admin (Chat Realtime + Gmail Admin)
    if (!req.body.storeId) {
      try {
        const cleanEmailKey = senderEmail.replace(/[^a-z0-9._-]/g, '_');
        const threadId = !identity.isAdmin
          ? identity.threadId
          : `contact_${cleanEmailKey || newContact._id}`;
        const docRef = getDB().collection('support_chats').doc(threadId);
        const snap = await docRef.get();
        const existing = snap.exists ? snap.data() : {};
        const nowIso = new Date().toISOString();
        const formattedText = req.body.subject
          ? `[${req.body.subject}] ${req.body.message}`
          : req.body.message;
        const msgObj = {
          id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          senderRole: 'CUSTOMER',
          senderName,
          text: formattedText,
          createdAt: nowIso,
        };
        const nextMessages = [...(Array.isArray(existing.messages) ? existing.messages : []), msgObj].slice(-120);
        await docRef.set(
          {
            customerId: req.user._id || existing.customerId || null,
            customerName: senderName || existing.customerName || 'Khách hàng',
            customerEmail: senderEmail || existing.customerEmail || '',
            customerPhone: req.body.phone || req.user.phone || existing.customerPhone || '',
            messages: nextMessages,
            lastMessage: formattedText,
            lastSender: 'CUSTOMER',
            unreadByAdmin: Number(existing.unreadByAdmin || 0) + 1,
            unreadByCustomer: 0,
            createdAt: existing.createdAt || nowIso,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      } catch (chatErr) {
        console.error('❌ [Contact->AdminChat] Error:', chatErr.message);
      }

      sendAdminContactNotification({
        ...req.body,
        name: senderName,
        email: senderEmail,
      }).catch((err) =>
        console.error('❌ [Contact->AdminEmail] Error:', err.message)
      );
    }

    console.log('✅ New Contact Saved to Firebase:', newContact._id);
    res.status(201).json({
      success: true,
      message: req.body.storeId
        ? 'Tin nhắn liên hệ đã được gửi tới cửa hàng!'
        : 'Tin nhắn liên hệ đã được gửi trực tiếp tới Admin!',
      data: newContact,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/contact/my-store-thread
 * Lấy các tin nhắn khách hàng đã gửi tới một cửa hàng cụ thể kèm phản hồi từ cửa hàng
 * Protected - Yêu cầu đăng nhập tài khoản
 */
app.get('/api/contact/my-store-thread', protect, async (req, res, next) => {
  try {
    const storeIdParam = String(req.query?.storeId || '').trim();
    if (!storeIdParam) {
      return res.json({ success: true, data: [] });
    }

    const identity = buildIdentityFromUser(req.user);
    if (!identity || identity.isAdmin) {
      return res.json({ success: true, data: [] });
    }

    const storeDoc = await findStoreByIdentifier(storeIdParam);
    const targetIds = new Set([storeIdParam, storeDoc?.storeId].filter(Boolean));
    const targetNames = new Set([storeDoc?.storeName, storeDoc?.storeNameEn].filter(Boolean));

    const queryIds = [...targetIds];
    const queryBuckets = await Promise.all([
      ...queryIds.map((sid) => Contact.find({ storeId: sid })),
      ...(storeDoc?.storeName ? [Contact.find({ storeName: storeDoc.storeName })] : []),
    ]);
    const seenContactIds = new Set();
    const candidateContacts = [];
    for (const bucket of queryBuckets) {
      for (const c of bucket) {
        if (!c || seenContactIds.has(c._id)) continue;
        seenContactIds.add(c._id);
        candidateContacts.push(c);
      }
    }
    candidateContacts.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

    const matched = candidateContacts.filter((c) => {
      const storeMatch =
        (c.storeId && targetIds.has(c.storeId)) ||
        (!c.storeId && c.storeName && targetNames.has(c.storeName));
      if (!storeMatch) return false;

      if (c.userId) return c.userId === identity.customerId;
      return (
        Boolean(identity.customerEmail) &&
        String(c.email || '').trim().toLowerCase() === identity.customerEmail.trim().toLowerCase()
      );
    });

    const sanitized = matched.map((c) => ({
      _id: c._id,
      name: c.name,
      email: c.email,
      phone: c.phone || '',
      storeId: c.storeId || storeDoc?.storeId || storeIdParam,
      storeName: c.storeName || storeDoc?.storeName || '',
      message: c.message,
      status: c.status || 'PENDING',
      replies: Array.isArray(c.replies) ? c.replies : [],
      lastReplyAt: c.lastReplyAt || null,
      createdAt: c.createdAt,
    }));

    res.json({ success: true, data: sanitized });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/contact
 * Lấy danh sách tin nhắn liên hệ (có phân trang, lọc theo trạng thái)
 * Protected - ADMIN, STAFF only
 */
app.get('/api/contact', protect, authorize('ADMIN', 'STORE', 'STAFF'), async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, storeId } = req.query;
    const filter = buildStoreFilter(req.user, storeId);
    if (status) filter.status = status;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const allMatched = await Contact.find(filter).sort({ createdAt: -1 });
    const total = allMatched.length;
    const start = (pageNum - 1) * limitNum;
    const contacts = allMatched.slice(start, start + limitNum);

    res.json({
      success: true,
      count: contacts.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      data: contacts
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/contact/:id/resolve
 * Đánh dấu tin nhắn liên hệ là đã xử lý
 * Protected - ADMIN, STORE, STAFF
 */
app.patch('/api/contact/:id/resolve', protect, authorize('ADMIN', 'STORE', 'STAFF'), async (req, res, next) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin nhắn liên hệ!' });
    }
    if (!isOwnedByStore(contact, req.user)) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xử lý tin nhắn của chi nhánh khác!' });
    }

    contact.status = 'PROCESSED';
    await contact.save();

    res.json({
      success: true,
      message: 'Đã đánh dấu tin nhắn là đã xử lý!',
      data: contact
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/contact/:id/unresolve
 * Đánh dấu lại tin nhắn liên hệ là chưa xử lý
 * Protected - ADMIN, STORE, STAFF
 */
app.patch('/api/contact/:id/unresolve', protect, authorize('ADMIN', 'STORE', 'STAFF'), async (req, res, next) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin nhắn liên hệ!' });
    }
    if (!isOwnedByStore(contact, req.user)) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xử lý tin nhắn của chi nhánh khác!' });
    }

    contact.status = 'PENDING';
    await contact.save();

    res.json({
      success: true,
      message: 'Đã đánh dấu tin nhắn là chưa xử lý!',
      data: contact
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/contact/:id/reply
 * Cửa hàng (hoặc Admin) trả lời trực tiếp tin nhắn liên hệ của khách hàng
 * Protected - ADMIN, STORE, STAFF
 */
app.post('/api/contact/:id/reply', protect, authorize('ADMIN', 'STORE', 'STAFF'), async (req, res, next) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin nhắn liên hệ!' });
    }
    if (!isOwnedByStore(contact, req.user)) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền trả lời tin nhắn của chi nhánh khác!' });
    }

    const text = String(req.body?.text || '').trim();
    if (!text) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung trả lời!' });
    }
    if (text.length > 1500) {
      return res.status(400).json({ success: false, message: 'Nội dung trả lời tối đa 1500 ký tự!' });
    }

    const nowIso = new Date().toISOString();
    const replyObj = {
      id: `rep_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      senderRole: req.user.role,
      senderName: req.user.storeName || req.user.name || 'Cửa hàng',
      text,
      createdAt: nowIso,
    };

    const existingReplies = Array.isArray(contact.replies) ? contact.replies : [];
    contact.replies = [...existingReplies, replyObj].slice(-50);
    contact.status = 'PROCESSED';
    contact.lastReplyAt = nowIso;
    await contact.save();

    if (contact.email) {
      sendStoreReplyEmail({
        to: contact.email,
        customerName: contact.name,
        storeName: contact.storeName || req.user.storeName || 'giatsaytienloi',
        replyText: text,
        originalMessage: contact.message,
      }).catch((err) => console.error('❌ [ContactReplyEmail] Error:', err.message));
    }

    res.json({
      success: true,
      message: 'Đã gửi phản hồi tới khách hàng!',
      data: contact,
      reply: replyObj,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/store/dashboard
 * Thống kê riêng của một Cửa hàng (chỉ gồm thông tin cửa hàng & liên hệ thuộc storeId đó)
 * Protected - STORE only
 */
app.get('/api/store/dashboard', protect, authorize('STORE'), async (req, res, next) => {
  try {
    const storeFilter = buildStoreFilter(req.user);
    const pendingContacts = await Contact.countDocuments({ ...storeFilter, status: 'PENDING' });

    res.json({
      success: true,
      data: {
        store: buildStoreProfile(req.user),
        contacts: {
          pending: pendingContacts,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/store/profile
 * Lấy toàn bộ thông tin cửa hàng của chủ cửa hàng đang đăng nhập
 * Protected - STORE only
 */
app.get('/api/store/profile', protect, authorize('STORE'), async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password -refreshToken');
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản cửa hàng!' });
    res.json({ success: true, data: buildUserPayload(user) });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/store/profile
 * Chủ cửa hàng cập nhật toàn bộ thông tin cửa hàng, ảnh đại diện, bộ sưu tập ảnh, dịch vụ, giờ mở cửa...
 * Protected - STORE only
 */
app.put('/api/store/profile', protect, authorize('STORE'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const updateData = {};

    const strFields = [
      ['name', 100],
      ['phone', 30],
      ['storeName', 140],
      ['storeNameEn', 140],
      ['storeArea', 140],
      ['storeAreaEn', 140],
      ['storeAddress', 300],
      ['storeEmail', 140],
      ['storeHours', 80],
      ['storeDesc', 1500],
      ['storeDescEn', 1500],
      ['fixedTimeSlot', 100],
    ];

    for (const [key, maxLen] of strFields) {
      if (typeof body[key] === 'string') {
        updateData[key] = body[key].trim().slice(0, maxLen);
      }
    }

    if (updateData.storeName !== undefined && updateData.storeName.length < 2) {
      return res.status(400).json({ success: false, message: 'Tên cửa hàng phải có ít nhất 2 ký tự!' });
    }
    if (updateData.storeAddress !== undefined && updateData.storeAddress.length < 5) {
      return res.status(400).json({ success: false, message: 'Địa chỉ cửa hàng phải có ít nhất 5 ký tự!' });
    }

    if (typeof body.storeImg === 'string') {
      const cleanCover = body.storeImg.trim();
      if (cleanCover && !isValidMediaSource(cleanCover)) {
        return res.status(400).json({ success: false, message: 'Định dạng ảnh đại diện cửa hàng không hợp lệ!' });
      }
      updateData.storeImg = cleanCover;
    }

    if (Array.isArray(body.storeGallery)) {
      const cleanedGallery = body.storeGallery
        .filter((u) => typeof u === 'string' && u.trim().length > 0)
        .map((u) => u.trim())
        .slice(0, 8);
      if (cleanedGallery.some((u) => !isValidMediaSource(u))) {
        return res.status(400).json({ success: false, message: 'Ảnh trong bộ sưu tập phải đúng định dạng ảnh (PNG, JPG, WEBP, GIF) hoặc HTTPS URL!' });
      }
      updateData.storeGallery = cleanedGallery;
    }

    if (Array.isArray(body.servicesVi)) {
      updateData.servicesVi = body.servicesVi
        .filter((s) => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 80))
        .slice(0, 12);
    }

    if (Array.isArray(body.servicesEn)) {
      updateData.servicesEn = body.servicesEn
        .filter((s) => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 80))
        .slice(0, 12);
    }

    const allowedServiceIds = ['clothes', 'shoes', 'bedding', 'dryclean', 'ironing', 'express'];
    if (Array.isArray(body.enabledServiceTypes)) {
      updateData.enabledServiceTypes = body.enabledServiceTypes.filter((id) => allowedServiceIds.includes(id));
    }

    if (body.expressFee !== undefined) {
      if (body.expressFee === '' || body.expressFee === null) {
        updateData.expressFee = null;
      } else {
        const fee = Math.max(0, Math.min(1000000, Number(body.expressFee) || 0));
        updateData.expressFee = Math.round(fee);
      }
    }

    if (typeof body.isOpen === 'boolean') {
      updateData.isOpen = body.isOpen;
    }

    if (body.storeLat !== undefined && body.storeLat !== null && body.storeLat !== '') {
      const lat = Number(body.storeLat);
      if (!Number.isNaN(lat) && lat >= -90 && lat <= 90) {
        updateData.storeLat = Number(lat.toFixed(6));
      }
    }

    if (body.storeLng !== undefined && body.storeLng !== null && body.storeLng !== '') {
      const lng = Number(body.storeLng);
      if (!Number.isNaN(lng) && lng >= -180 && lng <= 180) {
        updateData.storeLng = Number(lng.toFixed(6));
      }
    }

    // Bảo vệ giới hạn 1 MiB / document của Cloud Firestore
    const approxBytes = Buffer.byteLength(JSON.stringify(updateData), 'utf8');
    if (approxBytes > 850 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'Tổng dung lượng ảnh quá lớn! Vui lòng giảm số lượng ảnh hoặc chọn ảnh nhẹ hơn.',
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password -refreshToken');

    if (typeof body.storeImg === 'string') {
      if (updatedUser.storeImg) {
        await saveRoleMediaOnFirebase({
          role: 'STORE',
          ownerId: updatedUser._id,
          category: 'store_cover',
          docId: 'store_cover',
          dataUrl: updatedUser.storeImg,
          extra: { storeId: updatedUser.storeId || '', storeName: updatedUser.storeName || '' },
        });
      } else {
        await deleteRoleMediaOnFirebase({
          role: 'STORE',
          ownerId: updatedUser._id,
          docId: 'store_cover',
        });
      }
    }

    if (Array.isArray(body.storeGallery)) {
      await deleteRoleMediaOnFirebase({
        role: 'STORE',
        ownerId: updatedUser._id,
        category: 'store_gallery',
      });
      for (let i = 0; i < (updatedUser.storeGallery || []).length; i += 1) {
        await saveRoleMediaOnFirebase({
          role: 'STORE',
          ownerId: updatedUser._id,
          category: 'store_gallery',
          docId: `store_gallery_${i}`,
          dataUrl: updatedUser.storeGallery[i],
          extra: { index: i, storeId: updatedUser.storeId || '', storeName: updatedUser.storeName || '' },
        });
      }
    }

    invalidatePublicStoresCache();

    res.json({
      success: true,
      message: 'Cập nhật thông tin cửa hàng thành công!',
      data: buildUserPayload(updatedUser),
    });
  } catch (error) {
    next(error);
  }
});




// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN DASHBOARD & THỐNG KÊ
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/admin/dashboard
 * Thống kê tổng quan: đơn hàng hôm nay/tháng này, doanh thu, thẻ quà tặng, liên hệ chưa xử lý
 * Protected - ADMIN, STAFF only
 */
app.get('/api/admin/dashboard', protect, authorize('ADMIN', 'STAFF'), async (req, res) => {
  try {
    const now = new Date();

    // Ngày hôm nay (từ 00:00:00 đến 23:59:59)
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const todayEnd   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    // Tháng này (từ ngày 1 đến cuối tháng)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // --- Truy vấn nhẹ 1 lần song song thay vì quét lặp nhiều lần ---
    const [allBookings, allContacts, userSummary] = await Promise.all([
      Booking.find()
        .select('status createdAt paymentAmountPaid totalAmount shippingFee paymentStatus paymentConfirmedAt orderCode firstName lastName serviceType')
        .sort({ createdAt: -1 }),
      Contact.find()
        .select('status name email subject createdAt')
        .sort({ createdAt: -1 }),
      User.countSummary(),
    ]);

    const inRange = (d, start, end) => {
      const dt = new Date(d);
      return dt >= start && dt <= end;
    };

    const totalOrdersToday = allBookings.filter((b) => inRange(b.createdAt, todayStart, todayEnd)).length;
    const totalOrdersThisMonth = allBookings.filter((b) => inRange(b.createdAt, monthStart, monthEnd)).length;
    const totalOrders = allBookings.length;
    const pendingOrders = allBookings.filter((b) => b.status === 'PENDING').length;
    const completedOrders = allBookings.filter((b) => b.status === 'COMPLETED').length;
    const cancelledOrders = allBookings.filter((b) => b.status === 'CANCELLED').length;

    const statusCounts = {};
    for (const b of allBookings) {
      const st = b.status || 'PENDING';
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }
    const ordersByStatus = Object.keys(statusCounts)
      .sort()
      .map((_id) => ({ _id, count: statusCounts[_id] }));

    const calcRevenueAmount = (b) =>
      Number(b.paymentAmountPaid || b.totalAmount || b.shippingFee || 0);
    const revenueEligible = allBookings.filter(
      (b) => b.status !== 'CANCELLED' && (b.status === 'COMPLETED' || b.paymentStatus === 'PAID')
    );
    const sumRevenue = (list) =>
      list.reduce((acc, b) => acc + calcRevenueAmount(b), 0);
    const revenueDate = (b) => b.paymentConfirmedAt || b.createdAt;
    const revenueToday = [{ total: sumRevenue(revenueEligible.filter((b) => inRange(revenueDate(b), todayStart, todayEnd))) }];
    const revenueThisMonth = [{ total: sumRevenue(revenueEligible.filter((b) => inRange(revenueDate(b), monthStart, monthEnd))) }];
    const revenueTotal = [{ total: sumRevenue(revenueEligible) }];

    const totalContacts = allContacts.length;
    const pendingContactsList = allContacts.filter((c) => c.status === 'PENDING');
    const pendingContacts = pendingContactsList.length;
    const processedContacts = allContacts.filter((c) => c.status === 'PROCESSED').length;

    const { totalUsers, totalCustomers } = userSummary;
    const recentBookings = allBookings.slice(0, 5);
    const recentPendingContacts = pendingContactsList.slice(0, 5);

    res.json({
      success: true,
      data: {
        orders: {
          today: totalOrdersToday,
          thisMonth: totalOrdersThisMonth,
          total: totalOrders,
          pending: pendingOrders,
          completed: completedOrders,
          cancelled: cancelledOrders,
          byStatus: ordersByStatus
        },
        revenue: {
          today: revenueToday[0]?.total || 0,
          thisMonth: revenueThisMonth[0]?.total || 0,
          total: revenueTotal[0]?.total || 0
        },
        contacts: {
          total: totalContacts,
          pending: pendingContacts,
          processed: processedContacts
        },
        users: {
          total: totalUsers,
          customers: totalCustomers
        },
        recentBookings,
        recentPendingContacts
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});





// ═══════════════════════════════════════════════════════════════════════════════
// SERVICES & PRICING DYNAMIC APIS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/stores
 * Danh sách các cửa hàng đã được Admin phê duyệt & đang hoạt động
 * Public
 */
app.get('/api/stores', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    const data = await getCachedApprovedStores();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

const findStoreByIdentifier = async (storeIdOrName) => {
  if (!storeIdOrName) return null;
  let store = await Store.findOne({ storeId: storeIdOrName });
  if (!store) store = await Store.findOne({ storeName: storeIdOrName });
  return store;
};

const bookingMatchesTargetStore = (booking, storeIdParam, storeDoc) => {
  const targetIds = new Set([storeIdParam, storeDoc?.storeId].filter(Boolean));
  const targetNames = new Set([storeDoc?.storeName, storeDoc?.storeNameEn].filter(Boolean));
  if (booking.storeId && targetIds.has(booking.storeId)) return true;
  if (booking.storeName && targetNames.has(booking.storeName)) return true;
  return false;
};

/**
 * GET /api/stores/:storeId/reviews
 * Lấy danh sách đánh giá thực tế của cửa hàng trên Firebase Firestore
 * Public
 */
app.get('/api/stores/:storeId/reviews', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-cache');
    const { storeId } = req.params;
    const storeDoc = await findStoreByIdentifier(storeId);
    const allReviews = await Review.find().sort({ createdAt: -1 });
    const reviews = allReviews.filter((r) => bookingMatchesTargetStore(r, storeId, storeDoc));

    const total = reviews.length;
    const averageRating = total > 0
      ? Number((reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / total).toFixed(1))
      : null;

    res.json({
      success: true,
      count: total,
      averageRating,
      data: reviews,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/stores/:storeId/review-eligibility
 * Kiểm tra khách hàng hiện tại đã có đơn Hoàn thành (đã nhận đồ giặt xong) tại cửa hàng này chưa
 * Protected - CUSTOMER only
 */
app.get('/api/stores/:storeId/review-eligibility', protect, authorize('CUSTOMER'), async (req, res, next) => {
  try {
    const { storeId } = req.params;
    const storeDoc = await findStoreByIdentifier(storeId);
    const myBookings = await fetchCustomerOwnedBookings(req.user);

    const storeBookings = myBookings.filter((b) => bookingMatchesTargetStore(b, storeId, storeDoc));
    const completed = storeBookings.filter((b) => b.status === 'COMPLETED');
    const eligibleBookings = completed.filter((b) => !b.reviewId);

    res.json({
      success: true,
      data: {
        canReview: eligibleBookings.length > 0,
        completedCount: completed.length,
        alreadyReviewedCount: completed.length - eligibleBookings.length,
        eligibleBookings: eligibleBookings.map((b) => ({
          _id: b._id,
          orderCode: b.orderCode,
          serviceType: b.serviceType,
          createdAt: b.createdAt,
          storeId: b.storeId,
          storeName: b.storeName,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/reviews
 * Khách hàng gửi đánh giá cửa hàng (CHỈ hợp lệ khi đơn hàng đó đã ở trạng thái COMPLETED - đã nhận đồ giặt xong)
 * Protected - CUSTOMER only
 */
app.post('/api/reviews', protect, authorize('CUSTOMER'), async (req, res, next) => {
  try {
    const { bookingId, rating, comment } = req.body || {};
    const numRating = Number(rating);
    if (!bookingId || !Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn đơn hàng và mức sao từ 1 đến 5!' });
    }

    const cleanComment = String(comment || '').trim().slice(0, 600);
    if (cleanComment.length < 3) {
      return res.status(400).json({ success: false, message: 'Vui lòng viết nhận xét ngắn (ít nhất 3 ký tự)!' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng!' });
    }

    const isOwner = isBookingOwnedByCustomer(booking, req.user);
    if (!isOwner) {
      return res.status(403).json({ success: false, message: 'Bạn chỉ được đánh giá đơn hàng của chính mình!' });
    }

    if (booking.status !== 'COMPLETED') {
      return res.status(400).json({
        success: false,
        message: 'Chỉ khi đã nhận được áo quần giặt xong (Hoàn thành) bạn mới có thể đánh giá cửa hàng này!',
      });
    }

    const existingReview = await Review.findOne({ bookingId: booking._id });
    if (existingReview || booking.reviewId) {
      return res.status(409).json({ success: false, message: 'Bạn đã đánh giá cửa hàng cho đơn hàng này rồi!' });
    }

    const storeDoc =
      (booking.storeId && (await Store.findOne({ storeId: booking.storeId }))) ||
      (booking.storeName && (await Store.findOne({ storeName: booking.storeName }))) ||
      null;

    const canonicalStoreId = storeDoc?.storeId || booking.storeId || '';
    const canonicalStoreName = storeDoc?.storeName || booking.storeName || '';

    const review = await Review.create({
      bookingId: booking._id,
      orderCode: booking.orderCode || '',
      storeId: canonicalStoreId,
      storeName: canonicalStoreName,
      customerId: req.user._id,
      customerEmail: req.user.email || '',
      customerName: req.user.name || `${booking.lastName || ''} ${booking.firstName || ''}`.trim() || 'Khách hàng',
      customerAvatar: req.user.avatar || '',
      serviceType: booking.serviceType || 'Giặt sấy',
      rating: numRating,
      comment: cleanComment,
    });

    booking.reviewId = review._id;
    booking.reviewRating = numRating;
    booking.reviewComment = cleanComment;
    booking.reviewedAt = review.createdAt;
    await booking.save();

    if (storeDoc) {
      const storeReviews = canonicalStoreId
        ? await Review.find({ storeId: canonicalStoreId })
        : canonicalStoreName
          ? await Review.find({ storeName: canonicalStoreName })
          : [];
      const matchedReviews = storeReviews.filter((r) => bookingMatchesTargetStore(r, canonicalStoreId, storeDoc));
      const count = matchedReviews.length;
      const avg = count > 0
        ? Number((matchedReviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / count).toFixed(1))
        : null;
      await Store.findByIdAndUpdate(storeDoc._id, { rating: avg, reviewsCount: count });
      invalidatePublicStoresCache();
    }

    res.status(201).json({
      success: true,
      message: 'Cảm ơn bạn đã gửi đánh giá cửa hàng lên hệ thống!',
      data: review,
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/services', async (req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    const now = Date.now();
    if (publicApiCache.services.data && publicApiCache.services.expiresAt > now) {
      return res.json({
        success: true,
        count: publicApiCache.services.data.length,
        data: publicApiCache.services.data,
      });
    }
    const services = await Service.find({ isActive: true }).sort({ order: 1 });
    publicApiCache.services = { data: services, expiresAt: now + 300000 };
    res.json({ success: true, count: services.length, data: services });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/media/my
 * Lấy danh sách hình ảnh được lưu đúng trong phân vùng Firebase của vai trò đang đăng nhập
 * (customers/{id}/media | admins/{id}/media | stores/{id}/media | shippers/{id}/media)
 */
app.get('/api/media/my', protect, async (req, res, next) => {
  try {
    const items = await listRoleMediaOnFirebase({
      role: req.user.role,
      ownerId: req.user._id,
    });
    res.json({ success: true, count: items.length, data: items });
  } catch (error) {
    next(error);
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// REALTIME SUPPORT CHAT APIS (Khách hàng <-> Admin qua Firebase Firestore + SSE)
// ═══════════════════════════════════════════════════════════════════════════════

const sseTickets = new Map();

const createSseTicket = (user) => {
  const now = Date.now();
  for (const [k, v] of sseTickets.entries()) {
    if (v.expiresAt <= now) sseTickets.delete(k);
  }
  const ticket = crypto.randomBytes(24).toString('hex');
  sseTickets.set(ticket, {
    userId: user._id,
    role: user.role,
    expiresAt: now + 30000,
  });
  return ticket;
};

const consumeSseTicket = async (rawTicket = '') => {
  const key = String(rawTicket || '').trim();
  if (!key) return null;
  const entry = sseTickets.get(key);
  sseTickets.delete(key);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  const user = await User.findById(entry.userId, entry.role).select('-password -refreshToken');
  if (!user || !user.isActive) return null;
  return user;
};

const buildIdentityFromUser = (user) => {
  if (!user || !user.isActive) return null;
  if (user.role === 'ADMIN' || user.role === 'STAFF') {
    return { isAdmin: true, user };
  }
  return {
    isAdmin: false,
    user,
    threadId: `customer_${user._id}`,
    customerId: user._id,
    customerName: user.name || 'Khách hàng',
    customerEmail: user.email || '',
    customerPhone: user.phone || '',
  };
};

const resolveChatIdentity = async (req, { allowSseTicket = false } = {}) => {
  if (req.user) {
    return buildIdentityFromUser(req.user);
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : '';

  if (bearerToken) {
    try {
      const decoded = jwt.verify(bearerToken, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id, decoded.role).select('-password -refreshToken');
      const built = buildIdentityFromUser(user);
      if (built) return built;
    } catch {
      /* fallback to SSE ticket */
    }
  }

  if (allowSseTicket && req.query?.ticket) {
    const ticketUser = await consumeSseTicket(req.query.ticket);
    const built = buildIdentityFromUser(ticketUser);
    if (built) return built;
  }

  return null;
};

app.post('/api/chat/stream-ticket', protect, (req, res) => {
  const ticket = createSseTicket(req.user);
  res.json({ success: true, ticket, expiresInMs: 30000 });
});

app.get('/api/chat/my-thread', protect, async (req, res, next) => {
  try {
    const identity = buildIdentityFromUser(req.user);
    if (!identity) {
      return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để sử dụng tính năng nhắn tin!' });
    }
    if (identity.isAdmin) {
      return res.json({ success: true, data: { _id: '', messages: [], unreadByCustomer: 0 } });
    }
    const snap = await getDB().collection('support_chats').doc(identity.threadId).get();
    if (!snap.exists) {
      return res.json({
        success: true,
        data: {
          _id: identity.threadId,
          customerName: identity.customerName,
          messages: [],
          unreadByCustomer: 0,
        },
      });
    }
    const data = snap.data();
    const safeThread = { _id: snap.id, ...data };
    res.json({ success: true, data: safeThread });
  } catch (error) {
    next(error);
  }
});

app.post('/api/chat/send', protect, publicWriteLimiter, async (req, res, next) => {
  try {
    const { text } = req.body || {};
    const cleanText = String(text || '').trim().slice(0, 1000);
    if (!cleanText) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung tin nhắn!' });
    }

    const identity = buildIdentityFromUser(req.user);
    if (!identity) {
      return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để nhắn tin!' });
    }
    if (identity.isAdmin) {
      return res.status(403).json({ success: false, message: 'Tài khoản quản trị vui lòng trả lời trong trang Admin!' });
    }

    const db = getDB();
    const docRef = db.collection('support_chats').doc(identity.threadId);
    const snap = await docRef.get();
    const existing = snap.exists ? snap.data() : {};
    const nowIso = new Date().toISOString();
    const displayName =
      identity.customerName ||
      existing.customerName ||
      'Khách hàng';

    const newMsg = {
      id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      senderRole: 'CUSTOMER',
      senderName: displayName,
      text: cleanText,
      createdAt: nowIso,
    };

    const nextMessages = [...(Array.isArray(existing.messages) ? existing.messages : []), newMsg].slice(-120);
    const payload = {
      customerId: identity.customerId || existing.customerId || null,
      customerName: displayName,
      customerEmail: identity.customerEmail || existing.customerEmail || '',
      customerPhone: identity.customerPhone || existing.customerPhone || '',
      messages: nextMessages,
      lastMessage: cleanText,
      lastSender: 'CUSTOMER',
      unreadByAdmin: Number(existing.unreadByAdmin || 0) + 1,
      unreadByCustomer: 0,
      createdAt: existing.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await docRef.set(payload, { merge: true });
    res.status(201).json({ success: true, data: { _id: identity.threadId, ...payload } });
  } catch (error) {
    next(error);
  }
});

app.post('/api/chat/read', protect, async (req, res, next) => {
  try {
    const identity = buildIdentityFromUser(req.user);
    if (!identity) {
      return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để tiếp tục!' });
    }
    if (identity.isAdmin) {
      return res.json({ success: true });
    }
    const docRef = getDB().collection('support_chats').doc(identity.threadId);
    const snap = await docRef.get();
    if (snap.exists) {
      await docRef.update({ unreadByCustomer: 0 });
    }
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

app.get('/api/chat/stream', async (req, res) => {
  const identity = await resolveChatIdentity(req, { allowSseTicket: true });
  if (!identity) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để sử dụng tính năng nhắn tin!' });
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const db = getDB();
  let unsubscribe = () => {};

  if (identity.isAdmin) {
    unsubscribe = db
      .collection('support_chats')
      .orderBy('updatedAt', 'desc')
      .limit(100)
      .onSnapshot(
        (snapshot) => {
          const threads = snapshot.docs.map((d) => ({ _id: d.id, ...d.data() }));
          res.write(`event: threads\ndata: ${JSON.stringify(threads)}\n\n`);
        },
        (err) => {
          console.error('❌ [Chat SSE Admin]', err.message);
        }
      );
  } else {
    unsubscribe = db
      .collection('support_chats')
      .doc(identity.threadId)
      .onSnapshot(
        (snap) => {
          let thread;
          if (snap.exists) {
            const d = snap.data();
            thread = identity.user
              ? { _id: snap.id, ...d }
              : { _id: snap.id, customerName: d.customerName, messages: d.messages || [], unreadByCustomer: Number(d.unreadByCustomer || 0) };
          } else {
            thread = { _id: identity.threadId, customerName: identity.customerName, messages: [], unreadByCustomer: 0 };
          }
          res.write(`event: thread\ndata: ${JSON.stringify(thread)}\n\n`);
        },
        (err) => {
          console.error('❌ [Chat SSE Customer]', err.message);
        }
      );
  }

  const pingTimer = setInterval(() => {
    res.write(': ping\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(pingTimer);
    unsubscribe();
    res.end();
  });
});

app.get('/api/admin/chat/threads', protect, authorize('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const snap = await getDB()
      .collection('support_chats')
      .orderBy('updatedAt', 'desc')
      .limit(100)
      .get();
    const threads = snap.docs.map((d) => ({ _id: d.id, ...d.data() }));
    res.json({ success: true, count: threads.length, data: threads });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/chat/threads/:threadId/reply', protect, authorize('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const { threadId } = req.params;
    const cleanText = String(req.body?.text || '').trim().slice(0, 1000);
    if (!cleanText) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung phản hồi!' });
    }

    const docRef = getDB().collection('support_chats').doc(threadId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy cuộc trò chuyện!' });
    }

    const existing = snap.data();
    const nowIso = new Date().toISOString();
    const replyMsg = {
      id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      senderRole: 'ADMIN',
      senderName: req.user?.name || 'Admin giatsaytienloi',
      text: cleanText,
      createdAt: nowIso,
    };

    const nextMessages = [...(Array.isArray(existing.messages) ? existing.messages : []), replyMsg].slice(-120);
    const updates = {
      messages: nextMessages,
      lastMessage: cleanText,
      lastSender: 'ADMIN',
      unreadByAdmin: 0,
      unreadByCustomer: Number(existing.unreadByCustomer || 0) + 1,
      updatedAt: nowIso,
    };

    await docRef.update(updates);
    res.status(201).json({ success: true, data: { _id: threadId, ...existing, ...updates } });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/chat/threads/:threadId/read', protect, authorize('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const docRef = getDB().collection('support_chats').doc(req.params.threadId);
    const snap = await docRef.get();
    if (snap.exists) {
      await docRef.update({ unreadByAdmin: 0 });
    }
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// GEOCODING & LOCATION APIS (Google Maps / Goong / Hybrid VN)
// ═══════════════════════════════════════════════════════════════════════════════
const parseValidCoord = (rawLat, rawLng) => {
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (
    rawLat === undefined ||
    rawLng === undefined ||
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
};

app.get('/api/location/status', locationLimiter, (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=120');
  res.json({ success: true, ...getLocationProviderStatus() });
});

app.get('/api/location/reverse', locationLimiter, async (req, res, next) => {
  try {
    const coords = parseValidCoord(req.query.lat, req.query.lng);
    if (!coords) {
      return res.status(400).json({ success: false, message: 'Tọa độ lat/lng không hợp lệ.' });
    }
    const result = await reverseGeocodeLocation(coords.lat, coords.lng);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

app.get('/api/location/search', locationLimiter, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 160);
    if (q.length < 2) {
      return res.json({ success: true, provider: getLocationProviderStatus().provider, results: [] });
    }
    const bias = parseValidCoord(req.query.lat, req.query.lng) || undefined;
    const result = await searchLocationAddresses(q, bias);
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

app.get('/api/location/place-detail', locationLimiter, async (req, res, next) => {
  try {
    const placeId = String(req.query.placeId || '').trim();
    const provider = String(req.query.provider || 'google').trim().toLowerCase();
    if (!/^[a-zA-Z0-9_.:/-]{3,180}$/.test(placeId)) {
      return res.status(400).json({ success: false, message: 'Mã địa điểm không hợp lệ.' });
    }
    if (!['google', 'goong'].includes(provider)) {
      return res.status(400).json({ success: false, message: 'Nhà cung cấp bản đồ không hợp lệ.' });
    }
    const detail = await getLocationPlaceDetail(placeId, provider);
    if (!detail) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy chi tiết địa điểm.' });
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({ success: true, ...detail });
  } catch (error) {
    next(error);
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// 404 Handler — Route không tồn tại
// ═══════════════════════════════════════════════════════════════════════════════
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route [${req.method}] ${req.originalUrl} không tồn tại!` });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GLOBAL ERROR HANDLER (Centralized — phải đặt SAU tất cả routes)
// ═══════════════════════════════════════════════════════════════════════════════
app.use(errorHandler);

const startServer = async () => {
  await connectDB();
  await seedServices();
  await seedDemoUsers();

  app.listen(PORT, () => {
    console.log(`🚀 giatsaytienloi Backend API running at http://localhost:${PORT}`);
    console.log(`🔐 Auth endpoints: /api/auth/register | /api/auth/login | /api/auth/refresh-token`);
    console.log(`🛡️  Firebase Collections: customers | shippers | stores | admins | bookings | contacts`);
    console.log(`🔒 Security: Helmet + CORS + Rate Limit + Input Sanitize + Zod Validation`);
  });
};

startServer().catch((err) => {
  console.error('❌ Failed to start giatsaytienloi Backend:', err.message);
  process.exit(1);
});
