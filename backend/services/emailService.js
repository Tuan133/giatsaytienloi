/**
 * ============================================================
 * giatsaytienloi - Unified Email Notification Service
 * ============================================================
 * Sử dụng Nodemailer + Gmail SMTP qua Port 465 (SSL an toàn & ổn định cao)
 *
 * Chiến lược gửi mail:
 *   - 1 email duy nhất đến KHÁCH HÀNG (To)
 *   - Admin/Chủ tiệm nhận BCC tự động — không cần gửi email riêng
 *
 * Biến môi trường cần thiết trong .env:
 *   EMAIL_HOST      = smtp.gmail.com
 *   EMAIL_PORT      = 465 (SSL)
 *   EMAIL_USER      = your-gmail@gmail.com
 *   EMAIL_PASS      = xxxx xxxx xxxx xxxx  (Gmail App Password 16 ký tự)
 *   EMAIL_FROM_NAME = giatsaytienloi
 *   ADMIN_EMAIL     = admin@yourdomain.com
 *   CLIENT_URL      = http://localhost:5173
 *   EMAIL_DEBUG     = false
 * ============================================================
 */

import nodemailer from 'nodemailer';
import net from 'net';

const getGasWebhookUrl = () => (process.env.GAS_EMAIL_WEBHOOK_URL || '').trim();
const getGasSecret = () => (process.env.GAS_EMAIL_SECRET || '').trim();
const getBrevoApiKey = () => (process.env.BREVO_API_KEY || '').trim();
const getResendApiKey = () => (process.env.RESEND_API_KEY || '').trim();

const hasSmtpCreds = () => {
  const user = (process.env.EMAIL_USER || '').trim();
  const pass = (process.env.EMAIL_PASS || '').trim();
  if (!user || !pass) return false;
  if (/your-email|your-gmail|xxxx|replace/i.test(user) || /xxxx|your-|replace/i.test(pass)) {
    return false;
  }
  return true;
};

// ─── Khởi tạo Transporter (Port 465 SSL / 587 STARTTLS) ─────────────────────
const createTransporter = () => {
  const port = parseInt(process.env.EMAIL_PORT) || 465;
  const isSecure = port === 465;
  const debugMode = process.env.EMAIL_DEBUG === 'true';
  const cleanPass = (process.env.EMAIL_PASS || '').replace(/\s+/g, '');

  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: port,
    secure: isSecure, // 465: true (SSL), 587: false (STARTTLS)
    auth: {
      user: process.env.EMAIL_USER,
      pass: cleanPass,
    },
    tls: {
      rejectUnauthorized: true, // Bảo mật tránh tấn công MITM (khắc phục M-03)
    },
    // Trực tiếp kết nối socket IPv4 tránh lỗi treo DNS/IPv6 của Node.js trên Windows
    getSocket(options, callback) {
      const socket = net.connect({
        port: options.port,
        host: options.host,
        family: 4,
      }, () => {
        callback(null, { connection: socket });
      });
      socket.on('error', (err) => callback(err));
    },
    connectionTimeout: 7000,
    greetingTimeout: 7000,
    socketTimeout: 10000,
    debug: debugMode,
    logger: debugMode,
  });
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
const FROM_ADDRESS = () =>
  `"${process.env.EMAIL_FROM_NAME || 'giatsaytienloi'} - Giặt Ủi Chuyên Nghiệp" <${process.env.EMAIL_USER}>`;

// Khớp với EMAIL_USER để SPF, DKIM và DMARC đạt điểm tối đa (tránh rơi vào Spam)
const REPLY_TO = () =>
  process.env.EMAIL_USER || process.env.ADMIN_EMAIL;

const isEmailConfigured = () =>
  Boolean(getGasWebhookUrl() || getBrevoApiKey() || getResendApiKey() || hasSmtpCreds());

