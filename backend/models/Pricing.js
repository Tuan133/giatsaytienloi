import { createFirestoreModel } from '../config/firestoreModel.js';

const Pricing = createFirestoreModel('pricings', {
  defaults: () => ({
    plans: [],
    additionalItems: [],
  }),
});

export default Pricing;
