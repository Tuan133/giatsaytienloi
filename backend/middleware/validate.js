import { z } from 'zod';

// ─── Reusable Zod field primitives ────────────────────────────────────────────

const normalizeVNPhone = (raw) => {
  let cleaned = String(raw || '').trim().replace(/[\s().-]+/g, '');
  if (!cleaned) return '';

  if (cleaned.startsWith('+84')) {
    cleaned = cleaned.slice(3);
    cleaned = cleaned.startsWith('0') ? cleaned : `0${cleaned}`;
  } else if (cleaned.startsWith('0084')) {
    cleaned = cleaned.slice(4);
    cleaned = cleaned.startsWith('0') ? cleaned : `0${cleaned}`;
  } else if (/^84(0)?(3|5|7|8|9)\d{8}$/.test(cleaned) || /^84(0)?2\d{9}$/.test(cleaned)) {
    cleaned = cleaned.replace(/^840?/, '0');
  } else if (/^(3|5|7|8|9)\d{8}$/.test(cleaned)) {
    cleaned = `0${cleaned}`;
  }

  return cleaned;
};

const isValidNormalizedVNPhone = (normalized) =>
  /^0(3|5|7|8|9)\d{8}$/.test(normalized) || /^02\d{9}$/.test(normalized);

const PHONE_ERR_MSG =
  'Số điện thoại không hợp lệ! Vui lòng nhập 9–10 số (VD: 0901234567, +84901234567 hoặc 843511797).';

const phoneVN = z
  .string({ required_error: 'Số điện thoại là bắt buộc!' })
  .trim()
  .transform((val, ctx) => {
    const normalized = normalizeVNPhone(val);
    if (!isValidNormalizedVNPhone(normalized)) {
      ctx.addIssue({
        code: 'custom',
        message: PHONE_ERR_MSG,
      });
      return z.NEVER;
    }
    return normalized;
  });

const phoneOptionalVN = z
  .string()
  .trim()
  .optional()
  .default('')
  .transform((val, ctx) => {
    if (!val) return '';
    const normalized = normalizeVNPhone(val);
    if (!isValidNormalizedVNPhone(normalized)) {
      ctx.addIssue({
        code: 'custom',
        message: PHONE_ERR_MSG,
      });
      return z.NEVER;
    }
    return normalized;
  });

const emailField = z
  .string({ required_error: 'Email là bắt buộc!' })
  .trim()
  .toLowerCase()
  .email('Định dạng email không hợp lệ!');

const WEAK_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '11111111',
  '00000000',
  'password',
  'password123',
  'admin123',
  'admin123456',
  'qwerty123',
  'abc12345',
]);

const passwordField = z
  .string({ required_error: 'Mật khẩu là bắt buộc!' })
  .min(8, 'Mật khẩu phải có ít nhất 8 ký tự!')
  .max(100, 'Mật khẩu quá dài!')
  .refine((val) => !WEAK_PASSWORDS.has(String(val).trim().toLowerCase()), {
    message: 'Mật khẩu quá phổ biến hoặc dễ đoán, vui lòng chọn mật khẩu mạnh hơn!',
  });

// ─── Auth Schemas ──────────────────────────────────────────────────────────────

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Họ tên là bắt buộc!' })
    .trim()
    .min(2, 'Họ tên phải có ít nhất 2 ký tự!')
    .max(100, 'Họ tên quá dài!'),
  email: emailField,
  password: passwordField,
  phone: phoneOptionalVN,
  accountType: z.enum(['CUSTOMER', 'STORE', 'SHIPPER']).optional().default('CUSTOMER'),
  storeId: z.string().trim().max(100).optional().default(''),
  storeName: z.string().trim().max(120).optional().default(''),
  storeAddress: z.string().trim().max(250).optional().default(''),
}).superRefine((data, ctx) => {
  if (data.accountType === 'STORE') {
    if (!data.storeName || data.storeName.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['storeName'],
        message: 'Tên cửa hàng phải có ít nhất 2 ký tự!',
      });
    }
    if (!data.storeAddress || data.storeAddress.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['storeAddress'],
        message: 'Địa chỉ cửa hàng phải có ít nhất 5 ký tự!',
      });
    }
  }
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string({ required_error: 'Mật khẩu là bắt buộc!' }).min(1, 'Mật khẩu là bắt buộc!'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string({ required_error: 'Mật khẩu hiện tại là bắt buộc!' }).min(1),
  newPassword: passwordField,
});

// ─── Booking Schema ────────────────────────────────────────────────────────────

