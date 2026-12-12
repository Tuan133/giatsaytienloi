import { createFirestoreModel } from '../config/firestoreModel.js';

/**
 * Collection `reviews` trên Firebase Cloud Firestore.
 * Chỉ cho phép khách hàng tạo sau khi đơn hàng của cửa hàng đó đã ở trạng thái COMPLETED.
 */
const Review = createFirestoreModel('reviews', {
  defaults: () => ({
    bookingId: '',
    orderCode: '',
    storeId: '',
    storeName: '',
    customerId: '',
    customerEmail: '',
    customerName: '',
    customerAvatar: '',
    serviceType: '',
    rating: 5,
    comment: '',
  }),
});

export default Review;
