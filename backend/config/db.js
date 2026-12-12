import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..');

let firestoreInstance = null;

const loadServiceAccount = () => {
  // 1. JSON string trong biến môi trường (ưu tiên cho deploy Render / Cloud)
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }

  // 2. File serviceAccountKey.json (theo đường dẫn cấu hình hoặc mặc định ở clear/backend/serviceAccountKey.json)
  const candidatePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
    ? path.resolve(backendRoot, process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
    : path.join(backendRoot, 'serviceAccountKey.json');

  if (fs.existsSync(candidatePath)) {
    return JSON.parse(fs.readFileSync(candidatePath, 'utf8'));
  }

  // 3. Các biến rời FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY trong .env
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return {
      project_id: process.env.FIREBASE_PROJECT_ID,
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }

  return null;
};

export const getDB = () => {
  if (!firestoreInstance) {
    throw new Error('Firebase Firestore chưa được khởi tạo! Hãy gọi connectDB() trước.');
  }
  return firestoreInstance;
};

const connectDB = async () => {
  try {
    const serviceAccount = loadServiceAccount();

    if (!serviceAccount) {
      console.error('\n❌ [FIREBASE ERROR] Chưa tìm thấy thông tin kết nối Firebase!');
      console.error('   Vui lòng chọn 1 trong 2 cách sau:');
      console.error('   Cách 1: Tải file JSON từ Firebase Console → Project Settings → Service Accounts → Generate new private key');
      console.error('           rồi lưu thành: clear/backend/serviceAccountKey.json');
      console.error('   Cách 2: Điền FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY vào clear/backend/.env\n');
      process.exit(1);
    }

    if (!getApps().length) {
      initializeApp({
        credential: cert(serviceAccount),
      });
    }

    firestoreInstance = getFirestore();
    firestoreInstance.settings({ ignoreUndefinedProperties: true });

    // Kiểm tra kết nối thực tế tới Firestore
    await firestoreInstance.listCollections();
    console.log(`🔥 Firebase Cloud Firestore Connected: [${serviceAccount.project_id}]`);
  } catch (error) {
    console.error(`❌ Firebase Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