export const bookingSchema = z.object({
  firstName: z
    .string({ required_error: 'Tên là bắt buộc!' })
    .trim()
    .min(1, 'Tên là bắt buộc!')
    .max(50, 'Tên quá dài!'),
  lastName: z
    .string({ required_error: 'Họ là bắt buộc!' })
    .trim()
    .min(1, 'Họ là bắt buộc!')
    .max(50, 'Họ quá dài!'),
  email: emailField,
  phone: phoneVN,
  address: z
    .string({ required_error: 'Địa chỉ là bắt buộc!' })
    .trim()
    .min(5, 'Địa chỉ phải có ít nhất 5 ký tự!')
    .max(200, 'Địa chỉ quá dài!'),
  suburb: z.string().trim().max(100).optional().default(''),
  state: z.string().trim().max(50).optional().default(''),
  pickupDate: z.string().trim().optional().default(''),
  pickupTime: z.string().trim().optional().default(''),
  frequency: z.string().optional().default('one-off'),
  serviceType: z.string().trim().max(300, 'Danh sách dịch vụ quá dài!').optional(),
  detergent: z.string().trim().max(100).optional().default('Organic Sinh Học (Eco-Friendly)'),
  softener: z.string().trim().max(100).optional().default('Hương Oải Hương (Lavender)'),
  estimatedWeight: z.string().trim().max(50).optional().default(''),
  deliverySpeed: z.string().trim().max(50).optional().default('standard'),
  expressFee: z.number().optional().default(0),
  customerLat: z.number().min(-90).max(90).nullable().optional(),
  customerLng: z.number().min(-180).max(180).nullable().optional(),
  distanceKm: z.number().min(0).max(5000).nullable().optional(),
  shippingFee: z.number().min(0).max(50000000).optional().default(0),
  notes: z.string().trim().max(500, 'Ghi chú quá dài!').optional(),
  storeId: z.string().trim().max(100).optional().default(''),
  storeName: z.string().trim().max(120).optional().default(''),
}).superRefine((data, ctx) => {
  if (!data.pickupDate) return;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.pickupDate)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupDate'],
      message: 'Định dạng ngày nhận đồ không hợp lệ (YYYY-MM-DD)!',
    });
    return;
  }

  // Tính ngày & giờ hiện tại theo múi giờ Việt Nam (UTC+7)
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const vnTodayStr = vnNow.toISOString().slice(0, 10);
  const vnMaxDate = new Date(vnNow.getTime() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  if (data.pickupDate < vnTodayStr) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupDate'],
      message: 'Ngày nhận đồ không được nằm trong quá khứ!',
    });
    return;
  }

  if (data.pickupDate > vnMaxDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['pickupDate'],
      message: 'Chỉ hỗ trợ đặt lịch trước tối đa 30 ngày!',
    });
    return;
  }

  // Nếu đặt giao siêu tốc / hẹn giờ cho ngày hôm nay, kiểm tra giờ nhận không nằm trong quá khứ
  if (data.deliverySpeed !== 'standard' && data.pickupDate === vnTodayStr && data.pickupTime) {
    const timeMatch = data.pickupTime.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      const pickupMin = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
      const nowMinVN = vnNow.getUTCHours() * 60 + vnNow.getUTCMinutes();
      if (!Number.isNaN(pickupMin) && pickupMin < nowMinVN) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pickupTime'],
          message: 'Khung giờ nhận đồ hôm nay đã qua, vui lòng chọn khung giờ muộn hơn hoặc đổi sang ngày mai!',
        });
      }
    }
  }
});

// ─── Contact Schema ────────────────────────────────────────────────────────────

export const contactSchema = z.object({
  name: z
    .string({ required_error: 'Họ tên là bắt buộc!' })
    .trim()
    .min(2, 'Họ tên phải có ít nhất 2 ký tự!')
    .max(100, 'Họ tên quá dài!'),
  email: emailField,
  phone: z.string().trim().max(30).optional().default(''),
  subject: z.string().trim().max(200, 'Tiêu đề quá dài!').optional(),
  message: z
    .string({ required_error: 'Nội dung tin nhắn là bắt buộc!' })
    .trim()
    .min(10, 'Nội dung phải có ít nhất 10 ký tự!')
    .max(2000, 'Nội dung quá dài!'),
  storeId: z.string().trim().max(100).optional().default(''),
  storeName: z.string().trim().max(120).optional().default(''),
  sessionId: z.string().trim().max(100).optional().default(''),
});



// ─── Admin Create User Schema ──────────────────────────────────────────────────

export const adminCreateUserSchema = z.object({
  name: z.string({ required_error: 'Họ tên là bắt buộc!' }).trim().min(2).max(100),
  email: emailField,
  password: passwordField,
  phone: phoneOptionalVN,
  role: z.enum(['CUSTOMER', 'STORE', 'SHIPPER', 'STAFF', 'ADMIN'], {
    required_error: 'Role là bắt buộc!',
    invalid_type_error: "Role không hợp lệ! Chỉ chấp nhận: 'CUSTOMER', 'STORE', 'SHIPPER', 'STAFF', 'ADMIN'",
  }),
  storeId: z.string().trim().max(100).optional().default(''),
  storeName: z.string().trim().max(120).optional().default(''),
  storeAddress: z.string().trim().max(250).optional().default(''),
});

// ─── Middleware Factory ────────────────────────────────────────────────────────

/**
 * Tạo Express middleware từ một Zod schema.
 * - Tự động strip các field lạ (strip unknown)
 * - Trả về lỗi 400 với danh sách lỗi chi tiết nếu validation fail
 */
export const validate = (schema) => (req, res, next) => {
  // Guard: body phải là object (null/undefined/string gây crash tại .map())
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu đầu vào không hợp lệ! Body phải là JSON object.',
      errors: [],
    });
  }

  const result = schema.safeParse(req.body);

  if (!result.success) {
    // Zod v4 dùng result.error.issues (Zod v3 dùng result.error.errors)
    const rawIssues = result.error?.issues ?? result.error?.errors ?? [];
    const errors = rawIssues.map((e) => ({
      field: Array.isArray(e.path) ? e.path.join('.') : '',
      message: e.message,
    }));

    return res.status(400).json({
      success: false,
      message: errors[0]?.message || 'Dữ liệu đầu vào không hợp lệ!',
      errors,
    });
  }

  // Ghi đè req.body bằng dữ liệu đã được làm sạch & strip unknown fields
  req.body = result.data;
  next();
};
