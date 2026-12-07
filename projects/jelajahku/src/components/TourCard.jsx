import { Link } from 'react-router-dom';
import './TourCard.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function TourCard({ tour }) {
  return (
    <div className="tour-card card">
      <div className="tour-card-image-wrap">
        <img src={tour.heroImage} alt={tour.shortTitle} className="tour-card-image" />
        <span className="tour-card-duration">{tour.duration}</span>
      </div>
      <div className="tour-card-body">
        <h3 className="text-headline-sm tour-card-title">{tour.shortTitle}</h3>
        <p className="text-body-sm tour-card-destinations">
          {tour.destinations.join(' • ')}
        </p>
        <div className="tour-card-rating">
          <span className="material-symbols-outlined tour-card-star">star</span>
          <span className="text-label-md">{tour.rating}</span>
          <span className="text-body-sm tour-card-review-count">
            ({tour.reviewCount})
          </span>
        </div>
        <div className="tour-card-footer">
          <div>
            <span className="text-body-sm tour-card-from">Mulai dari</span>
            <p className="text-headline-sm tour-card-price tabular-nums">
              {formatRupiah(tour.price)}
              <span className="text-body-sm tour-card-unit">/orang</span>
            </p>
          </div>
          <Link to={`/tours/${tour.id}`} className="btn btn-ghost tour-card-cta">
            Lihat Detail
          </Link>
        </div>
      </div>
    </div>
  );
}

export default TourCard;
