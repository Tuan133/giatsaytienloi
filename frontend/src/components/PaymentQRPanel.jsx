import { useState } from 'react';
import { Link } from 'react-router-dom';
import { customerConfirmTransferAPI } from '../services/api';

const BANK_ACCOUNT_NAME = 'NGUYEN HUYNH PHUC THINH';
const BANK_ACCOUNT_NUMBER = '1789958308';
const QR_IMAGE_SRC = '/vietqr-payment.jpg';

const PaymentQRPanel = ({
  orderCode,
  confirmToken = '',
  amount = 0,
  storeName = '',
  email = '',
  emailSent = null,
  lang = 'vi',
  onBookAnother,
}) => {
  const isVi = lang !== 'en';
  const [paymentStatus, setPaymentStatus] = useState('UNPAID');
  const [paidMeta, setPaidMeta] = useState({
    amountPaid: Number(amount || 0),
    transactionId: '',
    gateway: '',
    confirmedAt: null,
  });
  const [submittingConfirm, setSubmittingConfirm] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [feedback, setFeedback] = useState('');

  const transferNote = (orderCode || '').replace(/-/g, '');
  const numericAmount = Number(amount || 0);

  const handleCopy = (key, value) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(String(value)).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2000);
  };

  const handleCustomerConfirm = async () => {
    if (!orderCode) return;
    setSubmittingConfirm(true);
    setFeedback('');
    try {
      const res = await customerConfirmTransferAPI(orderCode, confirmToken);
      const data = res?.data;
      setPaymentStatus('PAID');
      setPaidMeta({
        amountPaid: Number(data?.paymentAmountPaid || data?.totalAmount || numericAmount),
        transactionId: data?.paymentTransactionId || `QR-${orderCode}`,
        gateway: data?.paymentGateway || 'VIETQR',
        confirmedAt: data?.paymentConfirmedAt || new Date().toISOString(),
      });
    } catch (err) {
      setFeedback(err?.message || (isVi ? 'Không thể xác nhận lúc này, vui lòng thử lại.' : 'Could not confirm right now.'));
    } finally {
      setSubmittingConfirm(false);
    }
  };

  if (paymentStatus === 'PAID') {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '24px 18px',
          borderRadius: 18,
          background: 'linear-gradient(135deg, #ecfdf5 0%, #f0fdfa 100%)',
          border: '1.5px solid #6ee7b7',
        }}
      >
        <div
          style={{
            width: 58,
            height: 58,
            margin: '0 auto 14px',
            borderRadius: '50%',
            background: '#10b981',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 28,
            fontWeight: 800,
          }}
        >
          ✓
        </div>
        <h3 style={{ margin: '0 0 8px', fontSize: 21, color: '#065f46' }}>
          {isVi ? 'Đặt lịch & Thanh toán thành công!' : 'Booking & Payment Confirmed!'}
        </h3>
        {orderCode && (
          <p style={{ margin: '0 0 10px', fontSize: 15, color: '#0f2929' }}>
            {isVi ? 'Mã đơn hàng:' : 'Order code:'}{' '}
            <strong style={{ color: '#0d9488', letterSpacing: '0.5px' }}>{orderCode}</strong>
          </p>
        )}
        <p style={{ margin: '0 auto 14px', maxWidth: 460, fontSize: 14, color: '#047857', lineHeight: 1.55 }}>
          {isVi
            ? `Đã xác nhận chuyển khoản ${(paidMeta.amountPaid || numericAmount).toLocaleString('vi-VN')}₫${storeName ? ` cho đơn tại ${storeName}` : ''}. Shipper sẽ nhận đơn và liên hệ lấy đồ theo lịch!`
            : `Confirmed transfer of ${(paidMeta.amountPaid || numericAmount).toLocaleString('vi-VN')}₫. Shipper will process your pickup shortly!`}
        </p>
        {paidMeta.transactionId && (
          <div style={{ fontSize: 12.5, color: '#065f46', marginBottom: 12 }}>
            {isVi ? 'Mã giao dịch:' : 'Transaction:'} <strong>{paidMeta.transactionId}</strong>
          </div>
        )}
        {email && emailSent === true && (
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #a7f3d0',
              borderRadius: 10,
              padding: '10px 14px',
              margin: '0 auto 16px',
              maxWidth: 460,
              fontSize: 13,
              color: '#065f57',
            }}
          >
            📧 {isVi ? `Email xác nhận đơn đã được gửi tới ${email}` : `Confirmation sent to ${email}`}
          </div>
        )}
        {email && emailSent === false && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: 10,
              padding: '10px 14px',
              margin: '0 auto 16px',
              maxWidth: 460,
              fontSize: 12.5,
              color: '#92400e',
            }}
          >
            ℹ️{' '}
            {isVi
              ? `Đơn hàng ${orderCode} đã được lưu thành công trên hệ thống (máy chủ chưa gửi được email tới ${email}, bạn hãy lưu mã đơn để theo dõi trực tiếp).`
              : `Order ${orderCode} saved. Email delivery to ${email} is temporarily unavailable; please track directly with your order code.`}
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link
            to={orderCode ? `/track-order?code=${encodeURIComponent(orderCode)}` : '/track-order'}
            className="btn btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '10px 18px',
              borderRadius: 10,
              background: '#0d9488',
              color: '#ffffff',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            {isVi ? 'Xem đơn hàng hiện tại' : 'Track current order'}
          </Link>
          {onBookAnother && (
            <button
              type="button"
              onClick={onBookAnother}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                border: '1.5px solid #0d9488',
                background: '#ffffff',
                color: '#0d9488',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {isVi ? 'Đặt thêm lịch' : 'Book another'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: '20px 18px',
        borderRadius: 18,
        background: 'linear-gradient(180deg, #f8fffe 0%, #f0fdfa 100%)',
        border: '1.5px solid #80d8d8',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <span
          style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: 999,
            background: '#ccfbf1',
            color: '#0f766e',
            fontSize: 12,
            fontWeight: 800,
            marginBottom: 8,
          }}
        >
          {isVi ? `Đơn ${orderCode} · Thanh toán VietQR` : `Order ${orderCode} · VietQR Payment`}
        </span>
        <h3 style={{ margin: '0 0 6px', fontSize: 19, color: '#0f2929' }}>
          {isVi ? 'Quét mã QR để chuyển khoản đơn hàng' : 'Scan VietQR to Transfer'}
        </h3>
        <p style={{ margin: 0, fontSize: 13.5, color: '#475569' }}>
          {isVi
            ? 'Sau khi chuyển khoản xong, bấm nút "Đã chuyển" bên dưới để hoàn tất đơn hàng.'
            : 'After completing the transfer, click "Transferred" below to confirm your order.'}
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 18,
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <div
          style={{
            background: '#ffffff',
            borderRadius: 16,
            padding: 10,
            border: '1px solid #d5ebeb',
            textAlign: 'center',
            boxShadow: '0 8px 22px rgba(15, 41, 41, 0.06)',
          }}
        >
          <img
            src={QR_IMAGE_SRC}
            alt={`VietQR ${BANK_ACCOUNT_NAME} ${BANK_ACCOUNT_NUMBER}`}
            style={{
              width: '100%',
              maxWidth: 250,
              borderRadius: 12,
              display: 'block',
              margin: '0 auto',
            }}
          />
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ background: '#ffffff', border: '1px solid #d5ebeb', borderRadius: 12, padding: '10px 12px' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
              {isVi ? 'Chủ tài khoản' : 'Account Name'}
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f2929', marginTop: 2 }}>
              {BANK_ACCOUNT_NAME}
            </div>
          </div>

          <div
            style={{
              background: '#ffffff',
              border: '1px solid #d5ebeb',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div>
              <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                {isVi ? 'Số tài khoản' : 'Account Number'}
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: '#0f766e', marginTop: 2 }}>
                {BANK_ACCOUNT_NUMBER}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('account', BANK_ACCOUNT_NUMBER)}
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid #99e2e2',
                background: '#f0fdfa',
                color: '#0f766e',
                fontWeight: 700,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {copiedKey === 'account' ? '✓ Đã chép' : 'Sao chép'}
            </button>
          </div>

          <div
            style={{
              background: '#ffffff',
              border: '1px solid #d5ebeb',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div>
              <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                {isVi ? 'Số tiền cần chuyển' : 'Amount'}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#d97706', marginTop: 2 }}>
                {numericAmount > 0
                  ? `${numericAmount.toLocaleString('vi-VN')}₫`
                  : (isVi ? 'Theo khoảng cách / báo giá' : 'As quoted')}
              </div>
            </div>
            {numericAmount > 0 && (
              <button
                type="button"
                onClick={() => handleCopy('amount', numericAmount)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid #fde68a',
                  background: '#fffbeb',
                  color: '#b45309',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {copiedKey === 'amount' ? '✓ Đã chép' : 'Sao chép'}
              </button>
            )}
          </div>

          <div
            style={{
              background: '#ffffff',
              border: '1.5px solid #0ab8b8',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div>
              <div style={{ fontSize: 11.5, color: '#0f766e', fontWeight: 700, textTransform: 'uppercase' }}>
                {isVi ? 'Nội dung chuyển khoản' : 'Transfer Memo'}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f2929', marginTop: 2, letterSpacing: '0.6px' }}>
                {transferNote}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('content', transferNote)}
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid #0ab8b8',
                background: '#0d9488',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {copiedKey === 'content' ? '✓ Đã chép' : 'Sao chép'}
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 10,
            background: '#fee2e2',
            border: '1px solid #fecaca',
            fontSize: 12.5,
            color: '#991b1b',
            marginBottom: 12,
            textAlign: 'center',
          }}
        >
          ⚠️ {feedback}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleCustomerConfirm}
          disabled={submittingConfirm}
          style={{
            padding: '11px 22px',
            borderRadius: 10,
            border: 'none',
            background: '#0d9488',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 14,
            cursor: submittingConfirm ? 'wait' : 'pointer',
          }}
        >
          {submittingConfirm
            ? (isVi ? '⏳ Đang xác nhận...' : '⏳ Confirming...')
            : (isVi ? '✅ Đã chuyển' : '✅ Transferred')}
        </button>

        {onBookAnother && (
          <button
            type="button"
            onClick={onBookAnother}
            style={{
              padding: '11px 16px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#475569',
              fontWeight: 600,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            {isVi ? 'Đặt thêm lịch' : 'Book another'}
          </button>
        )}
      </div>
    </div>
  );
};

export default PaymentQRPanel;
