import { useParams, Link, useNavigate } from 'react-router-dom';
import hotels from '../data/hotels.js';
import './HotelDetail.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

const FACILITY_ICONS = {
  'WiFi Cepat': 'wifi',
  'WiFi Gratis': 'wifi',
  'Kolam Renang Outdoor': 'pool',
  'Kolam Renang': 'pool',
  'Private Pool': 'pool',
  'Sarapan Termasuk': 'restaurant',
  Sarapan: 'restaurant',
  'Sarapan Organik': 'restaurant',
  'Sarapan Buffet': 'restaurant',
  'Parkir Gratis': 'local_parking',
  Parkir: 'local_parking',
  'Spa & Wellness': 'spa',
  'Yoga Pavilion': 'self_improvement',
  'Beach Club Access': 'beach_access',
  'Rooftop Bar': 'local_bar',
  'Butler 24 Jam': 'room_service',
  'Private Beach Access': 'beach_access',
  'Sepeda Gratis': 'pedal_bike',
};

function HotelDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const hotel = hotels.find((h) => h.id === id);

  if (!hotel) {
    return (
      <div className="container section hotel-detail-not-found">
        <p className="text-headline-sm">Hotel tidak ditemukan.</p>
        <Link to="/hotels" className="btn btn-primary">
          Kembali ke Daftar Hotel
        </Link>
      </div>
    );
  }

  function handleBook() {
    navigate('/booking', {
      state: {
        product: {
          type: 'hotel',
          id: hotel.id,
          name: hotel.name,
          subtitle: `${hotel.fullLocation} • per malam`,
          unitPrice: hotel.price,
        },
        qty: 1,
      },
    });
  }

  return (
    <div className="container section hotel-detail">
      <Link to="/hotels" className="hotel-detail-back">
        ← Kembali ke Hasil Pencarian
      </Link>

      <div className="hotel-detail-hero">
        <img src={hotel.image} alt={hotel.name} className="hotel-detail-hero-image" />
      </div>

      <div className="hotel-detail-layout">
        <div className="hotel-detail-main">
          {hotel.badge && <span className="hotel-detail-badge">{hotel.badge}</span>}
          <h1 className="text-headline-lg hotel-detail-title">{hotel.name}</h1>

          <div className="hotel-detail-meta">
            <span className="hotel-detail-rating">
              <span className="material-symbols-outlined hotel-detail-star">star</span>
              {hotel.rating}/5
              <span className="hotel-detail-review-count">({hotel.reviewCount} ulasan)</span>
            </span>
            <span className="hotel-detail-meta-sep">•</span>
            <span className="text-body-md">Hotel Bintang {hotel.stars}</span>
          </div>

          <p className="text-body-md hotel-detail-location">
            <span className="material-symbols-outlined hotel-detail-location-icon">
              location_on
            </span>
            {hotel.fullLocation}
          </p>

          <section className="hotel-detail-section">
            <h2 className="text-headline-sm">Deskripsi</h2>
            <p className="text-body-md hotel-detail-description">{hotel.description}</p>
          </section>

          <section className="hotel-detail-section">
            <h2 className="text-headline-sm">Fasilitas</h2>
            <div className="hotel-detail-facilities">
              {hotel.facilities.map((facility) => (
                <div key={facility} className="hotel-detail-facility">
                  <span className="material-symbols-outlined hotel-detail-facility-icon">
                    {FACILITY_ICONS[facility] || 'check_circle'}
                  </span>
                  {facility}
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="card hotel-detail-booking-card">
          {hotel.originalPrice && (
            <span className="text-body-sm hotel-detail-original-price tabular-nums">
              {formatRupiah(hotel.originalPrice)}
            </span>
          )}
          <p className="text-headline-lg tabular-nums hotel-detail-price">
            {formatRupiah(hotel.price)}
            <span className="text-body-md hotel-detail-price-unit">/malam</span>
          </p>
          <p className="text-body-sm hotel-detail-price-note">
            Sudah termasuk pajak &amp; biaya layanan
          </p>
          <button type="button" className="btn btn-booking hotel-detail-cta" onClick={handleBook}>
            Pesan Sekarang
          </button>
        </aside>
      </div>
    </div>
  );
}

export default HotelDetail;
