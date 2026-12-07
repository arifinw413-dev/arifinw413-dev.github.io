import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import HotelCard from '../components/HotelCard.jsx';
import { FilterCheckboxGroup, FilterPriceRange } from '../components/FilterBar.jsx';
import hotels from '../data/hotels.js';

import './Hotels.css';

const MAX_PRICE_IN_DATA = Math.max(...hotels.map((h) => h.price));
const STAR_OPTIONS = [5, 4, 3];
const LOCATIONS = [...new Set(hotels.map((h) => h.location))];

const SORT_OPTIONS = [
  { value: 'popular', label: 'Rekomendasi Populer' },
  { value: 'lowest', label: 'Harga Terendah' },
  { value: 'rating', label: 'Rating Tertinggi' },
];

function Hotels() {
  const [searchParams] = useSearchParams();
  const destination = searchParams.get('destination') || 'Bali';
  const guests = Number(searchParams.get('guests')) || 2;

  const [loading, setLoading] = useState(true);
  const [selectedStars, setSelectedStars] = useState(STAR_OPTIONS);
  const [selectedLocations, setSelectedLocations] = useState(LOCATIONS);
  const [maxPrice, setMaxPrice] = useState(MAX_PRICE_IN_DATA);
  const [sortBy, setSortBy] = useState('popular');

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 400);
    return () => clearTimeout(timer);
  }, [destination]);

  const results = useMemo(() => {
    let list = hotels.filter(
      (h) =>
        selectedStars.includes(h.stars) &&
        selectedLocations.includes(h.location) &&
        h.price <= maxPrice
    );

    if (sortBy === 'lowest') list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'rating') list = [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [selectedStars, selectedLocations, maxPrice, sortBy]);

  function resetFilters() {
    setSelectedStars(STAR_OPTIONS);
    setSelectedLocations(LOCATIONS);
    setMaxPrice(MAX_PRICE_IN_DATA);
  }

  return (
    <div className="container section hotels-page">
      <h1 className="text-headline-lg hotels-header">Hotel &amp; Penginapan di {destination}</h1>
      <p className="text-body-md hotels-subheader">{guests} Tamu</p>

      <div className="hotels-layout">
        <aside className="card hotels-sidebar">
          <div className="hotels-sidebar-header">
            <h3 className="text-headline-sm">Filter Pencarian</h3>
            <button type="button" className="hotels-reset" onClick={resetFilters}>
              Reset
            </button>
          </div>

          <FilterPriceRange
            title="Rentang Harga (per malam)"
            min={0}
            max={MAX_PRICE_IN_DATA}
            value={maxPrice}
            onChange={setMaxPrice}
          />

          <FilterCheckboxGroup
            title="Bintang Hotel"
            options={STAR_OPTIONS.map((n) => ({ value: n, label: `Bintang ${n}` }))}
            selected={selectedStars}
            onChange={setSelectedStars}
          />

          <FilterCheckboxGroup
            title="Lokasi Populer"
            options={LOCATIONS.map((loc) => ({ value: loc, label: loc }))}
            selected={selectedLocations}
            onChange={setSelectedLocations}
          />
        </aside>

        <div className="hotels-results">
          <div className="hotels-toolbar">
            <span className="text-body-md hotels-count">
              {loading ? 'Mencari hotel…' : `Menampilkan ${results.length} Hotel di ${destination}`}
            </span>
            <div className="hotels-sort">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={
                    'hotels-sort-btn' + (sortBy === opt.value ? ' hotels-sort-btn-active' : '')
                  }
                  onClick={() => setSortBy(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="hotels-state-message">
              <span className="material-symbols-outlined hotels-state-icon">hotel</span>
              <p className="text-body-md">Mencari hotel terbaik untukmu…</p>
            </div>
          )}

          {!loading && results.length === 0 && (
            <div className="hotels-state-message">
              <span className="hotels-state-emoji">😔</span>
              <p className="text-headline-sm">Hotel tidak ditemukan.</p>
              <p className="text-body-md">Coba ubah filter harga, bintang, atau lokasi.</p>
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                Reset Filter
              </button>
            </div>
          )}

          {!loading && (
            <div className="hotels-grid">
              {results.map((hotel) => (
                <HotelCard key={hotel.id} hotel={hotel} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Hotels;
