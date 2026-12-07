import { Link } from 'react-router-dom';
import './ActivityCard.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function ActivityCard({ activity }) {
  return (
    <div className="activity-card card">
      <div className="activity-card-image-wrap">
        <img src={activity.image} alt={activity.name} className="activity-card-image" />
        <span className="activity-card-rating">
          <span className="material-symbols-outlined activity-card-star">star</span>
          {activity.rating}
        </span>
      </div>
      <div className="activity-card-body">
        <h3 className="text-headline-sm activity-card-name">{activity.name}</h3>
        <p className="text-body-sm activity-card-tagline">{activity.tagline}</p>
        <p className="text-body-sm activity-card-price tabular-nums">
          Harga Mulai <strong>{formatRupiah(activity.price)}</strong>
        </p>
        <Link to={`/activities/${activity.id}`} className="btn btn-ghost activity-card-cta">
          Lihat Detail
        </Link>
      </div>
    </div>
  );
}

export default ActivityCard;
