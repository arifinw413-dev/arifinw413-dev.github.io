import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import TourCard from '../components/TourCard.jsx';
import tours from '../data/tours.js';
import './Tours.css';

const CATEGORIES = ['Semua', 'Indonesia', 'Asia'];

function Tours() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'Semua';
  const [category, setCategory] = useState(
    CATEGORIES.includes(initialCategory) ? initialCategory : 'Semua'
  );

  const results = category === 'Semua' ? tours : tours.filter((t) => t.category === category);

  return (
    <div className="container section tours-page">
      <h1 className="text-headline-lg tours-header">Paket Tour</h1>
      <p className="text-body-md tours-subheader">
        Liburan tanpa ribet dengan rencana perjalanan terbaik
      </p>

      <div className="tours-category-tabs">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={'tours-category-tab' + (category === cat ? ' tours-category-tab-active' : '')}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {results.length === 0 ? (
        <div className="tours-empty">
          <span className="tours-empty-emoji">😔</span>
          <p className="text-headline-sm">Paket tour tidak ditemukan.</p>
          <p className="text-body-md">Coba pilih kategori lain.</p>
        </div>
      ) : (
        <div className="tours-grid">
          {results.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Tours;
