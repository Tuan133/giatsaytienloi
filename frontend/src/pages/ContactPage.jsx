import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { submitContactAPI } from '../services/api';
import { normalizeVNPhone, isValidVNPhone } from '../utils/phone';
import { IconAlert, IconLock } from '../components/AppIcons';

const ContactPage = () => {
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    message: '',
  });

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const rawPhone = form.phone.trim();
    if (rawPhone && !isValidVNPhone(rawPhone)) {
      setErrorMessage(
        lang === 'vi'
          ? 'Số điện thoại không hợp lệ! Vui lòng nhập số Việt Nam (VD: 0901234567, +84901234567 hoặc 843511797).'
          : 'Invalid phone number! Please enter a valid Vietnamese phone number.'
      );
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      await submitContactAPI({
        ...form,
        phone: rawPhone ? normalizeVNPhone(rawPhone) : '',
      });
      setSubmitted(true);
    } catch (err) {
      setErrorMessage(err.message || 'Gửi lời nhắn thất bại. Vui lòng thử lại!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <div className="page-hero">
        <div className="container">
          <h1>{t.contactPage.heroTitle}</h1>
          <p>{t.contactPage.heroSubtitle}</p>
        </div>
      </div>

      <section className="contact-page">
        <div className="container">
          <div className="contact-grid">
            {/* Info */}
            <div className="contact-info">
              <h2>{t.contactPage.infoTitle}</h2>
              <p>{t.contactPage.infoDesc}</p>
              <div className="contact-details">
                {[
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                      </svg>
                    ),
                    title: lang === 'vi' ? 'Điện thoại' : 'Call Us',
                    text: (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <a href="tel:0789958308" style={{ color: 'inherit', textDecoration: 'none', fontWeight: 600 }}>0789 958 308</a>
                        <a href="tel:0843511797" style={{ color: 'inherit', textDecoration: 'none', fontWeight: 600 }}>0843 511 797</a>
                      </div>
                    )
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="20" height="16" x="2" y="4" rx="2"/>
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                      </svg>
                    ),
                    title: 'Email',
                    text: 'thinhvatuan05@gmail.com'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <polyline points="12 6 12 12 16 14"/>
                      </svg>
                    ),
                    title: lang === 'vi' ? 'Giờ làm việc' : 'Office Hours',
                    text: lang === 'vi' ? '07:00 – 22:00 (Hằng ngày)' : '07:00 – 22:00 (Daily)'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
                        <circle cx="12" cy="10" r="3"/>
                      </svg>
                    ),
                    title: lang === 'vi' ? 'Khu vực phục vụ' : 'Service Area',
                    text: lang === 'vi' ? 'Toàn khu vực TP. Hồ Chí Minh (Sài Gòn)' : 'All districts across Ho Chi Minh City (Sài Gòn)'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="1" y="3" width="15" height="13" rx="2"/>
                        <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
                        <circle cx="5.5" cy="18.5" r="2.5"/>
                        <circle cx="18.5" cy="18.5" r="2.5"/>
                      </svg>
                    ),
                    title: lang === 'vi' ? 'Giao nhận' : 'Delivery',
                    text: lang === 'vi' ? 'Giao & nhận hàng tận nơi Toàn Sài Gòn' : 'Doorstep pick-up & delivery across Sài Gòn'
                  },
                ].map(d => (
                  <div key={d.title} className="contact-detail">
                    <div className="contact-detail-icon">{d.icon}</div>
                    <div className="contact-detail-text">
                      <strong>{d.title}</strong>
                      <div>{d.text}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Actions */}
              <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button className="btn btn-primary" onClick={() => navigate('/stores')} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
                    <path d="M5 3v4"/>
                    <path d="M19 17v4"/>
                  </svg>
                  {t.hero.btnQuote}
                </button>
                <a href="tel:0789958308" className="btn btn-cyan" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  {lang === 'vi' ? 'Gọi 0789 958 308' : 'Call 0789 958 308'}
                </a>
                <a href="tel:0843511797" className="btn btn-cyan" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  {lang === 'vi' ? 'Gọi 0843 511 797' : 'Call 0843 511 797'}
                </a>
              </div>
            </div>

            {/* Form */}
            <div className="contact-form-card">
              {!isAuthenticated || !user ? (
                <div style={{ textAlign: 'center', padding: '40px 16px' }}>
                  <div
                    style={{
                      width: 60,
                      height: 60,
                      margin: '0 auto 16px',
                      borderRadius: '50%',
                      background: '#e0f5f5',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconLock size={28} />
                  </div>
                  <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)', marginBottom: 10 }}>
                    {lang === 'vi' ? 'Đăng nhập để gửi liên hệ' : 'Sign in to send a message'}
                  </h3>
                  <p style={{ color: 'var(--text-gray)', marginBottom: 24, lineHeight: 1.6, maxWidth: 400, marginInline: 'auto' }}>
                    {lang === 'vi'
                      ? 'Vui lòng đăng nhập hoặc đăng ký tài khoản khách hàng để gửi tin nhắn liên hệ tới hệ thống giatsaytienloi.'
                      : 'Please sign in or create an account to send a message to giatsaytienloi.'}
                  </p>
                  <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Link
                      to="/login"
                      state={{
                        from: '/contact',
                        requireAuthNotice: true,
                        authNotice:
                          lang === 'vi'
                            ? 'Vui lòng đăng nhập hoặc đăng ký tài khoản để gửi liên hệ.'
                            : 'Please sign in or register to send a contact message.',
                      }}
                      className="btn btn-primary"
                    >
                      {lang === 'vi' ? 'Đăng nhập' : 'Sign in'}
                    </Link>
                    <Link
                      to="/register"
                      state={{ from: '/contact' }}
                      className="btn btn-outline"
                    >
                      {lang === 'vi' ? 'Đăng ký tài khoản' : 'Create account'}
                    </Link>
                  </div>
                </div>
              ) : submitted ? (
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                  <div className="contact-success-icon-box">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                      <polyline points="22 4 12 14.01 9 11.01"/>
                    </svg>
                  </div>
                  <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary)', marginBottom: 12 }}>
                    {t.contactPage.successTitle}
                  </h3>
                  <p style={{ color: 'var(--text-gray)', marginBottom: 24 }}>
                    {t.contactPage.successDesc}
                  </p>
                  <button className="btn btn-primary" onClick={() => { setSubmitted(false); setForm({ name: '', email: '', phone: '', subject: '', message: '' }); }}>
                    {lang === 'vi' ? 'Gửi Tin Nhắn Khác' : 'Send Another Message'}
                  </button>
                </div>
              ) : (
                <>
                  <h3>{t.contactPage.formTitle}</h3>
                  <p style={{ margin: '-6px 0 16px', fontSize: 13.5, color: '#4a7272' }}>
                    {lang === 'vi'
                      ? 'Tin nhắn của bạn sẽ được gửi trực tiếp tới Admin giatsaytienloi.'
                      : 'Your message will be sent directly to giatsaytienloi Admin.'}
                  </p>
                  <form onSubmit={handleSubmit}>
                    <div className="form-row">
                      <div className="form-group">
                        <label>{t.contactPage.fullName} <span className="required-star">*</span></label>
                        <input name="name" value={form.name} onChange={handle} required placeholder="Nguyễn Văn A" />
                      </div>
                      <div className="form-group">
                        <label>{t.bookingPage.phone}</label>
                        <input name="phone" type="tel" value={form.phone} onChange={handle} placeholder="0909 000 000" />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>{t.bookingPage.email} <span className="required-star">*</span></label>
                      <input name="email" type="email" value={form.email} onChange={handle} required placeholder="email@example.com" />
                    </div>
                    <div className="form-group">
                      <label>{t.contactPage.subject}</label>
                      <select name="subject" value={form.subject} onChange={handle}>
                        <option value="">-- {lang === 'vi' ? 'Chọn chủ đề' : 'Select subject'} --</option>
                        <option>{lang === 'vi' ? 'Hỏi về dịch vụ' : 'Service Enquiry'}</option>
                        <option>{lang === 'vi' ? 'Hỏi về giá' : 'Pricing Question'}</option>
                        <option>{lang === 'vi' ? 'Hỏi về nhượng quyền' : 'Franchise Enquiry'}</option>
                        <option>{lang === 'vi' ? 'Góp ý / Phản hồi' : 'Feedback'}</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>{t.contactPage.message} <span className="required-star">*</span></label>
                      <textarea
                        name="message"
                        value={form.message}
                        onChange={handle}
                        required
                        placeholder={lang === 'vi' ? 'Chúng tôi có thể giúp gì cho bạn?' : 'How can we help you?'}
                        style={{ minHeight: 120 }}
                      />
                    </div>
                    {errorMessage && (
                      <div style={{ color: '#dc2626', background: '#fee2e2', padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <IconAlert size={15} />
                        <span>{errorMessage}</span>
                      </div>
                    )}
                    <button type="submit" className="btn-next" disabled={loading} style={{ width: '100%' }}>
                      {loading ? 'Đang gửi...' : t.contactPage.btnSend}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default ContactPage;