/**
 * Gửi email thống nhất ưu tiên HTTPS (cổng 443 — không bị Render Free chặn SMTP),
 * sau đó fallback sang Gmail SMTP khi chạy local/VPS:
 *   1. Google Apps Script Webhook (GAS_EMAIL_WEBHOOK_URL) -> gửi trực tiếp từ Gmail của bạn
 *   2. Brevo HTTP API (BREVO_API_KEY)
 *   3. Resend HTTP API (RESEND_API_KEY)
 *   4. Gmail SMTP (EMAIL_USER + EMAIL_PASS)
 */
const sendEmailUnified = async ({ to, bcc, replyTo, subject, text, html, headers = {}, tag = 'Email' }) => {
  const fromName = process.env.EMAIL_FROM_NAME || 'giatsaytienloi';
  const senderEmail = (process.env.EMAIL_USER || process.env.ADMIN_EMAIL || '').trim();
  const errors = [];

  // 1. Google Apps Script HTTPS Relay (cổng 443)
  const gasUrl = getGasWebhookUrl();
  if (gasUrl) {
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: getGasSecret(),
          to,
          bcc: bcc || '',
          replyTo: replyTo || senderEmail,
          fromName: `${fromName} - Giặt Ủi Chuyên Nghiệp`,
          subject,
          text,
          html,
        }),
        signal: AbortSignal.timeout(8000),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success !== false) {
        console.log(`✅ [${tag}:GAS] Sent to ${to}`);
        return { success: true, provider: 'gas-https', messageId: json?.messageId || `gas-${Date.now()}` };
      }
      errors.push(`GAS(${res.status}): ${json?.error || 'failed'}`);
    } catch (err) {
      errors.push(`GAS: ${err.message}`);
    }
  }

  // 2. Brevo HTTP API (cổng 443)
  const brevoKey = getBrevoApiKey();
  if (brevoKey && senderEmail) {
    try {
      const payload = {
        sender: { name: fromName, email: senderEmail },
        to: [{ email: to }],
        ...(bcc ? { bcc: [{ email: bcc }] } : {}),
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
        subject,
        textContent: text,
        htmlContent: html,
      };
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'api-key': brevoKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.messageId) {
        console.log(`✅ [${tag}:Brevo] Sent to ${to} | MsgID: ${json.messageId}`);
        return { success: true, provider: 'brevo-https', messageId: json.messageId };
      }
      errors.push(`Brevo(${res.status}): ${json?.message || 'failed'}`);
    } catch (err) {
      errors.push(`Brevo: ${err.message}`);
    }
  }

  // 3. Resend HTTP API (cổng 443)
  const resendKey = getResendApiKey();
  if (resendKey) {
    try {
      const resendFrom = (process.env.RESEND_FROM || `${fromName} <onboarding@resend.dev>`).trim();
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [to],
          ...(bcc ? { bcc: [bcc] } : {}),
          ...(replyTo ? { reply_to: replyTo } : {}),
          subject,
          text,
          html,
        }),
        signal: AbortSignal.timeout(8000),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.id) {
        console.log(`✅ [${tag}:Resend] Sent to ${to} | MsgID: ${json.id}`);
        return { success: true, provider: 'resend-https', messageId: json.id };
      }
      errors.push(`Resend(${res.status}): ${json?.message || 'failed'}`);
    } catch (err) {
      errors.push(`Resend: ${err.message}`);
    }
  }

  // 4. Fallback Gmail SMTP (hoạt động tốt ở local/VPS; bị chặn cổng 465/587 trên Render Free)
  if (hasSmtpCreds()) {
    try {
      const transporter = createTransporter();
      const info = await transporter.sendMail({
        from: FROM_ADDRESS(),
        to,
        ...(bcc ? { bcc } : {}),
        ...(replyTo ? { replyTo } : {}),
        subject,
        text,
        html,
        ...(Object.keys(headers).length > 0 ? { headers } : {}),
      });
      console.log(`✅ [${tag}:SMTP] Sent to ${to} | MsgID: ${info.messageId}`);
      return { success: true, provider: 'smtp', messageId: info.messageId };
    } catch (err) {
      errors.push(`SMTP: ${err.message}`);
    }
  }

  const errMsg = errors.join(' | ') || 'Chưa cấu hình phương thức gửi mail hợp lệ';
  console.error(`❌ [${tag}] Failed to ${to}: ${errMsg}`);
  return { success: false, error: errMsg };
};

