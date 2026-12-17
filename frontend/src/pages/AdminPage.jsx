import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { compressImageFile } from '../utils/imageCompress';
import {
  getAdminDashboardAPI,
  getAllBookingsAdminAPI,
  updateBookingStatusAPI,
  confirmBookingPaymentAdminAPI,
  getAllContactsAdminAPI,
  resolveContactAPI,
  unresolveContactAPI,
  replyContactAPI,
  getAllUsersAdminAPI,
  toggleUserActiveAPI,
  approveStoreUserAPI,
  rejectStoreUserAPI,
  updateProfileAPI,
  getChatStreamTicketAPI,
  getChatStreamUrl,
  getAdminChatThreadsAPI,
  replyAdminChatThreadAPI,
  markAdminChatReadAPI,
} from '../services/api';
import {
  IconBolt,
  IconLeaf,
  IconFlower,
  IconScale,
  IconStore,
  IconScooter,
  IconCheckCircle,
  IconAlert,
  IconCard,
  IconCoins,
  IconChat,
  IconFileText,
  IconCamera,
} from '../components/AppIcons';

// ─── SVG ICON SYSTEM (Professional Vector Icons) ──────────────────────────────
const IconShield = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);

const IconDashboard = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1.5"/>
    <rect x="14" y="3" width="7" height="7" rx="1.5"/>
    <rect x="14" y="14" width="7" height="7" rx="1.5"/>
    <rect x="3" y="14" width="7" height="7" rx="1.5"/>
  </svg>
);

const IconOrders = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
    <line x1="3" y1="6" x2="21" y2="6"/>
    <path d="M16 10a4 4 0 0 1-8 0"/>
  </svg>
);

const IconContacts = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
  </svg>
);



const IconUsers = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);

const IconRefresh = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 4 23 10 17 10"/>
    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
  </svg>
);

const IconRevenue = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="1" x2="12" y2="23"/>
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
  </svg>
);

const IconBox = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
    <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
    <line x1="12" y1="22.08" x2="12" y2="12"/>
  </svg>
);

const IconUsersBig = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);

const IconMessageAlert = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    <line x1="12" y1="8" x2="12" y2="12"/>
    <line x1="12" y1="14" x2="12.01" y2="14"/>
  </svg>
);

const IconEye = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
);

const IconCheck = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"/>
    <line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);

const IconClock = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <polyline points="12 6 12 12 16 14"/>
  </svg>
);

const IconTruck = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="3" width="15" height="13" rx="1"/>
    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
    <circle cx="5.5" cy="18.5" r="2.5"/>
    <circle cx="18.5" cy="18.5" r="2.5"/>
  </svg>
);

const IconWashing = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="2" width="16" height="20" rx="2"/>
    <circle cx="12" cy="13" r="4.5"/>
    <path d="M12 10.5a2.5 2.5 0 0 1 2.5 2.5"/>
  </svg>
);

const IconLock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
);

const IconUnlock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 9.9-1"/>
  </svg>
);

const STATUS_MAP = {
  PENDING: { label: 'Chờ Xử Lý', bg: '#fef3c7', color: '#92400e', icon: <IconClock /> },
  CONFIRMED: { label: 'Đã Xác Nhận', bg: '#e0e7ff', color: '#3730a3', icon: <IconCheck /> },
  PICKED_UP: { label: 'Đã Lấy Đồ', bg: '#dbeafe', color: '#1e40af', icon: <IconOrders /> },
  WASHING: { label: 'Đang Giặt', bg: '#e0f2fe', color: '#0369a1', icon: <IconWashing /> },
  DELIVERING: { label: 'Đang Giao', bg: '#f3e8ff', color: '#6b21a8', icon: <IconTruck /> },
  COMPLETED: { label: 'Hoàn Thành', bg: '#dcfce7', color: '#166534', icon: <IconCheck /> },
  CANCELLED: { label: 'Đã Hủy', bg: '#fee2e2', color: '#991b1b', icon: <IconX /> }
};

const NEXT_STATUS = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'PICKED_UP',
  PICKED_UP: 'WASHING',
  WASHING: 'DELIVERING',
  DELIVERING: 'COMPLETED'
};

