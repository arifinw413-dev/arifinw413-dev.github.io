import { useParams, Link, useNavigate } from 'react-router-dom';
import activities from '../data/activities.js';
import './ActivityDetail.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function ActivityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const activity = activities.find((a) => a.id === id);

  if (!activity) {
    return (
      <div className="container section activity-detail-not-found">
        <p className="text-headline-sm">Aktivitas tidak ditemukan.</p>
        <Link to="/activities" className="btn btn-primary">
          Kembali ke Daftar Aktivitas
        </Link>
      </div>
    );
  }

  function handleBook() {
    navigate('/booking', {
      state: {
        product: {
          type: 'activity',
          id: activity.id,
          name: activity.name,
          subtitle: activity.location,
          unitPrice: activity.price,
        },
        qty: 1,
      },
    });
  }

  return (
    <div className="container section activity-detail">
      <Link to="/activities" className="activity-detail-back">
        ← Kembali ke Daftar Aktivitas
      </Link>

      <div className="activity-detail-hero">
        <img src={activity.image} alt={activity.name} className="activity-detail-hero-image" />
      </div>

      <div className="activity-detail-layout">
        <div className="activity-detail-main">
          <h1 className="text-headline-lg activity-detail-title">{activity.name}</h1>
          <p className="text-body-md activity-detail-tagline">{activity.tagline}</p>

          <div className="activity-detail-meta">
            <span className="activity-detail-rating">
              <span className="material-symbols-outlined activity-detail-star">star</span>
              {activity.rating}/5
              <span className="activity-detail-review-count">
                ({activity.reviewCount} ulasan)
              </span>
            </span>
            <span className="activity-detail-meta-sep">•</span>
            <span className="text-body-md">
              <span className="material-symbols-outlined activity-detail-location-icon">
                location_on
              </span>
              {activity.location}
            </span>
          </div>

          <section className="activity-detail-section">
            <h2 className="text-headline-sm">Deskripsi</h2>
            <p className="text-body-md activity-detail-description">{activity.description}</p>
          </section>

          <section className="activity-detail-section">
            <h2 className="text-headline-sm">Jam Operasional</h2>
            <p className="activity-detail-hours">
              <span className="material-symbols-outlined activity-detail-hours-icon">
                schedule
              </span>
              {activity.openingHours}
            </p>
          </section>
        </div>

        <aside className="card activity-detail-booking-card">
          <span className="text-label-md activity-detail-booking-eyebrow">Harga Tiket</span>
          <p className="text-headline-lg tabular-nums activity-detail-price">
            {formatRupiah(activity.price)}
            <span className="text-body-md activity-detail-price-unit">/orang</span>
          </p>
          <button
            type="button"
            className="btn btn-booking activity-detail-cta"
            onClick={handleBook}
          >
            Pesan Sekarang
          </button>
        </aside>
      </div>
    </div>
  );
}

export default ActivityDetail;
