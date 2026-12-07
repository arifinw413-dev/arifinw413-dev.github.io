import SearchWidget from './SearchWidget.jsx';
import './Hero.css';
//ini cover banner beranda hero y
const HERO_IMAGE = '/assets/cover_beranda_banner.jpg';

function Hero() {
  return (
    <section className="hero">
      <div className="hero-image-wrap">
        <img src={HERO_IMAGE} alt="" className="hero-image" />
        <div className="hero-image-overlay" />
      </div>

      <div className="container hero-content">
        <span className="hero-eyebrow">Partner Perjalanan Terpercaya Indonesia</span>
        <h1 className="text-display-hero hero-title">Jelajahi Dunia, Ciptakan Cerita</h1>
        <p className="text-body-lg hero-subtitle">
          Temukan penerbangan, hotel, tour, dan aktivitas untuk perjalananmu dengan
          proses pemesanan yang aman, cepat, dan transparan.
        </p>
      </div>

      <div className="container hero-search-wrap">
        <SearchWidget />
      </div>
    </section>
  );
}

export default Hero;
