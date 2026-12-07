import { Link } from 'react-router-dom';
import './DestinationCard.css';

// Clicking a destination takes the user to the Tours listing so they can
// find relevant products — per PRD, destinations don't get their own detail
// page in the MVP.
function DestinationCard({ destination }) {
  return (
    <Link to="/tours" className="destination-card">
      <img src={destination.image} alt={destination.name} className="destination-card-image" />
      <div className="destination-card-overlay" />
      <span className="destination-card-count">{destination.listingCount}</span>
      <div className="destination-card-text">
        <h3 className="text-headline-sm destination-card-name">{destination.name}</h3>
        <p className="text-body-sm destination-card-tagline">{destination.tagline}</p>
      </div>
    </Link>
  );
}

export default DestinationCard;
