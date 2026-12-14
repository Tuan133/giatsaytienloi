const API_BASE_URL = import.meta.env.VITE_API_BASE_URL 
  ? `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/api`
  : 'http://localhost:5001/api';

// ─── Token Management ──────────────────────────────────────────────────────────
const getAccessToken = () => localStorage.getItem('tlaundry_token');
const getRefreshToken = () => localStorage.getItem('tlaundry_refresh_token');
const setTokens = (accessToken, refreshToken) => {
  localStorage.setItem('tlaundry_token', accessToken);
  if (refreshToken) localStorage.setItem('tlaundry_refresh_token', refreshToken);
};
const clearTokens = () => {
  localStorage.removeItem('tlaundry_token');
  localStorage.removeItem('tlaundry_refresh_token');
  localStorage.removeItem('tlaundry_user');
  try {
    sessionStorage.removeItem('tlaundry_pending_store_booking');
    sessionStorage.removeItem('tlaundry_gps_v2');
  } catch {
    /* ignore */
  }
};

// ─── Token Auto-Refresh Logic ─────────────────────────────────────────────────
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => error ? prom.reject(error) : prom.resolve(token));
  failedQueue = [];
};

// ─── Core Request Function ────────────────────────────────────────────────────
const request = async (endpoint, method = 'GET', body = null, retry = true) => {
  const headers = { 'Content-Type': 'application/json' };
  const token = getAccessToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
  const data = await response.json();

  // Auto-refresh nếu token hết hạn (401 + TOKEN_EXPIRED)
  if (response.status === 401 && data.code === 'TOKEN_EXPIRED' && retry) {
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({
          resolve: () => resolve(request(endpoint, method, body, false)),
          reject
        });
      });
    }

    isRefreshing = true;
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
      clearTokens();
      isRefreshing = false;
      window.dispatchEvent(new Event('auth:logout'));
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!');
    }

    try {
      const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });
      const refreshData = await refreshResponse.json();

      if (!refreshResponse.ok) throw new Error('Refresh failed');

      setTokens(refreshData.accessToken, refreshData.refreshToken);
      processQueue(null, refreshData.accessToken);
      isRefreshing = false;

      return request(endpoint, method, body, false);
    } catch (err) {
      processQueue(err, null);
      clearTokens();
      isRefreshing = false;
      window.dispatchEvent(new Event('auth:logout'));
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!');
    }
  }

  if (!response.ok) {
    throw new Error(data.message || 'Đã có lỗi xảy ra khi kết nối tới máy chủ!');
  }

  return data;
};

// ─── Auth APIs ────────────────────────────────────────────────────────────────
export const registerAPI = async (userData) => {
  const data = await request('/auth/register', 'POST', userData);
  if (data.success && !data.pendingApproval && data.accessToken) {
    setTokens(data.accessToken, data.refreshToken);
    localStorage.setItem('tlaundry_user', JSON.stringify(data.user));
  }
  return data;
};

export const loginAPI = async (credentials) => {
  const data = await request('/auth/login', 'POST', credentials);
  if (data.success) {
    setTokens(data.accessToken, data.refreshToken);
    localStorage.setItem('tlaundry_user', JSON.stringify(data.user));
  }
  return data;
};

export const logoutAPI = async () => {
  try {
    await request('/auth/logout', 'POST');
  } catch {
    // Bỏ qua lỗi khi logout
  } finally {
    clearTokens();
  }
};

export const getMeAPI = () => request('/auth/me', 'GET');
export const updateProfileAPI = (data) => request('/auth/me', 'PUT', data);
export const changePasswordAPI = async (data) => {
  const res = await request('/auth/change-password', 'PUT', data);
  if (res?.success && res?.accessToken) {
    setTokens(res.accessToken, res.refreshToken);
  }
  return res;
};
export const forgotPasswordAPI = (email) => request('/auth/forgot-password', 'POST', { email });

// ─── Customer APIs ────────────────────────────────────────────────────────────
export const getMyOrdersAPI = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/bookings/my-orders${query ? '?' + query : ''}`, 'GET');
};

export const trackOrderAPI = (orderCode) => request(`/bookings/${orderCode}/track`, 'GET');
export const getBookingPaymentStatusAPI = (orderCode) =>
  request(`/bookings/${encodeURIComponent(orderCode)}/payment-status`, 'GET');
export const customerConfirmTransferAPI = (orderCode, confirmToken = '') =>
  request(`/bookings/${encodeURIComponent(orderCode)}/customer-confirm-transfer`, 'POST', { confirmToken });

// ─── Admin APIs ───────────────────────────────────────────────────────────────
export const getAdminDashboardAPI = () => request('/admin/dashboard', 'GET');

export const getAllBookingsAdminAPI = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/bookings${query ? '?' + query : ''}`, 'GET');
};

