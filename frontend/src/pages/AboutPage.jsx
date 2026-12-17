import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const AboutPage = () => {
  const navigate = useNavigate();
  const { lang, t } = useLanguage();

  const valuesVi = [
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          <path d="m9 12 2 2 4-4"/>
        </svg>
      ),
      title: 'Tin Tưởng',
      desc: 'Hệ thống cửa hàng và shipper đối tác được Admin xét duyệt rõ ràng, theo dõi lộ trình trực tiếp và chụp ảnh bàn giao từng chặng.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.937A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .962 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.582a.5.5 0 0 1 0 .962L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.962 0z"/>
          <path d="M20 3v4M22 5h-4"/>
        </svg>
      ),
      title: 'Chất Lượng',
      desc: 'Khách hàng chủ động chọn nước giặt (Organic sinh học, sạch sâu khử khuẩn, dịu nhẹ em bé), nước xả và ước lượng ký đồ ngay khi đặt.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="3" width="15" height="13" rx="2"/>
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
          <circle cx="5.5" cy="18.5" r="2.5"/>
          <circle cx="18.5" cy="18.5" r="2.5"/>
        </svg>
      ),
      title: 'Tiện Lợi',
      desc: 'Giao nhận tận nơi từ 07:00 – 22:00 hằng ngày (tiêu chuẩn 24h hoặc siêu tốc 2h), phí ship minh bạch theo km: 15.000₫ cho 2 km đầu, +5.000₫ mỗi km tiếp theo.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.4 19 2c1 2 2 4.1 2 7 0 6-4.5 11-10 11z"/>
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
        </svg>
      ),
      title: 'Bền Vững',
      desc: 'Ưu tiên dòng nước giặt Organic sinh học thân thiện làn da và môi trường, hỗ trợ tùy chọn không dùng nước xả vải cho đồ nhạy cảm.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
        </svg>
      ),
      title: 'Tận Tâm',
      desc: 'Hỗ trợ nhắn tin realtime trực tiếp với Admin và liên hệ từng chi nhánh, đồng hành giải đáp mọi thắc mắc trong suốt quá trình giặt sấy.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="6"/>
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>
          <path d="m9 8 2 2 4-4"/>
        </svg>
      ),
      title: 'Minh Bạch',
      desc: 'Theo dõi đầy đủ 6 giai đoạn xử lý đơn kèm ảnh chụp nhận hàng, ảnh giao tới tiệm, thanh toán VietQR nhanh gọn và đánh giá thực tế.'
    },
  ];

  const valuesEn = [
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          <path d="m9 12 2 2 4-4"/>
        </svg>
      ),
      title: 'Trust',
      desc: 'Partner stores and shippers are verified by Admin, with live tracking and photo proof at pickup and store arrival.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.937A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .962 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.582a.5.5 0 0 1 0 .962L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.962 0z"/>
          <path d="M20 3v4M22 5h-4"/>
        </svg>
      ),
      title: 'Quality',
      desc: 'Customize your wash with Organic, Deep Clean, or Baby-Gentle detergents, preferred softeners, and estimated weight tiers.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="3" width="15" height="13" rx="2"/>
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
          <circle cx="5.5" cy="18.5" r="2.5"/>
          <circle cx="18.5" cy="18.5" r="2.5"/>
        </svg>
      ),
      title: 'Convenience',
      desc: 'Doorstep pick-up & return daily (07:00 – 22:00), 24h standard or 2h express, with transparent distance-based shipping (15,000₫ for first 2 km, +5,000₫/km).'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.4 19 2c1 2 2 4.1 2 7 0 6-4.5 11-10 11z"/>
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
        </svg>
      ),
      title: 'Sustainability',
      desc: 'Eco-friendly organic bio detergent options safe for sensitive skin, plus a no-softener choice.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
        </svg>
      ),
      title: 'Care',
      desc: 'Live real-time chat with Admin and direct store support ready to assist you every step of the way.'
    },
    {
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="6"/>
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>
          <path d="m9 8 2 2 4-4"/>
        </svg>
      ),
      title: 'Transparency',
      desc: 'Track 6 clear order stages with real pickup and store-arrival photos, VietQR payment, and verified reviews.'
    },
  ];

  const values = lang === 'vi' ? valuesVi : valuesEn;

  const serviceImages = [
    { name: lang === 'vi' ? 'Giặt Quần Áo' : 'Clothes Laundry', img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=300&q=80' },
    { name: lang === 'vi' ? 'Giặt Giày & Túi' : 'Shoes & Bags', img: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=300&q=80' },
    { name: lang === 'vi' ? 'Giặt Chăn Ga Gối' : 'Bedding & Pillows', img: 'https://images.unsplash.com/photo-1616587226960-4a03badbe8bf?w=300&q=80' },
    { name: lang === 'vi' ? 'Giặt Hấp / Đồ Hiệu' : 'Dry Cleaning', img: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=300&q=80' },
  ];

  return (
    <main>
      <div className="page-hero">
        <div className="container">
          <h1>{lang === 'vi' ? "Về giatsaytienloi" : "About giatsaytienloi"}</h1>
          <p>{lang === 'vi' ? 'Dịch vụ giặt ủi di động giao nhận tận nơi uy tín hàng đầu tại Sài Gòn.' : 'Sài Gòn\'s most trusted mobile laundry pick-up and delivery service.'}</p>
        </div>
      </div>

      {/* Values */}
      <section className="core-values-section">
        <div className="container">
          <div className="section-title text-center">
            <span className="badge">{lang === 'vi' ? 'Triết Lý Của giatsaytienloi' : 'giatsaytienloi Philosophy'}</span>
            <h2>{lang === 'vi' ? 'Giá Trị Cốt Lõi Của Chúng Tôi' : 'Our Core Values'}</h2>
          </div>
          <div className="values-grid">
            {values.map(v => (
              <div key={v.title} className="value-card">
                <div className="value-icon-box">
                  {v.icon}
                </div>
                <h3>{v.title}</h3>
                <p>{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== WHO WE ARE ===== */}
      <section className="who-we-are">
        <div className="container">
          <div className="who-grid">
            <div className="who-content">
              <span className="badge">{lang === 'vi' ? 'Về giatsaytienloi' : 'About giatsaytienloi'}</span>
              <h2>
                {lang === 'vi'
                  ? <><em>Dịch Vụ Giặt Ủi</em> Di Động Nhận &amp; Giao Tận Nơi Được Tin Tưởng Nhất tại Sài Gòn</>
                  : <><em>Mobile Laundry</em> Pick-up &amp; Delivery — Sài Gòn's Most Trusted</>}
              </h2>
              <p>{t.whoWeAre.desc1}</p>
              <p>{t.whoWeAre.desc2}</p>
              <div className="who-features">
                {t.whoWeAre.features.map(f => (
                  <div key={f} className="who-feature">
                    <div className="who-feature-icon">✓</div>
                    {f}
                  </div>
                ))}
              </div>
              <button className="btn btn-primary" onClick={() => navigate('/stores')}>
                {t.whoWeAre.btnLearn}
              </button>
            </div>
            <div className="who-video">
              <img
                src="https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=700&q=80"
                alt="giatsaytienloi team"
              />
              <div className="play-btn">
                <div className="play-circle">
                  <svg width="32" height="32" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z"/>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== SERVICES ===== */}
      <section className="services-section">
        <div className="container">
          <div className="services-header">
            <h2>{t.servicesSection.title}</h2>
            <p>{t.servicesSection.desc}</p>
          </div>
          <span className="badge">{t.servicesSection.badge}</span>

          <div className="services-grid">
            {serviceImages.map((svc, i) => (
              <div
                key={svc.name}
                className={`service-card ${i === 0 ? 'active' : ''}`}
                onClick={() => navigate('/services')}
              >
                <div className="service-img-wrap">
                  <img src={svc.img} alt={svc.name} />
                </div>
                <div className="service-card-body">
                  <h3>{svc.name}</h3>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About main */}
      <section className="about-section">
        <div className="container">
          <div className="about-grid">
            <div className="about-content">
              <span className="badge">{lang === 'vi' ? 'Câu Chuyện Của Chúng Tôi' : 'Our Story'}</span>
              <h2>{lang === 'vi' ? 'Mang Dịch Vụ Giặt Ủi Chuyên Nghiệp Đến Tận Cửa Nhà Bạn' : 'Bringing Professional Laundry Services to Your Doorstep'}</h2>
              <p>
                {lang === 'vi'
                  ? 'giatsaytienloi là nền tảng đặt lịch giặt sấy giao nhận tận nơi tại TP.HCM, kết nối trực tiếp khách hàng với hệ thống tiệm giặt gần nhất và đội ngũ shipper chuyên trách.'
                  : 'giatsaytienloi is an on-demand doorstep laundry platform in Ho Chi Minh City, connecting customers directly with nearby partner stores and dedicated shippers.'
                }
              </p>
              <p>
                {lang === 'vi'
                  ? 'Từ định vị cửa hàng gần bạn, tính phí giao nhận minh bạch theo km (15.000₫ cho 2 km đầu, +5.000₫/km tiếp theo), chọn ký đồ & nước giặt/xả, thanh toán VietQR đến theo dõi ảnh bàn giao theo thời gian thực — mọi thao tác đều gọn nhẹ ngay trên web.'
                  : 'From nearest-store matching and transparent distance-based delivery (15,000₫ for the first 2 km, +5,000₫/km thereafter) to custom weight, detergent/softener selection, VietQR transfer, and live photo-verified tracking — everything works smoothly online.'
                }
              </p>

              <div className="about-stats">
                {[
                  { strong: '07:00 – 22:00', span: lang === 'vi' ? 'Mở Cửa Hằng Ngày' : 'Daily Hours' },
                  { strong: '2h / 24h', span: lang === 'vi' ? 'Siêu Tốc & Tiêu Chuẩn' : 'Express & Standard' },
                  { strong: '15.000₫', span: lang === 'vi' ? 'Phí Giao 2km Đầu' : 'First 2km Delivery' },
                ].map(s => (
                  <div key={s.span} className="about-stat">
                    <strong>{s.strong}</strong>
                    <span>{s.span}</span>
                  </div>
                ))}
              </div>

              <button className="btn btn-primary" onClick={() => navigate('/stores')}>
                {t.hero.btnQuote}
              </button>
            </div>
            <div className="about-img">
              <img
                src="https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=600&q=80"
                alt="giatsaytienloi team"
              />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default AboutPage;


