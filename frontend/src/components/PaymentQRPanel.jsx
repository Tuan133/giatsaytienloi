import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getBookingPaymentStatusAPI, customerConfirmTransferAPI } from '../services/api';
import { IconCheck, IconCheckCircle, IconSpinner, IconAlert } from './AppIcons';

const BANK_NAME = 'MB Bank (TMCP Quân Đội)';
const BANK_CODE_SEPAY = 'MBBank';
const BANK_CODE_VIETQR = 'MB';
const BANK_ACCOUNT_NAME = 'LE VAN TUAN';
const BANK_ACCOUNT_NUMBER = '0843511797';

const PaymentQRPanel = ({
  orderCode,
  confirmToken = '',
  amount = 0,
  storeName = '',
  lang = 'vi',
  onBookAnother,
}) => {
  const isVi = lang !== 'en';
  const [paymentStatus, setPaymentStatus] = useState('UNPAID');
  const [paidMeta, setPaidMeta] = useState({
    amountPaid: 0,
    remainingAmount: Number(amount || 0),
    transactionId: '',
    gateway: '',
    confirmedAt: null,
    note: '',
  });
  const [checking, setChecking] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [feedback, setFeedback] = useState('');
  const [useFallbackQr, setUseFallbackQr] = useState(false);

  const transferNote = (orderCode || '').replace(/-/g, '');
  const numericAmount = Number(amount || 0);
  const amountPaid = Number(paidMeta.amountPaid || 0);
  const remainingAmount =
    numericAmount > 0 ? Math.max(0, numericAmount - amountPaid) : Number(paidMeta.remainingAmount || 0);
  const qrAmount =
    paymentStatus === 'UNDERPAID' && remainingAmount > 0 ? remainingAmount : numericAmount;

  const primaryQrUrl = `https://qr.sepay.vn/img?acc=${BANK_ACCOUNT_NUMBER}&bank=${BANK_CODE_SEPAY}${
    qrAmount > 0 ? `&amount=${Math.round(qrAmount)}` : ''
  }&des=${encodeURIComponent(transferNote)}`;
  const fallbackQrUrl = `https://img.vietqr.io/image/${BANK_CODE_VIETQR}-${BANK_ACCOUNT_NUMBER}-compact2.png?${
    qrAmount > 0 ? `amount=${Math.round(qrAmount)}&` : ''
  }addInfo=${encodeURIComponent(transferNote)}&accountName=${encodeURIComponent(BANK_ACCOUNT_NAME)}`;

  const applyPaymentPayload = useCallback(
    (data) => {
      if (!data) return;
      const nextStatus = data.paymentStatus || 'UNPAID';
      const paid = Number(data.paymentAmountPaid || 0);
      const total = Number(data.totalAmount || data.shippingFee || numericAmount || 0);
      const remaining = Math.max(0, total - paid);

      setPaymentStatus(nextStatus);
      setPaidMeta({
        amountPaid: paid,
        remainingAmount: remaining,
        transactionId: data.paymentTransactionId || '',
        gateway: data.paymentGateway || 'SEPAY',
        confirmedAt: data.paymentConfirmedAt || null,
        note: data.paymentNote || '',
      });

      if (nextStatus === 'PAID') {
        setFeedback('');
      } else if (nextStatus === 'UNDERPAID') {
        setFeedback(
          isVi
            ? `Đã nhận ${paid.toLocaleString('vi-VN')}₫ / ${total.toLocaleString('vi-VN')}₫. Vui lòng chuyển thêm ${remaining.toLocaleString('vi-VN')}₫ với nội dung ${transferNote}!`
            : `Received ${paid.toLocaleString('vi-VN')}₫ / ${total.toLocaleString('vi-VN')}₫. Please transfer the remaining ${remaining.toLocaleString('vi-VN')}₫ with memo ${transferNote}!`
        );
      }
    },
    [isVi, numericAmount, transferNote]
  );

  const syncPaymentStatus = useCallback(async () => {
    if (!orderCode) return null;
    try {
      const res = await getBookingPaymentStatusAPI(orderCode);
      if (res?.data) {
        applyPaymentPayload(res.data);
        return res.data;
      }
    } catch {
      /* bỏ qua lỗi mạng tạm thời khi polling */
    }
    return null;
  }, [orderCode, applyPaymentPayload]);

  useEffect(() => {
    setUseFallbackQr(false);
  }, [orderCode, qrAmount]);

  useEffect(() => {
    if (!orderCode || paymentStatus === 'PAID') return undefined;
    syncPaymentStatus();

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncPaymentStatus();
      }
    }, 3000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncPaymentStatus();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [orderCode, paymentStatus, syncPaymentStatus]);

  const handleCopy = (key, value) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(String(value)).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2000);
  };

  const handleCheckPayment = async () => {
    if (!orderCode || checking) return;
    setChecking(true);
    try {
      const live = await syncPaymentStatus();
      if (live?.paymentStatus === 'PAID') {
        setFeedback('');
        return;
      }
      if (live?.paymentStatus === 'UNDERPAID') {
        return;
      }
      if (confirmToken && live?.paymentStatus === 'UNPAID') {
        const res = await customerConfirmTransferAPI(orderCode, confirmToken);
        if (res?.data) applyPaymentPayload(res.data);
        if (res?.data?.paymentStatus === 'PAID') return;
      }
      setFeedback(
        isVi
          ? `Chưa nhận được biến động số dư từ SePay (MB Bank). Nếu bạn vừa chuyển xong, vui lòng đợi 3–5 giây và giữ nguyên nội dung ${transferNote}.`
          : `No bank transfer detected via SePay yet. If you just transferred, please wait 3–5 seconds and ensure memo ${transferNote}.`
      );
    } catch (err) {
      setFeedback(err?.message || (isVi ? 'Không thể kiểm tra lúc này, vui lòng thử lại.' : 'Unable to check right now.'));
    } finally {
      setChecking(false);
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
          }}
        >
          <IconCheck size={28} />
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
            ? `Hệ thống SePay đã xác nhận nhận đủ ${(paidMeta.amountPaid || numericAmount).toLocaleString('vi-VN')}₫${storeName ? ` cho đơn tại ${storeName}` : ''}. Shipper sẽ nhận đơn và liên hệ lấy đồ theo lịch!`
            : `SePay confirmed transfer of ${(paidMeta.amountPaid || numericAmount).toLocaleString('vi-VN')}₫. Shipper will process your pickup shortly!`}
        </p>
        {paidMeta.transactionId && (
          <div style={{ fontSize: 12.5, color: '#065f46', marginBottom: 16 }}>
            {isVi ? 'Mã giao dịch:' : 'Transaction:'} <strong>{paidMeta.transactionId}</strong>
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
        <p style={{ margin: '0 0 8px', fontSize: 13.5, color: '#475569' }}>
          {isVi
            ? 'Mở app ngân hàng quét mã để tự động điền đúng số tiền & nội dung. Hệ thống tự xác nhận ngay khi tiền về!'
            : 'Scan with any banking app to auto-fill exact amount & memo. Payment confirms automatically!'}
        </p>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 12px',
            borderRadius: 999,
            background: '#eef9f9',
            border: '1px solid #bfe3e3',
            color: '#046e6e',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <IconSpinner size={12} />
          <span>{isVi ? 'Đang tự động chờ SePay xác nhận tiền vào...' : 'Listening for live SePay transfer...'}</span>
        </div>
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
            padding: 12,
            border: '1px solid #d5ebeb',
            textAlign: 'center',
            boxShadow: '0 8px 22px rgba(15, 41, 41, 0.06)',
          }}
        >
          <img
            src={useFallbackQr ? fallbackQrUrl : primaryQrUrl}
            onError={() => {
              if (!useFallbackQr) setUseFallbackQr(true);
            }}
            alt={`VietQR ${BANK_NAME} ${BANK_ACCOUNT_NUMBER}`}
            style={{
              width: '100%',
              maxWidth: 250,
              borderRadius: 12,
              display: 'block',
              margin: '0 auto',
            }}
          />
          <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#046e6e' }}>
            {BANK_NAME}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ background: '#ffffff', border: '1px solid #d5ebeb', borderRadius: 12, padding: '10px 12px' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
              {isVi ? 'Ngân hàng & Chủ tài khoản' : 'Bank & Account Name'}
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f2929', marginTop: 2 }}>
              {BANK_ACCOUNT_NAME} · MB Bank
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
                {paymentStatus === 'UNDERPAID'
                  ? (isVi ? 'Số tiền cần chuyển thêm' : 'Remaining Amount')
                  : (isVi ? 'Số tiền cần chuyển' : 'Amount')}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#d97706', marginTop: 2 }}>
                {qrAmount > 0
                  ? `${qrAmount.toLocaleString('vi-VN')}₫`
                  : (isVi ? 'Theo khoảng cách / báo giá' : 'As quoted')}
              </div>
            </div>
            {qrAmount > 0 && (
              <button
                type="button"
                onClick={() => handleCopy('amount', Math.round(qrAmount))}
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
            padding: '9px 12px',
            borderRadius: 10,
            background: paymentStatus === 'UNDERPAID' ? '#fef3c7' : '#fff7ed',
            border: paymentStatus === 'UNDERPAID' ? '1px solid #fcd34d' : '1px solid #fed7aa',
            fontSize: 12.5,
            color: paymentStatus === 'UNDERPAID' ? '#92400e' : '#9a3412',
            marginBottom: 12,
            textAlign: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <IconAlert size={15} />
          <span>{feedback}</span>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleCheckPayment}
          disabled={checking}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 7,
            padding: '11px 22px',
            borderRadius: 10,
            border: 'none',
            background: '#0d9488',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 14,
            cursor: checking ? 'wait' : 'pointer',
          }}
        >
          {checking ? (
            <>
              <IconSpinner size={15} />
              <span>{isVi ? 'Đang kiểm tra...' : 'Checking...'}</span>
            </>
          ) : (
            <>
              <IconCheckCircle size={17} />
              <span>{isVi ? 'Kiểm tra thanh toán' : 'Verify payment'}</span>
            </>
          )}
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
