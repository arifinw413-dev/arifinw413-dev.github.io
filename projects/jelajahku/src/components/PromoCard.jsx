import { Link } from 'react-router-dom';
import './PromoCard.css';

function PromoCard({ promo }) {
  return (
    <div className="promo-card card">
      <div className="promo-card-image-wrap">
        <Link to={promo.linkTo} className="promo-card-image-link">
        <img src={promo.image} alt={promo.title} className="promo-card-image" />
        </Link>
        <span className="promo-card-badge">{promo.badge}</span>
      </div>
      <div className="promo-card-body">
        <h3 className="text-headline-sm promo-card-title">{promo.title}</h3>
        <p className="text-body-sm promo-card-desc">{promo.description}</p>
        <div className="promo-card-footer">
          <span className="text-body-sm promo-card-note">{promo.footerNote}</span>
          <Link to={promo.linkTo} className="promo-card-link">
            {promo.linkLabel} →
          </Link>
        </div>
      </div>
    </div>
  );
}

export default PromoCard;