const sanitizeSubject = (val = '') =>
  String(val).replace(/[\r\n]+/g, ' ').trim().slice(0, 200);

const escapeHtml = (unsafe) => {
  if (unsafe === undefined || unsafe === null) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

const formatCurrency = (amount) => {
  if (!amount && amount !== 0) return 'Chưa xác định';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
};

/**
 * Tạo bản plain text từ dữ liệu yêu cầu báo giá — bắt buộc để chống spam filter
 */
const buildBookingPlainText = (booking) => {
  const shopName  = process.env.EMAIL_FROM_NAME || 'giatsaytienloi';
  const fullName  = `${booking.firstName || ''} ${booking.lastName || ''}`.trim() || 'Quý khách';
  const addressParts = [booking.address, booking.suburb, booking.state].filter(Boolean);
  const fullAddr  = addressParts.length > 0 ? addressParts.join(', ') : (booking.address || 'Chưa cung cấp');
  const isExpress = booking.deliverySpeed === 'express';
  const speedLabel = isExpress 
    ? `Giao hang cap toc 4h-6h (+${formatCurrency(booking.expressFee || 30000)})` 
    : (booking.deliverySpeed === 'scheduled' ? 'Dat giao sau (Theo lich hen)' : 'Giao tieu chuan (24h - Mien phi)');

  let text =
`Xin chao ${fullName},

Cam on ban da gui yeu cau bao gia tai ${shopName}. Yeu cau cua ban da duoc he thong ghi nhan thanh cong!

==================================================
MA DON HANG / YEU CAU BAO GIA: ${booking.orderCode}
==================================================

THONG TIN CHI TIET:
- Khach hang       : ${fullName}
- Email            : ${booking.email}
- So dien thoai    : ${booking.phone || 'Chua cung cap'}
- Dich vu          : ${booking.serviceType || 'Giat Ui Gia Dinh'}
- Nuoc giat / bot  : ${booking.detergent || 'Organic Sinh Hoc (Eco-Friendly)'}
- Nuoc xa vai      : ${booking.softener || 'Huong Oai Huong (Lavender)'}${booking.estimatedWeight ? `
- Khoi luong du kien: ${booking.estimatedWeight}` : ''}
- Phuong thuc giao : ${speedLabel}
- Dia chi nhan     : ${fullAddr}${booking.notes ? `
- Ghi chu them     : ${booking.notes}` : ''}

QUY TRINH TIEP THEO:
1. Doi ngu giatsaytienloi se xem xet va lien he lai trong vong 2 gio kem bao gia ca nhan hoa.
2. Xac nhan thoi gian lay do tan noi theo lich ban da chon.
3. Do duoc giat say chuyen nghiep va giao tra tan tay sach thom, phang phiu.

--------------------------------------------------
Lien he ho tro: ${process.env.ADMIN_EMAIL || process.env.EMAIL_USER || 'thinhvatuan05@gmail.com'} | Hotline: 131 546
${shopName} - Dich vu giat ui & cham soc quan ao chuyen nghiep
`;

  return text;
};

// ─── Base Layout ─────────────────────────────────────────────────────────────
const baseLayout = (title, bodyContent) => `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f0fdfa;font-family:'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;color:#1e293b;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0fdfa;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.04);border:1px solid #ccfbf1;">

          <!-- Header Brand (Teal Gradient theo phong cách giatsaytienloi) -->
          <tr>
            <td style="background:linear-gradient(135deg,#006766 0%,#0d9488 100%);padding:36px 40px;text-align:center;">
              <div style="display:inline-block;background:rgba(255,255,255,0.18);border-radius:50%;padding:14px;margin-bottom:12px;backdrop-filter:blur(4px);">
                <span style="font-size:34px;line-height:1;">🫧</span>
              </div>
              <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:800;letter-spacing:-0.5px;">giatsaytienloi</h1>
              <p style="margin:6px 0 0;color:#ccfbf1;font-size:13px;font-weight:500;">Dịch vụ giặt ủi & chăm sóc vải chuyên nghiệp</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px;">
              ${bodyContent}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;padding:24px 40px;border-top:1px solid #e2e8f0;text-align:center;">
              <p style="margin:0 0 6px;color:#64748b;font-size:12px;font-weight:600;">© 2026 giatsaytienloi. Tất cả quyền được bảo lưu.</p>
              <p style="margin:0 0 8px;color:#94a3b8;font-size:11px;line-height:1.5;">
                Bạn nhận được email này vì đã gửi yêu cầu báo giá dịch vụ giặt ủi tại website giatsaytienloi.<br/>
                Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua thư.
              </p>
              <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.6;">
                📍 TP. Hồ Chí Minh (Sài Gòn) &nbsp;|&nbsp; 
                📞 Hotline: 131 546 &nbsp;|&nbsp; 
                ✉️ <a href="mailto:${escapeHtml(REPLY_TO())}" style="color:#0d9488;text-decoration:none;">${escapeHtml(REPLY_TO())}</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

// ─── Divider giữa các phần ────────────────────────────────────────────────────
const sectionDivider = () =>
  `<hr style="border:none;border-top:1px dashed #cbd5e1;margin:32px 0;" />`;

// ─── Nội dung Email Báo Giá ──────────────────────────────────────────────────
const buildQuoteEmailContent = (booking) => {
  const fullName = `${booking.firstName || ''} ${booking.lastName || ''}`.trim() || 'Quý khách';
  const orderCode = booking.orderCode || 'TL-000000';
  const addressParts = [booking.address, booking.suburb, booking.state].filter(Boolean);
  const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : (booking.address || '—');
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

  const isExpress = booking.deliverySpeed === 'express';
  const isScheduled = booking.deliverySpeed === 'scheduled';
  let deliveryLabel = '🚚 Tiêu chuẩn 24h (Miễn phí)';
  if (isExpress) {
    deliveryLabel = `<span style="color:#d97706;font-weight:700;">⚡ Hỏa tốc 4h-6h (+${formatCurrency(booking.expressFee || 30000)})</span>`;
  } else if (isScheduled) {
    deliveryLabel = '⏰ Đặt giao sau (Theo lịch hẹn) (Miễn phí)';
  }

  const infoRow = (label, value) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;color:#64748b;font-size:14px;width:40%;vertical-align:top;">${label}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;color:#0f172a;font-size:14px;font-weight:600;vertical-align:top;">${value || '—'}</td>
    </tr>
  `;

  return `
    <!-- Lời chào & Tiêu đề -->
    <div style="text-align:center;margin-bottom:24px;">
      <span style="display:inline-block;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;padding:5px 16px;border-radius:9999px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">
        ✓ Yêu Cầu Báo Giá Đã Tiếp Nhận
      </span>
      <h2 style="margin:0 0 8px;color:#0f766e;font-size:22px;font-weight:800;">Xác Nhận Yêu Cầu Báo Giá 🎉</h2>
      <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
        Xin chào <strong>${escapeHtml(fullName)}</strong>,<br/>
        Cảm ơn bạn đã tin tưởng dịch vụ giatsaytienloi. Đội ngũ chuyên viên sẽ liên hệ lại trong vòng <strong>2 giờ</strong> kèm báo giá chi tiết và hướng dẫn nhận đồ.
      </p>
    </div>

    <!-- Hộp hiển thị mã đơn hàng / mã báo giá -->
    <div style="background:linear-gradient(135deg,#f0fdfa,#ccfbf1);border:2px solid #99f6e4;border-radius:14px;padding:20px;text-align:center;margin-bottom:28px;">
      <p style="margin:0 0 6px;color:#0d9488;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;">Mã Đơn / Yêu Cầu Báo Giá</p>
      <p style="margin:0;color:#0f766e;font-size:32px;font-weight:800;letter-spacing:4px;font-family:monospace;">${escapeHtml(orderCode)}</p>
      <p style="margin:8px 0 0;color:#047857;font-size:12px;">Dùng mã này để tra cứu trực tuyến tiến độ đơn giặt</p>
    </div>

    <!-- Bảng chi tiết yêu cầu -->
    <h3 style="margin:0 0 14px;color:#1e293b;font-size:15px;font-weight:700;display:flex;align-items:center;">
      📋 Chi tiết thông tin đã đăng ký
    </h3>

    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
      ${infoRow('👤 Khách hàng', escapeHtml(fullName))}
      ${infoRow('✉️ Email nhận tin', escapeHtml(booking.email))}
      ${infoRow('📱 Số điện thoại', escapeHtml(booking.phone))}
      ${infoRow('🧺 Dịch vụ chọn', escapeHtml(booking.serviceType || 'Giặt Ủi Gia Đình'))}
      ${infoRow('🌿 Nước giặt', escapeHtml(booking.detergent || 'Organic Sinh Học (Eco-Friendly)'))}
      ${infoRow('🌸 Nước xả vải', escapeHtml(booking.softener || 'Hương Oải Hương (Lavender)'))}
      ${booking.estimatedWeight ? infoRow('⚖️ Ước lượng ký đồ', escapeHtml(booking.estimatedWeight)) : ''}
      ${infoRow('🚀 Giao nhận', deliveryLabel)}
      ${infoRow('📍 Địa chỉ nhận đồ', escapeHtml(fullAddress))}
      ${booking.notes ? infoRow('📝 Ghi chú', escapeHtml(booking.notes)) : ''}
    </table>

    <!-- Nút tra cứu nhanh đơn hàng -->
    <div style="text-align:center;margin:24px 0 32px;">
      <a href="${clientUrl}/track-order?code=${encodeURIComponent(orderCode)}" 
         style="display:inline-block;background:linear-gradient(135deg,#006766 0%,#0d9488 100%);color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:10px;font-weight:700;font-size:14px;box-shadow:0 4px 12px rgba(13,148,136,0.35);">
        🔍 Tra Cứu Tiến Độ Đơn Hàng #${escapeHtml(orderCode)}
      </a>
    </div>

    ${sectionDivider()}

    <!-- Quy trình 3 bước tiếp theo -->
    <div style="background:#f8fafc;border-radius:12px;padding:20px;border:1px solid #e2e8f0;">
      <h3 style="margin:0 0 14px;color:#334155;font-size:14px;font-weight:700;">🚀 Quy trình tiếp theo tại giatsaytienloi</h3>
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="width:32px;vertical-align:top;padding-top:2px;">
            <div style="width:24px;height:24px;background:#0d9488;border-radius:50%;text-align:center;line-height:24px;color:#fff;font-size:12px;font-weight:700;">1</div>
          </td>
          <td style="padding:0 0 12px 10px;color:#475569;font-size:13px;line-height:1.5;">
            <strong>Liên hệ & Báo giá chi tiết:</strong> Nhân viên tư vấn xem xét số lượng đồ và gửi bảng giá chính xác trong vòng 2 giờ.
          </td>
        </tr>
        <tr>
          <td style="width:32px;vertical-align:top;padding-top:2px;">
            <div style="width:24px;height:24px;background:#0d9488;border-radius:50%;text-align:center;line-height:24px;color:#fff;font-size:12px;font-weight:700;">2</div>
          </td>
          <td style="padding:0 0 12px 10px;color:#475569;font-size:13px;line-height:1.5;">
            <strong>Lấy đồ tận nhà:</strong> Shipper đến địa chỉ của bạn nhận đồ đúng theo khung giờ và địa điểm đã đăng ký.
          </td>
        </tr>
        <tr>
          <td style="width:32px;vertical-align:top;padding-top:2px;">
            <div style="width:24px;height:24px;background:#0d9488;border-radius:50%;text-align:center;line-height:24px;color:#fff;font-size:12px;font-weight:700;">3</div>
          </td>
          <td style="padding:0 0 0 10px;color:#475569;font-size:13px;line-height:1.5;">
            <strong>Giặt sạch & Giao đồ thơm tho:</strong> Đồ được giặt sấy theo tiêu chuẩn riêng biệt, gấp gọn gàng và giao lại đúng hẹn.
          </td>
        </tr>
      </table>
    </div>
  `;
};

