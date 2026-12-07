import { useSearchParams } from 'react-router-dom';

import ActivityCard from '../components/ActivityCard.jsx';
import activities from '../data/activities.js';
import './Activities.css';

function Activities() {
  const [searchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').toLowerCase().trim();

  const results = query
    ? activities.filter(
        (a) =>
          a.name.toLowerCase().includes(query) ||
          a.tagline.toLowerCase().includes(query) ||
          a.location.toLowerCase().includes(query)
      )
    : activities;

  return (
    <div className="container section activities-page">
      <h1 className="text-headline-lg activities-header">Aktivitas Wisata</h1>
      <p className="text-body-md activities-subheader">
        {query ? `Hasil pencarian untuk "${query}"` : 'Tiket masuk, wahana rekreasi, dan tur lokal seru'}
      </p>

      {results.length === 0 ? (
        <div className="activities-empty">
          <span className="activities-empty-emoji">😔</span>
          <p className="text-headline-sm">Aktivitas tidak ditemukan.</p>
          <p className="text-body-md">Coba kata kunci pencarian yang lain.</p>
        </div>
      ) : (
        <div className="activities-grid">
          {results.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Activities;
