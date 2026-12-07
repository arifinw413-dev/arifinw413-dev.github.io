import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import tours from '../data/tours.js';
import './TourDetail.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function TourDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const tour = tours.find((t) => t.id === id);
  const [participants, setParticipants] = useState(2);

  if (!tour) {
    return (
      <div className="container section tour-detail-not-found">
        <p className="text-headline-sm">Paket tour tidak ditemukan.</p>
        <Link to="/tours" className="btn btn-primary">
          Kembali ke Daftar Tour
        </Link>
      </div>
    );
  }

  const total = tour.price * participants;

  function changeParticipants(delta) {
    setParticipants((prev) => Math.max(1, prev + delta));
  }

  function handleBook() {
    navigate('/booking', {
      state: {
        product: {
          type: 'tour',
          id: tour.id,
          name: tour.shortTitle,
          subtitle: `${tour.duration} • ${tour.destinations.join(', ')}`,
          unitPrice: tour.price,
        },
        qty: participants,
      },
    });
  }

  return (
    <div className="container section tour-detail">
      <Link to="/tours" className="tour-detail-back">
        ← Kembali ke Paket Tour
      </Link>

      <div className="tour-detail-badges">
        <span className="tour-detail-badge">Kategori: {tour.category}</span>
        <span className="tour-detail-badge">Durasi: {tour.duration}</span>
      </div>

      <h1 className="text-headline-lg tour-detail-title">{tour.title}</h1>

      <div className="tour-detail-meta">
        <span className="tour-detail-rating">
          <span className="material-symbols-outlined tour-detail-star">star</span>
          {tour.rating}/5 <span className="tour-detail-review-count">({tour.reviewCount} ulasan)</span>
        </span>
        <span className="tour-detail-meta-sep">•</span>
        <span className="text-body-md">Destinasi: {tour.destinations.join(', ')}</span>
      </div>

      <div className="tour-detail-hero">
        <img src={tour.heroImage} alt={tour.shortTitle} className="tour-detail-hero-image" />
      </div>

      <div className="tour-detail-layout">
        <div className="tour-detail-main">
          <section className="tour-detail-section">
            <h2 className="text-headline-sm">Sekilas Paket Tour</h2>
            <p className="text-body-md tour-detail-description">{tour.description}</p>
          </section>

          <section className="tour-detail-section">
            <h2 className="text-headline-sm">Rencana Perjalanan (Itinerary)</h2>
            <ol className="tour-detail-itinerary">
              {tour.itinerary.map((day) => (
                <li key={day.day} className="tour-detail-itinerary-item">
                  <div className="tour-detail-itinerary-day">{day.day}</div>
                  <div className="tour-detail-itinerary-content">
                    <div className="tour-detail-itinerary-header">
                      <h3 className="text-headline-sm">
                        Hari {day.day}: {day.title}
                      </h3>
                      <span className="tour-detail-itinerary-note">{day.note}</span>
                    </div>
                    <ul className="tour-detail-itinerary-activities">
                      {day.activities.map((activity) => (
                        <li key={activity}>{activity}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="tour-detail-section">
            <h2 className="text-headline-sm">Kelengkapan Paket Perjalanan</h2>
            <div className="tour-detail-inclusions">
              <div className="tour-detail-inclusion-col">
                <h4 className="text-label-lg tour-detail-inclusion-heading tour-detail-inclusion-heading-good">
                  Fasilitas Termasuk
                </h4>
                <ul className="tour-detail-inclusion-list">
                  {tour.included.map((item) => (
                    <li key={item}>
                      <span className="material-symbols-outlined tour-detail-inclusion-icon tour-detail-inclusion-icon-good">
                        check
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="tour-detail-inclusion-col">
                <h4 className="text-label-lg tour-detail-inclusion-heading tour-detail-inclusion-heading-bad">
                  Tidak Termasuk
                </h4>
                <ul className="tour-detail-inclusion-list">
                  {tour.excluded.map((item) => (
                    <li key={item}>
                      <span className="material-symbols-outlined tour-detail-inclusion-icon tour-detail-inclusion-icon-bad">
                        close
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>

        <aside className="card tour-detail-booking-card">
          <span className="text-label-md tour-detail-booking-eyebrow">Harga Mulai Dari</span>
          {tour.originalPrice && (
            <div className="tour-detail-price-row">
              <span className="text-body-sm tour-detail-original-price tabular-nums">
                {formatRupiah(tour.originalPrice)}
              </span>
              {tour.discountLabel && (
                <span className="tour-detail-discount-pill">{tour.discountLabel}</span>
              )}
            </div>
          )}
          <p className="text-headline-lg tabular-nums tour-detail-price">
            {formatRupiah(tour.price)}
            <span className="text-body-md tour-detail-price-unit">/orang</span>
          </p>

          <div className="tour-detail-participants">
            <span className="text-label-md">Jumlah Peserta</span>
            <div className="tour-detail-stepper">
              <button
                type="button"
                className="tour-detail-stepper-btn"
                onClick={() => changeParticipants(-1)}
                aria-label="Kurangi peserta"
              >
                −
              </button>
              <span className="tour-detail-stepper-value">{participants}</span>
              <button
                type="button"
                className="tour-detail-stepper-btn"
                onClick={() => changeParticipants(1)}
                aria-label="Tambah peserta"
              >
                +
              </button>
            </div>
          </div>

          <div className="tour-detail-total-row">
            <span className="text-body-md">Total Estimasi</span>
            <span className="text-headline-sm tabular-nums">{formatRupiah(total)}</span>
          </div>

          <button type="button" className="btn btn-booking tour-detail-cta" onClick={handleBook}>
            Pesan Sekarang
          </button>
        </aside>
      </div>
    </div>
  );
}

export default TourDetail;
