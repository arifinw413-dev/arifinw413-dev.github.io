import { Link } from 'react-router-dom';
import './HotelCard.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function StarRow({ count }) {
  return (
    <span className="hotel-card-stars">
      {Array.from({ length: count }).map((_, i) => (
        <span key={i} className="material-symbols-outlined hotel-card-star">
          star
        </span>
      ))}
    </span>
  );
}

function HotelCard({ hotel }) {
  return (
    <div className="card hotel-card">
      <div className="hotel-card-image-wrap">
        <img src={hotel.image} alt={hotel.name} className="hotel-card-image" />
        {hotel.badge && <span className="hotel-card-badge">{hotel.badge}</span>}
        <span className="hotel-card-rating">
          <span className="material-symbols-outlined hotel-card-rating-icon">thumb_up</span>
          {hotel.rating}/5
        </span>
      </div>

      <div className="hotel-card-body">
        <div className="hotel-card-meta">
          <StarRow count={hotel.stars} />
          <span className="text-body-sm hotel-card-star-label">Hotel Bintang {hotel.stars}</span>
        </div>

        <h3 className="text-headline-sm hotel-card-name">{hotel.name}</h3>
        <p className="text-body-sm hotel-card-location">
          <span className="material-symbols-outlined hotel-card-location-icon">location_on</span>
          {hotel.fullLocation}
        </p>

        <div className="hotel-card-facilities">
          {hotel.facilities.slice(0, 4).map((facility) => (
            <span key={facility} className="hotel-card-facility">
              {facility}
            </span>
          ))}
        </div>

        <div className="hotel-card-footer">
          <div>
            {hotel.originalPrice && (
              <span className="text-body-sm hotel-card-original-price tabular-nums">
                {formatRupiah(hotel.originalPrice)}
              </span>
            )}
            <p className="text-headline-md tabular-nums hotel-card-price">
              {formatRupiah(hotel.price)}
              <span className="text-body-sm hotel-card-unit">/malam</span>
            </p>
          </div>
          <Link to={`/hotels/${hotel.id}`} className="btn btn-primary hotel-card-cta">
            Lihat Detail →
          </Link>
        </div>
      </div>
    </div>
  );
}

export default HotelCard;
