import { createFirestoreModel } from '../config/firestoreModel.js';

const Service = createFirestoreModel('services', {
  defaults: () => ({
    iconType: 'laundry',
    order: 0,
    isActive: true,
  }),
});

export default Service;
