import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getChatStreamTicketAPI,
  getChatStreamUrl,
  getMyChatThreadAPI,
  sendCustomerChatMessageAPI,
  markCustomerChatReadAPI,
} from '../services/api';

const SESSION_KEY = 'tlaundry_chat_session_id';

const generateStrongSessionId = (prefix = 'g') => {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(16);
    window.crypto.getRandomValues(arr);
    const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${hex}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
};

const getOrCreateGuestSessionId = () => {
  try {
    let sid = localStorage.getItem(SESSION_KEY);
    if (!sid || sid.length < 16) {
      sid = generateStrongSessionId('g');
      localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return generateStrongSessionId('g');
  }
};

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
  const [sessionId] = useState(getOrCreateGuestSessionId);
  const [messages, setMessages] = useState([]);
  const [guestName, setGuestName] = useState('');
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
        markCustomerChatReadAPI(sessionId).catch(() => {});
      }
    },
    [onUnreadChange, sessionId]
  );

  useEffect(() => {
    let closed = false;
    let es = null;
    let fallbackTimer = null;

    getMyChatThreadAPI(sessionId)
      .then((res) => {
        if (!closed && res?.data) applyThread(res.data);
      })
      .catch(() => {});

    const openStream = async () => {
      if (typeof EventSource === 'undefined' || closed) return;
      let ticket = '';
      if (isAuthenticated) {
        try {
          const tRes = await getChatStreamTicketAPI();
          ticket = tRes?.ticket || '';
        } catch {
          ticket = '';
        }
      }
      if (closed) return;
      const streamUrl = getChatStreamUrl({ sessionId, ticket });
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
        getMyChatThreadAPI(sessionId)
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
  }, [sessionId, isAuthenticated, applyThread]);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await sendCustomerChatMessageAPI({
        sessionId,
        senderName: isAuthenticated ? user?.name : guestName.trim() || 'Khách hàng',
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
        <span>
          {connected ? '🟢 Kết nối realtime với Admin' : '🔄 Đang đồng bộ tin nhắn...'}
        </span>
        {!isAuthenticated && (
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Tên của bạn (tùy chọn)"
            style={{
              width: 145,
              padding: '3px 8px',
              borderRadius: 8,
              border: '1px solid #bfe3e3',
              fontSize: 11.5,
              background: '#ffffff',
            }}
          />
        )}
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
            👋 Xin chào! Hãy nhắn tin cho <strong>giatsaytienloi</strong>, Admin sẽ đọc và phản hồi ngay lập tức.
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
                <span style={{ fontSize: 10.5, color: '#64748b', marginBottom: 2, padding: '0 4px' }}>
                  {isAdmin ? `🛡️ ${m.senderName || 'Admin giatsaytienloi'}` : 'Bạn'} · {formatChatTime(m.createdAt)}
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
        <div style={{ padding: '4px 12px', fontSize: 12, color: '#dc2626', background: '#fee2e2' }}>
          ⚠️ {error}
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
