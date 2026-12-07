import { useNavigate } from 'react-router-dom';
import './FlightCard.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function FlightCard({ flight, passengers = 1 }) {
  const navigate = useNavigate();

  function handleBook() {
    // No backend/cart — the selected product is handed to the Booking page
    // via router state. If the user refreshes/lands on /booking directly,
    // Booking.jsx falls back to an empty-state message.
    navigate('/booking', {
      state: {
        product: {
          type: 'flight',
          id: flight.id,
          name: `${flight.airline} ${flight.flightCode}`,
          subtitle: `${flight.from} ${flight.departure} → ${flight.to} ${flight.arrival}`,
          unitPrice: flight.price,
        },
        qty: passengers,
      },
    });
  }

  return (
    <div className="card flight-card">
      {flight.badge && <span className="flight-card-badge">{flight.badge}</span>}

      <div className="flight-card-top">
        <div className="flight-card-airline">
          <span className="material-symbols-outlined flight-card-airline-icon">
            flight
          </span>
          <div>
            <p className="text-headline-sm flight-card-airline-name">{flight.airline}</p>
            <p className="text-body-sm flight-card-aircraft">
              {flight.aircraft} • Kelas {flight.flightClass}
            </p>
          </div>
        </div>
        <span className="text-body-sm flight-card-code">{flight.flightCode}</span>
      </div>

      <div className="flight-card-body">
        <div className="flight-card-route">
          <div className="flight-card-point">
            <p className="text-headline-md tabular-nums flight-card-time">{flight.departure}</p>
            <p className="text-body-sm flight-card-airport">{flight.from}</p>
            <p className="text-body-sm flight-card-airport-name">{flight.fromAirport}</p>
          </div>

          <div className="flight-card-duration">
            <span className="text-body-sm">{flight.duration}</span>
            <div className="flight-card-line">
              <span className="material-symbols-outlined flight-card-plane-icon">
                flight
              </span>
            </div>
            <span className="text-body-sm flight-card-transit">
              {flight.transit === 'langsung' ? 'Langsung' : '1x Transit'}
            </span>
          </div>

          <div className="flight-card-point">
            <p className="text-headline-md tabular-nums flight-card-time">{flight.arrival}</p>
            <p className="text-body-sm flight-card-airport">{flight.to}</p>
            <p className="text-body-sm flight-card-airport-name">{flight.toAirport}</p>
          </div>
        </div>

        <div className="flight-card-price-block">
          <span className="text-body-sm flight-card-from">Mulai dari</span>
          <p className="text-headline-lg tabular-nums flight-card-price">
            {formatRupiah(flight.price)}
          </p>
          <span className="text-body-sm flight-card-price-note">/orang (termasuk pajak)</span>
          <button
            type="button"
            className={'btn flight-card-cta ' + (flight.badge ? 'btn-booking' : 'btn-primary')}
            onClick={handleBook}
          >
            Pesan Tiket →
          </button>
        </div>
      </div>

      <div className="flight-card-amenities">
        {flight.amenities.map((amenity) => (
          <span key={amenity} className="flight-card-amenity">
            {amenity}
          </span>
        ))}
      </div>
    </div>
  );
}

export default FlightCard;
