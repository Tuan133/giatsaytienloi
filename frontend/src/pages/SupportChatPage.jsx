import { Link } from 'react-router-dom';
import SupportChatPanel from '../components/SupportChatPanel';
import { IconChat } from '../components/AppIcons';

const SupportChatPage = () => {
  return (
    <main style={{ background: '#f4fbfb', minHeight: '75vh', padding: '32px 14px 80px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <div
          style={{
            background: 'linear-gradient(135deg, #069494 0%, #046e6e 100%)',
            color: '#ffffff',
            borderRadius: '20px 20px 0 0',
            padding: '22px 22px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <IconChat size={22} />
              <span>Nhắn tin trực tiếp với giatsaytienloi</span>
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, opacity: 0.92 }}>
              Admin nhận tin nhắn và phản hồi trực tiếp theo thời gian thực.
            </p>
          </div>
          <Link
            to="/stores"
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.18)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: 13,
              textDecoration: 'none',
            }}
          >
            Xem các tiệm giặt →
          </Link>
        </div>

        <div
          style={{
            background: '#ffffff',
            borderRadius: '0 0 20px 20px',
            border: '1px solid #cceaea',
            borderTop: 'none',
            overflow: 'hidden',
            boxShadow: '0 14px 36px rgba(6, 148, 148, 0.12)',
          }}
        >
          <SupportChatPanel compact={false} />
        </div>
      </div>
    </main>
  );
};

export default SupportChatPage;
