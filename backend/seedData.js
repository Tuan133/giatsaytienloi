import dotenv from 'dotenv';
import connectDB from './config/db.js';
import Contact from './models/Contact.js';
import Booking from './models/Booking.js';
import Service from './models/Service.js';
import Pricing from './models/Pricing.js';
import User from './models/User.js';
import { migrateAndSeparateRoleCollectionsOnFirebase } from './services/storeSync.js';

dotenv.config();

const DETAILED_STORES_SEED = [
  {
    name: 'Quản lý giatsaytienloi Bến Nghé',
    email: 'store1@tlaundry.com',
    phone: '0901 234 567',
    storeId: 'store-1',
    storeName: 'giatsaytienloi Bến Nghé',
    storeNameEn: 'giatsaytienloi Ben Nghe',
    storeArea: 'Quận 1, TP. Hồ Chí Minh',
    storeAreaEn: 'District 1, Ho Chi Minh City',
    storeAddress: '42 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM',
    storeLat: 10.7738,
    storeLng: 106.7041,
    storeEmail: 'bennghe@tlaundry.com',
    storeHours: '07:00 - 22:00',
    storeDesc: 'Chi nhánh trung tâm Quận 1 với hệ thống máy giặt sấy công nghiệp thông minh, giao nhận siêu tốc 2h.',
    storeDescEn: 'District 1 flagship store with smart wash & dry machines and 2-hour express delivery.',
    storeImg: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Giặt sấy thông minh', 'Giặt hấp cao cấp', 'Giao nhận siêu tốc 2h'],
    servicesEn: ['Smart Wash & Dry', 'Premium Dry Clean', 'Express 2H Delivery'],
    enabledServiceTypes: ['clothes', 'dryclean', 'ironing', 'express'],
  },
  {
    name: 'Quản lý giatsaytienloi Thảo Điền',
    email: 'store2@tlaundry.com',
    phone: '0901 234 568',
    storeId: 'store-2',
    storeName: 'giatsaytienloi Thảo Điền',
    storeNameEn: 'giatsaytienloi Thao Dien',
    storeArea: 'TP. Thủ Đức, TP. Hồ Chí Minh',
    storeAreaEn: 'Thu Duc City, Ho Chi Minh City',
    storeAddress: '28 Thảo Điền, P. Thảo Điền, TP. Thủ Đức, TP.HCM',
    storeLat: 10.8034,
    storeLng: 106.7336,
    storeEmail: 'thaodien@tlaundry.com',
    storeHours: '06:30 - 22:30',
    storeDesc: 'Phục vụ khu vực Thảo Điền – An Phú với nước giặt hữu cơ thân thiện môi trường và giao nhận tận cửa.',
    storeDescEn: 'Serving Thao Dien & An Phu with eco-friendly organic detergents and doorstep delivery.',
    storeImg: 'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Giặt sấy tự phục vụ', 'Nước giặt hữu cơ Eco', 'Giao nhận tận nơi'],
    servicesEn: ['Self-Service Laundry', 'Eco Detergents', 'Free Pickup & Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'shoes'],
  },
  {
    name: 'Quản lý giatsaytienloi Phú Mỹ Hưng',
    email: 'store3@tlaundry.com',
    phone: '0901 234 569',
    storeId: 'store-3',
    storeName: 'giatsaytienloi Phú Mỹ Hưng',
    storeNameEn: 'giatsaytienloi Phu My Hung',
    storeArea: 'Quận 7, TP. Hồ Chí Minh',
    storeAreaEn: 'District 7, Ho Chi Minh City',
    storeAddress: '102 Nguyễn Đức Cảnh, P. Tân Phong, Quận 7, TP.HCM',
    storeLat: 10.7224,
    storeLng: 106.7098,
    storeEmail: 'phumyhung@tlaundry.com',
    storeHours: '07:00 - 22:00',
    storeDesc: 'Chuyên chăm sóc đồ hiệu, vest cao cấp và khử khuẩn bằng tia UV chuẩn quốc tế tại Quận 7.',
    storeDescEn: 'Specialist designer & suit care with UV sanitization in District 7.',
    storeImg: 'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Chăm sóc đồ hiệu & vest', 'Khử khuẩn bằng tia UV', 'Giao nhận miễn phí'],
    servicesEn: ['Designer & Suit Care', 'UV Sanitization', 'Free Delivery'],
    enabledServiceTypes: ['clothes', 'dryclean', 'shoes', 'ironing'],
  },
  {
    name: 'Quản lý giatsaytienloi Tân Bình',
    email: 'store4@tlaundry.com',
    phone: '0901 234 570',
    storeId: 'store-4',
    storeName: 'giatsaytienloi Tân Bình',
    storeNameEn: 'giatsaytienloi Tan Binh',
    storeArea: 'Tân Bình, TP. Hồ Chí Minh',
    storeAreaEn: 'Tan Binh Dist., Ho Chi Minh City',
    storeAddress: '76 Trường Sơn, P. 2, Q. Tân Bình, TP.HCM',
    storeLat: 10.8106,
    storeLng: 106.6664,
    storeEmail: 'tanbinh@tlaundry.com',
    storeHours: '06:00 - 23:00',
    storeDesc: 'Gần sân bay Tân Sơn Nhất, hỗ trợ giặt lấy nhanh 1h, chăn ga gối đệm và hợp đồng doanh nghiệp.',
    storeDescEn: 'Near Tan Son Nhat Airport, 1-hour express wash, bedding care & commercial laundry.',
    storeImg: 'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Giặt sấy lấy nhanh 1h', 'Giặt chăn ga gối đệm', 'Dịch vụ doanh nghiệp'],
    servicesEn: ['1-Hour Express', 'Duvet & Bedding Care', 'Commercial Services'],
    enabledServiceTypes: ['clothes', 'bedding', 'ironing', 'express'],
  },
  {
    name: 'Quản lý giatsaytienloi Võ Thị Sáu',
    email: 'store5@tlaundry.com',
    phone: '0901 234 571',
    storeId: 'store-5',
    storeName: 'giatsaytienloi Võ Thị Sáu',
    storeNameEn: 'giatsaytienloi Vo Thi Sau',
    storeArea: 'Quận 3, TP. Hồ Chí Minh',
    storeAreaEn: 'District 3, Ho Chi Minh City',
    storeAddress: '184 Võ Thị Sáu, P. Võ Thị Sáu, Quận 3, TP.HCM',
    storeLat: 10.7852,
    storeLng: 106.6881,
    storeEmail: 'quan3@tlaundry.com',
    storeHours: '07:00 - 22:00',
    storeDesc: 'Giặt sấy diệt khuẩn, hấp ủi hơi nước giữ phom chuẩn công sở, trả đồ đúng hẹn 24h tại Quận 3.',
    storeDescEn: 'Antibacterial wash, steam ironing and reliable 24-hour delivery in District 3.',
    storeImg: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Giặt sấy diệt khuẩn', 'Hấp ủi cao cấp', 'Giao nhận 24h'],
    servicesEn: ['Antibacterial Wash', 'Steam Ironing', '24H Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'dryclean', 'ironing'],
  },
  {
    name: 'Quản lý giatsaytienloi Landmark 81',
    email: 'store6@tlaundry.com',
    phone: '0901 234 572',
    storeId: 'store-6',
    storeName: 'giatsaytienloi Landmark 81',
    storeNameEn: 'giatsaytienloi Landmark 81',
    storeArea: 'Bình Thạnh, TP. Hồ Chí Minh',
    storeAreaEn: 'Binh Thanh Dist., Ho Chi Minh City',
    storeAddress: '208 Nguyễn Hữu Cảnh, P. 22, Q. Bình Thạnh, TP.HCM',
    storeLat: 10.7950,
    storeLng: 106.7218,
    storeEmail: 'landmark81@tlaundry.com',
    storeHours: '07:00 - 22:30',
    storeDesc: 'Chuyên phục vụ cư dân Vinhomes & Bình Thạnh với dịch vụ chăm sóc lụa len và giao nhận tận cửa căn hộ.',
    storeDescEn: 'Serving Vinhomes & Binh Thanh apartments with silk/wool care and doorstep delivery.',
    storeImg: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Giặt sấy căn hộ cao cấp', 'Chăm sóc đồ len lụa', 'Giao nhận tận cửa'],
    servicesEn: ['Luxury Apartment Care', 'Silk & Wool Care', 'Doorstep Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'shoes', 'dryclean', 'express'],
  },
  {
    name: 'Quản lý giatsaytienloi Phú Nhuận',
    email: 'store7@tlaundry.com',
    phone: '0901 234 573',
    storeId: 'store-7',
    storeName: 'giatsaytienloi Phú Nhuận',
    storeNameEn: 'giatsaytienloi Phu Nhuan',
    storeArea: 'Phú Nhuận, TP. Hồ Chí Minh',
    storeAreaEn: 'Phu Nhuan Dist., Ho Chi Minh City',
    storeAddress: '148 Phan Xích Long, P. 2, Q. Phú Nhuận, TP.HCM',
    storeLat: 10.7995,
    storeLng: 106.6887,
    storeEmail: 'phunhuan@tlaundry.com',
    storeHours: '06:30 - 22:30',
    storeDesc: 'Phục vụ khu vực Phan Xích Long – Phú Nhuận với công nghệ giặt sấy tách màu và vệ sinh giày sneaker.',
    storeDescEn: 'Serving Phan Xich Long & Phu Nhuan with color-safe wash & dry and sneaker care.',
    storeImg: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1521656693074-0ef32e80a5d5?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Giặt sấy thơm lâu', 'Vệ sinh giày sneaker', 'Giao nhận tận nơi'],
    servicesEn: ['Long-Lasting Scent', 'Sneaker Care', 'Doorstep Pickup & Delivery'],
    enabledServiceTypes: ['clothes', 'shoes', 'bedding', 'ironing'],
  },
  {
    name: 'Quản lý giatsaytienloi Gò Vấp',
    email: 'store8@tlaundry.com',
    phone: '0901 234 574',
    storeId: 'store-8',
    storeName: 'giatsaytienloi Gò Vấp',
    storeNameEn: 'giatsaytienloi Go Vap',
    storeArea: 'Gò Vấp, TP. Hồ Chí Minh',
    storeAreaEn: 'Go Vap Dist., Ho Chi Minh City',
    storeAddress: '215 Phan Văn Trị, P. 11, Q. Gò Vấp, TP.HCM',
    storeLat: 10.8245,
    storeLng: 106.6932,
    storeEmail: 'govap@tlaundry.com',
    storeHours: '07:00 - 22:30',
    storeDesc: 'Chi nhánh Gò Vấp chuyên giặt chăn ga gối đệm, giặt sấy gia đình và giao nhận siêu tốc.',
    storeDescEn: 'Go Vap branch specializing in bedding & duvet wash, family wash & express delivery.',
    storeImg: 'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
    storeGallery: [
      'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=800&auto=format&fit=crop&q=80',
    ],
    servicesVi: ['Giặt chăn ga gối', 'Giặt sấy gia đình', 'Giao nhận siêu tốc'],
    servicesEn: ['Bedding & Duvet Wash', 'Family Wash & Fold', 'Express Delivery'],
    enabledServiceTypes: ['clothes', 'bedding', 'dryclean', 'express'],
  },
];

/**
 * Seed tài khoản demo & đồng bộ chi tiết 6 cửa hàng lên Firebase Firestore
 */
export const seedDemoUsers = async () => {
  // Đảm bảo dữ liệu cũ trong `users` được tách về đúng 4 collection: customers, shippers, stores, admins
  await migrateAndSeparateRoleCollectionsOnFirebase();

  const adminEmail = 'admin@tlaundry.com';
  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD || '';
  const seedStorePassword = process.env.SEED_STORE_PASSWORD || '';

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin && seedAdminPassword) {
    await User.create({
      name: 'Admin giatsaytienloi',
      email: adminEmail,
      password: seedAdminPassword,
      phone: '0901111111',
      role: 'ADMIN',
      approvalStatus: 'APPROVED',
      isActive: true,
    });
    console.log('🌱 Seeded ADMIN account:', adminEmail);
  }

  // Chỉ giữ & đồng bộ 8 cửa hàng thật (không tự động tạo tài khoản/đơn hàng/liên hệ ảo)
  for (const s of DETAILED_STORES_SEED) {
    const existingStore = await User.findOne({ email: s.email });
    if (!existingStore) {
      if (!seedStorePassword) continue;
      await User.create({
        ...s,
        password: seedStorePassword,
        role: 'STORE',
        enabledServiceTypes: s.enabledServiceTypes || ['clothes', 'shoes', 'bedding', 'dryclean', 'ironing', 'express'],
        fixedTimeSlot: '09:00 nhận - 17:00 trả',
        expressFee: 30000,
        isOpen: true,
        approvalStatus: 'APPROVED',
        isActive: true,
      });
      console.log(`🌱 Seeded STORE account: ${s.email} (${s.storeName})`);
    } else {
      // Bổ sung các trường chi tiết nếu document trên Firebase chưa có
      let changed = false;
      const fillKeys = [
        'storeNameEn', 'storeArea', 'storeAreaEn', 'storeEmail',
        'storeHours', 'storeDesc', 'storeDescEn', 'storeImg',
      ];
      for (const k of fillKeys) {
        if (!existingStore[k] && s[k]) {
          existingStore[k] = s[k];
          changed = true;
        }
      }
      if (!Array.isArray(existingStore.storeGallery) || existingStore.storeGallery.length === 0) {
        existingStore.storeGallery = s.storeGallery;
        changed = true;
      }
      if (!Array.isArray(existingStore.servicesVi) || existingStore.servicesVi.length === 0) {
        existingStore.servicesVi = s.servicesVi;
        changed = true;
      }
      if (!Array.isArray(existingStore.servicesEn) || existingStore.servicesEn.length === 0) {
        existingStore.servicesEn = s.servicesEn;
        changed = true;
      }
      const defaultAll6 = ['clothes', 'shoes', 'bedding', 'dryclean', 'ironing', 'express'];
      const isGenericSeeded6 =
        Array.isArray(existingStore.enabledServiceTypes) &&
        existingStore.enabledServiceTypes.length === 6 &&
        defaultAll6.every((k, i) => existingStore.enabledServiceTypes[i] === k);

      if (
        !Array.isArray(existingStore.enabledServiceTypes) ||
        existingStore.enabledServiceTypes.length === 0 ||
        (isGenericSeeded6 && Array.isArray(s.enabledServiceTypes))
      ) {
        existingStore.enabledServiceTypes = s.enabledServiceTypes || defaultAll6;
        changed = true;
      }
      if (!existingStore.fixedTimeSlot) {
        existingStore.fixedTimeSlot = '09:00 nhận - 17:00 trả';
        changed = true;
      }
      if (existingStore.expressFee === undefined || existingStore.expressFee === null) {
        existingStore.expressFee = 30000;
        changed = true;
      }
      if (typeof existingStore.storeLat !== 'number' && typeof s.storeLat === 'number') {
        existingStore.storeLat = s.storeLat;
        changed = true;
      }
      if (typeof existingStore.storeLng !== 'number' && typeof s.storeLng === 'number') {
        existingStore.storeLng = s.storeLng;
        changed = true;
      }
      if (changed) {
        await existingStore.save();
        console.log(`🔄 Synced detailed profile for ${s.email} on Firebase`);
      }
    }
  }
};



