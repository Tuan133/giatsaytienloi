import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getBookingPaymentStatusAPI } from '../services/api';
import { IconCheck, IconSpinner, IconAlert } from './AppIcons';

const BANK_CODE_SEPAY = 'MBBank';
const BANK_CODE_VIETQR = 'MB';
const BANK_ACCOUNT_NAME = 'LE VAN TUAN';
const BANK_ACCOUNT_NUMBER = '0843511797';

const PaymentQRPanel = ({
  orderCode,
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
  });
  const [underpaidNotice, setUnderpaidNotice] = useState('');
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
      });

      if (nextStatus === 'UNDERPAID') {
        setUnderpaidNotice(
          isVi
            ? `Đã nhận ${paid.toLocaleString('vi-VN')}₫ / ${total.toLocaleString('vi-VN')}₫. Quét lại mã QR để chuyển thêm ${remaining.toLocaleString('vi-VN')}₫.`
            : `Received ${paid.toLocaleString('vi-VN')}₫ / ${total.toLocaleString('vi-VN')}₫. Scan again to pay the remaining ${remaining.toLocaleString('vi-VN')}₫.`
        );
      } else {
        setUnderpaidNotice('');
      }
    },
    [isVi, numericAmount]
  );

  const syncPaymentStatus = useCallback(async () => {
    if (!orderCode) return;
    try {
      const res = await getBookingPaymentStatusAPI(orderCode);
      if (res?.data) {
        applyPaymentPayload(res.data);
      }
    } catch {
      /* bỏ qua lỗi mạng tạm thời khi polling */
    }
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

  if (paymentStatus === 'PAID') {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '28px 18px',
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
          {isVi ? 'Thanh toán thành công!' : 'Payment Confirmed!'}
        </h3>
        {orderCode && (
          <p style={{ margin: '0 0 10px', fontSize: 15, color: '#0f2929' }}>
            {isVi ? 'Mã đơn hàng:' : 'Order code:'}{' '}
            <strong style={{ color: '#0d9488', letterSpacing: '0.5px' }}>{orderCode}</strong>
          </p>
        )}
        <p style={{ margin: '0 auto 14px', maxWidth: 420, fontSize: 14, color: '#047857', lineHeight: 1.55 }}>
          {isVi
            ? `Đã xác nhận ${(paidMeta.amountPaid || numericAmount).toLocaleString('vi-VN')}₫${storeName ? ` tại ${storeName}` : ''}. Shipper sẽ liên hệ lấy đồ theo lịch!`
            : `Confirmed ${(paidMeta.amountPaid || numericAmount).toLocaleString('vi-VN')}₫. Shipper will process your pickup shortly!`}
        </p>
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
        padding: '24px 18px',
        borderRadius: 18,
        background: 'linear-gradient(180deg, #f8fffe 0%, #f0fdfa 100%)',
        border: '1.5px solid #80d8d8',
        textAlign: 'center',
      }}
    >
      {orderCode && (
        <span
          style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: 999,
            background: '#ccfbf1',
            color: '#0f766e',
            fontSize: 12,
            fontWeight: 800,
            marginBottom: 10,
          }}
        >
          {isVi ? `Đơn ${orderCode}` : `Order ${orderCode}`}
        </span>
      )}

      <h3 style={{ margin: '0 0 16px', fontSize: 19, color: '#0f2929' }}>
        {isVi ? 'Quét mã QR để thanh toán' : 'Scan QR to Pay'}
      </h3>

      <div
        style={{
          display: 'inline-block',
          background: '#ffffff',
          borderRadius: 16,
          padding: 14,
          border: '1px solid #d5ebeb',
          boxShadow: '0 8px 22px rgba(15, 41, 41, 0.06)',
          marginBottom: 14,
        }}
      >
        <img
          src={useFallbackQr ? fallbackQrUrl : primaryQrUrl}
          onError={() => {
            if (!useFallbackQr) setUseFallbackQr(true);
          }}
          alt={`QR thanh toán ${orderCode || ''}`}
          style={{
            width: 240,
            maxWidth: '100%',
            borderRadius: 10,
            display: 'block',
            margin: '0 auto',
          }}
        />
        {qrAmount > 0 && (
          <div style={{ marginTop: 10, fontSize: 17, fontWeight: 800, color: '#0d9488' }}>
            {qrAmount.toLocaleString('vi-VN')}₫
          </div>
        )}
      </div>

      {underpaidNotice && (
        <div
          style={{
            maxWidth: 380,
            margin: '0 auto 12px',
            padding: '9px 12px',
            borderRadius: 10,
            background: '#fef3c7',
            border: '1px solid #fcd34d',
            fontSize: 12.5,
            color: '#92400e',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <IconAlert size={15} />
          <span>{underpaidNotice}</span>
        </div>
      )}

      <div style={{ marginBottom: onBookAnother ? 14 : 0 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: 999,
            background: '#eef9f9',
            border: '1px solid #bfe3e3',
            color: '#046e6e',
            fontSize: 12.5,
            fontWeight: 700,
          }}
        >
          <IconSpinner size={13} />
          <span>
            {isVi
              ? 'Hệ thống sẽ tự động hoàn thành khi chuyển khoản xong...'
              : 'Waiting — completes automatically once transferred...'}
          </span>
        </div>
      </div>

      {onBookAnother && (
        <div>
          <button
            type="button"
            onClick={onBookAnother}
            style={{
              padding: '8px 16px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#475569',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {isVi ? 'Đặt thêm lịch' : 'Book another'}
          </button>
        </div>
      )}
    </div>
  );
};

export default PaymentQRPanel;
