import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import './Footer.css';

// "Bantuan" links point to pages that are out of MVP scope (no help center,
// T&C, or privacy pages in the PRD). They're rendered as static, non-clickable
// text so the layout matches Stitch without linking to pages that don't exist.
const HELP_LINKS = ['Pusat Bantuan', 'Syarat & Ketentuan', 'Kebijakan Privasi', 'Hubungi Kami'];

const PAYMENT_BADGES = ['BCA', 'Mandiri', 'BRI', 'QRIS', 'VISA', 'MasterCard'];

  const SOCIALS = [
    { label: 'Instagram', url: 'https://instagram.com', icon: 'photo_camera' },
    { label: 'WhatsApp CS', url: 'https://wa.me/62215550899', icon: 'chat' },
    { label: 'TikTok', url: 'https://tiktok.com/@jelajahku.official', icon: 'music_note' },
  ];


function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="footer-logo">
              <Logo height={28} />
            </Link>
            <div className="footer-brand-details">
              <p className="text-label-lg footer-company">PT Jelajah Semesta Indonesia</p>
              <p className="text-body-sm footer-tagline">
                Gedung Menara Jelajah Lt. 12, Jl. Jend. Sudirman Kav. 28, Jakarta Pusat 10210
              </p>
              <div className="footer-contact-block">
                <span className="text-label-md footer-contact-label">No. Telp &amp; Layanan</span>
                <p className="text-headline-sm footer-contact-phone">+62 21 555-0899</p>
                <p className="text-body-sm footer-contact-caption">
                  Senin – Minggu (08.00 – 22.00 WIB)
                </p>
              </div>
            </div>
            <p className="text-body-sm footer-copyright">
              &copy; 2026 JelajahKu. Hak cipta dilindungi.
            </p>
          </div>

          <div className="footer-column">
            <h4 className="text-headline-sm footer-heading">Jelajah</h4>
            <ul className="footer-list">
              <li>
                <Link to="/flights">Pesawat</Link>
              </li>
              <li>
                <Link to="/hotels">Hotel</Link>
              </li>
              <li>
                <Link to="/tours">Paket Tour</Link>
              </li>
              <li>
                <Link to="/activities">Aktivitas Wisata</Link>
              </li>
              <li>
                <Link to="/#promo">Promo Spesial</Link>
              </li>
            </ul>
          </div>

          <div className="footer-column">
            <h4 className="text-headline-sm footer-heading">Bantuan</h4>
            <ul className="footer-list footer-list-static">
              {HELP_LINKS.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          </div>

          <div className="footer-column">
            <h4 className="text-headline-sm footer-heading">Pembayaran &amp; Keamanan</h4>
            <div className="footer-payment-grid">
              {PAYMENT_BADGES.map((badge) => (
                <div key={badge} className="footer-payment-badge">
                  {badge}
                </div>
              ))}
            </div>
            
            <div className="footer-socials">
              <h4 className="text-label-md footer-socials-label">Ikuti Kami</h4>
              <div className="footer-socials-row">
                {SOCIALS.map((social) => (
                  <a
                    key={social.label}
                    href={social.url}
                    className="footer-social-icon"
                    aria-label={social.label}
                    title={social.label}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="material-symbols-outlined">{social.icon}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="footer-bottom-bar">
          <span className="text-body-sm">
            Terdaftar dan diawasi oleh Kementerian Pariwisata dan Ekonomi Kreatif RI
          </span>
          <span className="text-body-sm footer-secure">
            <span className="material-symbols-outlined footer-secure-icon">
              verified_user
            </span>
            Transaksi Aman &amp; Terenkripsi
          </span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