export const seedServicesAndPricing = async () => {
  const serviceCount = await Service.countDocuments();
  if (serviceCount === 0) {
    console.log('🌱 Seeding initial Services into MongoDB...');
    await Service.insertMany([
      {
        serviceId: 'domestic',
        nameVi: 'Giặt Ủi Gia Đình',
        nameEn: 'Domestic Laundry',
        descVi: 'Dịch vụ giặt ủi gia đình hoàn hảo cho nhu cầu quần áo hàng ngày. Chúng tôi nhận hàng, giặt, sấy và gấp quần áo gọn gàng với nước giặt thân thiện môi trường. Trả hàng sạch thơm trong 24 giờ.',
        descEn: 'Our domestic laundry service is perfect for everyday household washing. We pick up, wash, dry and fold your clothes with care, using eco-friendly detergents. Delivered fresh within 24 hours.',
        img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80',
        featuresVi: ['Giặt, sấy & gấp gọn', 'Sản phẩm thân thiện môi trường', 'Trả hàng trong 24 giờ', 'Giao & nhận hàng miễn phí'],
        featuresEn: ['Wash, dry & fold', 'Eco-friendly products', '24-hour turnaround', 'Free pick-up & delivery'],
        iconType: 'domestic',
        order: 1
      },
      {
        serviceId: 'commercial',
        nameVi: 'Giặt Ủi Thương Mại',
        nameEn: 'Commercial Laundry',
        descVi: 'Dịch vụ giặt ủi chuyên nghiệp cho doanh nghiệp, nhà hàng, khách sạn và văn phòng. Xử lý số lượng lớn với chất lượng đồng nhất và đáng tin cậy. Có lịch nhận hàng định kỳ.',
        descEn: 'Professional laundry services for businesses, restaurants, hotels and offices. We handle large volumes with consistent quality and reliability. Regular scheduling available.',
        img: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=400&q=80',
        featuresVi: ['Khả năng xử lý số lượng lớn', 'Hẹn lịch định kỳ linh hoạt', 'Quy trình giặt chuẩn thương mại', 'Thời gian nhận hàng linh hoạt'],
        featuresEn: ['High-volume capacity', 'Regular scheduling', 'Commercial-grade cleaning', 'Flexible pick-up times'],
        iconType: 'commercial',
        order: 2
      },
      {
        serviceId: 'ironing',
        nameVi: 'Dịch Vụ Là/Ủi Quần Áo',
        nameEn: 'Ironing Services',
        descVi: 'Dịch vụ là/ủi hơi nước chuyên nghiệp giúp quần áo của bạn luôn phẳng phiu, chỉn chu. Phù hợp cho áo sơ mi công sở, quần tây, đầm dạ hội và trang phục cao cấp.',
        descEn: 'Professional ironing service to keep your clothes looking immaculate. Perfect for business shirts, blouses, trousers and more. Returned neatly pressed and ready to wear.',
        img: 'https://images.unsplash.com/photo-1616587226960-4a03badbe8bf?w=400&q=80',
        featuresVi: ['Ủi hơi nước chuyên nghiệp', 'Áo sơ mi & áo kiểu', 'Bộ vest & quần tây', 'Đầm & trang phục dạ hội'],
        featuresEn: ['Professional steam ironing', 'Shirts & blouses', 'Suits & trousers', 'Dresses & formalwear'],
        iconType: 'ironing',
        order: 3
      },
      {
        serviceId: 'drycleaning',
        nameVi: 'Giặt Khô / Giặt Hấp',
        nameEn: 'Dry Cleaning',
        descVi: 'Giặt khô chuyên sâu cho trang phục cao cấp đòi hỏi sự chăm sóc đặc biệt như veston, áo cưới, đồ lụa, dạ. Bảo vệ sợi vải tối đa.',
        descEn: 'Expert dry cleaning for delicate garments that require specialist care. Suits, formal wear, wedding dresses and more. Treated with the utmost care and attention.',
        img: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=400&q=80',
        featuresVi: ['Chăm sóc trang phục cao cấp', 'Bộ vest & trang phục trang trọng', 'Giặt hấp váy cưới', 'Chất liệu vải nhạy cảm'],
        featuresEn: ['Specialist garment care', 'Suits & formal wear', 'Wedding dress cleaning', 'Delicate fabrics'],
        iconType: 'drycleaning',
        order: 4
      }
    ]);
    console.log('✅ Services seeded successfully!');
  }

  const pricingCount = await Pricing.countDocuments();
  if (pricingCount === 0) {
    console.log('🌱 Seeding initial Pricing into MongoDB...');
    await Pricing.create({
      plans: [
        {
          planId: 'plan-domestic',
          nameVi: 'Giặt Ủi Gia Đình',
          nameEn: 'Domestic Laundry',
          noteVi: 'Giá tính theo trọng lượng — gọi cho chúng tôi để có báo giá chính xác theo số lượng đồ của bạn.',
          noteEn: 'Prices based on weight — call us for an exact quote based on your load size.',
          featured: false,
          featuresVi: [
            'Dịch vụ giặt, sấy & gấp gọn',
            'Giao & nhận hàng miễn phí',
            'Nước giặt thân thiện môi trường',
            'Trả hàng trong 24 giờ',
            'Phân loại & xếp gọn gàng',
            'Có dịch vụ đặt lịch định kỳ'
          ],
          featuresEn: [
            'Wash, dry & fold service',
            'Free pick-up & delivery',
            'Eco-friendly detergents',
            '24-hour turnaround',
            'Sorted & returned neatly',
            'Regular scheduling available'
          ],
          iconType: 'domestic',
          order: 1
        },
        {
          planId: 'plan-ironing-dryclean',
          nameVi: 'Là/Ủi & Giặt Khô Hấp',
          nameEn: 'Ironing & Dry Cleaning',
          noteVi: 'Tính giá theo từng món. Có ưu đãi giảm giá khi giặt từ 10 món trở lên. Liên hệ để nhận báo giá.',
          noteEn: 'Per-item pricing available. Bundle discounts for 10+ items. Contact us for a custom quote.',
          featured: true,
          featuresVi: [
            'Là/ủi hơi nước chuyên nghiệp',
            'Áo sơ mi chỉ từ $4/cái',
            'Bộ vest/suit từ $25/bộ',
            'Giao & nhận hàng miễn phí',
            'Có dịch vụ lấy nhanh trong ngày',
            'Bảo hành chất lượng từ giatsaytienloi'
          ],
          featuresEn: [
            'Professional steam ironing',
            'Business shirts from $4 each',
            'Suits from $25 per set',
            'Free pick-up & delivery',
            'Same-day service available',
            'giatsaytienloi Work Guarantee'
          ],
          iconType: 'drycleaning',
          order: 2
        },
        {
          planId: 'plan-commercial',
          nameVi: 'Dịch Vụ Thương Mại',
          nameEn: 'Commercial Services',
          noteVi: 'Mức giá thiết kế riêng cho doanh nghiệp. Giảm giá theo số lượng cho hợp đồng dài hạn.',
          noteEn: 'Tailored pricing for businesses. Volume discounts for regular bookings.',
          featured: false,
          featuresVi: [
            'Báo giá riêng theo khối lượng',
            'Lịch giao nhận định kỳ linh hoạt',
            'Khả năng xử lý số lượng cực lớn',
            'Quản lý tài khoản hỗ trợ riêng',
            'Ưu tiên xử lý nhanh nhất',
            'Có xuất hóa đơn doanh nghiệp'
          ],
          featuresEn: [
            'Custom commercial pricing',
            'Regular scheduling',
            'High-volume capacity',
            'Dedicated account manager',
            'Priority turnaround',
            'Invoicing available'
          ],
          iconType: 'commercial',
          order: 3
        }
      ],
      additionalItems: [
        { itemId: 'item-1', nameVi: 'Chăn Doona (Đơn)', nameEn: 'Doona (Single)', priceVi: 'Từ $25', priceEn: 'From $25', order: 1 },
        { itemId: 'item-2', nameVi: 'Chăn Doona (Đôi/Queen)', nameEn: 'Doona (Double/Queen)', priceVi: 'Từ $35', priceEn: 'From $35', order: 2 },
        { itemId: 'item-3', nameVi: 'Chăn Doona (King)', nameEn: 'Doona (King)', priceVi: 'Từ $45', priceEn: 'From $45', order: 3 },
        { itemId: 'item-4', nameVi: 'Gối (mỗi chiếc)', nameEn: 'Pillows (each)', priceVi: 'Từ $12', priceEn: 'From $12', order: 4 },
        { itemId: 'item-5', nameVi: 'Mền / Chăn bông', nameEn: 'Blanket', priceVi: 'Từ $20', priceEn: 'From $20', order: 5 },
        { itemId: 'item-6', nameVi: 'Túi ngủ', nameEn: 'Sleeping Bag', priceVi: 'Từ $30', priceEn: 'From $30', order: 6 },
        { itemId: 'item-7', nameVi: 'Thảm nhỏ', nameEn: 'Rug (Small)', priceVi: 'Từ $35', priceEn: 'From $35', order: 7 },
        { itemId: 'item-8', nameVi: 'Thảm lớn', nameEn: 'Rug (Large)', priceVi: 'Từ $55', priceEn: 'From $55', order: 8 },
        { itemId: 'item-9', nameVi: 'Rèm cửa (mỗi tấm)', nameEn: 'Curtains (per panel)', priceVi: 'Từ $18', priceEn: 'From $18', order: 9 },
        { itemId: 'item-10', nameVi: 'Đầm dạ hội', nameEn: 'Formal Dress', priceVi: 'Từ $35', priceEn: 'From $35', order: 10 },
        { itemId: 'item-11', nameVi: 'Bộ Vest (2 món)', nameEn: 'Suit (2-piece)', priceVi: 'Từ $25', priceEn: 'From $25', order: 11 },
        { itemId: 'item-12', nameVi: 'Váy cưới', nameEn: 'Wedding Dress', priceVi: 'Báo giá riêng', priceEn: 'POA', order: 12 }
      ]
    });
    console.log('✅ Pricing seeded successfully!');
  }
};