export default function AdminPage() {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();
  const [savingAdminAvatar, setSavingAdminAvatar] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Dashboard Data State
  const [dashboardData, setDashboardData] = useState(null);

  // Bookings State
  const [bookings, setBookings] = useState([]);
  const [bookingFilterStatus, setBookingFilterStatus] = useState('');
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingTotalPages, setBookingTotalPages] = useState(1);
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Contacts State
  const [contacts, setContacts] = useState([]);
  const [contactFilterStatus, setContactFilterStatus] = useState('');
  const [contactPage, setContactPage] = useState(1);
  const [contactTotalPages, setContactTotalPages] = useState(1);
  const [selectedContact, setSelectedContact] = useState(null);
  const [contactReplyDraft, setContactReplyDraft] = useState('');
  const [sendingContactReply, setSendingContactReply] = useState(false);



  // Users State
  const [users, setUsers] = useState([]);

  // Realtime Support Chat State
  const [chatThreads, setChatThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState('');
  const [chatReply, setChatReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [chatConnected, setChatConnected] = useState(false);
  const chatScrollRef = useRef(null);

  const totalUnreadChats = chatThreads.reduce((sum, th) => sum + Number(th.unreadByAdmin || 0), 0);
  const activeChatThread = chatThreads.find((th) => th._id === activeThreadId) || chatThreads[0] || null;

  const showToastMsg = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // 1. Fetch Dashboard Data
  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminDashboardAPI();
      if (res.success) setDashboardData(res.data);
    } catch (err) {
      showToastMsg('Lỗi tải dashboard: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  // 2. Fetch Bookings
  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: bookingPage, limit: 10 };
      if (bookingFilterStatus) params.status = bookingFilterStatus;
      const res = await getAllBookingsAdminAPI(params);
      if (res.success) {
        setBookings(res.data);
        setBookingTotalPages(res.totalPages || 1);
      }
    } catch (err) {
      showToastMsg('Lỗi tải đơn hàng: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [bookingPage, bookingFilterStatus]);

  // 3. Fetch Contacts
  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: contactPage, limit: 10 };
      if (contactFilterStatus) params.status = contactFilterStatus;
      const res = await getAllContactsAdminAPI(params);
      if (res.success) {
        setContacts(res.data);
        setContactTotalPages(res.totalPages || 1);
      }
    } catch (err) {
      showToastMsg('Lỗi tải phản hồi liên hệ: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [contactPage, contactFilterStatus]);

  // 4. Fetch Users
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllUsersAdminAPI();
      if (res.success) setUsers(res.data);
    } catch (err) {
      showToastMsg('Lỗi tải danh sách người dùng: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'dashboard') fetchDashboard();
    if (activeTab === 'orders') fetchBookings();
    if (activeTab === 'contacts') fetchContacts();
    if (activeTab === 'users') fetchUsers();
  }, [activeTab, fetchDashboard, fetchBookings, fetchContacts, fetchUsers]);

  // Realtime SSE stream cho tin nhắn khách hàng
  useEffect(() => {
    let closed = false;
    getAdminChatThreadsAPI()
      .then((res) => {
        if (!closed && Array.isArray(res?.data)) {
          setChatThreads(res.data);
          setActiveThreadId((prev) => prev || res.data[0]?._id || '');
        }
      })
      .catch(() => {});

    let es = null;
    const openAdminStream = async () => {
      if (typeof EventSource === 'undefined' || closed) return;
      try {
        const tRes = await getChatStreamTicketAPI();
        const ticket = tRes?.ticket;
        if (!ticket || closed) return;
        es = new EventSource(getChatStreamUrl({ ticket }));
        es.addEventListener('open', () => {
          if (!closed) setChatConnected(true);
        });
        es.addEventListener('threads', (evt) => {
          if (closed) return;
          setChatConnected(true);
          try {
            const list = JSON.parse(evt.data);
            if (Array.isArray(list)) {
              setChatThreads(list);
              setActiveThreadId((prev) =>
                prev && list.some((t) => t._id === prev) ? prev : list[0]?._id || ''
              );
            }
          } catch {
            /* ignore */
          }
        });
        es.onerror = () => {
          if (!closed) setChatConnected(false);
        };
      } catch {
        if (!closed) setChatConnected(false);
      }
    };

    openAdminStream();

    return () => {
      closed = true;
      if (es) es.close();
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'chat' && activeChatThread?._id && Number(activeChatThread.unreadByAdmin || 0) > 0) {
      markAdminChatReadAPI(activeChatThread._id).catch(() => {});
    }
  }, [activeTab, activeChatThread?._id, activeChatThread?.unreadByAdmin]);

  useEffect(() => {
    if (activeTab === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeTab, activeChatThread?.messages?.length]);

  const handleSendAdminReply = async (e) => {
    e.preventDefault();
    const targetId = activeChatThread?._id;
    const text = chatReply.trim();
    if (!targetId || !text || sendingReply) return;
    setSendingReply(true);
    try {
      const res = await replyAdminChatThreadAPI(targetId, text);
      setChatReply('');
      if (res?.data) {
        setChatThreads((prev) => {
          const others = prev.filter((t) => t._id !== res.data._id);
          return [res.data, ...others];
        });
      }
    } catch (err) {
      showToastMsg('Không gửi được phản hồi: ' + err.message, 'error');
    } finally {
      setSendingReply(false);
    }
  };

  // Handlers for Order Status Update
  const handleUpdateStatus = async (bookingId, newStatus) => {
    try {
      const res = await updateBookingStatusAPI(bookingId, newStatus);
      if (res.success) {
        showToastMsg(`Đã chuyển đơn hàng sang [${STATUS_MAP[newStatus]?.label}]`, 'success');
        fetchBookings();
        if (activeTab === 'dashboard') fetchDashboard();
      }
    } catch (err) {
      showToastMsg('Không thể cập nhật trạng thái: ' + err.message, 'error');
    }
  };

  const handleConfirmPayment = async (booking) => {
    try {
      const res = await confirmBookingPaymentAdminAPI(booking._id);
      if (res.success) {
        showToastMsg(`Đã xác nhận nhận tiền chuyển khoản cho đơn ${booking.orderCode}!`, 'success');
        fetchBookings();
        if (activeTab === 'dashboard') fetchDashboard();
      }
    } catch (err) {
      showToastMsg('Không thể xác nhận thanh toán: ' + err.message, 'error');
    }
  };

  // Handlers for Contact Resolve
  const handleToggleContactResolve = async (contact) => {
    try {
      const isResolved = contact.status === 'PROCESSED';
      const res = isResolved
        ? await unresolveContactAPI(contact._id)
        : await resolveContactAPI(contact._id);

      if (res.success) {
        showToastMsg(isResolved ? 'Đã đánh dấu là CHƯA xử lý' : 'Đã đánh dấu ĐÃ XỬ LÝ!', 'success');
        fetchContacts();
        if (activeTab === 'dashboard') fetchDashboard();
      }
    } catch (err) {
      showToastMsg('Lỗi xử lý: ' + err.message, 'error');
    }
  };

  const handleSendContactReply = async (e) => {
    e.preventDefault();
    if (!selectedContact) return;
    const text = contactReplyDraft.trim();
    if (!text) {
      showToastMsg('Vui lòng nhập nội dung trả lời!', 'error');
      return;
    }
    setSendingContactReply(true);
    try {
      const res = await replyContactAPI(selectedContact._id, text);
      if (res?.data) {
        setSelectedContact(res.data);
        setContacts((prev) => prev.map((c) => (c._id === res.data._id ? res.data : c)));
      }
      setContactReplyDraft('');
      if (activeTab === 'dashboard') fetchDashboard();
      showToastMsg('Đã gửi trả lời tới khách hàng!', 'success');
    } catch (err) {
      showToastMsg('Lỗi gửi trả lời: ' + (err.message || ''), 'error');
    } finally {
      setSendingContactReply(false);
    }
  };

  // Handler for User Active Toggle
  const handleToggleUserActive = async (userId) => {
    try {
      const res = await toggleUserActiveAPI(userId);
      if (res.success) {
        showToastMsg(res.message, 'success');
        fetchUsers();
      }
    } catch (err) {
      showToastMsg('Lỗi đổi trạng thái tài khoản: ' + err.message, 'error');
    }
  };

  const handleApproveStore = async (userId) => {
    try {
      const res = await approveStoreUserAPI(userId);
      if (res.success) {
        showToastMsg(res.message, 'success');
        fetchUsers();
      }
    } catch (err) {
      showToastMsg('Lỗi khi phê duyệt tài khoản: ' + err.message, 'error');
    }
  };

  const handleRejectStore = async (userId) => {
    try {
      const res = await rejectStoreUserAPI(userId);
      if (res.success) {
        showToastMsg(res.message, 'success');
        fetchUsers();
      }
    } catch (err) {
      showToastMsg('Lỗi khi từ chối tài khoản: ' + err.message, 'error');
    }
  };

  return (
    <div className="admin-portal">
      {/* Toast Alert */}
      {toast && (
        <div className={`admin-toast admin-toast--${toast.type}`}>
          <span className="admin-toast-icon">
            {toast.type === 'error' ? <IconX /> : <IconCheck />}
          </span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <label
            className="admin-badge-icon"
            title="Bấm để cập nhật ảnh đại diện Admin lên Firebase"
            style={{
              cursor: savingAdminAvatar ? 'wait' : 'pointer',
              overflow: 'hidden',
              position: 'relative',
              padding: 0,
            }}
          >
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={savingAdminAvatar}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setSavingAdminAvatar(true);
                try {
                  const dataUrl = await compressImageFile(file, 320, 0.78);
                  const res = await updateProfileAPI({ avatar: dataUrl });
                  if (res?.data) updateUser(res.data);
                  setToast({ type: 'success', message: 'Đã lưu ảnh đại diện Admin lên Firebase (admins)!' });
                } catch (err) {
                  setToast({ type: 'error', message: err.message || 'Cập nhật ảnh Admin thất bại!' });
                } finally {
                  setSavingAdminAvatar(false);
                }
              }}
            />
            {user?.avatar ? (
              <img src={user.avatar} alt={user?.name || 'Admin'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <IconShield />
            )}
          </label>
          <div>
            <h3>giatsaytienloi Admin</h3>
            <span className="admin-user-role">{user?.name} ({user?.role})</span>
            <span style={{ display: 'block', fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
              {savingAdminAvatar ? 'Đang lưu ảnh...' : 'Bấm biểu tượng để đổi ảnh'}
            </span>
          </div>
        </div>

        <nav className="admin-nav">
          <button
            className={`admin-nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <span className="nav-icon"><IconDashboard /></span>
            <span>Dashboard & Thống Kê</span>
          </button>

          <button
            className={`admin-nav-item ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            <span className="nav-icon"><IconOrders /></span>
            <span>Quản Lý Đơn Hàng</span>
            {dashboardData?.orders?.pending > 0 && (
              <span className="nav-badge alert">{dashboardData.orders.pending}</span>
            )}
          </button>

          <button
            className={`admin-nav-item ${activeTab === 'contacts' ? 'active' : ''}`}
            onClick={() => setActiveTab('contacts')}
          >
            <span className="nav-icon"><IconContacts /></span>
            <span>Quản Lý Liên Hệ</span>
            {dashboardData?.contacts?.pending > 0 && (
              <span className="nav-badge info">{dashboardData.contacts.pending}</span>
            )}
          </button>

          <button
            className={`admin-nav-item ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <span className="nav-icon"><IconChat size={18} /></span>
            <span>Tin Nhắn Trực Tuyến</span>
            {totalUnreadChats > 0 && (
              <span className="nav-badge alert">{totalUnreadChats}</span>
            )}
          </button>



          <button
            className={`admin-nav-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <span className="nav-icon"><IconUsers /></span>
            <span>Quản Lý Tài Khoản</span>
          </button>
        </nav>

        <div className="admin-sidebar-footer">
          <button
            type="button"
            onClick={handleLogout}
            className="admin-back-btn"
            style={{
              width: '100%',
              border: '1px solid rgba(248, 113, 113, 0.35)',
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#fca5a5',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Đăng xuất tài khoản Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="admin-main">
        {/* Top Header */}
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <h2>
              {activeTab === 'dashboard' && 'Dashboard & Thống Kê Hệ Thống'}
              {activeTab === 'orders' && 'Quản Lý Đơn Giặt Ủi'}
              {activeTab === 'contacts' && 'Quản Lý Khách Hàng & Phản Hồi'}
              {activeTab === 'chat' && 'Tin Nhắn Trực Tuyến (Realtime)'}
              {activeTab === 'users' && 'Danh Sách Tài Khoản Người Dùng'}
            </h2>
            <p>Trang quản trị vận hành giatsaytienloi Realtime Portal</p>
          </div>

          <div className="admin-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button className="admin-refresh-btn" onClick={() => {
              if (activeTab === 'dashboard') fetchDashboard();
              if (activeTab === 'orders') fetchBookings();
              if (activeTab === 'contacts') fetchContacts();
              if (activeTab === 'users') fetchUsers();
            }}>
              <IconRefresh />
              <span>Làm mới dữ liệu</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '10px 16px',
                borderRadius: 10,
                background: '#fef2f2',
                color: '#dc2626',
                border: '1px solid #fecaca',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>

        {loading && <div className="admin-loading-bar" />}

        {/* TAB 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="admin-content-section">
            {/* KPI Cards Grid */}
            <div className="kpi-grid">
              <div className="kpi-card primary">
                <div className="kpi-icon"><IconBox /></div>
                <div className="kpi-info">
                  <span className="kpi-label">Đơn Hàng Hôm Nay</span>
                  <h3 className="kpi-value">{dashboardData?.orders?.today ?? 0}</h3>
                  <span className="kpi-sub">Tháng này: {dashboardData?.orders?.thisMonth ?? 0} đơn</span>
                </div>
              </div>

              <div className="kpi-card success">
                <div className="kpi-icon"><IconRevenue /></div>
                <div className="kpi-info">
                  <span className="kpi-label">Doanh Thu Hôm Nay</span>
                  <h3 className="kpi-value">
                    {(dashboardData?.revenue?.today ?? 0).toLocaleString()}đ
                  </h3>
                  <span className="kpi-sub">Tổng: {(dashboardData?.revenue?.total ?? 0).toLocaleString()}đ</span>
                </div>
              </div>

              <div className="kpi-card warning">
                <div className="kpi-icon"><IconUsersBig /></div>
                <div className="kpi-info">
                  <span className="kpi-label">Khách Hàng Đăng Ký</span>
                  <h3 className="kpi-value">{dashboardData?.users?.customers ?? 0}</h3>
                  <span className="kpi-sub">Tổng tài khoản: {dashboardData?.users?.total ?? 0}</span>
                </div>
              </div>

              <div className="kpi-card danger">
                <div className="kpi-icon"><IconMessageAlert /></div>
                <div className="kpi-info">
                  <span className="kpi-label">Liên Hệ Chưa Xử Lý</span>
                  <h3 className="kpi-value">{dashboardData?.contacts?.pending ?? 0}</h3>
                  <span className="kpi-sub">Đã xử lý: {dashboardData?.contacts?.processed ?? 0}</span>
                </div>
              </div>
            </div>

            {/* Quick Status Breakdown */}
            <div className="admin-dashboard-two-col">
              {/* Recent Orders Box */}
              <div className="admin-panel">
                <div className="admin-panel-header">
                  <h3>Đơn Giặt Mới Nhất</h3>
                  <button className="admin-text-btn" onClick={() => setActiveTab('orders')}>Xem tất cả →</button>
                </div>
                <div className="admin-table-wrapper">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Mã Đơn</th>
                        <th>Khách Hàng</th>
                        <th>Dịch Vụ</th>
                        <th>Trạng Thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardData?.recentBookings?.map(item => (
                        <tr key={item._id}>
                          <td><strong>{item.orderCode}</strong></td>
                          <td>{item.firstName} {item.lastName}</td>
                          <td>{item.serviceType}</td>
                          <td>
                            <span
                              className="status-badge"
                              style={{
                                background: STATUS_MAP[item.status]?.bg,
                                color: STATUS_MAP[item.status]?.color
                              }}
                            >
                              {STATUS_MAP[item.status]?.icon} {STATUS_MAP[item.status]?.label}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {(!dashboardData?.recentBookings || dashboardData.recentBookings.length === 0) && (
                        <tr>
                          <td colSpan="4" className="empty-cell">Chưa có đơn hàng nào</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pending Contacts Box */}
              <div className="admin-panel">
                <div className="admin-panel-header">
                  <h3>Lời Nhắn Cần Phản Hồi</h3>
                  <button className="admin-text-btn" onClick={() => setActiveTab('contacts')}>Xem tất cả →</button>
                </div>
                <div className="admin-table-wrapper">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Họ Tên</th>
                        <th>Email</th>
                        <th>Tiêu Đề</th>
                        <th>Hành Động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardData?.recentPendingContacts?.map(contact => (
                        <tr key={contact._id}>
                          <td><strong>{contact.name}</strong></td>
                          <td>{contact.email}</td>
                          <td>{contact.subject || 'Liên hệ chung'}</td>
                          <td>
                            <button
                              className="btn-sm btn-success"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              onClick={() => handleToggleContactResolve(contact)}
                            >
                              <IconCheck /> Đánh dấu xử lý
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(!dashboardData?.recentPendingContacts || dashboardData.recentPendingContacts.length === 0) && (
                        <tr>
                          <td colSpan="4" className="empty-cell">Không có liên hệ chưa xử lý</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="admin-content-section">
            {/* Filter Bar */}
            <div className="admin-filter-bar">
              <div className="filter-group">
                <label>Lọc theo trạng thái:</label>
                <select
                  value={bookingFilterStatus}
                  onChange={(e) => {
                    setBookingFilterStatus(e.target.value);
                    setBookingPage(1);
                  }}
                  className="admin-select"
                >
                  <option value="">-- Tất cả trạng thái --</option>
                  <option value="PENDING">Chờ Xử Lý</option>
                  <option value="CONFIRMED">Đã Xác Nhận</option>
                  <option value="PICKED_UP">Đã Lấy Đồ</option>
                  <option value="WASHING">Đang Giặt</option>
                  <option value="DELIVERING">Đang Giao</option>
                  <option value="COMPLETED">Hoàn Thành</option>
                  <option value="CANCELLED">Đã Hủy</option>
                </select>
              </div>

              <div className="filter-info">
                Tổng cộng: <strong>{bookings.length}</strong> đơn trong trang
              </div>
            </div>

            {/* Orders Table */}
            <div className="admin-panel">
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Mã Đơn</th>
                      <th>Khách Hàng</th>
                      <th>Số Điện Thoại</th>
                      <th>Địa Chỉ Giao Nhận</th>
                      <th>Giao Nhận & Giặt Xả</th>
                      <th>Trạng Thái Hiện Tại</th>
                      <th>Chuyển Trạng Thái Sau</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((item) => {
                      const nextSt = NEXT_STATUS[item.status];
                      return (
                        <tr key={item._id}>
                          <td><strong className="order-code-badge">{item.orderCode}</strong></td>
                          <td>
                            <strong>{item.firstName} {item.lastName}</strong>
                            <div className="sub-text">{item.email}</div>
                          </td>
                          <td>{item.phone}</td>
                          <td>
                            <div style={{ maxWidth: 220, fontSize: 13, lineHeight: 1.3 }}>
                              {item.address} {item.suburb ? `, ${item.suburb}` : ''}
                            </div>
                          </td>
                          <td>
                            <div>
                              {item.deliverySpeed === 'express' ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fef3c7', color: '#b45309', fontWeight: 700, fontSize: 11, padding: '2px 8px', borderRadius: 12, marginBottom: 4 }}>
                                  <IconBolt size={12} /> Hỏa tốc (+{item.expressFee || 30000}₫)
                                </span>
                              ) : (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#ecfdf5', color: '#059669', fontWeight: 600, fontSize: 11, padding: '2px 8px', borderRadius: 12, marginBottom: 4 }}>
                                  <IconTruck /> Tiêu chuẩn (24h)
                                </span>
                              )}
                              <div style={{ fontSize: 12, color: 'var(--text-gray)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                  <IconLeaf size={12} /> {item.detergent || 'Organic'}
                                </span>
                                <span>•</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                  <IconFlower size={12} /> {item.softener || 'Lavender'}
                                </span>
                                {item.estimatedWeight && (
                                  <>
                                    <span>•</span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                      <IconScale size={12} /> {item.estimatedWeight}
                                    </span>
                                  </>
                                )}
                              </div>
                              {item.storeName && (
                                <div style={{ fontSize: 12, color: '#046e6e', fontWeight: 600, marginTop: 2, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <IconStore size={13} /> {item.storeName}
                                </div>
                              )}
                              {item.shipperName && (
                                <div style={{ fontSize: 12, color: '#1e40af', fontWeight: 600, marginTop: 2, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <IconScooter size={13} /> {item.shipperName}
                                </div>
                              )}
                              <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                                {item.paymentStatus === 'PAID' ? (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#d1fae5', color: '#065f46', fontWeight: 700, fontSize: 11, padding: '2px 8px', borderRadius: 12 }}>
                                    <IconCheckCircle size={12} /> Đã thanh toán QR ({(item.paymentAmountPaid || item.totalAmount || item.shippingFee || 0).toLocaleString('vi-VN')}₫)
                                  </span>
                                ) : item.paymentStatus === 'UNDERPAID' ? (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fee2e2', color: '#991b1b', fontWeight: 700, fontSize: 11, padding: '2px 8px', borderRadius: 12 }}>
                                    <IconAlert size={12} /> Nhận thiếu ({(item.paymentAmountPaid || 0).toLocaleString('vi-VN')}₫ / {(item.totalAmount || item.shippingFee || 0).toLocaleString('vi-VN')}₫)
                                  </span>
                                ) : item.paymentStatus === 'CUSTOMER_CONFIRMED' ? (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fef3c7', color: '#92400e', fontWeight: 700, fontSize: 11, padding: '2px 8px', borderRadius: 12 }}>
                                    <IconClock /> Chờ SePay / xác nhận CK ({(item.totalAmount || item.shippingFee || 0).toLocaleString('vi-VN')}₫)
                                  </span>
                                ) : (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#f1f5f9', color: '#475569', fontWeight: 600, fontSize: 11, padding: '2px 8px', borderRadius: 12 }}>
                                    <IconCard size={12} /> Chưa TT QR ({(item.totalAmount || item.shippingFee || 0).toLocaleString('vi-VN')}₫)
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>
                            <span
                              className="status-badge"
                              style={{
                                background: STATUS_MAP[item.status]?.bg,
                                color: STATUS_MAP[item.status]?.color
                              }}
                            >
                              {STATUS_MAP[item.status]?.icon} {STATUS_MAP[item.status]?.label}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
                              {nextSt ? (
                                <button
                                  className="btn-sm btn-next-status"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                                  onClick={() => handleUpdateStatus(item._id, nextSt)}
                                >
                                  {STATUS_MAP[nextSt]?.icon} Chuyển: {STATUS_MAP[nextSt]?.label}
                                </button>
                              ) : (
                                <span className="text-muted">Đã kết thúc</span>
                              )}
                              {item.paymentStatus !== 'PAID' && item.status !== 'CANCELLED' && (
                                <button
                                  type="button"
                                  className="btn-sm"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                    background: '#ecfdf5',
                                    color: '#065f46',
                                    border: '1px solid #6ee7b7',
                                    borderRadius: 8,
                                    padding: '5px 10px',
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                  onClick={() => handleConfirmPayment(item)}
                                >
                                  <IconCoins size={14} /> Xác nhận đã nhận tiền
                                </button>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="action-row">
                              <button
                                className="btn-icon"
                                title="Xem chi tiết"
                                onClick={() => setSelectedBooking(item)}
                              >
                                <IconEye />
                              </button>

                              {item.status !== 'CANCELLED' && item.status !== 'COMPLETED' && (
                                <button
                                  className="btn-icon danger"
                                  title="Hủy đơn hàng"
                                  onClick={() => {
                                    if (window.confirm(`Bạn có chắc chắn muốn HỦY đơn ${item.orderCode}?`)) {
                                      handleUpdateStatus(item._id, 'CANCELLED');
                                    }
                                  }}
                                >
                                  <IconX />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {bookings.length === 0 && (
                      <tr>
                        <td colSpan="8" className="empty-cell">Không tìm thấy đơn hàng phù hợp</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {bookingTotalPages > 1 && (
                <div className="admin-pagination">
                  <button
                    disabled={bookingPage <= 1}
                    onClick={() => setBookingPage(p => p - 1)}
                  >
                    ← Trang trước
                  </button>
                  <span>Trang {bookingPage} / {bookingTotalPages}</span>
                  <button
                    disabled={bookingPage >= bookingTotalPages}
                    onClick={() => setBookingPage(p => p + 1)}
                  >
                    Trang sau →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CONTACTS MANAGEMENT */}
        {activeTab === 'contacts' && (
          <div className="admin-content-section">
            <div className="admin-filter-bar">
              <div className="filter-group">
                <label>Trạng thái xử lý:</label>
                <select
                  value={contactFilterStatus}
                  onChange={(e) => {
                    setContactFilterStatus(e.target.value);
                    setContactPage(1);
                  }}
                  className="admin-select"
                >
                  <option value="">-- Tất cả liên hệ --</option>
                  <option value="PENDING">Chưa xử lý</option>
                  <option value="PROCESSED">Đã xử lý</option>
                </select>
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Ngày Gửi</th>
                      <th>Họ & Tên</th>
                      <th>Email</th>
                      <th>Số Điện Thoại</th>
                      <th>Chủ Đề</th>
                      <th>Trạng Thái</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contacts.map((c) => (
                      <tr key={c._id}>
                        <td>{new Date(c.createdAt).toLocaleDateString('vi-VN')}</td>
                        <td><strong>{c.name}</strong></td>
                        <td>{c.email}</td>
                        <td>{c.phone || 'N/A'}</td>
                        <td>{c.subject || 'Liên hệ chung'}</td>
                        <td>
                          {c.status === 'PROCESSED' ? (
                            <span className="status-badge success"><IconCheck /> Đã Xử Lý</span>
                          ) : (
                            <span className="status-badge warning"><IconClock /> Chưa Xử Lý</span>
                          )}
                        </td>
                        <td>
                          <div className="action-row">
                            <button
                              className={`btn-sm ${c.status === 'PROCESSED' ? 'btn-secondary' : 'btn-success'}`}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              onClick={() => handleToggleContactResolve(c)}
                            >
                              {c.status === 'PROCESSED' ? <><IconRefresh /> Chưa xử lý</> : <><IconCheck /> Đã xử lý</>}
                            </button>
                            <button
                              className="btn-icon"
                              title="Đọc nội dung"
                              onClick={() => setSelectedContact(c)}
                            >
                              <IconEye />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {contacts.length === 0 && (
                      <tr>
                        <td colSpan="7" className="empty-cell">Không có lời nhắn liên hệ nào</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {contactTotalPages > 1 && (
                <div className="admin-pagination">
                  <button
                    disabled={contactPage <= 1}
                    onClick={() => setContactPage(p => p - 1)}
                  >
                    ← Trang trước
                  </button>
                  <span>Trang {contactPage} / {contactTotalPages}</span>
                  <button
                    disabled={contactPage >= contactTotalPages}
                    onClick={() => setContactPage(p => p + 1)}
                  >
                    Trang sau →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: USERS */}
        {activeTab === 'chat' && (
          <div className="admin-content-section">
            <div
              className="admin-panel"
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(230px, 300px) 1fr',
                minHeight: 520,
                overflow: 'hidden',
                padding: 0,
              }}
            >
              {/* Danh sách khách đang nhắn */}
              <div style={{ borderRight: '1px solid #e2e8f0', background: '#f8fafc', overflowY: 'auto' }}>
                <div style={{ padding: '14px 16px', borderBottom: '1px solid #e2e8f0', fontWeight: 800, fontSize: 13.5, color: '#0f2929', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Hội thoại ({chatThreads.length})</span>
                  <span style={{ fontSize: 11.5, color: chatConnected ? '#059669' : '#64748b', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    {chatConnected ? (
                      <>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                        <span>Realtime</span>
                      </>
                    ) : (
                      <>
                        <IconRefresh />
                        <span>Đang nối</span>
                      </>
                    )}
                  </span>
                </div>
                {chatThreads.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                    Chưa có tin nhắn nào từ khách hàng.
                  </div>
                ) : (
                  chatThreads.map((th) => {
                    const isSel = activeChatThread?._id === th._id;
                    const unread = Number(th.unreadByAdmin || 0);
                    return (
                      <button
                        key={th._id}
                        type="button"
                        onClick={() => {
                          setActiveThreadId(th._id);
                          if (unread > 0) markAdminChatReadAPI(th._id).catch(() => {});
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '12px 14px',
                          border: 'none',
                          borderBottom: '1px solid #e2e8f0',
                          background: isSel ? '#e6f7f7' : 'transparent',
                          cursor: 'pointer',
                          display: 'block',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 13.5, color: '#0f2929' }}>{th.customerName || 'Khách hàng'}</strong>
                          {unread > 0 && (
                            <span style={{ background: '#ef4444', color: '#fff', fontSize: 11, fontWeight: 800, borderRadius: 999, padding: '1px 7px' }}>
                              {unread}
                            </span>
                          )}
                        </div>
                        {th.customerEmail && (
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{th.customerEmail}</div>
                        )}
                        <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {th.lastSender === 'ADMIN' ? 'Bạn: ' : ''}{th.lastMessage || '...'}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Khung chat 2 chiều */}
              <div style={{ display: 'flex', flexDirection: 'column', height: 520, background: '#ffffff' }}>
                {activeChatThread ? (
                  <>
                    <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: 15, color: '#0f2929' }}>{activeChatThread.customerName || 'Khách hàng'}</strong>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                          {activeChatThread.customerEmail || activeChatThread.customerPhone || activeChatThread._id}
                        </div>
                      </div>
                    </div>

                    <div
                      ref={chatScrollRef}
                      style={{ flex: 1, overflowY: 'auto', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10, background: '#f8fefe' }}
                    >
                      {(activeChatThread.messages || []).map((m) => {
                        const isAdminMsg = m.senderRole === 'ADMIN';
                        return (
                          <div
                            key={m.id}
                            style={{
                              alignSelf: isAdminMsg ? 'flex-end' : 'flex-start',
                              maxWidth: '75%',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: isAdminMsg ? 'flex-end' : 'flex-start',
                            }}
                          >
                            <span style={{ fontSize: 11, color: '#64748b', marginBottom: 2 }}>
                              {isAdminMsg ? `Bạn (${m.senderName || 'Admin'})` : (m.senderName || 'Khách')} ·{' '}
                              {m.createdAt ? new Date(m.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}
                            </span>
                            <div
                              style={{
                                padding: '9px 13px',
                                borderRadius: isAdminMsg ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                                background: isAdminMsg ? '#069494' : '#ffffff',
                                color: isAdminMsg ? '#ffffff' : '#0f2929',
                                border: isAdminMsg ? 'none' : '1px solid #d5ebeb',
                                fontSize: 13.5,
                                lineHeight: 1.45,
                              }}
                            >
                              {m.text}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form onSubmit={handleSendAdminReply} style={{ display: 'flex', gap: 10, padding: '12px 16px', borderTop: '1px solid #e2e8f0' }}>
                      <input
                        type="text"
                        value={chatReply}
                        onChange={(e) => setChatReply(e.target.value)}
                        placeholder="Nhập tin nhắn trả lời khách hàng..."
                        maxLength={1000}
                        style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1.5px solid #cbd5e1', fontSize: 14 }}
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !chatReply.trim()}
                        className="btn btn-primary"
                        style={{ padding: '10px 20px', borderRadius: 10 }}
                      >
                        {sendingReply ? 'Đang gửi...' : 'Gửi phản hồi'}
                      </button>
                    </form>
                  </>
                ) : (
                  <div style={{ margin: 'auto', color: '#64748b', fontSize: 14 }}>
                    Chọn một cuộc trò chuyện bên trái để đọc và trả lời khách hàng.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: USERS */}
        {activeTab === 'users' && (
          <div className="admin-content-section">
            <div className="admin-panel">
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Họ & Tên</th>
                      <th>Email</th>
                      <th>Số Điện Thoại</th>
                      <th>Vai Trò (Role)</th>
                      <th>Trạng Thái Tài Khoản</th>
                      <th>Thao Tác Khoá/Mở Khoá</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td><strong>{u.name}</strong></td>
                        <td>{u.email}</td>
                        <td>{u.phone || 'Chưa cập nhật'}</td>
                        <td>
                          <span className={`role-badge role-${u.role?.toLowerCase()}`}>
                            {u.role}
                          </span>
                          {u.role === 'STORE' && u.storeName && (
                            <div style={{ fontSize: 12, color: '#069494', marginTop: 4, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <IconStore size={13} /> {u.storeName}
                            </div>
                          )}
                        </td>
                        <td>
                          {(u.role === 'STORE' || u.role === 'SHIPPER') && u.approvalStatus === 'PENDING' ? (
                            <span className="status-badge" style={{ background: '#fef3c7', color: '#92400e', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <IconClock /> Chờ duyệt
                            </span>
                          ) : (u.role === 'STORE' || u.role === 'SHIPPER') && u.approvalStatus === 'REJECTED' ? (
                            <span className="status-badge danger">✕ Đã từ chối</span>
                          ) : u.isActive ? (
                            <span className="status-badge success"><IconCheck /> Hoạt động</span>
                          ) : (
                            <span className="status-badge danger"><IconLock /> Đã khoá</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {(u.role === 'STORE' || u.role === 'SHIPPER') && u.approvalStatus === 'PENDING' && (
                              <>
                                <button
                                  className="btn-sm btn-success"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                  onClick={() => handleApproveStore(u._id)}
                                >
                                  <IconCheck /> Duyệt
                                </button>
                                <button
                                  className="btn-sm btn-danger"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                  onClick={() => handleRejectStore(u._id)}
                                >
                                  Từ chối
                                </button>
                              </>
                            )}
                            {u._id !== user?.id && u.approvalStatus !== 'PENDING' && (
                              <button
                                className={`btn-sm ${u.isActive ? 'btn-danger' : 'btn-success'}`}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                                onClick={() => handleToggleUserActive(u._id)}
                              >
                                {u.isActive ? <><IconLock /> Khoá TK</> : <><IconUnlock /> Mở Khoá</>}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Booking Detail Modal */}
      {selectedBooking && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedBooking(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconFileText size={18} /> Chi Tiết Đơn Hàng #{selectedBooking.orderCode}
              </h3>
              <button onClick={() => setSelectedBooking(null)}>✕</button>
            </div>
            <div className="admin-modal-body">
              <div className="detail-grid">
                <div><strong>Họ tên:</strong> {selectedBooking.firstName} {selectedBooking.lastName}</div>
                <div><strong>Email:</strong> {selectedBooking.email}</div>
                <div><strong>SĐT:</strong> {selectedBooking.phone}</div>
                <div><strong>Dịch vụ:</strong> {selectedBooking.serviceType}</div>
                {selectedBooking.estimatedWeight && (
                  <div><strong>Ước lượng ký đồ:</strong> {selectedBooking.estimatedWeight}</div>
                )}
                <div><strong>Địa chỉ:</strong> {selectedBooking.address} {selectedBooking.suburb ? `, ${selectedBooking.suburb}` : ''} {selectedBooking.state ? `, ${selectedBooking.state}` : ''}</div>
                <div><strong>Mẫu nước giặt:</strong> {selectedBooking.detergent || 'Organic Sinh Học'}</div>
                <div><strong>Nước xả vải:</strong> {selectedBooking.softener || 'Hương Oải Hương (Lavender)'}</div>
                <div>
                  <strong>Giao nhận:</strong>{' '}
                  {selectedBooking.deliverySpeed === 'express' ? (
                    <span style={{ color: '#b45309', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <IconBolt size={13} /> Hỏa tốc (+{selectedBooking.expressFee || 30000}₫)
                    </span>
                  ) : (
                    <span style={{ color: '#059669', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <IconTruck /> Tiêu chuẩn 24h
                    </span>
                  )}
                </div>
                <div><strong>Ghi chú:</strong> {selectedBooking.notes || 'Không có'}</div>
                <div><strong>Cửa hàng:</strong> {selectedBooking.storeName || 'Chưa gán chi nhánh'}</div>
                <div>
                  <strong>Shipper:</strong>{' '}
                  {selectedBooking.shipperName
                    ? `${selectedBooking.shipperName}${selectedBooking.shipperPhone ? ` (${selectedBooking.shipperPhone})` : ''}`
                    : 'Chưa có shipper nhận'}
                </div>
                <div><strong>Trạng thái:</strong> {STATUS_MAP[selectedBooking.status]?.label}</div>
              </div>
              {(selectedBooking.pickupPhoto || selectedBooking.storeArrivalPhoto) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginTop: 14 }}>
                  {selectedBooking.pickupPhoto && (
                    <div style={{ border: '1px solid #cceaea', borderRadius: 10, padding: 8 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#046e6e', marginBottom: 6, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <IconCamera size={14} /> Ảnh shipper nhận hàng
                      </div>
                      <img src={selectedBooking.pickupPhoto} alt="Ảnh shipper nhận hàng" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8 }} />
                    </div>
                  )}
                  {selectedBooking.storeArrivalPhoto && (
                    <div style={{ border: '1px solid #cceaea', borderRadius: 10, padding: 8 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#046e6e', marginBottom: 6, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <IconStore size={14} /> Ảnh giao đến tiệm
                      </div>
                      <img src={selectedBooking.storeArrivalPhoto} alt="Ảnh giao đến tiệm" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8 }} />
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button className="btn btn-secondary" onClick={() => setSelectedBooking(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* Contact Detail Modal */}
      {selectedContact && (
        <div className="admin-modal-backdrop" onClick={() => { setSelectedContact(null); setContactReplyDraft(''); }}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconChat size={18} /> Chi Tiết Lời Nhắn Từ {selectedContact.name}
              </h3>
              <button onClick={() => { setSelectedContact(null); setContactReplyDraft(''); }}>✕</button>
            </div>
            <div className="admin-modal-body">
              <p><strong>Email:</strong> {selectedContact.email}</p>
              <p><strong>SĐT:</strong> {selectedContact.phone || 'N/A'}</p>
              {selectedContact.storeName && <p><strong>Cửa hàng nhận:</strong> {selectedContact.storeName}</p>}
              <p><strong>Chủ đề:</strong> {selectedContact.subject || 'N/A'}</p>
              <hr />
              <p><strong>Nội dung:</strong></p>
              <div className="message-content-box">{selectedContact.message}</div>

              {Array.isArray(selectedContact.replies) && selectedContact.replies.length > 0 && (
                <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
                  <p style={{ margin: 0 }}><strong>Lịch sử phản hồi ({selectedContact.replies.length}):</strong></p>
                  {selectedContact.replies.map((r) => (
                    <div key={r.id || r.createdAt} style={{ background: '#f0fbfb', border: '1px solid #bce9e9', borderRadius: 10, padding: '8px 12px' }}>
                      <div style={{ fontSize: 11.5, color: '#067a7a', fontWeight: 700 }}>
                        {r.senderName || 'Hệ thống'} · {r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN') : ''}
                      </div>
                      <div style={{ fontSize: 13.5, color: '#0f2929', marginTop: 3, whiteSpace: 'pre-line' }}>{r.text}</div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSendContactReply} style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={contactReplyDraft}
                  onChange={(e) => setContactReplyDraft(e.target.value)}
                  placeholder="Nhập câu trả lời gửi khách hàng..."
                  maxLength={1500}
                  style={{ flex: '1 1 220px', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={sendingContactReply || !contactReplyDraft.trim()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <IconChat size={15} /> {sendingContactReply ? 'Đang gửi...' : 'Trả lời khách'}
                </button>
              </form>
            </div>
            <div className="admin-modal-footer">
              <button
                className="btn btn-success"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => {
                  handleToggleContactResolve(selectedContact);
                  setSelectedContact(null);
                  setContactReplyDraft('');
                }}
              >
                {selectedContact.status === 'PROCESSED' ? <><IconRefresh /> Chưa xử lý</> : <><IconCheck /> Đã Xử Lý</>}
              </button>
              <button className="btn btn-secondary" onClick={() => { setSelectedContact(null); setContactReplyDraft(''); }}>Đóng</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
