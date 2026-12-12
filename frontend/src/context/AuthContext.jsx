import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { loginAPI, registerAPI, logoutAPI, getMeAPI, clearTokens } from '../services/api';

const AuthContext = createContext(null);

const readCachedUser = () => {
  try {
    const savedUser = localStorage.getItem('tlaundry_user');
    const token = localStorage.getItem('tlaundry_token');
    if (savedUser && token) {
      return JSON.parse(savedUser);
    }
  } catch {
    /* ignore */
  }
  return null;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readCachedUser);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('tlaundry_token') && !readCachedUser()));

  // ─── Khởi tạo: Xác thực ngầm token cũ trong localStorage mà không làm nháy UI ──
  useEffect(() => {
    const initAuth = async () => {
      const savedUser = localStorage.getItem('tlaundry_user');
      const token = localStorage.getItem('tlaundry_token');

      if (savedUser && token) {
        try {
          const res = await getMeAPI();
          if (res.success) {
            const nextJson = JSON.stringify(res.data);
            if (nextJson !== savedUser) {
              setUser(res.data);
              localStorage.setItem('tlaundry_user', nextJson);
            }
          } else {
            clearTokens();
            setUser(null);
          }
        } catch {
          if (!localStorage.getItem('tlaundry_token')) {
            setUser(null);
          }
        }
      } else if (!token) {
        setUser(null);
      }
      setLoading(false);
    };

    initAuth();

    // Lắng nghe sự kiện logout từ auto-refresh failure
    const handleAutoLogout = () => {
      setUser(null);
    };
    window.addEventListener('auth:logout', handleAutoLogout);
    return () => window.removeEventListener('auth:logout', handleAutoLogout);
  }, []);

  // ─── Đăng nhập ──────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const data = await loginAPI({ email, password });
    setUser(data.user);
    return data;
  }, []);

  // ─── Đăng ký ────────────────────────────────────────────────────────────────
  const register = useCallback(async (userData) => {
    const data = await registerAPI(userData);
    if (!data.pendingApproval && data.accessToken) {
      setUser(data.user);
    }
    return data;
  }, []);

  // ─── Đăng xuất ──────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    await logoutAPI();
    setUser(null);
  }, []);

  // ─── Cập nhật user state từ bên ngoài ───────────────────────────────────────
  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('tlaundry_user', JSON.stringify(updatedUser));
  }, []);

  // ─── Computed values ─────────────────────────────────────────────────────────
  const isAuthenticated = !!user;
  const isAdmin = user?.role === 'ADMIN';
  const isStore = user?.role === 'STORE';
  const isShipper = user?.role === 'SHIPPER';
  const isStaff = user?.role === 'STAFF';
  const isAdminOrStaff = isAdmin || isStaff;
  const isCustomer = user?.role === 'CUSTOMER';

  const contextValue = useMemo(() => ({
    user,
    loading,
    isAuthenticated,
    isAdmin,
    isStore,
    isShipper,
    isStaff,
    isAdminOrStaff,
    isCustomer,
    login,
    register,
    logout,
    updateUser,
  }), [
    user,
    loading,
    isAuthenticated,
    isAdmin,
    isStore,
    isShipper,
    isStaff,
    isAdminOrStaff,
    isCustomer,
    login,
    register,
    logout,
    updateUser,
  ]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth phải được dùng trong AuthProvider!');
  return context;
};

export default AuthContext;
