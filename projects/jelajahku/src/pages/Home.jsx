import { Link } from 'react-router-dom';

import Hero from '../components/Hero.jsx';
import PromoCard from '../components/PromoCard.jsx';
import DestinationCard from '../components/DestinationCard.jsx';
import TourCard from '../components/TourCard.jsx';
import ActivityCard from '../components/ActivityCard.jsx';

import promos from '../data/promos.js';
import destinations from '../data/destinations.js';
import tours from '../data/tours.js';
import activities from '../data/activities.js';

import './Home.css';

function SectionHeading({ title, subtitle, seeAllTo }) {
  return (
    <div className="home-section-heading">
      <div>
        <h2 className="text-headline-lg home-section-title">{title}</h2>
        <p className="text-body-md home-section-subtitle">{subtitle}</p>
      </div>
      {seeAllTo && (
        <Link to={seeAllTo} className="home-section-see-all">
          Lihat Semua →
        </Link>
      )}
    </div>
  );
}

function Home() {
  return (
    <>
      <Hero />

      <section id="promo" className="container section home-section">
        <SectionHeading
          title="Promo & Penawaran"
          subtitle="Nikmati diskon dan harga spesial untuk liburanmu"
          seeAllTo="/tours"
        />
        <div className="home-grid home-grid-3">
          {promos.map((promo) => (
            <PromoCard key={promo.id} promo={promo} />
          ))}
        </div>
      </section>

      <section className="container section home-section">
        <SectionHeading
          title="Destinasi Populer"
          subtitle="Pilih kota atau tempat favorit wisatawan"
        />
        <div className="home-grid home-grid-3">
          {destinations.map((destination) => (
            <DestinationCard key={destination.id} destination={destination} />
          ))}
        </div>
      </section>

      <section className="container section home-section">
        <SectionHeading
          title="Paket Tour Pilihan"
          subtitle="Liburan tanpa ribet dengan rencana perjalanan terbaik"
          seeAllTo="/tours"
        />
        <div className="home-grid home-grid-4">
          {tours.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      </section>

      <section className="container section home-section">
        <SectionHeading
          title="Aktivitas Populer"
          subtitle="Tiket masuk, wahana rekreasi, dan tur lokal seru"
          seeAllTo="/activities"
        />
        <div className="home-grid home-grid-4">
          {activities.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))}
        </div>
      </section>

      
    </>
  );
}

export default Home;
