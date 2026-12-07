import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import FlightCard from '../components/FlightCard.jsx';
import { FilterCheckboxGroup, FilterPriceRange } from '../components/FilterBar.jsx';
import flights from '../data/flights.js';
import CITIES from '../data/cities.js';

import './Flights.css';

const AIRLINES = [...new Set(flights.map((f) => f.airline))];
const MAX_PRICE_IN_DATA = Math.max(...flights.map((f) => f.price));

const TIME_BUCKETS = [
  { value: 'pagi', label: 'Pagi', hint: '00:00 - 06:00', range: [0, 6] },
  { value: 'siang', label: 'Siang', hint: '06:00 - 12:00', range: [6, 12] },
  { value: 'sore', label: 'Sore', hint: '12:00 - 18:00', range: [12, 18] },
  { value: 'malam', label: 'Malam', hint: '18:00 - 24:00', range: [18, 24] },
];

function cityName(code) {
  return CITIES.find((c) => c.code === code)?.name.replace(/\s*\(.*\)/, '') || code;
}

function departureHour(timeStr) {
  return Number(timeStr.split(':')[0]);
}

function bucketFor(timeStr) {
  const hour = departureHour(timeStr);
  return TIME_BUCKETS.find((b) => hour >= b.range[0] && hour < b.range[1])?.value;
}

const SORT_OPTIONS = [
  { value: 'lowest', label: 'Harga Terendah' },
  { value: 'highest', label: 'Harga Tertinggi' },
  { value: 'earliest', label: 'Keberangkatan Terawal' },
];

function Flights() {
  const [searchParams] = useSearchParams();
  const fromCode = searchParams.get('from') || 'CGK';
  const toCode = searchParams.get('to') || 'DPS';
  const passengers = Number(searchParams.get('pax')) || 1;

  const [loading, setLoading] = useState(true);
  const [selectedAirlines, setSelectedAirlines] = useState(AIRLINES);
  const [selectedTimes, setSelectedTimes] = useState(TIME_BUCKETS.map((b) => b.value));
  const [maxPrice, setMaxPrice] = useState(MAX_PRICE_IN_DATA);
  const [sortBy, setSortBy] = useState('lowest');

  // Simulate a short "searching" state so the loading UI is visible —
  // there's no real backend/API call to wait for.
  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 400);
    return () => clearTimeout(timer);
  }, [fromCode, toCode]);

  const results = useMemo(() => {
    let list = flights.filter(
      (f) =>
        selectedAirlines.includes(f.airline) &&
        f.price <= maxPrice &&
        selectedTimes.includes(bucketFor(f.departure))
    );

    if (sortBy === 'lowest') list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'highest') list = [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'earliest') {
      list = [...list].sort((a, b) => departureHour(a.departure) - departureHour(b.departure));
    }
    return list;
  }, [selectedAirlines, selectedTimes, maxPrice, sortBy]);

  function resetFilters() {
    setSelectedAirlines(AIRLINES);
    setSelectedTimes(TIME_BUCKETS.map((b) => b.value));
    setMaxPrice(MAX_PRICE_IN_DATA);
  }

  return (
    <div className="container section flights-page">
      <h1 className="text-headline-lg flights-header">
        Penerbangan {cityName(fromCode)} → {cityName(toCode)}
      </h1>
      <p className="text-body-md flights-subheader">{passengers} Penumpang · Kelas Ekonomi</p>

      <div className="flights-layout">
        <aside className="card flights-sidebar">
          <div className="flights-sidebar-header">
            <h3 className="text-headline-sm">Filter Hasil</h3>
            <button type="button" className="flights-reset" onClick={resetFilters}>
              Reset Filter
            </button>
          </div>

          <FilterCheckboxGroup
            title="Maskapai"
            options={AIRLINES.map((name) => ({ value: name, label: name }))}
            selected={selectedAirlines}
            onChange={setSelectedAirlines}
          />

          <FilterCheckboxGroup
            title="Waktu Keberangkatan"
            options={TIME_BUCKETS.map((b) => ({ value: b.value, label: b.label, hint: b.hint }))}
            selected={selectedTimes}
            onChange={setSelectedTimes}
          />

          <FilterPriceRange
            min={0}
            max={MAX_PRICE_IN_DATA}
            value={maxPrice}
            onChange={setMaxPrice}
          />
        </aside>

        <div className="flights-results">
          <div className="flights-toolbar">
            <span className="text-body-md flights-count">
              {loading ? 'Mencari penerbangan…' : `Ditemukan ${results.length} penerbangan`}
            </span>
            <div className="flights-sort">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={
                    'flights-sort-btn' + (sortBy === opt.value ? ' flights-sort-btn-active' : '')
                  }
                  onClick={() => setSortBy(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="flights-state-message">
              <span className="material-symbols-outlined flights-state-icon">flight</span>
              <p className="text-body-md">Mencari penerbangan terbaik untukmu…</p>
            </div>
          )}

          {!loading && results.length === 0 && (
            <div className="flights-state-message">
              <span className="flights-state-emoji">😔</span>
              <p className="text-headline-sm">Penerbangan tidak ditemukan.</p>
              <p className="text-body-md">
                Coba ubah tanggal, tujuan perjalanan, atau filter yang dipilih.
              </p>
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                Reset Filter
              </button>
            </div>
          )}

          {!loading &&
            results.map((flight) => (
              <FlightCard key={flight.id} flight={flight} passengers={passengers} />
            ))}
        </div>
      </div>
    </div>
  );
}

export default Flights;
