import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { IconUser } from './AppIcons';

const PhoneIcon = () => (
  <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const ChevronDown = () => (
  <svg className="nav-chevron" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const GlobeIcon = () => (
  <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

const Header = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { lang, toggleLanguage, t } = useLanguage();
  const { user, isAuthenticated, isStore, isAdminOrStaff, logout } = useAuth();

  return (
    <>
      <header className="header">
        <nav className="nav">
          {/* Logo */}
          <Link to="/" className="logo">
            <img src="/favicon.png?v=2" alt="Giatsaytienloi.com" className="logo-icon" />
            <div className="logo-text">
              <span>Giatsaytienloi.com</span>
              <span>Express Laundry Service</span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <ul className="nav-links">
            <li>
              <NavLink to="/stores" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                {t.header.services}
              </NavLink>
            </li>
            <li>
              <NavLink to="/track-order" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                {lang === 'vi' ? 'Theo Dõi Đơn Hàng' : 'Track Order'}
              </NavLink>
            </li>
            <li>
              <NavLink to="/contact" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                {t.header.contact}
              </NavLink>
            </li>
            <li>
              <NavLink to="/about" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                {t.header.aboutUs}
              </NavLink>
            </li>
          </ul>

          {/* CTAs + Language & User Menu */}
          <div className="nav-ctas">
            {/* Group 1: Utility (Language + User) */}
            <div className="nav-utility-group">
              <button
                className="lang-btn"
                onClick={toggleLanguage}
                title={lang === 'vi' ? 'Chuyển sang Tiếng Anh (English)' : 'Switch to Vietnamese (Tiếng Việt)'}
                aria-label="Toggle language"
              >
                <GlobeIcon />
                <span className="lang-code">{lang === 'vi' ? 'VN' : 'EN'}</span>
              </button>

              {isAuthenticated ? (
                <div className="user-menu-wrapper">
                  <button
                    className="user-menu-trigger"
                    onClick={() => setUserMenuOpen(v => !v)}
                    aria-label="Menu tài khoản"
                  >
                    <div className="user-avatar-mini" style={{ overflow: 'hidden' }}>
                      {user?.avatar ? (
                        <img
                          src={user.avatar}
                          alt={user?.name || 'Avatar'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit', display: 'block' }}
                        />
                      ) : (
                        user?.name?.charAt(0)?.toUpperCase() || 'U'
                      )}
                    </div>
                    <span className="user-name-mini">{user?.name?.split(' ').pop()}</span>
                    <ChevronDown />
                  </button>
                  {userMenuOpen && (
                    <>
                      <div className="dropdown-backdrop" onClick={() => setUserMenuOpen(false)} />
                      <div className="user-dropdown">
                        <div className="user-dropdown-header">
                          <p className="user-dropdown-name">{user?.name}</p>
                          <p className="user-dropdown-email">{user?.email}</p>
                          <span className={`auth-role-badge auth-role-badge--${user?.role?.toLowerCase()}`}>{user?.role}</span>
                        </div>
                        <div className="user-dropdown-body">
                          {!isAdminOrStaff && !isStore && (
                            <Link to="/profile" className="user-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                              Chỉnh sửa trang cá nhân
                            </Link>
                          )}
                          {isStore && (
                            <Link to="/store-portal" className="user-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
                              Quản lý cửa hàng
                            </Link>
                          )}
                          {isAdminOrStaff && (
                            <Link to="/admin" className="user-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
                              Quản trị Admin
                            </Link>
                          )}
                          <button
                            className="user-dropdown-item user-dropdown-item--danger"
                            onClick={() => { setUserMenuOpen(false); logout(); navigate('/'); }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
                            Đăng xuất
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <button className="btn-login" onClick={() => navigate('/login')}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><polyline points="10 17 15 12 10 7" /><line x1="15" y1="12" x2="3" y2="12" /></svg>
                  <span>Đăng nhập</span>
                </button>
              )}
            </div>

            {/* Subtle Vertical Divider */}
            <div className="nav-divider" aria-hidden="true" />

            {/* Group 2: Action CTAs */}
            <div className="nav-action-group">
              <button className="btn-quote" onClick={() => navigate('/stores')}>
                <CalendarIcon />
                <span>{t.header.requestQuote}</span>
              </button>
              <a href="tel:0789958308" className="btn-phone" title="Hotline: 0789 958 308 · 0843 511 797">
                <PhoneIcon />
                <span>{t.header.phone}</span>
              </a>
            </div>
          </div>

          {/* Mobile Hamburger */}
          <button className="hamburger" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <span /><span /><span />
          </button>
        </nav>

        {/* Mobile Quick Navigation (hiển thị sẵn bên ngoài để khách hàng dễ thấy & chọn) */}
        <div className="mobile-quick-nav" aria-label="Điều hướng nhanh">
          <NavLink to="/stores" className={({ isActive }) => `mobile-quick-pill${isActive ? ' active' : ''}`}>
            {t.header.services}
          </NavLink>
          <NavLink to="/track-order" className={({ isActive }) => `mobile-quick-pill${isActive ? ' active' : ''}`}>
            {lang === 'vi' ? 'Theo Dõi Đơn Hàng' : 'Track Order'}
          </NavLink>
          <NavLink to="/contact" className={({ isActive }) => `mobile-quick-pill${isActive ? ' active' : ''}`}>
            {t.header.contact}
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => `mobile-quick-pill${isActive ? ' active' : ''}`}>
            {t.header.aboutUs}
          </NavLink>
        </div>
      </header>

      {/* Mobile Overlay */}
      <div className={`mobile-overlay ${mobileOpen ? 'open' : ''}`} onClick={() => setMobileOpen(false)} />

      {/* Mobile Menu */}
      <div className={`mobile-menu ${mobileOpen ? 'open' : ''}`}>
        <div className="mobile-menu-header">
          <Link to="/" className="logo" onClick={() => setMobileOpen(false)}>
            <img src="/favicon.png?v=2" alt="Giatsaytienloi.com" className="logo-icon" />
            <div className="logo-text">
              <span>Giatsaytienloi.com</span>
              <span>Express Laundry Service</span>
            </div>
          </Link>
          <button className="mobile-close" onClick={() => setMobileOpen(false)}>✕</button>
        </div>
        <nav>
          {[
            { label: t.header.services, href: '/stores' },
            { label: lang === 'vi' ? 'Theo Dõi Đơn Hàng' : 'Track Order', href: '/track-order' },
            { label: t.header.contact, href: '/contact' },
            { label: t.header.aboutUs, href: '/about' },
          ].map(l => (
            <Link
              key={l.label}
              to={l.href}
              className="mobile-nav-link"
              onClick={() => setMobileOpen(false)}
            >
              {l.label}
            </Link>
          ))}
          <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {isAuthenticated ? (
              <div style={{ padding: '12px 14px', background: 'var(--light-blue)', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary-dark)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconUser size={15} style={{ color: '#069494' }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name || user?.email}</span>
                </div>
                {isStore && (
                  <Link to="/store-portal" className="btn btn-primary" style={{ justifyContent: 'center', fontSize: 12, padding: '9px 12px' }} onClick={() => setMobileOpen(false)}>
                    Quản lý cửa hàng
                  </Link>
                )}
                {isAdminOrStaff && (
                  <Link to="/admin" className="btn btn-primary" style={{ justifyContent: 'center', fontSize: 12, padding: '9px 12px' }} onClick={() => setMobileOpen(false)}>
                    Trang quản trị (Admin)
                  </Link>
                )}
                {!isAdminOrStaff && !isStore && (
                  <Link to="/profile" className="btn btn-primary" style={{ justifyContent: 'center', fontSize: 12, padding: '9px 12px' }} onClick={() => setMobileOpen(false)}>
                    Chỉnh sửa trang cá nhân
                  </Link>
                )}
                <button
                  className="btn btn-danger"
                  style={{ justifyContent: 'center', fontSize: 12, padding: '9px 12px', borderRadius: 8 }}
                  onClick={() => { logout(); setMobileOpen(false); navigate('/'); }}
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                className="btn btn-primary"
                style={{ justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                onClick={() => { navigate('/login'); setMobileOpen(false); }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><polyline points="10 17 15 12 10 7" /><line x1="15" y1="12" x2="3" y2="12" /></svg>
                <span>Đăng nhập</span>
              </button>
            )}
            <button className="lang-btn-mobile" onClick={toggleLanguage}>
              <GlobeIcon /> Ngôn ngữ / Language: <strong>{lang === 'vi' ? 'Tiếng Việt 🇻🇳' : 'English 🇬🇧'}</strong>
            </button>
            <button
              className="btn btn-primary"
              style={{ justifyContent: 'center' }}
              onClick={() => { navigate('/stores'); setMobileOpen(false); }}
            >
              {t.header.requestQuote}
            </button>
            <a href="tel:0789958308" className="btn btn-cyan" style={{ justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <PhoneIcon />
              0789 958 308
            </a>
            <a href="tel:0843511797" className="btn btn-cyan" style={{ justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <PhoneIcon />
              0843 511 797
            </a>
          </div>
        </nav>
      </div>
    </>
  );
};

export default Header;