const runSeed = async () => {
  try {
    await connectDB();

    console.log('🧹 Clearing existing test data...');
    await Contact.deleteMany();
    await Booking.deleteMany();

    console.log('🌱 Inserting sample test data into MongoDB Atlas...');

    const sampleBooking = await Booking.create({
      orderCode: 'TL-BOK889922',
      customerName: 'Nguyễn Văn Thịnh',
      firstName: 'Nguyễn Văn',
      lastName: 'Thịnh',
      phone: '0988776655',
      email: 'thinh@example.com',
      address: '123 Đường Nguyễn Trãi, Quận 1',
      suburb: 'Quận 1',
      state: 'VIC',
      pickupDate: '2026-08-04',
      pickupTime: 'Sáng (8am-12pm)',
      serviceType: 'Giặt Ủi Gia Đình',
      totalAmount: 180000,
      status: 'PENDING',
      notes: 'Lấy đồ buổi sáng giùm tôi'
    });

    const sampleContact = await Contact.create({
      name: 'Trần Thị Tuấn',
      email: 'tuan@example.com',
      phone: '0912345678',
      subject: 'Hỏi về dịch vụ giặt rèm cửa',
      message: 'Shop có nhận giặt rèm cửa tận nhà không ạ? Giá tính theo kg hay m2?'
    });

    await seedServicesAndPricing();

    console.log('✅ Sample Booking created:', sampleBooking.orderCode);
    console.log('✅ Sample Contact created:', sampleContact._id);
    console.log('🎉 Data successfully inserted into database: tlaundry!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding test data:', error.message);
    process.exit(1);
  }
};

if (process.argv[1]?.includes('seedData.js')) {
  runSeed();
}
