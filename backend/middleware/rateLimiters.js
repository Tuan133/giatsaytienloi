import rateLimit from 'express-rate-limit';

const isRateLimitDisabled = () => process.env.DISABLE_RATE_LIMIT === 'true';

/**
 * Factory tạo Rate Limiter chuẩn hóa:
 * - Bật mặc định trên mọi môi trường (trừ khi đặt DISABLE_RATE_LIMIT=true để chạy test tải).
 * - Trả về header chuẩn RFC (`RateLimit-*` + `Retry-After`) và JSON đồng nhất mã `RATE_LIMITED`.
 */
const createLimiter = ({
  name,
  windowMs,
  limit,
  message,
  skipSuccessfulRequests = false,
  skipExtra = null,
}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: (req) => {
      if (isRateLimitDisabled()) return true;
      if (typeof skipExtra === 'function' && skipExtra(req)) return true;
      return false;
    },
    handler: (req, res, _next, options) => {
      const resetTime = req.rateLimit?.resetTime;
      const retryAfterSeconds =
        resetTime instanceof Date
          ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
          : Math.ceil(options.windowMs / 1000);

      res.setHeader('Retry-After', String(retryAfterSeconds));
      console.warn(
        `⚠️ [RateLimit:${name}] 429 Too Many Requests | IP=${req.ip} | ${req.method} ${req.originalUrl} | retryAfter=${retryAfterSeconds}s`
      );
      res.status(options.statusCode || 429).json({
        success: false,
        code: 'RATE_LIMITED',
        retryAfterSeconds,
        message,
      });
    },
  });

// 1. Giới hạn tổng thể toàn bộ /api (không áp dụng lên /health và /payments/webhook để tránh nghẽn SePay/Render)
export const globalApiLimiter = createLimiter({
  name: 'global-api',
  windowMs: 15 * 60 * 1000,
  limit: 600,
  skipExtra: (req) => req.path === '/health' || req.path === '/payments/webhook',
  message: 'Quá nhiều yêu cầu từ địa chỉ mạng này. Vui lòng thử lại sau ít phút!',
});

// 2. Đăng nhập: chỉ đếm các lần sai mật khẩu / thất bại (chống brute-force)
export const loginLimiter = createLimiter({
  name: 'auth-login',
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: 'Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau 15 phút!',
});

// 3. Đăng ký tài khoản: đếm mọi lượt tạo tài khoản (chống spam tạo tài khoản ảo)
export const registerLimiter = createLimiter({
  name: 'auth-register',
  windowMs: 15 * 60 * 1000,
  limit: 8,
  message: 'Bạn đã tạo quá nhiều tài khoản trong thời gian ngắn. Vui lòng thử lại sau 15 phút!',
});

// 4. Quên mật khẩu: bảo vệ hạn mức gửi Gmail
export const forgotPasswordLimiter = createLimiter({
  name: 'auth-forgot-password',
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: 'Quá nhiều yêu cầu khôi phục mật khẩu. Vui lòng thử lại sau 15 phút!',
});

// 5. Đổi mật khẩu: chống dò mật khẩu hiện tại
export const passwordChangeLimiter = createLimiter({
  name: 'auth-change-password',
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Quá nhiều lần thực hiện đổi mật khẩu. Vui lòng thử lại sau 15 phút!',
});

// 6. Làm mới Access Token
export const refreshTokenLimiter = createLimiter({
  name: 'auth-refresh',
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Quá nhiều yêu cầu làm mới phiên đăng nhập. Vui lòng đăng nhập lại!',
});

// 7. Đọc danh mục công khai (/stores, /services, /reviews) — chống cào dữ liệu hàng loạt
export const publicReadLimiter = createLimiter({
  name: 'public-read',
  windowMs: 5 * 60 * 1000,
  limit: 240,
  message: 'Bạn tải dữ liệu quá nhanh, vui lòng đợi ít giây rồi thử lại!',
});

// 8. Ghi dữ liệu nghiệp vụ (đặt lịch, gửi liên hệ, gửi đánh giá)
export const publicWriteLimiter = createLimiter({
  name: 'public-write',
  windowMs: 10 * 60 * 1000,
  limit: 20,
  message: 'Bạn gửi yêu cầu quá nhanh, vui lòng thử lại sau ít phút!',
});

// 9. Tải ảnh & cập nhật hồ sơ dung lượng lớn (avatar, ảnh cửa hàng, ảnh xác nhận shipper)
export const heavyUploadLimiter = createLimiter({
  name: 'heavy-upload',
  windowMs: 10 * 60 * 1000,
  limit: 25,
  message: 'Bạn tải ảnh hoặc cập nhật hồ sơ quá nhiều lần liên tiếp. Vui lòng đợi ít phút!',
});

// 10. Tra cứu mã đơn hàng (chống dò mã đơn TL-xxxxxx)
export const trackLimiter = createLimiter({
  name: 'track-order',
  windowMs: 5 * 60 * 1000,
  limit: 40,
  message: 'Bạn tra cứu mã đơn quá nhanh, vui lòng đợi ít phút!',
});

// 11. Polling kiểm tra trạng thái thanh toán QR (đủ cho chu kỳ 3s/lần, chặn flood)
export const paymentStatusLimiter = createLimiter({
  name: 'payment-status',
  windowMs: 5 * 60 * 1000,
  limit: 180,
  message: 'Quá nhiều yêu cầu kiểm tra trạng thái thanh toán, vui lòng đợi ít giây!',
});

// 12. Webhook thanh toán SePay / Casso (tách riêng khỏi hạn mức người dùng)
export const webhookLimiter = createLimiter({
  name: 'payment-webhook',
  windowMs: 60 * 1000,
  limit: 120,
  message: 'Webhook vượt quá giới hạn tần suất cho phép!',
});

// 13. Tin nhắn hỗ trợ trực tuyến (SSE ticket & gửi tin nhắn)
export const chatLimiter = createLimiter({
  name: 'support-chat',
  windowMs: 5 * 60 * 1000,
  limit: 60,
  message: 'Bạn gửi tin nhắn quá nhanh, vui lòng chậm lại đôi chút!',
});

// 14. Định vị & tìm kiếm địa chỉ (bảo vệ quota Google Maps / Goong API)
export const locationLimiter = createLimiter({
  name: 'location-geo',
  windowMs: 5 * 60 * 1000,
  limit: 150,
  message: 'Quá nhiều yêu cầu tra cứu vị trí, vui lòng đợi ít giây!',
});
