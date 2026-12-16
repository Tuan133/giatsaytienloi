import { useState, useEffect, lazy, Suspense } from 'react';
import { useAuth } from '../context/AuthContext';
import { useUserLocation } from '../context/LocationContext';
import { searchAddressVN, resolvePlaceDetailVN } from '../utils/geocoding';
import { compressImageFile } from '../utils/imageCompress';
import { updateProfileAPI, changePasswordAPI } from '../services/api';
import { IconCrosshair, IconMap, IconPin, IconSpinner, IconAlert, IconPhone, IconUser, IconLock, IconCamera } from '../components/AppIcons';
import './ProfilePage.css';

const MapPickerModal = lazy(() => import('../components/MapPickerModal'));

const buildFormFromUser = (u) => ({
  name: u?.name || '',
  phone: u?.phone || '',
  avatar: u?.avatar || '',
  address: u?.address || '',
  gender: u?.gender || '',
  birthday: u?.birthday || '',
});

const OrderHistoryPage = () => {
  const { user, logout, updateUser } = useAuth();
  const {
    userLocation,
    locating,
    locWarning,
    detectCurrentLocation,
    setLocationFromAddress,
    setLocationFromMap,
  } = useUserLocation();
  const [mapOpen, setMapOpen] = useState(false);

  const [tab, setTab] = useState('info'); // 'info' | 'password'
  const [profileForm, setProfileForm] = useState(() => buildFormFromUser(user));
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  const [addrSuggestions, setAddrSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    setProfileForm(buildFormFromUser(user));
  }, [user]);

  useEffect(() => {
    if (!showSuggestions) return;
    const q = (profileForm.address || '').trim();
    if (q.length < 3) {
      setAddrSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const list = await searchAddressVN(q, userLocation || undefined);
        setAddrSuggestions(list);
      } catch {
        setAddrSuggestions([]);
      }
    }, 320);
    return () => clearTimeout(timer);
  }, [profileForm.address, showSuggestions, userLocation]);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileMsg({ type: '', text: '' });
    try {
      const dataUrl = await compressImageFile(file, 320, 0.78);
      setProfileForm((p) => ({ ...p, avatar: dataUrl }));
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message || 'Không thể xử lý ảnh đại diện.' });
    }
  };

  const handleDetectAddress = async () => {
    const loc = await detectCurrentLocation({ silent: false });
    if (loc && !loc.isLowAccuracy && loc.address) {
      setProfileForm((p) => ({ ...p, address: loc.address }));
      setShowSuggestions(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileMsg({ type: '', text: '' });
    try {
      const res = await updateProfileAPI(profileForm);
      updateUser(res.data);
      setProfileMsg({ type: 'success', text: 'Đã lưu và đồng bộ trang cá nhân lên hệ thống!' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message || 'Không thể lưu trang cá nhân.' });
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });
    if (pwdForm.newPassword.length < 8) {
      setPwdMsg({ type: 'error', text: 'Mật khẩu mới phải có ít nhất 8 ký tự.' });
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdMsg({ type: 'error', text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }
    setPwdLoading(true);
    try {
      const res = await changePasswordAPI({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwdMsg({ type: 'success', text: res?.message || 'Đổi mật khẩu thành công!' });
    } catch (err) {
      setPwdMsg({ type: 'error', text: err.message || 'Đổi mật khẩu thất bại!' });
    } finally {
      setPwdLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  const displayAvatar = profileForm.avatar || user?.avatar;
  const initialChar = (profileForm.name || user?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <main className="my-orders-page">
      <div className="my-orders-container">

        {/* ─── Sidebar ──────────────────────────────────────────────────────── */}
        <aside className="my-orders-sidebar">
          <div className="sidebar-profile-card">
            <div className="sidebar-avatar" style={{ overflow: 'hidden' }}>
              {displayAvatar ? (
                <img src={displayAvatar} alt={user?.name || 'Avatar'} className="cp-avatar-img" />
              ) : (
                initialChar
              )}
            </div>
            <div style={{ minWidth: 0, width: '100%' }}>
              <p className="sidebar-name">{profileForm.name || user?.name}</p>
              <p className="sidebar-email">{user?.email}</p>
              <span className="sidebar-role-badge">{user?.role}</span>
              {(profileForm.phone || profileForm.address) && (
                <div className="cp-sidebar-meta">
                  {profileForm.phone && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <IconPhone size={13} /> {profileForm.phone}
                    </span>
                  )}
                  {profileForm.address && (
                    <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 5 }}>
                      <IconPin size={13} style={{ marginTop: 2 }} /> <span>{profileForm.address}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <nav className="sidebar-nav">
            <span className="sidebar-nav-item active">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              Chỉnh sửa trang cá nhân
            </span>
            <button className="sidebar-nav-item sidebar-nav-item--danger" onClick={handleLogout}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              Đăng xuất
            </button>
          </nav>
        </aside>

        {/* ─── Main Content: Chỉnh sửa trang cá nhân ────────────────────────── */}
        <div className="my-orders-main">
          <div className="my-orders-header">
            <div>
              <h1 className="my-orders-title">Chỉnh sửa trang cá nhân</h1>
              <p className="my-orders-subtitle">
                Cập nhật ảnh đại diện, thông tin liên hệ và địa chỉ mặc định để đặt dịch vụ nhanh hơn
              </p>
            </div>
          </div>

          <div className="cp-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'info'}
              className={`cp-tab-btn${tab === 'info' ? ' active' : ''}`}
              onClick={() => setTab('info')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <IconUser size={15} /> Thông tin cá nhân
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'password'}
              className={`cp-tab-btn${tab === 'password' ? ' active' : ''}`}
              onClick={() => setTab('password')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <IconLock size={15} /> Đổi mật khẩu
            </button>
          </div>

          {tab === 'info' ? (
            <form className="profile-form" onSubmit={handleProfileSave}>
              {profileMsg.text && (
                <div className={`auth-alert auth-alert--${profileMsg.type}`} role="alert">
                  {profileMsg.text}
                </div>
              )}

              {/* Ảnh đại diện */}
              <div className="cp-avatar-row">
                <div className="cp-avatar-preview">
                  {displayAvatar ? (
                    <img src={displayAvatar} alt="Avatar" className="cp-avatar-img" />
                  ) : (
                    initialChar
                  )}
                </div>
                <div className="cp-avatar-actions">
                  <strong style={{ fontSize: 14, color: '#0f2929' }}>Ảnh đại diện khách hàng</strong>
                  <span style={{ fontSize: 12.5, color: '#64748b' }}>
                    Chọn ảnh JPG/PNG từ thiết bị, hệ thống tự nén gọn và đồng bộ lên tài khoản của bạn.
                  </span>
                  <div className="cp-avatar-btns">
                    <label className="cp-btn-upload" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <input type="file" accept="image/*" hidden onChange={handleAvatarChange} />
                      <IconCamera size={14} /> Tải ảnh lên
                    </label>
                    {profileForm.avatar && (
                      <button
                        type="button"
                        className="cp-btn-remove"
                        onClick={() => setProfileForm((p) => ({ ...p, avatar: '' }))}
                      >
                        Xoá ảnh
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="profile-form-grid">
                <div className="auth-field">
                  <label htmlFor="profile-name" className="auth-label">Họ và tên</label>
                  <div className="auth-input-wrapper">
                    <input
                      id="profile-name"
                      type="text"
                      className="auth-input"
                      required
                      minLength={2}
                      value={profileForm.name}
                      onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Nguyễn Văn A"
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="profile-phone" className="auth-label">Số điện thoại</label>
                  <div className="auth-input-wrapper">
                    <input
                      id="profile-phone"
                      type="tel"
                      className="auth-input"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="0901234567"
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="profile-gender" className="auth-label">Giới tính</label>
                  <div className="auth-input-wrapper">
                    <select
                      id="profile-gender"
                      className="auth-input"
                      value={profileForm.gender}
                      onChange={(e) => setProfileForm((p) => ({ ...p, gender: e.target.value }))}
                    >
                      <option value="">Chưa chọn</option>
                      <option value="female">Nữ</option>
                      <option value="male">Nam</option>
                      <option value="other">Khác</option>
                    </select>
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="profile-birthday" className="auth-label">Ngày sinh</label>
                  <div className="auth-input-wrapper">
                    <input
                      id="profile-birthday"
                      type="date"
                      className="auth-input"
                      value={profileForm.birthday}
                      onChange={(e) => setProfileForm((p) => ({ ...p, birthday: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              {/* Địa chỉ giao nhận mặc định */}
              <div className="auth-field cp-addr-box">
                <div className="cp-addr-top">
                  <label htmlFor="profile-address" className="auth-label" style={{ marginBottom: 0 }}>
                    Địa chỉ nhận / giao đồ mặc định
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="cp-gps-btn"
                      onClick={handleDetectAddress}
                      disabled={locating}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    >
                      {locating ? (
                        <>
                          <IconSpinner size={13} />
                          <span>Đang lấy vị trí...</span>
                        </>
                      ) : (
                        <>
                          <IconCrosshair size={13} />
                          <span>Lấy vị trí hiện tại</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="cp-gps-btn"
                      onClick={() => setMapOpen(true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    >
                      <IconMap size={13} />
                      <span>Bản đồ</span>
                    </button>
                  </div>
                </div>
                <div className="auth-input-wrapper">
                  <input
                    id="profile-address"
                    type="text"
                    className="auth-input"
                    value={profileForm.address}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                    onChange={(e) => {
                      setShowSuggestions(true);
                      setProfileForm((p) => ({ ...p, address: e.target.value }));
                    }}
                    placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                  />
                </div>
                {showSuggestions && addrSuggestions.length > 0 && (
                  <div className="cp-suggestions">
                    {addrSuggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="cp-suggestion-item"
                        onMouseDown={async (e) => {
                          e.preventDefault();
                          setProfileForm((p) => ({ ...p, address: item.shortLabel }));
                          setShowSuggestions(false);
                          setAddrSuggestions([]);
                          const detail = await resolvePlaceDetailVN(item);
                          if (detail && typeof detail.lat === 'number' && typeof detail.lng === 'number') {
                            setLocationFromAddress({
                              lat: detail.lat,
                              lng: detail.lng,
                              address: item.shortLabel || detail.address,
                            });
                          }
                        }}
                      >
                        <IconPin size={14} style={{ color: '#069494' }} /> <span>{item.shortLabel}</span>
                      </button>
                    ))}
                  </div>
                )}
                {locWarning && (
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: '#92400e', background: '#fef3c7', padding: '6px 10px', borderRadius: 8, border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <IconAlert size={14} /> <span>{locWarning}</span>
                  </p>
                )}
              </div>

              <div className="auth-field">
                <label className="auth-label">Email tài khoản</label>
                <div className="auth-input-wrapper">
                  <input
                    type="email"
                    className="auth-input"
                    value={user?.email || ''}
                    disabled
                    style={{ opacity: 0.6, cursor: 'not-allowed' }}
                  />
                </div>
                <p style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>Email đăng nhập cố định</p>
              </div>

              <button
                type="submit"
                className="auth-btn-submit"
                disabled={profileLoading}
                style={{ maxWidth: 280 }}
              >
                {profileLoading ? <><span className="auth-spinner" /> Đang lưu...</> : 'Lưu thay đổi'}
              </button>
            </form>
          ) : (
            <form className="profile-form" onSubmit={handlePasswordSave} style={{ maxWidth: 460 }}>
              {pwdMsg.text && (
                <div className={`auth-alert auth-alert--${pwdMsg.type}`} role="alert">
                  {pwdMsg.text}
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="cur-pwd" className="auth-label">Mật khẩu hiện tại</label>
                <div className="auth-input-wrapper">
                  <input
                    id="cur-pwd"
                    type="password"
                    className="auth-input"
                    required
                    value={pwdForm.currentPassword}
                    onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                    placeholder="Nhập mật khẩu hiện tại"
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="new-pwd" className="auth-label">Mật khẩu mới</label>
                <div className="auth-input-wrapper">
                  <input
                    id="new-pwd"
                    type="password"
                    className="auth-input"
                    required
                    minLength={6}
                    value={pwdForm.newPassword}
                    onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                    placeholder="Tối thiểu 6 ký tự"
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="confirm-pwd" className="auth-label">Xác nhận mật khẩu mới</label>
                <div className="auth-input-wrapper">
                  <input
                    id="confirm-pwd"
                    type="password"
                    className="auth-input"
                    required
                    minLength={6}
                    value={pwdForm.confirmPassword}
                    onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                    placeholder="Nhập lại mật khẩu mới"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="auth-btn-submit"
                disabled={pwdLoading}
                style={{ maxWidth: 260 }}
              >
                {pwdLoading ? <><span className="auth-spinner" /> Đang cập nhật...</> : 'Cập nhật mật khẩu'}
              </button>
            </form>
          )}
        </div>
      </div>
      {mapOpen && (
        <Suspense fallback={null}>
          <MapPickerModal
            open={mapOpen}
            onClose={() => setMapOpen(false)}
            initialLat={userLocation && !userLocation.isLowAccuracy ? userLocation.lat : undefined}
            initialLng={userLocation && !userLocation.isLowAccuracy ? userLocation.lng : undefined}
            initialAddress={profileForm.address || ''}
            isVi
            onConfirm={({ lat, lng, address }) => {
              setLocationFromMap({ lat, lng, address });
              setProfileForm((p) => ({ ...p, address }));
            }}
          />
        </Suspense>
      )}
    </main>
  );
};

export default OrderHistoryPage;