export const updateBookingStatusAPI = (id, status) =>
  request(`/bookings/${id}/status`, 'PUT', { status });

export const confirmBookingPaymentAdminAPI = (id) =>
  request(`/bookings/${encodeURIComponent(id)}/confirm-payment`, 'POST');

export const updateBookingPhotosAPI = (id, photos) =>
  request(`/bookings/${id}/photos`, 'PUT', photos);

export const getAllContactsAdminAPI = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/contact${query ? '?' + query : ''}`, 'GET');
};

export const resolveContactAPI = (id) => request(`/contact/${id}/resolve`, 'PATCH');
export const unresolveContactAPI = (id) => request(`/contact/${id}/unresolve`, 'PATCH');
export const replyContactAPI = (id, text) => request(`/contact/${id}/reply`, 'POST', { text });
export const getMyStoreContactThreadAPI = (storeId, sessionId = '') => {
  const query = new URLSearchParams({
    ...(storeId ? { storeId } : {}),
    ...(sessionId ? { sessionId } : {}),
  }).toString();
  return request(`/contact/my-store-thread${query ? '?' + query : ''}`, 'GET');
};



export const getAllUsersAdminAPI = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/admin/users${query ? '?' + query : ''}`, 'GET');
};

export const createAdminUserAPI = (userData) => request('/admin/users', 'POST', userData);
export const toggleUserActiveAPI = (id) => request(`/admin/users/${id}/toggle-active`, 'PUT');
export const approveStoreUserAPI = (id) => request(`/admin/users/${id}/approve`, 'PATCH');
export const rejectStoreUserAPI = (id) => request(`/admin/users/${id}/reject`, 'PATCH');

// ─── Store Portal APIs ────────────────────────────────────────────────────────
export const getStoreDashboardAPI = () => request('/store/dashboard', 'GET');
export const getStoreProfileAPI = () => request('/store/profile', 'GET');
export const updateStoreProfileAPI = (data) => request('/store/profile', 'PUT', data);

// ─── Shipper Portal APIs ──────────────────────────────────────────────────────
export const getShipperBookingsAPI = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/shipper/bookings${query ? '?' + query : ''}`, 'GET');
};
export const claimShipperBookingAPI = (id) =>
  request(`/shipper/bookings/${id}/claim`, 'POST');

// ─── Public APIs (Forms) ──────────────────────────────────────────────────────
export const submitBookingAPI = (bookingData) => request('/bookings', 'POST', bookingData);
export const submitContactAPI = (contactData) => request('/contact', 'POST', contactData);

// ─── Dynamic Data APIs ────────────────────────────────────────────────────────
export const getPublicStoresAPI = () => request('/stores', 'GET');
export const getStoreReviewsAPI = (storeId) => request(`/stores/${encodeURIComponent(storeId)}/reviews`, 'GET');
export const getReviewEligibilityAPI = (storeId) =>
  request(`/stores/${encodeURIComponent(storeId)}/review-eligibility`, 'GET');
export const submitStoreReviewAPI = (payload) => request('/reviews', 'POST', payload);
export const getServicesAPI = () => request('/services', 'GET');
export const getPricingAPI = () => request('/pricing', 'GET');

// ─── Realtime Support Chat APIs ───────────────────────────────────────────────
export const getChatStreamTicketAPI = () => request('/chat/stream-ticket', 'POST');

export const getChatStreamUrl = ({ sessionId = '', ticket = '' } = {}) => {
  const params = new URLSearchParams();
  if (sessionId) params.set('sessionId', sessionId);
  if (ticket) params.set('ticket', ticket);
  const qs = params.toString();
  return `${API_BASE_URL}/chat/stream${qs ? '?' + qs : ''}`;
};

export const getMyChatThreadAPI = (sessionId = '') =>
  request(`/chat/my-thread${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''}`, 'GET');

export const sendCustomerChatMessageAPI = (payload) =>
  request('/chat/send', 'POST', payload);

export const markCustomerChatReadAPI = (sessionId = '') =>
  request('/chat/read', 'POST', { sessionId });

export const getAdminChatThreadsAPI = () =>
  request('/admin/chat/threads', 'GET');

export const replyAdminChatThreadAPI = (threadId, text) =>
  request(`/admin/chat/threads/${encodeURIComponent(threadId)}/reply`, 'POST', { text });

export const markAdminChatReadAPI = (threadId) =>
  request(`/admin/chat/threads/${encodeURIComponent(threadId)}/read`, 'POST');

// ─── Token utilities (export for AuthContext) ─────────────────────────────────
export { clearTokens, getAccessToken, getRefreshToken };
