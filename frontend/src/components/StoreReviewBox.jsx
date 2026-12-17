import { useState } from 'react';
import { submitStoreReviewAPI } from '../services/api';
import { IconAlert, IconStar } from './AppIcons';
import './StoreReviewBox.css';

const RATING_LABELS = {
  1: 'Chưa hài lòng',
  2: 'Tạm được',
  3: 'Ổn',
  4: 'Hài lòng',
  5: 'Rất hài lòng',
};

export default function StoreReviewBox({
  storeName,
  eligibleBookings = [],
  fixedBookingId = '',
  onSubmitted,
  isVi = true,
}) {
  const [selectedBookingId, setSelectedBookingId] = useState(
    () => fixedBookingId || eligibleBookings[0]?._id || ''
  );
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const activeBookingId = fixedBookingId || selectedBookingId || eligibleBookings[0]?._id || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!activeBookingId) {
      setError(isVi ? 'Không tìm thấy đơn hàng đã hoàn thành hợp lệ.' : 'No completed order found.');
      return;
    }
    if (comment.trim().length < 3) {
      setError(isVi ? 'Vui lòng nhập nhận xét tối thiểu 3 ký tự.' : 'Please enter at least 3 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitStoreReviewAPI({
        bookingId: activeBookingId,
        rating,
        comment: comment.trim(),
      });
      setComment('');
      if (onSubmitted) onSubmitted(res?.data);
    } catch (err) {
      setError(err.message || (isVi ? 'Không thể gửi đánh giá.' : 'Could not submit review.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="srv-box" onSubmit={handleSubmit}>
      <div className="srv-head">
        <h4 className="srv-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <IconStar size={16} /> {isVi ? `Đánh giá ${storeName || 'cửa hàng'}` : `Rate ${storeName || 'store'}`}
        </h4>
        <span className="srv-badge">
          ✓ {isVi ? 'Đã nhận đồ giặt xong' : 'Completed order verified'}
        </span>
      </div>

      {!fixedBookingId && eligibleBookings.length > 1 && (
        <select
          className="srv-select"
          value={activeBookingId}
          onChange={(e) => setSelectedBookingId(e.target.value)}
        >
          {eligibleBookings.map((b) => (
            <option key={b._id} value={b._id}>
              {b.orderCode} • {b.serviceType}
            </option>
          ))}
        </select>
      )}

      <div className="srv-stars" role="radiogroup" aria-label="Chọn số sao">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={`srv-star-btn${n <= rating ? ' active' : ''}`}
            onClick={() => setRating(n)}
            aria-label={`${n} sao`}
          >
            ★
          </button>
        ))}
        <span style={{ fontSize: 13, fontWeight: 700, color: '#046e6e', marginLeft: 4 }}>
          {rating}/5 — {RATING_LABELS[rating]}
        </span>
      </div>

      <textarea
        className="srv-textarea"
        maxLength={600}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={
          isVi
            ? 'Chia sẻ cảm nhận sau khi nhận lại áo quần giặt xong (chất lượng giặt, mùi hương, đóng gói, thời gian giao...)'
            : 'Share how your freshly washed clothes turned out...'
        }
      />

      {error && (
        <p style={{ color: '#dc2626', fontSize: 12.5, fontWeight: 600, margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <IconAlert size={14} />
          <span>{error}</span>
        </p>
      )}

      <button type="submit" className="srv-submit" disabled={submitting}>
        {submitting
          ? isVi ? 'Đang gửi...' : 'Submitting...'
          : isVi ? 'Gửi đánh giá cửa hàng' : 'Submit review'}
      </button>
    </form>
  );
}
