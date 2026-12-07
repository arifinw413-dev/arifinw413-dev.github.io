import './TrustBanner.css';

const SOCIALS = [
  { label: 'Instagram', handle: '@jelajahku.id', icon: 'photo_camera' },
  { label: 'WhatsApp CS', handle: '+62 21 555-0899', icon: 'chat' },
  { label: 'TikTok', handle: '@jelajahku.official', icon: 'music_note' },
];

function TrustBanner() {
  return (
    <section className="container trust-banner-wrap">
      <div className="trust-banner card">
        <div className="trust-banner-info">
          <div className="trust-banner-heading">
            <div className="trust-banner-icon">
              <span className="material-symbols-outlined">apartment</span>
            </div>
            <div>
              <div className="trust-banner-title-row">
                <h3 className="text-headline-md trust-banner-title">JelajahKu</h3>
                <span className="trust-banner-badge">Resmi Terdaftar</span>
              </div>
              <p className="text-label-md trust-banner-company">PT Jelajah Semesta Indonesia</p>
            </div>
          </div>

          <div className="trust-banner-details">
            <div className="trust-banner-detail-item">
              <span className="material-symbols-outlined trust-banner-detail-icon">
                location_on
              </span>
              <div>
                <span className="text-label-sm trust-banner-detail-label">Alamat Kantor</span>
                <p className="text-body-sm trust-banner-detail-value">
                  Gedung Menara Jelajah Lt. 12, Jl. Jend. Sudirman Kav. 28, Jakarta Pusat 10210
                </p>
              </div>
            </div>
            <div className="trust-banner-detail-item">
              <span className="material-symbols-outlined trust-banner-detail-icon trust-banner-detail-icon-accent">
                call
              </span>
              <div>
                <span className="text-label-sm trust-banner-detail-label">No. Telp &amp; Layanan</span>
                <p className="text-headline-sm trust-banner-phone">+62 21 555-0899</p>
                <p className="text-body-sm trust-banner-detail-caption">
                  Senin – Minggu (08.00 – 22.00 WIB)
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="trust-banner-social">
          <div>
            <div className="text-label-sm trust-banner-social-eyebrow">Follow Us On</div>
            <h4 className="text-headline-sm trust-banner-social-title">Ikuti Kami</h4>
            <p className="text-body-sm trust-banner-social-desc">
              Dapatkan info promo, flash sale, dan panduan wisata terbaru.
            </p>
          </div>
          <div className="trust-banner-social-list">
            {SOCIALS.map((social) => (
              <div key={social.label} className="trust-banner-social-item">
                <span className="material-symbols-outlined trust-banner-social-icon">
                  {social.icon}
                </span>
                <div>
                  <div className="text-label-md">{social.label}</div>
                  <div className="text-body-sm trust-banner-social-handle">{social.handle}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default TrustBanner;
