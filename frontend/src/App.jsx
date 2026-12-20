import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import Header from './components/Header';
import Footer from './components/Footer';
import PrivateRoute from './components/PrivateRoute';
import HomePage from './pages/HomePage';
import { IconSearch } from './components/AppIcons';

const BookingPage = lazy(() => import('./pages/BookingPage'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const SupportChatPage = lazy(() => import('./pages/SupportChatPage'));
const SupportChatPanel = lazy(() => import('./components/SupportChatPanel'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const OrderHistoryPage = lazy(() => import('./pages/OrderHistoryPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const StorePortalPage = lazy(() => import('./pages/StorePortalPage'));
const ShipperPortalPage = lazy(() => import('./pages/ShipperPortalPage'));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage'));
const StorePage = lazy(() => import('./pages/StorePage'));
const AllStoresPage = lazy(() => import('./pages/AllStoresPage'));

function PageFallback() {
  return (
    <div
      aria-busy="true"
      style={{
        minHeight: '55vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: 34,
          height: 34,
          borderRadius: '50%',
          border: '3px solid #d5ebeb',
          borderTopColor: '#069494',
          animation: 'tlSpin 0.65s linear infinite',
        }}
      />
      <style>{'@keyframes tlSpin { to { transform: rotate(360deg); } }'}</style>
    </div>
  );
}


function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    try {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
    } catch {
      // ignore if restricted
    }
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname, hash]);
  return null;
}

function BackToTop() {
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);
  const tickingRef = useRef(false);

  useEffect(() => {
    const handler = () => {
      if (tickingRef.current) return;
      tickingRef.current = true;
      window.requestAnimationFrame(() => {
        const shouldShow = window.scrollY > 300;
        if (shouldShow !== visibleRef.current) {
          visibleRef.current = shouldShow;
          setVisible(shouldShow);
        }
        tickingRef.current = false;
      });
    };
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <button
      className={`back-to-top ${visible ? 'visible' : ''}`}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Quay lại đầu trang"
      title="Quay lại đầu trang"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 15l-6-6-6 6"/>
      </svg>
    </button>
  );
}

function ChatWidget() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  const [chatMode, setChatMode] = useState('menu'); // 'menu' | 'live'

  useEffect(() => {
    if (!isAuthenticated && chatMode === 'live') {
      setChatMode('menu');
    }
  }, [isAuthenticated, chatMode]);

  const handleOpenLiveChat = () => {
    if (!isAuthenticated) {
      setIsOpen(false);
      navigate('/login', {
        state: {
          from: '/chat',
          requireAuthNotice: true,
          authNotice: 'Vui lòng đăng nhập để nhắn tin trực tiếp với giatsaytienloi.',
        },
      });
      return;
    }
    setChatMode('live');
  };

  return (
    <div className="chat-widget">
      {isOpen && (
        <div className="chat-box" style={chatMode === 'live' ? { width: 350, maxWidth: 'calc(100vw - 24px)' } : undefined}>
          <div className="chat-box-header">
            {chatMode === 'live' ? (
              <button
                type="button"
                onClick={() => setChatMode('menu')}
                aria-label="Quay lại"
                style={{
                  border: 'none',
                  background: 'rgba(255,255,255,0.2)',
                  color: '#ffffff',
                  borderRadius: 8,
                  padding: '5px 9px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                ←
              </button>
            ) : (
              <div className="chat-box-avatar">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
              </div>
            )}
            <div>
              <div className="chat-box-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {chatMode === 'live' ? 'Nhắn tin giatsaytienloi' : 'Hỗ trợ giatsaytienloi'}
              </div>
              <div className="chat-box-status">
                <span className="online-dot"></span> {chatMode === 'live' ? 'Admin trực tuyến realtime' : 'Đang trực tuyến'}
              </div>
            </div>
            <button className="chat-box-close" onClick={() => setIsOpen(false)}>✕</button>
          </div>
          {chatMode === 'live' ? (
            <Suspense fallback={<div style={{ padding: 24, textAlign: 'center', fontSize: 13 }}>Đang mở khung chat...</div>}>
              <SupportChatPanel compact />
            </Suspense>
          ) : (
            <div className="chat-box-body">
              <p className="chat-box-welcome">Xin chào! Chúng tôi có thể hỗ trợ gì cho bạn hôm nay?</p>
              <div className="chat-quick-actions">
                <Link to="/stores" className="chat-action-btn" onClick={() => setIsOpen(false)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, color: 'var(--primary)' }}>
                    <rect x="3" y="2" width="18" height="20" rx="3"/>
                    <circle cx="12" cy="13" r="4.5"/>
                    <path d="M12 10.5a2.5 2.5 0 0 0-2.5 2.5"/>
                  </svg>
                  Đặt dịch vụ giặt sấy
                </Link>
                <button
                  type="button"
                  className="chat-action-btn"
                  onClick={handleOpenLiveChat}
                  style={{ width: '100%', textAlign: 'left', fontWeight: 700, color: '#046e6e' }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, color: 'var(--primary)' }}>
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  Nhắn tin giatsaytienloi
                </button>
                <a href="tel:0789958308" className="chat-action-btn primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  Hotline 1: 0789 958 308
                </a>
                <a href="tel:0843511797" className="chat-action-btn primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  Hotline 2: 0843 511 797
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {!isOpen && showTooltip && (
        <div className="chat-bubble">
          <span className="online-dot"></span> Trò chuyện với chúng tôi
        </div>
      )}

      <div className="chat-btn-wrapper">
        <div className="chat-btn-pulse"></div>
        <span className="chat-online-badge"></span>
        <button
          className="chat-btn"
          onClick={() => {
            setIsOpen(!isOpen);
            setShowTooltip(false);
          }}
          aria-label="Chat"
        >
          {isOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          ) : (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(255,255,255,0.18)"/>
              <circle cx="9" cy="11.5" r="1.2" fill="currentColor"/>
              <circle cx="12" cy="11.5" r="1.2" fill="currentColor"/>
              <circle cx="15" cy="11.5" r="1.2" fill="currentColor"/>
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

function AppLayout() {
  const { isStore, isShipper, isAdminOrStaff, loading } = useAuth();

  if (!loading && isStore) {
    return (
      <>
        <ScrollToTop />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route
              path="/store-portal"
              element={
                <PrivateRoute roles={['STORE']}>
                  <StorePortalPage />
                </PrivateRoute>
              }
            />
            <Route path="*" element={<Navigate to="/store-portal" replace />} />
          </Routes>
        </Suspense>
      </>
    );
  }

  if (!loading && isShipper) {
    return (
      <>
        <ScrollToTop />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route
              path="/shipper-portal"
              element={
                <PrivateRoute roles={['SHIPPER']}>
                  <ShipperPortalPage />
                </PrivateRoute>
              }
            />
            <Route path="*" element={<Navigate to="/shipper-portal" replace />} />
          </Routes>
        </Suspense>
      </>
    );
  }

  if (!loading && isAdminOrStaff) {
    return (
      <>
        <ScrollToTop />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route
              path="/admin"
              element={
                <PrivateRoute roles={['ADMIN', 'STAFF']}>
                  <AdminPage />
                </PrivateRoute>
              }
            />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </>
    );
  }

  return (
    <LocationProvider>
      <ScrollToTop />
      <Header />

      <Suspense fallback={<PageFallback />}>
        <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/chat" element={
          <PrivateRoute requireAuthNotice authNotice="Vui lòng đăng nhập để nhắn tin trực tiếp với giatsaytienloi.">
            <SupportChatPage />
          </PrivateRoute>
        } />
        <Route path="/pricing" element={
          <PrivateRoute requireAuthNotice authNotice="Vui lòng đăng nhập để nhắn tin trực tiếp với giatsaytienloi.">
            <SupportChatPage />
          </PrivateRoute>
        } />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/track-order" element={<TrackOrderPage />} />
        <Route path="/stores" element={<AllStoresPage />} />
        <Route path="/stores/:id" element={<StorePage />} />

        {/* ── Auth Routes ── */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* ── Protected: Customer profile & redirect old /my-orders ── */}
        <Route path="/profile" element={
          <PrivateRoute roles={['CUSTOMER']}>
            <OrderHistoryPage />
          </PrivateRoute>
        } />
        <Route path="/my-orders" element={<Navigate to="/track-order" replace />} />

        {/* ── Protected: Store Portal ── */}
        <Route path="/store-portal" element={
          <PrivateRoute roles={['STORE']}>
            <StorePortalPage />
          </PrivateRoute>
        } />

        {/* ── Protected: Shipper Portal ── */}
        <Route path="/shipper-portal" element={
          <PrivateRoute roles={['SHIPPER']}>
            <ShipperPortalPage />
          </PrivateRoute>
        } />

        {/* ── Protected: Admin & Staff Portal ── */}
        <Route path="/admin" element={
          <PrivateRoute roles={['ADMIN', 'STAFF']}>
            <AdminPage />
          </PrivateRoute>
        } />

        <Route path="/privacy" element={
          <main style={{ padding: '80px 24px', maxWidth: 800, margin: '0 auto', minHeight: '60vh' }}>
            <h1 style={{ color: 'var(--primary)', fontSize: '2rem', marginBottom: 20 }}>Chính Sách Bảo Mật</h1>
            <p style={{ color: 'var(--text-body)', lineHeight: 1.8 }}>
              giatsaytienloi cam kết bảo vệ thông tin cá nhân và dữ liệu đơn hàng của bạn theo quy định bảo mật hiện hành.
            </p>
          </main>
        } />
        <Route path="/terms" element={
          <main style={{ padding: '80px 24px', maxWidth: 800, margin: '0 auto', minHeight: '60vh' }}>
            <h1 style={{ color: 'var(--primary)', fontSize: '2rem', marginBottom: 20 }}>Điều Khoản & Điều Kiện</h1>
            <p style={{ color: 'var(--text-body)', lineHeight: 1.8 }}>
              Khi sử dụng dịch vụ của giatsaytienloi, bạn đồng ý với các điều khoản và điều kiện dịch vụ.
            </p>
          </main>
        } />
        <Route path="*" element={
          <main style={{ padding: '120px 24px', textAlign: 'center', minHeight: '60vh' }}>
            <div
              style={{
                width: 82,
                height: 82,
                margin: '0 auto 18px',
                borderRadius: '50%',
                background: '#e6f6f6',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconSearch size={38} />
            </div>
            <h1 style={{ color: 'var(--primary)', fontSize: '2rem', marginBottom: 12 }}>Không Tìm Thấy Trang</h1>
            <p style={{ color: 'var(--text-gray)', marginBottom: 28 }}>Trang bạn tìm kiếm không tồn tại.</p>
            <Link to="/" className="btn btn-primary">Trở Về Trang Chủ</Link>
          </main>
        } />
        </Routes>
      </Suspense>

      <Footer />
      <BackToTop />
      <ChatWidget />
    </LocationProvider>
  );
}

function AccountScopedLayout() {
  const { user } = useAuth();
  const accountKey = user?.id ? `${user.role || 'USER'}:${user.id}` : 'GUEST';
  return <AppLayout key={accountKey} />;
}

function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <BrowserRouter>
          <AccountScopedLayout />
        </BrowserRouter>
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;