// ─── Build HTML hoàn chỉnh ────────────────────────────────────────────────────
const buildUnifiedEmailHtml = (booking) => {
  const shopName = process.env.EMAIL_FROM_NAME || 'giatsaytienloi';
  const orderCode = booking.orderCode || 'TL-000000';
  // Không dùng [brackets] trong subject — trigger spam filter
  const subject = `${shopName}: Xác nhận yêu cầu báo giá #${orderCode}`;

  const bodyContent = buildQuoteEmailContent(booking);
  return { html: baseLayout(subject, bodyContent), subject };
};

// ══════════════════════════════════════════════════════════════════════════════
// PUBLIC API
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Gửi 1 email duy nhất xác nhận yêu cầu báo giá:
 *   - To   → Email khách hàng (tự động nhận email báo giá)
 *   - BCC  → Admin/Chủ tiệm (tự động nhận bản sao)
 *
 * @param {Object} booking - Booking document từ MongoDB hoặc form payload
 */
export const sendBookingConfirmation = async (booking) => {
  if (!isEmailConfigured()) {
    console.warn('⚠️  [Email] EMAIL_USER hoặc EMAIL_PASS chưa được cấu hình trong .env. Bỏ qua gửi email.');
    return { success: false, reason: 'not_configured' };
  }

  if (!booking || !booking.email) {
    console.warn('⚠️  [Email] Không có email người nhận. Bỏ qua.');
    return { success: false, reason: 'missing_recipient_email' };
  }

  const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
  const { html, subject } = buildUnifiedEmailHtml(booking);
  const plainText = buildBookingPlainText(booking);
  const adminEmailForUnsubscribe = adminEmail || '';

  return sendEmailUnified({
    tag: 'BookingConfirm',
    to: booking.email,
    bcc: adminEmail && adminEmail.toLowerCase() !== booking.email.toLowerCase() ? adminEmail : '',
    replyTo: REPLY_TO(),
    subject,
    text: plainText,
    html,
    headers: {
      ...(adminEmailForUnsubscribe
        ? {
            'List-Unsubscribe': `<mailto:${adminEmailForUnsubscribe}?subject=Unsubscribe>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          }
        : {}),
      'X-Priority': '1',
      'X-MSMail-Priority': 'High',
      Importance: 'high',
      'X-Mailer': 'giatsaytienloi Transactional Mailer v1.0',
    },
  });
};

// Alias chuyên biệt cho yêu cầu báo giá
export const sendQuoteConfirmation = sendBookingConfirmation;

// ──────────────────────────────────────────────────────────────────────────────
// BACKWARD COMPATIBILITY ALIASES
// ──────────────────────────────────────────────────────────────────────────────
export const sendBookingConfirmationToCustomer = (booking) =>
  sendBookingConfirmation(booking);

export const sendNewBookingAlertToAdmin = async () => {
  console.warn('ℹ️  [Email] Admin nhận BCC tự động từ sendBookingConfirmation().');
};

/**
 * Gửi mật khẩu mới về Gmail của khách hàng khi nhấn Quên mật khẩu
 * Gửi từ tài khoản Gmail cấu hình trong .env (thinhvatuan05@gmail.com)
 */
export const sendForgotPasswordEmail = async ({ to, name, newPassword }) => {
  if (!isEmailConfigured()) {
    return {
      success: false,
      notConfigured: true,
      error: 'Dịch vụ gửi email hiện tạm thời chưa được cấu hình.',
    };
  }
  if (!to) {
    return { success: false, error: 'Thiếu email người nhận' };
  }

  const shopName = process.env.EMAIL_FROM_NAME || 'giatsaytienloi';
  const safeName = escapeHtml(name || 'Quý khách');
  const safeEmail = escapeHtml(to);
  const safePwd = escapeHtml(newPassword);

  const subject = `[${shopName}] Cấp lại mật khẩu đăng nhập tài khoản`;
  const plainText = [
    `Xin chào ${name || 'Quý khách'},`,
    '',
    `Hệ thống ${shopName} vừa nhận được yêu cầu cấp lại mật khẩu cho tài khoản: ${to}`,
    `Mật khẩu mới của bạn là: ${newPassword}`,
    '',
    'Vui lòng đăng nhập lại bằng mật khẩu trên và đổi mật khẩu mới trong mục Trang cá nhân để bảo mật.',
    '',
    'Trân trọng,',
    `${shopName} (${process.env.EMAIL_USER || ''})`,
  ].join('\n');

  const html = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;background:#f4fbfb;padding:24px;border-radius:16px;">
        <div style="background:linear-gradient(135deg,#069494 0%,#046e6e 100%);padding:22px 24px;border-radius:14px 14px 0 0;text-align:center;color:#ffffff;">
          <h1 style="margin:0;font-size:22px;font-weight:800;">${escapeHtml(shopName)}</h1>
          <p style="margin:6px 0 0;font-size:13px;opacity:0.9;">Khôi phục mật khẩu tài khoản</p>
        </div>
        <div style="background:#ffffff;padding:24px;border-radius:0 0 14px 14px;border:1px solid #d5ebeb;border-top:none;color:#0f2929;">
          <p style="margin:0 0 12px;font-size:15px;">Xin chào <strong>${safeName}</strong>,</p>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
            Chúng tôi đã tạo mật khẩu mới cho tài khoản <strong>${safeEmail}</strong> theo yêu cầu quên mật khẩu của bạn:
          </p>
          <div style="background:#f0fdfa;border:1.5px dashed #069494;border-radius:12px;padding:16px;text-align:center;margin:0 0 18px;">
            <div style="font-size:12px;color:#0f766e;font-weight:700;text-transform:uppercase;margin-bottom:4px;">Mật khẩu mới của bạn</div>
            <div style="font-size:22px;font-weight:800;letter-spacing:1.2px;color:#046e6e;">${safePwd}</div>
          </div>
          <p style="margin:0 0 12px;font-size:13.5px;line-height:1.55;color:#475569;">
            Hãy sử dụng mật khẩu này để đăng nhập lại, sau đó bạn có thể đổi mật khẩu theo ý muốn trong phần <strong>Chỉnh sửa trang cá nhân</strong>.
          </p>
          <p style="margin:18px 0 0;font-size:12px;color:#64748b;">
            Email được gửi tự động từ ${escapeHtml(process.env.EMAIL_USER || '')}.
          </p>
        </div>
      </div>
    `;

  return sendEmailUnified({
    tag: 'ForgotPassword',
    to,
    replyTo: REPLY_TO(),
    subject,
    text: plainText,
    html,
  });
};

/**
 * Gửi thông báo liên hệ từ khách hàng tới Gmail của Admin (thinhvatuan05@gmail.com)
 */
export const sendAdminContactNotification = async ({ name, email, phone, subject, message }) => {
  if (!isEmailConfigured()) return { success: false, notConfigured: true };
  const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
  if (!adminEmail) return { success: false, error: 'Missing ADMIN_EMAIL' };

  const shopName = process.env.EMAIL_FROM_NAME || 'giatsaytienloi';
  const mailSubject = sanitizeSubject(`[${shopName} - Liên hệ mới] ${subject || 'Tin nhắn từ khách hàng'}`);
  const html = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:580px;margin:0 auto;background:#f4fbfb;padding:20px;border-radius:14px;">
        <div style="background:#069494;color:#ffffff;padding:18px 22px;border-radius:12px 12px 0 0;">
          <h2 style="margin:0;font-size:18px;">📩 Tin nhắn mới gửi tới Admin ${escapeHtml(shopName)}</h2>
        </div>
        <div style="background:#ffffff;padding:20px 22px;border-radius:0 0 12px 12px;border:1px solid #d5ebeb;border-top:none;color:#0f2929;">
          <p style="margin:0 0 8px;"><strong>Khách hàng:</strong> ${escapeHtml(name)}</p>
          <p style="margin:0 0 8px;"><strong>Email:</strong> ${escapeHtml(email)}</p>
          ${phone ? `<p style="margin:0 0 8px;"><strong>Số điện thoại:</strong> ${escapeHtml(phone)}</p>` : ''}
          ${subject ? `<p style="margin:0 0 8px;"><strong>Chủ đề:</strong> ${escapeHtml(subject)}</p>` : ''}
          <div style="margin-top:12px;padding:14px;background:#f8fafc;border-left:4px solid #069494;border-radius:6px;white-space:pre-wrap;line-height:1.6;">${escapeHtml(message)}</div>
        </div>
      </div>
    `;

  return sendEmailUnified({
    tag: 'Contact->Admin',
    to: adminEmail,
    replyTo: email,
    subject: mailSubject,
    text: `Khách hàng: ${name}\nEmail: ${email}\nSĐT: ${phone || 'Không có'}\nChủ đề: ${subject || 'Không có'}\n\nNội dung:\n${message}`,
    html,
  });
};

/**
 * Gửi email thông báo cho khách hàng khi cửa hàng trả lời tin nhắn liên hệ
 */
export const sendStoreReplyEmail = async ({ to, customerName, storeName, replyText, originalMessage }) => {
  if (!isEmailConfigured() || !to) return { success: false, notConfigured: !isEmailConfigured() };

  const brandName = process.env.EMAIL_FROM_NAME || 'giatsaytienloi';
  const displayStore = storeName || brandName;
  const mailSubject = sanitizeSubject(`[${displayStore}] Phản hồi tin nhắn liên hệ của bạn`);
  const html = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:580px;margin:0 auto;background:#f4fbfb;padding:20px;border-radius:14px;">
        <div style="background:#069494;color:#ffffff;padding:18px 22px;border-radius:12px 12px 0 0;">
          <h2 style="margin:0;font-size:18px;">💬 ${escapeHtml(displayStore)} đã trả lời liên hệ của bạn</h2>
        </div>
        <div style="background:#ffffff;padding:20px 22px;border-radius:0 0 12px 12px;border:1px solid #d5ebeb;border-top:none;color:#0f2929;">
          <p style="margin:0 0 12px;">Xin chào <strong>${escapeHtml(customerName || 'Quý khách')}</strong>,</p>
          <p style="margin:0 0 10px;">Cửa hàng <strong>${escapeHtml(displayStore)}</strong> vừa gửi phản hồi cho lời nhắn của bạn:</p>
          <div style="margin:12px 0;padding:14px;background:#e6f7f7;border-left:4px solid #069494;border-radius:8px;white-space:pre-wrap;line-height:1.6;color:#073a3a;">${escapeHtml(replyText)}</div>
          ${originalMessage ? `<p style="margin:14px 0 6px;font-size:12px;color:#64748b;">Tin nhắn bạn đã gửi trước đó:</p><div style="padding:10px 12px;background:#f8fafc;border-radius:8px;font-size:13px;color:#475569;white-space:pre-wrap;">${escapeHtml(originalMessage)}</div>` : ''}
        </div>
      </div>
    `;

  return sendEmailUnified({
    tag: 'StoreReplyEmail',
    to,
    replyTo: REPLY_TO(),
    subject: mailSubject,
    text: `Xin chào ${customerName || 'Quý khách'},\n\n${displayStore} vừa phản hồi tin nhắn của bạn:\n\n${replyText}\n`,
    html,
  });
};
