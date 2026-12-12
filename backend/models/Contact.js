import { createFirestoreModel } from '../config/firestoreModel.js';

const Contact = createFirestoreModel('contacts', {
  defaults: () => ({
    phone: '',
    subject: '',
    storeId: '',
    storeName: '',
    userId: null,
    sessionId: '',
    status: 'PENDING',
    replies: [],
    lastReplyAt: null,
  }),
});

export default Contact;
