import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const Footer = () => {
  const { lang, t } = useLanguage();
  const isVi = lang !== 'en';

  const serviceAreas = [
    { label: isVi ? 'Quận 1 — Bến Nghé' : 'District 1 — Ben Nghe', href: '/stores/store-1' },
    { label: isVi ? 'TP. Thủ Đức — Thảo Điền' : 'Thu Duc City — Thao Dien', href: '/stores/store-2' },
    { label: isVi ? 'Quận 7 — Phú Mỹ Hưng' : 'District 7 — Phu My Hung', href: '/stores/store-3' },
    { label: isVi ? 'Quận Tân Bình' : 'Tan Binh District', href: '/stores/store-4' },
    { label: isVi ? 'Quận 3 — Võ Thị Sáu' : 'District 3 — Vo Thi Sau', href: '/stores/store-5' },
    { label: isVi ? 'Bình Thạnh — Landmark 81' : 'Binh Thanh — Landmark 81', href: '/stores/store-6' },
  ];

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          {/* Brand */}
          <div className="footer-brand">
            <Link
              to="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#ffffff',
                padding: '12px 16px',
                borderRadius: 16,
                boxShadow: '0 6px 18px rgba(0, 0, 0, 0.12)',
                textDecoration: 'none',
              }}
            >
              <img
                src="/logo-full.png"
                alt="Giatsaytienloi.com — Express Laundry Service"
                style={{ width: 124, height: 'auto', display: 'block' }}
              />
            </Link>
            <p className="footer-find">{t.footer.findUs}</p>
            <div className="footer-socials">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon facebook"
                aria-label="Facebook"
              >
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
              </a>
              <a
                href="https://www.instagram.com/tlaundry.by.tnt/"
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon instagram"
                aria-label="Instagram"
              >
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>
              <a
                href="https://tiktok.com"
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon tiktok"
                aria-label="TikTok"
              >
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-5.2-1.74 2.89 2.89 0 0 1 2.31-2.22V8.2a6.34 6.34 0 0 0-5.07 6.18 6.34 6.34 0 0 0 10.86 4.48 6.3 6.3 0 0 0 1.86-4.49v-6.9a8.27 8.27 0 0 0 4.84 1.56v-3.5a4.84 4.84 0 0 1-2.38-.84z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="footer-col">
            <h4>{t.footer.quickLinks}</h4>
            <ul>
              {[
                { label: t.header.services, href: '/services' },
                { label: isVi ? 'Hệ Thống Tiệm Giặt' : 'All Stores', href: '/stores' },
                { label: t.header.contact, href: '/contact' },
                { label: t.header.aboutUs, href: '/about' },
              ].map(l => (
                <li key={l.href}><Link to={l.href}>{l.label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <div className="footer-col">
            <h4>{t.footer.services}</h4>
            <ul>
              {[
                t.header.domestic,
                t.header.ironing,
                t.header.dryCleaning,
                t.header.commercial,
              ].map(s => (
                <li key={s}><Link to="/services">{s}</Link></li>
              ))}
            </ul>
          </div>

          {/* Service Areas */}
          <div className="footer-col">
            <h4>{t.footer.laundryStates}</h4>
            <ul>
              {serviceAreas.map(area => (
                <li key={area.href}><Link to={area.href}>{area.label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div className="footer-col footer-contact-col">
            <h4>{t.footer.contactUs}</h4>
            <div className="footer-contact-info">
              <a href="mailto:thinhvatuan05@gmail.com" className="footer-contact-item">
                <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
                </svg>
                thinhvatuan05@gmail.com
              </a>
              <a href="tel:131546" className="footer-contact-item">
                <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.01L6.6 10.8z"/>
                </svg>
                131 546
              </a>
              <div className="footer-contact-item">
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                {isVi ? 'TP. Hồ Chí Minh (Sài Gòn)' : 'Ho Chi Minh City (Sai Gon)'}
              </div>
              <div className="footer-contact-item">
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
                {isVi ? '07:00 – 22:00 (Hằng ngày)' : '07:00 – 22:00 (Daily)'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="footer-bottom">
        <div className="container">
          <p>
            {t.footer.copyright}
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;


