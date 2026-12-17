import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { forgotPasswordAPI } from '../services/api';
import { IconCheckCircle } from '../components/AppIcons';

const EyeIcon = ({ open }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {open ? (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ) : (
      <>
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </>
    )}
  </svg>
);

const LockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const MailIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
);

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loading: authLoading } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotResult, setForgotResult] = useState(null); // { type: 'ok' | 'err', text: '' }

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    const targetEmail = (forgotEmail || '').trim();
    if (!targetEmail) {
      setForgotResult({ type: 'err', text: 'Vui lòng nhập email tài khoản của bạn!' });
      return;
    }
    setForgotLoading(true);
    setForgotResult(null);
    try {
      const res = await forgotPasswordAPI(targetEmail);
      setForgotResult({
        type: 'ok',
        text: res?.message || `Mật khẩu mới đã được gửi từ thinhvatuan05@gmail.com tới ${targetEmail}.`,
      });
    } catch (err) {
      setForgotResult({
        type: 'err',
        text: err?.message || 'Không thể gửi email cấp lại mật khẩu lúc này!',
      });
    } finally {
      setForgotLoading(false);
    }
  };

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu!');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await login(form.email, form.password);
      if (data.user.role === 'ADMIN' || data.user.role === 'STAFF') {
        navigate('/admin', { replace: true });
      } else if (data.user.role === 'STORE') {
        navigate('/store-portal', { replace: true });
      } else if (data.user.role === 'SHIPPER') {
        navigate('/shipper-portal', { replace: true });
      } else if (location.state?.from === '/chat') {
        navigate('/chat', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return null;

  return (
    <main className="auth-page">
      {/* Background decoration */}
      <div className="auth-bg-blur auth-bg-blur--1" />
      <div className="auth-bg-blur auth-bg-blur--2" />

      <div className="auth-card">
        {/* Header */}
        <div className="auth-card__header">
          <Link to="/" className="auth-logo">
            <img
              src="/logo-full.png"
              alt="Giatsaytienloi.com — Express Laundry Service"
              style={{ width: 120, height: 'auto', display: 'block' }}
            />
          </Link>
          <h1 className="auth-card__title">{forgotMode ? 'Quên mật khẩu?' : 'Chào Mừng'}</h1>
          {forgotMode && (
            <p className="auth-card__subtitle">
              Nhập Gmail đã đăng ký để hệ thống (thinhvatuan05@gmail.com) gửi mật khẩu mới về hộp thư của bạn
            </p>
          )}
        </div>

        {forgotMode ? (
          <form className="auth-form" onSubmit={handleForgotSubmit} noValidate>
            {forgotResult && (
              <div
                role="alert"
                className={forgotResult.type === 'err' ? 'auth-alert auth-alert--error' : undefined}
                style={
                  forgotResult.type === 'ok'
                    ? {
                        background: '#ecfdf5',
                        border: '1px solid #6ee7b7',
                        color: '#065f46',
                        padding: '12px 14px',
                        borderRadius: 12,
                        fontSize: 13.5,
                        fontWeight: 600,
                        lineHeight: 1.5,
                        marginBottom: 14,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                      }
                    : undefined
                }
              >
                {forgotResult.type === 'ok' && <IconCheckCircle size={17} style={{ marginTop: 2 }} />}
                <span>{forgotResult.text}</span>
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="forgot-email" className="auth-label">Gmail đã đăng ký</label>
              <div className="auth-input-wrapper">
                <span className="auth-input-icon"><MailIcon /></span>
                <input
                  id="forgot-email"
                  type="email"
                  className="auth-input"
                  placeholder="example@gmail.com"
                  value={forgotEmail}
                  onChange={(e) => {
                    setForgotEmail(e.target.value);
                    if (forgotResult) setForgotResult(null);
                  }}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="auth-btn-submit"
              disabled={forgotLoading}
            >
              {forgotLoading ? (
                <>
                  <span className="auth-spinner" />
                  Đang gửi mật khẩu về Gmail...
                </>
              ) : 'Gửi mật khẩu về Gmail'}
            </button>

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setForgotResult(null);
              }}
              style={{
                width: '100%',
                marginTop: 10,
                padding: '10px 14px',
                borderRadius: 12,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontWeight: 600,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              ← Quay lại đăng nhập
            </button>
          </form>
        ) : (
        /* Form */
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {location.state?.requireAuthNotice && !error && (
            <div
              role="status"
              style={{
                background: '#e6f6f6',
                border: '1px solid #99e0e0',
                color: '#046e6e',
                padding: '10px 14px',
                borderRadius: 10,
                fontSize: 13.5,
                fontWeight: 500,
                lineHeight: 1.45,
                marginBottom: 14,
              }}
            >
              {location.state?.authNotice || 'Vui lòng đăng nhập hoặc đăng ký tài khoản để tự động điền thông tin và hoàn tất đặt lịch.'}
            </div>
          )}

          {error && (
            <div className="auth-alert auth-alert--error" role="alert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {error}
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="login-email" className="auth-label">Email</label>
            <div className="auth-input-wrapper">
              <span className="auth-input-icon"><MailIcon /></span>
              <input
                id="login-email"
                type="email"
                name="email"
                className="auth-input"
                placeholder="email@example.com"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor="login-password" className="auth-label">Mật khẩu</label>
            <div className="auth-input-wrapper">
              <span className="auth-input-icon"><LockIcon /></span>
              <input
                id="login-password"
                type={showPwd ? 'text' : 'password'}
                name="password"
                className="auth-input"
                placeholder="Nhập mật khẩu"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="auth-pwd-toggle"
                onClick={() => setShowPwd(v => !v)}
                aria-label={showPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                <EyeIcon open={showPwd} />
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <button
                type="button"
                onClick={() => {
                  setForgotEmail(form.email || '');
                  setForgotResult(null);
                  setForgotMode(true);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#069494',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Quên mật khẩu?
              </button>
            </div>
          </div>

          <button
            type="submit"
            id="login-submit"
            className="auth-btn-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="auth-spinner" />
                Đang đăng nhập...
              </>
            ) : 'Đăng Nhập'}
          </button>
        </form>
        )}

        {/* Footer */}
        <div className="auth-card__footer">
          <p>Chưa có tài khoản? <Link to="/register" state={location.state} className="auth-link">Đăng ký ngay</Link></p>
          <p style={{ marginTop: 8 }}>
            <Link to="/" className="auth-link-muted">← Quay về trang chủ</Link>
          </p>
        </div>
      </div>
    </main>
  );
};

export default LoginPage;
