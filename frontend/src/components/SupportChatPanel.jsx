import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getChatStreamTicketAPI,
  getChatStreamUrl,
  getMyChatThreadAPI,
  sendCustomerChatMessageAPI,
  markCustomerChatReadAPI,
} from '../services/api';
import { IconLock, IconSpinner, IconShield, IconAlert } from './AppIcons';

const formatChatTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const SupportChatPanel = ({ compact = false, onUnreadChange }) => {
  const { user, isAuthenticated } = useAuth();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);

  const applyThread = useCallback(
    (thread) => {
      const nextMsgs = Array.isArray(thread?.messages) ? thread.messages : [];
      setMessages(nextMsgs);
      if (typeof onUnreadChange === 'function') {
        onUnreadChange(Number(thread?.unreadByCustomer || 0));
      }
      if (Number(thread?.unreadByCustomer || 0) > 0) {
        markCustomerChatReadAPI().catch(() => {});
      }
    },
    [onUnreadChange]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setMessages([]);
      setConnected(false);
      return;
    }

    let closed = false;
    let es = null;
    let fallbackTimer = null;

    getMyChatThreadAPI()
      .then((res) => {
        if (!closed && res?.data) applyThread(res.data);
      })
      .catch(() => {});

    const openStream = async () => {
      if (typeof EventSource === 'undefined' || closed) return;
      let ticket = '';
      try {
        const tRes = await getChatStreamTicketAPI();
        ticket = tRes?.ticket || '';
      } catch {
        ticket = '';
      }
      if (closed || !ticket) return;
      const streamUrl = getChatStreamUrl({ ticket });
      es = new EventSource(streamUrl);
      es.addEventListener('open', () => {
        if (!closed) setConnected(true);
      });
      es.addEventListener('thread', (evt) => {
        if (closed) return;
        setConnected(true);
        try {
          const data = JSON.parse(evt.data);
          applyThread(data);
        } catch {
          /* ignore parse errors */
        }
      });
      es.onerror = () => {
        if (!closed) setConnected(false);
      };
    };

    openStream();

    fallbackTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        getMyChatThreadAPI()
          .then((res) => {
            if (!closed && res?.data) applyThread(res.data);
          })
          .catch(() => {});
      }
    }, 8000);

    return () => {
      closed = true;
      if (es) es.close();
      if (fallbackTimer) clearInterval(fallbackTimer);
    };
  }, [isAuthenticated, applyThread]);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!isAuthenticated || !text || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await sendCustomerChatMessageAPI({
        senderName: user?.name || 'Khách hàng',
        text,
      });
      setDraft('');
      if (res?.data) applyThread(res.data);
    } catch (err) {
      setError(err?.message || 'Không gửi được tin nhắn.');
    } finally {
      setSending(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 12,
          padding: '28px 20px',
          height: compact ? 340 : 420,
          background: '#f8fefe',
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: '#e6f8f8',
            color: '#069494',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <IconLock size={24} />
        </div>
        <div style={{ fontWeight: 700, fontSize: 15, color: '#0f2929' }}>
          Vui lòng đăng nhập để nhắn tin
        </div>
        <p style={{ margin: 0, fontSize: 13, color: '#527373', maxWidth: 260, lineHeight: 1.5 }}>
          Bạn cần đăng nhập tài khoản để gửi tin nhắn và nhận phản hồi realtime từ giatsaytienloi.
        </p>
        <Link
          to="/login"
          state={{
            from: '/chat',
            requireAuthNotice: true,
            authNotice: 'Vui lòng đăng nhập để nhắn tin trực tiếp với giatsaytienloi.',
          }}
          style={{
            padding: '10px 20px',
            borderRadius: 10,
            background: '#069494',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 13.5,
            textDecoration: 'none',
          }}
        >
          Đăng nhập ngay →
        </Link>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: compact ? 340 : 480 }}>
      <div
        style={{
          padding: '6px 12px',
          background: '#f0fdfa',
          borderBottom: '1px solid #d5ebeb',
          fontSize: 12,
          color: '#0f766e',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {connected ? (
            <>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
              <span>Kết nối realtime với Admin</span>
            </>
          ) : (
            <>
              <IconSpinner size={13} />
              <span>Đang đồng bộ tin nhắn...</span>
            </>
          )}
        </span>
        <span style={{ fontSize: 11.5, fontWeight: 600, color: '#046e6e' }}>
          {user?.name || 'Khách hàng'}
        </span>
      </div>

      <div
        ref={listRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          background: '#f8fefe',
        }}
      >
        {messages.length === 0 ? (
            <div
              style={{
                margin: 'auto',
                textAlign: 'center',
                color: '#527373',
                fontSize: 13,
                maxWidth: 260,
                lineHeight: 1.5,
              }}
            >
              Xin chào! Hãy nhắn tin cho <strong>giatsaytienloi</strong>, Admin sẽ đọc và phản hồi ngay lập tức.
            </div>
        ) : (
          messages.map((m) => {
            const isAdmin = m.senderRole === 'ADMIN';
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isAdmin ? 'flex-start' : 'flex-end',
                  maxWidth: '82%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isAdmin ? 'flex-start' : 'flex-end',
                }}
              >
                <span style={{ fontSize: 10.5, color: '#64748b', marginBottom: 2, padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {isAdmin ? (
                    <>
                      <IconShield size={11} style={{ color: '#069494' }} />
                      <span>{m.senderName || 'Admin giatsaytienloi'}</span>
                    </>
                  ) : 'Bạn'} · {formatChatTime(m.createdAt)}
                </span>
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: isAdmin ? '14px 14px 14px 4px' : '14px 14px 4px 14px',
                    background: isAdmin ? '#ffffff' : '#069494',
                    color: isAdmin ? '#0f2929' : '#ffffff',
                    border: isAdmin ? '1px solid #d5ebeb' : 'none',
                    fontSize: 13.5,
                    lineHeight: 1.45,
                    wordBreak: 'break-word',
                    boxShadow: '0 2px 6px rgba(15, 41, 41, 0.05)',
                  }}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      {error && (
        <div style={{ padding: '4px 12px', fontSize: 12, color: '#dc2626', background: '#fee2e2', display: 'flex', alignItems: 'center', gap: 6 }}>
          <IconAlert size={13} />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSend}
        style={{
          display: 'flex',
          gap: 8,
          padding: '10px 12px',
          borderTop: '1px solid #d5ebeb',
          background: '#ffffff',
        }}
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Nhập tin nhắn gửi giatsaytienloi..."
          maxLength={1000}
          style={{
            flex: 1,
            padding: '9px 12px',
            borderRadius: 10,
            border: '1.5px solid #bfe3e3',
            fontSize: 13.5,
          }}
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          style={{
            padding: '9px 16px',
            borderRadius: 10,
            border: 'none',
            background: '#069494',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 13.5,
            cursor: sending || !draft.trim() ? 'not-allowed' : 'pointer',
            opacity: sending || !draft.trim() ? 0.6 : 1,
          }}
        >
          {sending ? '...' : 'Gửi'}
        </button>
      </form>
    </div>
  );
};

export default SupportChatPanel;
