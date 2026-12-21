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

// ─── Khởi tạo Transporter tái sử dụng (Port 465 SSL / 587 STARTTLS) ─────────
let cachedTransporter = null;
const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  const port = parseInt(process.env.EMAIL_PORT) || 465;
  const isSecure = port === 465;
  const debugMode = process.env.EMAIL_DEBUG === 'true';
  const cleanPass = (process.env.EMAIL_PASS || '').replace(/\s+/g, '');

  cachedTransporter = nodemailer.createTransport({
    pool: true,
    maxConnections: 3,
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: port,
    secure: isSecure, // 465: true (SSL), 587: false (STARTTLS)
    auth: {
      user: process.env.EMAIL_USER,
      pass: cleanPass,
    },
    tls: {
      rejectUnauthorized: true,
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
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 6000,
    debug: debugMode,
    logger: debugMode,
  });
  return cachedTransporter;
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
        signal: AbortSignal.timeout(5500),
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
        signal: AbortSignal.timeout(5500),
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
        signal: AbortSignal.timeout(5500),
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

  // 4. Fallback Gmail SMTP (hoạt động tốt ở local/VPS; Render Free chặn cổng 465/587 nên bỏ qua để tránh treo request)
  if (hasSmtpCreds()) {
    if (process.env.RENDER === 'true' && process.env.ALLOW_RENDER_SMTP !== 'true') {
      errors.push('Render Free chặn cổng SMTP 465/587 — cần cấu hình GAS_EMAIL_WEBHOOK_URL, BREVO_API_KEY hoặc RESEND_API_KEY');
    } else {
      try {
        const transporter = getTransporter();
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

// ══════════════════════════════════════════════════════════════════════════════
// PUBLIC API
// ══════════════════════════════════════════════════════════════════════════════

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
