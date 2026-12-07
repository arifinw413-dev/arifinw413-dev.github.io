import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CITIES from '../data/cities.js';
import destinations from '../data/destinations.js';
import './SearchWidget.css';

const TABS = [
  { key: 'pesawat', label: 'Pesawat', icon: 'flight' },
  { key: 'hotel', label: 'Hotel', icon: 'hotel' },
  { key: 'tour', label: 'Tour', icon: 'map' },
  { key: 'aktivitas', label: 'Aktivitas', icon: 'confirmation_number' },
];

const TOUR_CATEGORIES = ['Semua', 'Indonesia', 'Asia'];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function ErrorText({ children }) {
  if (!children) return null;
  return <p className="search-widget-error">⚠️ {children}</p>;
}

function SearchWidget() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('pesawat');

  // ---- Flight form state ----
  const [tripType, setTripType] = useState('sekali');
  const [flightFrom, setFlightFrom] = useState('CGK');
  const [flightTo, setFlightTo] = useState('DPS');
  const [flightDate, setFlightDate] = useState(todayISO());
  const [returnDate, setReturnDate] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [flightErrors, setFlightErrors] = useState({});

  // ---- Hotel form state ----
  const [hotelDestination, setHotelDestination] = useState('Bali');
  const [checkIn, setCheckIn] = useState(todayISO());
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(2);
  const [hotelErrors, setHotelErrors] = useState({});

  // ---- Tour form state ----
  const [tourCategory, setTourCategory] = useState('Semua');

  // ---- Activity form state ----
  const [activityQuery, setActivityQuery] = useState('');

  function handleFlightSubmit(event) {
    event.preventDefault();
    const errors = {};
    if (!flightFrom) errors.from = 'Kota asal wajib diisi';
    if (!flightTo) errors.to = 'Kota tujuan wajib diisi';
    if (flightFrom && flightTo && flightFrom === flightTo) {
      errors.to = 'Kota tujuan harus berbeda dari kota asal';
    }
    if (!flightDate) errors.date = 'Tanggal wajib diisi';
    if (tripType === 'pp') {
      if (!returnDate) {
        errors.returnDate = 'Tanggal pulang wajib diisi';
      } else if (flightDate && returnDate < flightDate) {
        errors.returnDate = 'Tanggal pulang harus setelah tanggal pergi';
      }
    }
    if (!passengers || passengers < 1) errors.passengers = 'Jumlah penumpang minimal 1';

    setFlightErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const params = new URLSearchParams({
      from: flightFrom,
      to: flightTo,
      date: flightDate,
      pax: String(passengers),
      trip: tripType,
    });
    if (tripType === 'pp') params.set('returnDate', returnDate);
    navigate(`/flights?${params.toString()}`);
  }

  function handleHotelSubmit(event) {
    event.preventDefault();
    const errors = {};
    if (!hotelDestination) errors.destination = 'Destinasi wajib diisi';
    if (!checkIn) errors.checkIn = 'Tanggal check-in wajib diisi';
    if (!checkOut) errors.checkOut = 'Tanggal check-out wajib diisi';
    if (checkIn && checkOut && checkOut <= checkIn) {
      errors.checkOut = 'Check-out harus setelah check-in';
    }
    if (!guests || guests < 1) errors.guests = 'Jumlah tamu minimal 1';

    setHotelErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const params = new URLSearchParams({
      destination: hotelDestination,
      checkin: checkIn,
      checkout: checkOut,
      guests: String(guests),
    });
    navigate(`/hotels?${params.toString()}`);
  }

  function handleTourSubmit(event) {
    event.preventDefault();
    if (tourCategory === 'Semua') {
      navigate('/tours');
    } else {
      navigate(`/tours?category=${encodeURIComponent(tourCategory)}`);
    }
  }

  function handleActivitySubmit(event) {
    event.preventDefault();
    if (activityQuery.trim()) {
      navigate(`/activities?q=${encodeURIComponent(activityQuery.trim())}`);
    } else {
      navigate('/activities');
    }
  }

  return (
    <div className="card search-widget">
      <div className="search-widget-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={
              'search-widget-tab' + (activeTab === tab.key ? ' search-widget-tab-active' : '')
            }
            onClick={() => setActiveTab(tab.key)}
          >
            <span className="material-symbols-outlined search-widget-tab-icon">
              {tab.icon}
            </span>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'pesawat' && (
        <form className="search-widget-form" onSubmit={handleFlightSubmit} noValidate>
          <div className="search-widget-trip-type">
            <label className="search-widget-radio">
              <input
                type="radio"
                name="tripType"
                checked={tripType === 'sekali'}
                onChange={() => {
                  setTripType('sekali');
                  setReturnDate('');
                  setFlightErrors((prev) => ({ ...prev, returnDate: undefined }));
                }}
              />
              Sekali Jalan
            </label>
            <label className="search-widget-radio">
              <input
                type="radio"
                name="tripType"
                checked={tripType === 'pp'}
                onChange={() => setTripType('pp')}
              />
              Pulang Pergi
            </label>
          </div>

          <div className="search-widget-row">
            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="flight-from">
                Dari
              </label>
              <select
                id="flight-from"
                value={flightFrom}
                onChange={(e) => setFlightFrom(e.target.value)}
              >
                {CITIES.map((city) => (
                  <option key={city.code} value={city.code}>
                    {city.name}
                  </option>
                ))}
              </select>
              <ErrorText>{flightErrors.from}</ErrorText>
            </div>

            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="flight-to">
                Ke
              </label>
              <select id="flight-to" value={flightTo} onChange={(e) => setFlightTo(e.target.value)}>
                {CITIES.map((city) => (
                  <option key={city.code} value={city.code}>
                    {city.name}
                  </option>
                ))}
              </select>
              <ErrorText>{flightErrors.to}</ErrorText>
            </div>

            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="flight-date">
                Tanggal Pergi
              </label>
              <input
                id="flight-date"
                type="date"
                value={flightDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setFlightDate(e.target.value)}
              />
              <ErrorText>{flightErrors.date}</ErrorText>
            </div>

            {tripType === 'pp' && (
              <div className="search-widget-field">
                <label className="text-label-md search-widget-label" htmlFor="flight-return-date">
                  Tanggal Pulang 
                </label>
                <input
                  id="flight-return-date"
                  type="date"
                  min={flightDate || undefined}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                />
                <ErrorText>{flightErrors.returnDate}</ErrorText>
              </div>
            )}

            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="flight-pax">
                Penumpang
              </label>
              <input
                id="flight-pax"
                type="number"
                min="1"
                value={passengers}
                onChange={(e) => setPassengers(Number(e.target.value))}
              />
              <ErrorText>{flightErrors.passengers}</ErrorText>
            </div>

            <button type="submit" className="btn btn-booking search-widget-cta">
              <span className="material-symbols-outlined">search</span>
              Cari Penerbangan
            </button>
          </div>
        </form>
      )}

      {activeTab === 'hotel' && (
        <form className="search-widget-form" onSubmit={handleHotelSubmit} noValidate>
          <div className="search-widget-row">
            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="hotel-destination">
                Destinasi
              </label>
              <select
                id="hotel-destination"
                value={hotelDestination}
                onChange={(e) => setHotelDestination(e.target.value)}
              >
                {destinations.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              <ErrorText>{hotelErrors.destination}</ErrorText>
            </div>

            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="hotel-checkin">
                Check-in
              </label>
              <input
                id="hotel-checkin"
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
              />
              <ErrorText>{hotelErrors.checkIn}</ErrorText>
            </div>

            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="hotel-checkout">
                Check-out
              </label>
              <input
                id="hotel-checkout"
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
              <ErrorText>{hotelErrors.checkOut}</ErrorText>
            </div>

            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="hotel-guests">
                Jumlah Tamu
              </label>
              <input
                id="hotel-guests"
                type="number"
                min="1"
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
              />
              <ErrorText>{hotelErrors.guests}</ErrorText>
            </div>

            <button type="submit" className="btn btn-booking search-widget-cta">
              <span className="material-symbols-outlined">search</span>
              Cari Hotel
            </button>
          </div>
        </form>
      )}

      {activeTab === 'tour' && (
        <form className="search-widget-form" onSubmit={handleTourSubmit}>
          <div className="search-widget-row">
            <div className="search-widget-field">
              <label className="text-label-md search-widget-label" htmlFor="tour-category">
                Kategori Tour
              </label>
              <select
                id="tour-category"
                value={tourCategory}
                onChange={(e) => setTourCategory(e.target.value)}
              >
                {TOUR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-booking search-widget-cta">
              <span className="material-symbols-outlined">search</span>
              Cari Paket Tour
            </button>
          </div>
        </form>
      )}

      {activeTab === 'aktivitas' && (
        <form className="search-widget-form" onSubmit={handleActivitySubmit}>
          <div className="search-widget-row">
            <div className="search-widget-field search-widget-field-grow">
              <label className="text-label-md search-widget-label" htmlFor="activity-query">
                Cari Destinasi / Aktivitas
              </label>
              <input
                id="activity-query"
                type="text"
                placeholder="Contoh: Waterbom Bali"
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-booking search-widget-cta">
              <span className="material-symbols-outlined">search</span>
              Cari Aktivitas
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default SearchWidget;
