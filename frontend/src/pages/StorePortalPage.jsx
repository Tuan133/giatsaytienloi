import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { STORES, getStoreGallery, mapsEmbed } from '../data/stores';
import { compressImageFile } from '../utils/imageCompress';
import { searchAddressVN, resolvePlaceDetailVN } from '../utils/geocoding';
import {
  getStoreDashboardAPI,
  getStoreProfileAPI,
  updateStoreProfileAPI,
  getAllContactsAdminAPI,
  resolveContactAPI,
  unresolveContactAPI,
  replyContactAPI,
  changePasswordAPI,
} from '../services/api';
import {
  IconPin,
  IconPhone,
  IconClock,
  IconEdit,
  IconStore,
  IconChat,
  IconLock,
  IconMap,
  IconSettings,
  IconUpload,
  IconLink,
  IconGlobe,
  IconSave,
  IconEye,
  IconRefresh,
} from '../components/AppIcons';
import './StorePortalPage.css';

const MapPickerModal = lazy(() => import('../components/MapPickerModal'));

const BOOKING_SERVICE_CATEGORIES = [
  { id: 'clothes', label: 'Giặt quần áo', desc: 'Giặt sấy & gấp gọn' },
  { id: 'shoes', label: 'Giặt giày & túi', desc: 'Vệ sinh & khử mùi' },
  { id: 'bedding', label: 'Giặt chăn ga gối', desc: 'Diệt khuẩn & thơm lâu' },
  { id: 'dryclean', label: 'Giặt hấp / Đồ hiệu', desc: 'Vest, áo dài, lụa len' },
  { id: 'ironing', label: 'Ủi hơi nước', desc: 'Phẳng nếp, giữ phom' },
  { id: 'express', label: 'Giặt nhanh 2 giờ', desc: 'Xử lý & giao siêu tốc' },
];

const buildInitialFormFromData = (profile, fallbackStore) => {
  const baseGallery = fallbackStore ? getStoreGallery(fallbackStore) : [];
  return {
    name: profile?.name || '',
    phone: profile?.phone || fallbackStore?.phone || '',
    storeName: profile?.storeName || fallbackStore?.name || '',
    storeNameEn: profile?.storeNameEn || fallbackStore?.nameEn || '',
    storeArea: profile?.storeArea || fallbackStore?.area || '',
    storeAreaEn: profile?.storeAreaEn || fallbackStore?.areaEn || '',
    storeAddress: profile?.storeAddress || fallbackStore?.address || '',
    storeLat: typeof profile?.storeLat === 'number' ? profile.storeLat : fallbackStore?.lat ?? '',
    storeLng: typeof profile?.storeLng === 'number' ? profile.storeLng : fallbackStore?.lng ?? '',
    storeEmail: profile?.storeEmail || '',
    storeHours: profile?.storeHours || fallbackStore?.hours || '',
    storeDesc: profile?.storeDesc || '',
    storeDescEn: profile?.storeDescEn || '',
    storeImg: profile?.storeImg || fallbackStore?.img || '',
    storeGallery:
      Array.isArray(profile?.storeGallery) && profile.storeGallery.length > 0
        ? profile.storeGallery
        : baseGallery,
    servicesVi:
      Array.isArray(profile?.servicesVi)
        ? profile.servicesVi
        : fallbackStore?.servicesVi || [],
    servicesEn:
      Array.isArray(profile?.servicesEn)
        ? profile.servicesEn
        : fallbackStore?.servicesEn || [],
    enabledServiceTypes:
      Array.isArray(profile?.enabledServiceTypes)
        ? profile.enabledServiceTypes
        : fallbackStore?.enabledServiceTypes || [],
    fixedTimeSlot: profile?.fixedTimeSlot || '',
    expressFee: typeof profile?.expressFee === 'number' ? String(profile.expressFee) : '',
    isOpen: profile?.isOpen !== false,
  };
};

const StorePortalPage = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();

  const [tab, setTab] = useState('settings'); // 'settings' | 'contacts' | 'account'
  const [stats, setStats] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [contactFilter, setContactFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [savingStore, setSavingStore] = useState(false);
  const [updatingId, setUpdatingId] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyingId, setReplyingId] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'err', text: '' }

  const fallbackBaseStore = STORES.find((s) => s.id === user?.storeId) || null;
  const [storeForm, setStoreForm] = useState(() => buildInitialFormFromData(user, fallbackBaseStore));

  // Inputs phụ cho thêm ảnh URL & thêm tag dịch vụ
  const [coverUrlInput, setCoverUrlInput] = useState('');
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [newTagVi, setNewTagVi] = useState('');
  const [newTagEn, setNewTagEn] = useState('');
  const [locatingCoords, setLocatingCoords] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [showCoverUrl, setShowCoverUrl] = useState(false);
  const [showGalleryUrl, setShowGalleryUrl] = useState(false);

  // Đổi mật khẩu
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  const coverFileRef = useRef(null);
  const galleryFileRef = useRef(null);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    if (type === 'ok') {
      setTimeout(() => {
        setFeedback((cur) => (cur?.text === text ? null : cur));
      }, 4500);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, contactRes, profileRes] = await Promise.all([
        getStoreDashboardAPI(),
        getAllContactsAdminAPI({ limit: 100 }),
        getStoreProfileAPI(),
      ]);
      setStats(dashRes.data);
      setContacts(contactRes.data || []);
      if (profileRes?.success && profileRes.data) {
        const base = STORES.find((s) => s.id === profileRes.data.storeId) || null;
        setStoreForm(buildInitialFormFromData(profileRes.data, base));
        updateUser(profileRes.data);
      }
    } catch (err) {
      showNotice('err', err.message || 'Không thể tải dữ liệu cửa hàng.');
    } finally {
      setLoading(false);
    }
  }, [updateUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ─── Xử lý Liên hệ khách hàng ─────────────────────────────────────────────

  const handleToggleContact = async (contact) => {
    setUpdatingId(contact._id);
    try {
      if (contact.status === 'PROCESSED') {
        await unresolveContactAPI(contact._id);
      } else {
        await resolveContactAPI(contact._id);
      }
      const [dashRes, contactRes] = await Promise.all([
        getStoreDashboardAPI(),
        getAllContactsAdminAPI({ limit: 100 }),
      ]);
      setStats(dashRes.data);
      setContacts(contactRes.data || []);
      showNotice('ok', 'Đã cập nhật trạng thái tin nhắn liên hệ.');
    } catch (err) {
      showNotice('err', err.message || 'Không thể cập nhật trạng thái liên hệ!');
    } finally {
      setUpdatingId('');
    }
  };

  const handleReplyContact = async (contact) => {
    const text = String(replyDrafts[contact._id] || '').trim();
    if (!text) {
      showNotice('err', 'Vui lòng nhập nội dung trả lời khách hàng!');
      return;
    }

    setReplyingId(contact._id);
    try {
      const res = await replyContactAPI(contact._id, text);
      if (res?.data) {
        setContacts((prev) => prev.map((item) => (item._id === contact._id ? res.data : item)));
      }
      setReplyDrafts((prev) => ({ ...prev, [contact._id]: '' }));
      const dashRes = await getStoreDashboardAPI().catch(() => null);
      if (dashRes?.data) setStats(dashRes.data);
      showNotice('ok', 'Đã gửi phản hồi tới khách hàng!');
    } catch (err) {
      showNotice('err', err.message || 'Không thể gửi trả lời lúc này!');
    } finally {
      setReplyingId('');
    }
  };

  // ─── Chỉnh sửa Cửa hàng & Ảnh ──────────────────────────────────────────────
  const onFieldChange = (e) => {
    const { name, value, type, checked } = e.target;
    setStoreForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleQuickToggleOpen = async () => {
    const nextOpen = !storeForm.isOpen;
    setStoreForm((prev) => ({ ...prev, isOpen: nextOpen }));
    try {
      const res = await updateStoreProfileAPI({ ...storeForm, isOpen: nextOpen });
      if (res?.success && res.data) {
        updateUser(res.data);
        showNotice('ok', nextOpen ? 'Cửa hàng đã chuyển sang trạng thái ĐANG MỞ CỬA.' : 'Cửa hàng đã chuyển sang trạng thái TẠM NGHỈ.');
      }
    } catch (err) {
      setStoreForm((prev) => ({ ...prev, isOpen: !nextOpen }));
      showNotice('err', err.message || 'Không thể đổi trạng thái mở cửa!');
    }
  };

  const handleUploadCoverFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 1100, 0.82);
      setStoreForm((prev) => ({
        ...prev,
        storeImg: dataUrl,
        storeGallery: prev.storeGallery.includes(dataUrl)
          ? prev.storeGallery
          : [dataUrl, ...prev.storeGallery].slice(0, 8),
      }));
      showNotice('ok', 'Đã tải ảnh đại diện lên! Nhấn "Lưu toàn bộ thay đổi" để cập nhật lên hệ thống.');
    } catch (err) {
      showNotice('err', err.message);
    }
  };

  const handleApplyCoverUrl = () => {
    const url = coverUrlInput.trim();
    if (!url) return;
    setStoreForm((prev) => ({
      ...prev,
      storeImg: url,
      storeGallery: prev.storeGallery.includes(url)
        ? prev.storeGallery
        : [url, ...prev.storeGallery].slice(0, 8),
    }));
    setCoverUrlInput('');
  };

  const handleUploadGalleryFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const compressed = [];
      for (const file of files.slice(0, 8)) {
        const dataUrl = await compressImageFile(file, 960, 0.78);
        compressed.push(dataUrl);
      }
      setStoreForm((prev) => ({
        ...prev,
        storeGallery: [...prev.storeGallery, ...compressed].slice(0, 8),
      }));
      showNotice('ok', `Đã thêm ${compressed.length} ảnh vào bộ sưu tập! Nhấn "Lưu toàn bộ thay đổi" để lưu.`);
    } catch (err) {
      showNotice('err', err.message);
    }
  };

  const handleAddGalleryUrl = () => {
    const url = galleryUrlInput.trim();
    if (!url) return;
    setStoreForm((prev) => ({
      ...prev,
      storeGallery: prev.storeGallery.includes(url)
        ? prev.storeGallery
        : [...prev.storeGallery, url].slice(0, 8),
    }));
    setGalleryUrlInput('');
  };

  const handleRemoveGalleryPhoto = (idx) => {
    setStoreForm((prev) => {
      const nextGallery = prev.storeGallery.filter((_, i) => i !== idx);
      const removedUrl = prev.storeGallery[idx];
      const nextCover =
        prev.storeImg === removedUrl ? nextGallery[0] || '' : prev.storeImg;
      return { ...prev, storeGallery: nextGallery, storeImg: nextCover };
    });
  };

  const handleSetAsCover = (photoUrl) => {
    setStoreForm((prev) => ({ ...prev, storeImg: photoUrl }));
    showNotice('ok', 'Đã chọn làm ảnh bìa chính của cửa hàng.');
  };

  const handleAddTagVi = () => {
    const val = newTagVi.trim();
    if (!val) return;
    if (!storeForm.servicesVi.includes(val)) {
      setStoreForm((prev) => ({ ...prev, servicesVi: [...prev.servicesVi, val].slice(0, 12) }));
    }
    setNewTagVi('');
  };

  const handleAddTagEn = () => {
    const val = newTagEn.trim();
    if (!val) return;
    if (!storeForm.servicesEn.includes(val)) {
      setStoreForm((prev) => ({ ...prev, servicesEn: [...prev.servicesEn, val].slice(0, 12) }));
    }
    setNewTagEn('');
  };

  const toggleBookingCategory = (catId) => {
    setStoreForm((prev) => {
      const exists = prev.enabledServiceTypes.includes(catId);
      return {
        ...prev,
        enabledServiceTypes: exists
          ? prev.enabledServiceTypes.filter((id) => id !== catId)
          : [...prev.enabledServiceTypes, catId],
      };
    });
  };

  const handleSaveStoreProfile = async (e) => {
    if (e) e.preventDefault();
    if (!storeForm.storeName.trim() || storeForm.storeName.trim().length < 2) {
      showNotice('err', 'Tên cửa hàng phải có ít nhất 2 ký tự!');
      return;
    }
    if (!storeForm.storeAddress.trim() || storeForm.storeAddress.trim().length < 5) {
      showNotice('err', 'Địa chỉ cửa hàng phải có ít nhất 5 ký tự!');
      return;
    }

    setSavingStore(true);
    try {
      const payload = {
        ...storeForm,
        storeNameEn: storeForm.storeNameEn?.trim() || storeForm.storeName.trim(),
        storeAreaEn: storeForm.storeAreaEn?.trim() || storeForm.storeArea.trim(),
        storeDescEn: storeForm.storeDescEn?.trim() || storeForm.storeDesc.trim(),
        storeLat: storeForm.storeLat !== '' && storeForm.storeLat !== null ? Number(storeForm.storeLat) : null,
        storeLng: storeForm.storeLng !== '' && storeForm.storeLng !== null ? Number(storeForm.storeLng) : null,
        expressFee:
          storeForm.expressFee === '' || storeForm.expressFee === null
            ? null
            : Number(storeForm.expressFee) || 0,
      };
      const res = await updateStoreProfileAPI(payload);
      if (res?.success && res.data) {
        updateUser(res.data);
        showNotice('ok', 'Đã lưu toàn bộ thông tin & hình ảnh cửa hàng lên Firebase thành công!');
      }
    } catch (err) {
      showNotice('err', err.message || 'Lưu thông tin cửa hàng thất bại!');
    } finally {
      setSavingStore(false);
    }
  };

  const handleDetectCoordinates = async () => {
    const addr = storeForm.storeAddress.trim();
    if (addr.length < 5) {
      showNotice('err', 'Vui lòng nhập địa chỉ cửa hàng đầy đủ trước khi lấy tọa độ!');
      return;
    }
    setLocatingCoords(true);
    try {
      const results = await searchAddressVN(addr);
      const first = results?.[0];
      const detail = first ? await resolvePlaceDetailVN(first) : null;
      if (detail && typeof detail.lat === 'number' && typeof detail.lng === 'number') {
        setStoreForm((prev) => ({
          ...prev,
          storeLat: Number(detail.lat.toFixed(6)),
          storeLng: Number(detail.lng.toFixed(6)),
        }));
        showNotice('ok', 'Đã tự động cập nhật tọa độ bản đồ theo địa chỉ cửa hàng!');
      } else {
        showNotice('err', 'Chưa tìm thấy tọa độ tự động cho địa chỉ này. Bạn có thể bấm "Ghim bản đồ" hoặc nhập tay.');
      }
    } catch {
      showNotice('err', 'Không thể tra cứu tọa độ lúc này, vui lòng thử lại.');
    } finally {
      setLocatingCoords(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!pwdForm.currentPassword || !pwdForm.newPassword) {
      showNotice('err', 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới!');
      return;
    }
    if (pwdForm.newPassword.length < 8) {
      showNotice('err', 'Mật khẩu mới phải có ít nhất 8 ký tự!');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      showNotice('err', 'Mật khẩu xác nhận không khớp!');
      return;
    }

    setSavingPwd(true);
    try {
      await changePasswordAPI({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showNotice('ok', 'Đổi mật khẩu thành công!');
    } catch (err) {
      showNotice('err', err.message || 'Đổi mật khẩu thất bại!');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const filteredContacts = contacts.filter((c) => {
    if (contactFilter === 'PENDING') return c.status !== 'PROCESSED';
    if (contactFilter === 'PROCESSED') return c.status === 'PROCESSED';
    return true;
  });

  return (
    <div className="spp-shell">
      {/* ─── TOPBAR DÀNH RIÊNG CHO CHỦ CỬA HÀNG (KHÔNG CÓ MENU KHÁCH HÀNG) ─── */}
      <header className="spp-topbar">
        <div className="spp-topbar-inner">
          <div className="spp-brand">
            <div className="spp-brand-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
            <div className="spp-brand-text">
              <strong>giatsaytienloi Store Portal</strong>
              <span>Quản trị riêng cho chủ cửa hàng • {user?.storeId || 'STORE'}</span>
            </div>
          </div>

          <div className="spp-topbar-right">
            <button
              type="button"
              className={`spp-open-pill ${storeForm.isOpen ? 'is-open' : 'is-closed'}`}
              onClick={handleQuickToggleOpen}
              title="Bấm để chuyển nhanh trạng thái Mở cửa / Tạm nghỉ"
            >
              <span>●</span>
              <span>{storeForm.isOpen ? 'Đang mở cửa' : 'Đang tạm nghỉ'}</span>
            </button>

            <div className="spp-user-chip">
              <span className="spp-user-avatar">
                {(storeForm.storeName || user?.name || 'S').charAt(0).toUpperCase()}
              </span>
              <span>{storeForm.name || user?.name || user?.email}</span>
            </div>

            <button type="button" className="spp-logout-btn" onClick={handleLogout}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <div className="spp-container">
        {/* ─── STORE HERO BANNER ─── */}
        <section className="spp-hero">
          <div className="spp-hero-left">
            {storeForm.storeImg ? (
              <img
                src={storeForm.storeImg}
                alt={storeForm.storeName}
                className="spp-hero-thumb"
              />
            ) : (
              <div
                className="spp-hero-thumb"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(255, 255, 255, 0.16)',
                  color: '#ffffff',
                }}
              >
                <IconStore size={28} />
              </div>
            )}
            <div className="spp-hero-info">
              <span className="spp-eyebrow">CỬA HÀNG CỦA BẠN • MÃ {user?.storeId || 'STORE'}</span>
              <h1 className="spp-hero-title">{storeForm.storeName || stats?.store?.storeName || user?.name}</h1>
              <div className="spp-hero-meta">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <IconPin size={14} /> {storeForm.storeAddress || 'Chưa cập nhật địa chỉ'}
                </span>
                {storeForm.phone && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <IconPhone size={14} /> {storeForm.phone}
                  </span>
                )}
                {storeForm.storeHours && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <IconClock size={14} /> {storeForm.storeHours}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="spp-hero-actions">
            <button
              type="button"
              className="spp-hero-btn primary"
              onClick={() => setTab('settings')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <IconEdit size={14} /> Chỉnh sửa cửa hàng & ảnh
            </button>
            <button
              type="button"
              className="spp-hero-btn"
              onClick={loadData}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <IconRefresh size={14} /> Làm mới dữ liệu
            </button>
          </div>
        </section>

        {/* ─── 4 KPI SUMMARY CARDS (THÔNG TIN & LIÊN HỆ CỬA HÀNG) ─── */}
        <section className="spp-kpis">
          {[
            { label: 'Trạng thái tiệm', value: storeForm.isOpen ? 'Đang mở cửa' : 'Tạm nghỉ', color: storeForm.isOpen ? '#059669' : '#dc2626' },
            { label: 'Dịch vụ đang bật', value: (storeForm.enabledServiceTypes || []).length, color: '#069494' },
            { label: 'Hình ảnh cửa hàng', value: new Set([storeForm.storeImg, ...(storeForm.storeGallery || [])].filter(Boolean)).size, color: '#2563eb' },
            { label: 'Liên hệ chờ', value: stats?.contacts?.pending ?? 0, color: '#d97706' },
          ].map((item) => (
            <div key={item.label} className="spp-kpi">
              <div className="spp-kpi-label">{item.label}</div>
              <div className="spp-kpi-val" style={{ color: item.color }}>{item.value}</div>
            </div>
          ))}
        </section>

        {/* ─── FEEDBACK BANNER ─── */}
        {feedback && (
          <div className={`spp-alert ${feedback.type}`} role="status">
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              style={{ background: 'none', border: 'none', fontWeight: 800, cursor: 'pointer', color: 'inherit' }}
            >
              ✕
            </button>
          </div>
        )}

        {/* ─── MAIN NAVIGATION TABS ─── */}
        <nav className="spp-nav-tabs" aria-label="Chức năng quản lý cửa hàng">
          <button
            type="button"
            className={`spp-tab-btn ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconStore size={15} /> Thông tin & Ảnh cửa hàng
            </span>
          </button>

          <button
            type="button"
            className={`spp-tab-btn ${tab === 'contacts' ? 'active' : ''}`}
            onClick={() => setTab('contacts')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconChat size={15} /> Liên hệ khách hàng
            </span>
            <span className="spp-tab-count">{contacts.length}</span>
          </button>

          <button
            type="button"
            className={`spp-tab-btn ${tab === 'account' ? 'active' : ''}`}
            onClick={() => setTab('account')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconLock size={15} /> Tài khoản & Bảo mật
            </span>
          </button>
        </nav>

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 1: QUẢN LÝ LIÊN HỆ KHÁCH HÀNG
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'contacts' && (
          <section className="spp-panel">
            <div className="spp-toolbar">
              <strong style={{ fontSize: 16, color: '#073a3a' }}>Tin nhắn khách hàng gửi tới cửa hàng</strong>
              <select
                className="spp-select"
                value={contactFilter}
                onChange={(e) => setContactFilter(e.target.value)}
              >
                <option value="ALL">Tất cả ({contacts.length})</option>
                <option value="PENDING">Chờ xử lý ({contacts.filter((c) => c.status !== 'PROCESSED').length})</option>
                <option value="PROCESSED">Đã xử lý ({contacts.filter((c) => c.status === 'PROCESSED').length})</option>
              </select>
            </div>

            {loading ? (
              <p style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải tin nhắn...</p>
            ) : filteredContacts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '44px 16px', color: '#64748b' }}>
                <div
                  style={{
                    width: 60,
                    height: 60,
                    margin: '0 auto 12px',
                    borderRadius: '50%',
                    background: '#e6f6f6',
                    color: '#069494',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconChat size={28} />
                </div>
                <strong style={{ display: 'block', color: '#0f2929', fontSize: 16 }}>Chưa có tin nhắn liên hệ nào</strong>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 16 }}>
                {filteredContacts.map((c) => {
                  const processed = c.status === 'PROCESSED';
                  const replies = Array.isArray(c.replies) ? c.replies : [];
                  const draftValue = replyDrafts[c._id] || '';
                  return (
                    <div
                      key={c._id}
                      style={{
                        border: '1px solid #d9ecec',
                        borderRadius: 18,
                        padding: 18,
                        background: '#ffffff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 14,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          gap: 14,
                          alignItems: 'flex-start',
                        }}
                      >
                        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                            <strong style={{ fontSize: 15.5, color: '#0f2929' }}>{c.name}</strong>
                            <span
                              style={{
                                background: processed ? '#d1fae5' : '#fef3c7',
                                color: processed ? '#065f46' : '#92400e',
                                padding: '3px 10px',
                                borderRadius: 999,
                                fontSize: 12,
                                fontWeight: 700,
                              }}
                            >
                              {processed ? 'Đã xử lý' : 'Chờ xử lý'}
                            </span>
                            {replies.length > 0 && (
                              <span
                                style={{
                                  background: '#e0f5f5',
                                  color: '#069494',
                                  padding: '3px 10px',
                                  borderRadius: 999,
                                  fontSize: 12,
                                  fontWeight: 700,
                                }}
                              >
                                Đã trả lời ({replies.length})
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>
                            <a href={`mailto:${c.email}`} style={{ color: '#069494', fontWeight: 600 }}>{c.email}</a>
                            {c.phone ? <> · <a href={`tel:${c.phone}`} style={{ color: '#069494', fontWeight: 600 }}>{c.phone}</a></> : ''}
                            {' · '}{new Date(c.createdAt).toLocaleString('vi-VN')}
                          </div>
                          <div
                            style={{
                              padding: '10px 14px',
                              borderRadius: 12,
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              fontSize: 14,
                              color: '#334155',
                              whiteSpace: 'pre-line',
                              lineHeight: 1.55,
                            }}
                          >
                            {c.message}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={updatingId === c._id}
                          onClick={() => handleToggleContact(c)}
                          className={`spp-btn ${processed ? 'outline' : 'primary'}`}
                        >
                          {processed ? 'Mở lại chờ xử lý' : '✓ Đánh dấu đã xử lý'}
                        </button>
                      </div>

                      {replies.length > 0 && (
                        <div style={{ display: 'grid', gap: 8, paddingLeft: 12, borderLeft: '3px solid #99e2e2' }}>
                          {replies.map((r) => (
                            <div
                              key={r.id || r.createdAt}
                              style={{
                                background: '#f0fbfb',
                                border: '1px solid #cceeee',
                                borderRadius: 12,
                                padding: '10px 14px',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, color: '#067a7a', marginBottom: 4 }}>
                                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                  <IconStore size={13} /> {r.senderName || 'Cửa hàng'}
                                </strong>
                                <span>{r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN') : ''}</span>
                              </div>
                              <p style={{ margin: 0, fontSize: 14, color: '#0f2929', whiteSpace: 'pre-line', lineHeight: 1.5 }}>
                                {r.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleReplyContact(c);
                        }}
                        style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
                      >
                        <input
                          type="text"
                          className="spp-input"
                          style={{ flex: '1 1 260px', margin: 0 }}
                          value={draftValue}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c._id]: e.target.value }))}
                          placeholder={`Trả lời lại khách hàng ${c.name}...`}
                          maxLength={1500}
                        />
                        <button
                          type="submit"
                          disabled={replyingId === c._id || !draftValue.trim()}
                          className="spp-btn primary"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <IconChat size={14} /> {replyingId === c._id ? 'Đang gửi...' : 'Gửi trả lời'}
                        </button>
                      </form>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 3: CHỈNH SỬA TOÀN BỘ THÔNG TIN & HÌNH ẢNH CỬA HÀNG
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'settings' && (
          <form onSubmit={handleSaveStoreProfile} className="spp-editor-grid">
            {/* CỘT TRÁI: TOÀN BỘ BIỂU MẪU CHỈNH SỬA GỌN GÀNG & ĐẦY ĐỦ */}
            <div className="spp-editor-sections">
              {/* 1. THÔNG TIN CƠ BẢN & LIÊN HỆ */}
              <div className="spp-section-card">
                <div className="spp-section-head">
                  <div>
                    <h3>1. Thông tin cơ bản & Liên hệ</h3>
                    <p>Hiển thị trực tiếp trên danh sách cửa hàng và trang đặt lịch của khách.</p>
                  </div>
                  <label className={`spp-open-toggle ${storeForm.isOpen ? 'is-open' : 'is-closed'}`}>
                    <input
                      type="checkbox"
                      name="isOpen"
                      checked={storeForm.isOpen}
                      onChange={onFieldChange}
                    />
                    <span>{storeForm.isOpen ? '● Đang mở cửa' : '● Tạm nghỉ'}</span>
                  </label>
                </div>

                <div className="spp-form-row">
                  <div className="spp-field">
                    <label className="spp-label">Tên cửa hàng *</label>
                    <input
                      className="spp-input"
                      name="storeName"
                      value={storeForm.storeName}
                      onChange={onFieldChange}
                      required
                      placeholder="VD: giatsaytienloi Bến Nghé"
                    />
                  </div>
                  <div className="spp-field">
                    <label className="spp-label">Khu vực / Quận *</label>
                    <input
                      className="spp-input"
                      name="storeArea"
                      value={storeForm.storeArea}
                      onChange={onFieldChange}
                      placeholder="VD: Liên Chiểu, Đà Nẵng / Quận 1, TP.HCM"
                    />
                  </div>
                </div>

                <div className="spp-field">
                  <div className="spp-label-row">
                    <label className="spp-label" style={{ margin: 0 }}>Địa chỉ chi tiết *</label>
                    {storeForm.storeLat !== '' && storeForm.storeLng !== '' && (
                      <span className="spp-inline-badge ok">
                        ✓ Đã có tọa độ bản đồ ({Number(storeForm.storeLat).toFixed(4)}, {Number(storeForm.storeLng).toFixed(4)})
                      </span>
                    )}
                  </div>
                  <div className="spp-address-row">
                    <input
                      className="spp-input"
                      name="storeAddress"
                      value={storeForm.storeAddress}
                      onChange={onFieldChange}
                      required
                      placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                    />
                    <button
                      type="button"
                      className="spp-btn outline"
                      onClick={handleDetectCoordinates}
                      disabled={locatingCoords}
                      title="Tự động cập nhật tọa độ GPS & tính khoảng cách từ địa chỉ"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <IconPin size={14} />
                      <span>{locatingCoords ? 'Đang tra cứu...' : 'Cập nhật tọa độ'}</span>
                    </button>
                    <button
                      type="button"
                      className="spp-btn outline"
                      onClick={() => setMapOpen(true)}
                      title="Chọn trực tiếp vị trí cửa hàng trên bản đồ"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <IconMap size={14} />
                      <span>Ghim bản đồ</span>
                    </button>
                  </div>
                </div>

                <div className="spp-form-row three">
                  <div className="spp-field">
                    <label className="spp-label">Số điện thoại / Zalo *</label>
                    <input
                      className="spp-input"
                      name="phone"
                      value={storeForm.phone}
                      onChange={onFieldChange}
                      placeholder="VD: 0901 234 567"
                    />
                  </div>
                  <div className="spp-field">
                    <label className="spp-label">Giờ mở cửa *</label>
                    <input
                      className="spp-input"
                      name="storeHours"
                      value={storeForm.storeHours}
                      onChange={onFieldChange}
                      placeholder="VD: 07:00 - 22:00"
                    />
                  </div>
                  <div className="spp-field">
                    <label className="spp-label">Email liên hệ</label>
                    <input
                      type="email"
                      className="spp-input"
                      name="storeEmail"
                      value={storeForm.storeEmail}
                      onChange={onFieldChange}
                      placeholder="VD: bennghe@tlaundry.com"
                    />
                  </div>
                </div>

                <div className="spp-field">
                  <label className="spp-label">Giới thiệu ngắn về cửa hàng</label>
                  <textarea
                    className="spp-textarea"
                    rows={3}
                    name="storeDesc"
                    value={storeForm.storeDesc}
                    onChange={onFieldChange}
                    placeholder="Mô tả ngắn gọn về máy móc, chất lượng dịch vụ hoặc ưu đãi nổi bật của tiệm..."
                  />
                </div>

                <details className="spp-advanced-box">
                  <summary style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <IconSettings size={15} />
                    <span>Tùy chọn nâng cao (Tọa độ GPS thủ công &amp; Bản tiếng Anh)</span>
                  </summary>
                  <div className="spp-advanced-body">
                    <div className="spp-form-row">
                      <div className="spp-field">
                        <label className="spp-label">Vĩ độ (Latitude)</label>
                        <input
                          className="spp-input"
                          type="number"
                          step="0.000001"
                          name="storeLat"
                          value={storeForm.storeLat}
                          onChange={onFieldChange}
                          placeholder="VD: 10.7738"
                        />
                      </div>
                      <div className="spp-field">
                        <label className="spp-label">Kinh độ (Longitude)</label>
                        <input
                          className="spp-input"
                          type="number"
                          step="0.000001"
                          name="storeLng"
                          value={storeForm.storeLng}
                          onChange={onFieldChange}
                          placeholder="VD: 106.7041"
                        />
                      </div>
                    </div>

                    <div className="spp-form-row">
                      <div className="spp-field">
                        <label className="spp-label">Tên cửa hàng (Tiếng Anh)</label>
                        <input
                          className="spp-input"
                          name="storeNameEn"
                          value={storeForm.storeNameEn}
                          onChange={onFieldChange}
                          placeholder="Tự dùng tên tiếng Việt nếu để trống"
                        />
                      </div>
                      <div className="spp-field">
                        <label className="spp-label">Khu vực / Quận (Tiếng Anh)</label>
                        <input
                          className="spp-input"
                          name="storeAreaEn"
                          value={storeForm.storeAreaEn}
                          onChange={onFieldChange}
                          placeholder="Tự dùng khu vực tiếng Việt nếu để trống"
                        />
                      </div>
                    </div>

                    <div className="spp-field" style={{ marginBottom: 0 }}>
                      <label className="spp-label">Giới thiệu cửa hàng (Tiếng Anh)</label>
                      <textarea
                        className="spp-textarea"
                        rows={2}
                        name="storeDescEn"
                        value={storeForm.storeDescEn}
                        onChange={onFieldChange}
                        placeholder="Store description in English (optional)..."
                      />
                    </div>
                  </div>
                </details>
              </div>

              {/* 2. HÌNH ẢNH CỬA HÀNG */}
              <div className="spp-section-card">
                <div className="spp-section-head">
                  <div>
                    <h3>2. Hình ảnh cửa hàng</h3>
                    <p>Chọn ảnh đại diện chính và tối đa 8 ảnh thực tế không gian tiệm.</p>
                  </div>
                </div>

                {/* Ảnh bìa chính */}
                <label className="spp-label">Ảnh đại diện chính</label>
                <div className="spp-cover-box">
                  <div className="spp-cover-preview">
                    {storeForm.storeImg ? (
                      <img src={storeForm.storeImg} alt="Ảnh đại diện cửa hàng" />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          minHeight: 132,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          background: '#f1f9f9',
                          color: '#527373',
                          fontSize: 12.5,
                          fontWeight: 600,
                          textAlign: 'center',
                          padding: 12,
                        }}
                      >
                        <IconStore size={26} />
                        <span>Chưa có ảnh đại diện</span>
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="spp-upload-actions">
                      <input
                        ref={coverFileRef}
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={handleUploadCoverFile}
                      />
                      <button
                        type="button"
                        className="spp-btn primary"
                        onClick={() => coverFileRef.current?.click()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <IconUpload size={14} />
                        <span>Chọn ảnh từ máy</span>
                      </button>
                      <button
                        type="button"
                        className="spp-btn outline"
                        onClick={() => setShowCoverUrl((v) => !v)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <IconLink size={14} />
                        <span>{showCoverUrl ? 'Ẩn ô dán link' : 'Dán link ảnh'}</span>
                      </button>
                    </div>
                    {showCoverUrl && (
                      <div className="spp-tag-add-row" style={{ marginTop: 10 }}>
                        <input
                          type="url"
                          className="spp-input"
                          placeholder="Dán link ảnh đại diện (https://...)"
                          value={coverUrlInput}
                          onChange={(e) => setCoverUrlInput(e.target.value)}
                        />
                        <button type="button" className="spp-btn outline" onClick={handleApplyCoverUrl}>
                          Áp dụng
                        </button>
                      </div>
                    )}
                    <div className="spp-hint" style={{ marginTop: 8 }}>
                      Hiển thị trên thẻ cửa hàng ngoài trang chủ và ảnh bìa chi tiết.
                    </div>
                  </div>
                </div>

                {/* Bộ sưu tập ảnh thực tế */}
                <div style={{ borderTop: '1px solid #e6f4f4', paddingTop: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                    <label className="spp-label" style={{ margin: 0 }}>
                      Ảnh thực tế tại cửa hàng ({storeForm.storeGallery.length}/8 ảnh)
                    </label>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input
                        ref={galleryFileRef}
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: 'none' }}
                        onChange={handleUploadGalleryFiles}
                      />
                      <button
                        type="button"
                        className="spp-btn outline"
                        disabled={storeForm.storeGallery.length >= 8}
                        onClick={() => galleryFileRef.current?.click()}
                      >
                        + Tải ảnh từ máy
                      </button>
                      <button
                        type="button"
                        className="spp-btn outline"
                        disabled={storeForm.storeGallery.length >= 8}
                        onClick={() => setShowGalleryUrl((v) => !v)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <IconLink size={14} />
                        <span>{showGalleryUrl ? 'Đóng' : 'Thêm bằng link'}</span>
                      </button>
                    </div>
                  </div>

                  {showGalleryUrl && (
                    <div className="spp-tag-add-row" style={{ marginBottom: 12 }}>
                      <input
                        type="url"
                        className="spp-input"
                        placeholder="Dán link ảnh mới (https://...)"
                        value={galleryUrlInput}
                        onChange={(e) => setGalleryUrlInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className="spp-btn outline"
                        disabled={storeForm.storeGallery.length >= 8}
                        onClick={handleAddGalleryUrl}
                      >
                        + Thêm
                      </button>
                    </div>
                  )}

                  <div className="spp-gallery-grid">
                    {storeForm.storeGallery.map((url, idx) => {
                      const isMain = url === storeForm.storeImg;
                      return (
                        <div key={`${idx}-${url.slice(0, 24)}`} className="spp-gallery-item">
                          <img src={url} alt={`Ảnh cửa hàng ${idx + 1}`} />
                          <div className="spp-gallery-overlay">
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                              {isMain ? (
                                <span style={{ background: '#069494', color: '#fff', fontSize: 10.5, fontWeight: 800, padding: '3px 7px', borderRadius: 6 }}>
                                  ★ Ảnh bìa
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="spp-gallery-mini-btn"
                                  onClick={() => handleSetAsCover(url)}
                                >
                                  Đặt làm bìa
                                </button>
                              )}
                              <button
                                type="button"
                                className="spp-gallery-mini-btn danger"
                                onClick={() => handleRemoveGalleryPhoto(idx)}
                                title="Xoá ảnh này"
                              >
                                ✕
                              </button>
                            </div>
                            <span style={{ color: '#fff', fontSize: 11, fontWeight: 700 }}>Ảnh #{idx + 1}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. DỊCH VỤ PHỤC VỤ & PHÍ GIAO NHẬN */}
              <div className="spp-section-card">
                <div className="spp-section-head">
                  <div>
                    <h3>3. Dịch vụ nhận đặt & Phí giao nhận</h3>
                    <p>Chọn các nhóm dịch vụ tiệm đang phục vụ, khung giờ và phụ phí giao nhanh.</p>
                  </div>
                </div>

                {/* Các loại dịch vụ nhận đặt lịch */}
                <div className="spp-field">
                  <label className="spp-label">Hạng mục cửa hàng nhận đặt lịch ({storeForm.enabledServiceTypes.length}/6 đang bật)</label>
                  <div className="spp-svc-checks">
                    {BOOKING_SERVICE_CATEGORIES.map((cat) => {
                      const active = storeForm.enabledServiceTypes.includes(cat.id);
                      return (
                        <label key={cat.id} className={`spp-svc-check-card ${active ? 'active' : ''}`}>
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleBookingCategory(cat.id)}
                          />
                          <div>
                            <strong style={{ display: 'block', fontSize: 13.5, color: '#0f2929' }}>{cat.label}</strong>
                            <small style={{ fontSize: 12, color: '#64748b' }}>{cat.desc}</small>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Khung giờ & phụ phí */}
                <div className="spp-form-row" style={{ marginTop: 16 }}>
                  <div className="spp-field">
                    <label className="spp-label">Khung giờ nhận &amp; trả cố định (Giao trong 1 ngày)</label>
                    <input
                      className="spp-input"
                      name="fixedTimeSlot"
                      value={storeForm.fixedTimeSlot}
                      onChange={onFieldChange}
                      placeholder="VD: 09:00 nhận - 17:00 trả"
                    />
                  </div>
                  <div className="spp-field">
                    <div className="spp-label-row">
                      <label className="spp-label" style={{ margin: 0 }}>Phụ phí giao siêu tốc (VNĐ)</label>
                      {storeForm.expressFee !== '' && (
                        <span className="spp-inline-badge">
                          {(Number(storeForm.expressFee) || 0).toLocaleString('vi-VN')}₫
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      className="spp-input"
                      name="expressFee"
                      value={storeForm.expressFee}
                      onChange={onFieldChange}
                      placeholder="VD: 30000"
                    />
                  </div>
                </div>

                {/* Tags hiển thị trên thẻ */}
                <div className="spp-field" style={{ marginTop: 6 }}>
                  <label className="spp-label">Điểm mạnh hiển thị trên thẻ cửa hàng</label>
                  <div className="spp-tag-list">
                    {storeForm.servicesVi.map((tag, i) => (
                      <span key={`${tag}-${i}`} className="spp-tag-chip">
                        <span>✓ {tag}</span>
                        <button
                          type="button"
                          className="spp-tag-remove"
                          onClick={() =>
                            setStoreForm((p) => ({ ...p, servicesVi: p.servicesVi.filter((_, idx) => idx !== i) }))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="spp-tag-add-row">
                    <input
                      className="spp-input"
                      placeholder="Thêm điểm mạnh ngắn gọn (VD: Giặt sấy lấy nhanh 2h)..."
                      value={newTagVi}
                      onChange={(e) => setNewTagVi(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTagVi();
                        }
                      }}
                    />
                    <button type="button" className="spp-btn outline" onClick={handleAddTagVi}>
                      + Thêm
                    </button>
                  </div>
                </div>

                <details className="spp-advanced-box">
                  <summary style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <IconGlobe size={15} />
                    <span>Nhãn điểm mạnh tiếng Anh (Tùy chọn)</span>
                  </summary>
                  <div className="spp-advanced-body">
                    <div className="spp-tag-list">
                      {storeForm.servicesEn.map((tag, i) => (
                        <span key={`${tag}-${i}`} className="spp-tag-chip">
                          <span>✓ {tag}</span>
                          <button
                            type="button"
                            className="spp-tag-remove"
                            onClick={() =>
                              setStoreForm((p) => ({ ...p, servicesEn: p.servicesEn.filter((_, idx) => idx !== i) }))
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="spp-tag-add-row">
                      <input
                        className="spp-input"
                        placeholder="Add English service tag (e.g. Express 2H Delivery)..."
                        value={newTagEn}
                        onChange={(e) => setNewTagEn(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTagEn();
                          }
                        }}
                      />
                      <button type="button" className="spp-btn outline" onClick={handleAddTagEn}>
                        + Add
                      </button>
                    </div>
                  </div>
                </details>
              </div>

              <div className="spp-mobile-save-wrap">
                <button
                  type="submit"
                  disabled={savingStore}
                  className="spp-btn primary"
                  style={{ width: '100%', padding: '14px 20px', fontSize: 15 }}
                >
                  {savingStore ? 'Đang lưu lên Firebase...' : '✓ Lưu toàn bộ thay đổi cửa hàng'}
                </button>
              </div>
            </div>

            {/* CỘT PHẢI: XEM TRƯỚC TRỰC TIẾP & NÚT LƯU */}
            <aside className="spp-preview-col">
              <div className="spp-save-bar">
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 15, color: '#073a3a', marginBottom: 6 }}>
                  <IconSave size={16} />
                  <span>Lưu thay đổi cửa hàng</span>
                </strong>
                <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 14px', lineHeight: 1.5 }}>
                  Mọi chỉnh sửa sẽ được đồng bộ ngay lên Firebase Cloud Firestore và hiển thị cho khách hàng.
                </p>
                <button
                  type="submit"
                  disabled={savingStore}
                  className="spp-btn primary"
                  style={{ width: '100%', padding: '13px 18px', fontSize: 14.5 }}
                >
                  {savingStore ? 'Đang lưu lên Firebase...' : '✓ Lưu toàn bộ thay đổi'}
                </button>
              </div>

              <div className="spp-preview-card">
                <span className="spp-preview-badge-head" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <IconEye size={14} />
                  <span>Xem trước thẻ hiển thị cho khách</span>
                </span>
                <div className="spp-preview-media">
                  {storeForm.storeImg ? (
                    <img src={storeForm.storeImg} alt={storeForm.storeName} />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        minHeight: 170,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        background: 'linear-gradient(135deg, #e6f6f6 0%, #f3fbfb 100%)',
                        color: '#4c7676',
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      <IconStore size={30} />
                      <span>Chưa tải ảnh cửa hàng</span>
                    </div>
                  )}
                  <span className={`spp-preview-status ${storeForm.isOpen ? '' : 'closed'}`}>
                    {storeForm.isOpen ? '● Đang mở' : '● Tạm nghỉ'}
                  </span>
                </div>

                <h4 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 4px', color: '#0f2929' }}>
                  {storeForm.storeName || 'Tên cửa hàng'}
                </h4>
                <p style={{ fontSize: 13, color: '#527373', margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <IconPin size={14} />
                  <span>{storeForm.storeArea || 'Chưa nhập khu vực'}</span>
                </p>
                <p style={{ fontSize: 13, color: '#334155', margin: '0 0 10px', lineHeight: 1.45 }}>
                  {storeForm.storeAddress || 'Địa chỉ chi tiết'}
                </p>

                {storeForm.storeDesc && (
                  <p style={{ fontSize: 12.5, color: '#475569', background: '#f4fbfb', padding: '8px 10px', borderRadius: 10, margin: '0 0 10px', lineHeight: 1.45 }}>
                    {storeForm.storeDesc}
                  </p>
                )}

                {storeForm.servicesVi.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                    {storeForm.servicesVi.slice(0, 4).map((t, i) => (
                      <span
                        key={`${t}-${i}`}
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: '#f0fbfb',
                          color: '#046e6e',
                          border: '1px solid #c8eeee',
                          padding: '3px 9px',
                          borderRadius: 8,
                        }}
                      >
                        ✓ {t}
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: '#64748b', borderTop: '1px solid #eef6f6', paddingTop: 10 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <IconClock size={14} /> {storeForm.storeHours || 'Chưa nhập giờ mở cửa'}
                  </span>
                  <span style={{ fontWeight: 700, color: '#069494', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <IconPhone size={14} /> {storeForm.phone || '—'}
                  </span>
                </div>

                {storeForm.storeAddress && (
                  <iframe
                    title="Xem trước bản đồ cửa hàng"
                    className="spp-map-preview"
                    src={mapsEmbed(storeForm.storeAddress)}
                    loading="lazy"
                  />
                )}
              </div>
            </aside>
          </form>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 4: TÀI KHOẢN CHỦ CỬA HÀNG & ĐỔI MẬT KHẨU
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'account' && (
          <div className="spp-editor-grid">
            <div className="spp-section-card">
              <div className="spp-section-head">
                <div>
                  <h3>Thông tin người quản lý cửa hàng</h3>
                  <p>Cập nhật họ tên người đại diện và thông tin đăng nhập của cửa hàng.</p>
                </div>
              </div>

              <form onSubmit={handleSaveStoreProfile}>
                <div className="spp-field">
                  <label className="spp-label">Họ và tên chủ / quản lý cửa hàng</label>
                  <input
                    className="spp-input"
                    name="name"
                    value={storeForm.name}
                    onChange={onFieldChange}
                    placeholder="Nhập họ tên người quản lý"
                  />
                </div>

                <div className="spp-form-row">
                  <div className="spp-field">
                    <label className="spp-label">Email đăng nhập (cố định)</label>
                    <input className="spp-input" value={user?.email || ''} disabled style={{ opacity: 0.65 }} />
                  </div>
                  <div className="spp-field">
                    <label className="spp-label">Mã định danh chi nhánh</label>
                    <input className="spp-input" value={user?.storeId || ''} disabled style={{ opacity: 0.65 }} />
                  </div>
                </div>

                <button type="submit" disabled={savingStore} className="spp-btn primary">
                  {savingStore ? 'Đang lưu...' : 'Lưu thông tin quản lý'}
                </button>
              </form>
            </div>

            <div className="spp-section-card">
              <div className="spp-section-head">
                <div>
                  <h3>Đổi mật khẩu tài khoản cửa hàng</h3>
                  <p>Bảo vệ tài khoản quản lý chi nhánh của bạn.</p>
                </div>
              </div>

              <form onSubmit={handleChangePassword}>
                <div className="spp-field">
                  <label className="spp-label">Mật khẩu hiện tại *</label>
                  <input
                    type="password"
                    className="spp-input"
                    value={pwdForm.currentPassword}
                    onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                    required
                  />
                </div>
                <div className="spp-field">
                  <label className="spp-label">Mật khẩu mới * (tối thiểu 6 ký tự)</label>
                  <input
                    type="password"
                    className="spp-input"
                    value={pwdForm.newPassword}
                    onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                    required
                  />
                </div>
                <div className="spp-field">
                  <label className="spp-label">Nhập lại mật khẩu mới *</label>
                  <input
                    type="password"
                    className="spp-input"
                    value={pwdForm.confirmPassword}
                    onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPwd}
                  className="spp-btn primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <IconLock size={14} />
                  <span>{savingPwd ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
      {mapOpen && (
        <Suspense fallback={null}>
          <MapPickerModal
            open={mapOpen}
            onClose={() => setMapOpen(false)}
            initialLat={storeForm.storeLat !== '' && storeForm.storeLat !== null ? Number(storeForm.storeLat) : undefined}
            initialLng={storeForm.storeLng !== '' && storeForm.storeLng !== null ? Number(storeForm.storeLng) : undefined}
            initialAddress={storeForm.storeAddress || ''}
            title="Ghim tọa độ chính xác cửa hàng trên bản đồ"
            isVi
            onConfirm={({ lat, lng, address }) => {
              setStoreForm((prev) => ({
                ...prev,
                storeLat: Number(lat.toFixed(6)),
                storeLng: Number(lng.toFixed(6)),
                storeAddress: prev.storeAddress?.trim() ? prev.storeAddress : address,
              }));
              showNotice('ok', 'Đã cập nhật tọa độ bản đồ cửa hàng (nhớ bấm Lưu thay đổi để đồng bộ)!');
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default StorePortalPage;
