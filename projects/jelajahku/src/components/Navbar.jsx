import { useEffect, useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import './Navbar.css';

const NAV_LINKS = [
  { label: 'Pesawat', to: '/flights' },
  { label: 'Hotel', to: '/hotels' },
  { label: 'Tour', to: '/tours' },
  { label: 'Aktivitas', to: '/activities' },
];

function checkIsLoggedIn() {
  return localStorage.getItem('jelajahku_is_logged_in') === 'true';
}

function Navbar() {
  // Controls whether the mobile dropdown menu is open. Closed by default.
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(checkIsLoggedIn);

  // Login.jsx dispatches 'jelajahku-auth-change' after a successful mock
  // login; we dispatch it again below on logout. Listening here means the
  // Navbar updates instantly without a page reload or a Context.
  useEffect(() => {
    function syncLoginState() {
      setIsLoggedIn(checkIsLoggedIn());
    }
    window.addEventListener('jelajahku-auth-change', syncLoginState);
    window.addEventListener('storage', syncLoginState);
    return () => {
      window.removeEventListener('jelajahku-auth-change', syncLoginState);
      window.removeEventListener('storage', syncLoginState);
    };
  }, []);

  function handleLogout() {
    localStorage.removeItem('jelajahku_is_logged_in');
    window.dispatchEvent(new Event('jelajahku-auth-change'));
    setMenuOpen(false);
  }

  return (
    <header className="navbar">
      <div className="navbar-inner container">
        <Link to="/" className="navbar-logo" onClick={() => setMenuOpen(false)}>
          <Logo />
        </Link>

        {/* Desktop category pills */}
        <nav className="navbar-links" aria-label="Kategori utama">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                'navbar-link' + (isActive ? ' navbar-link-active' : '')
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="navbar-actions">
          {/* Decorative only — MVP has no real multi-currency/i18n (see PRD out-of-scope) */}
          <span className="navbar-locale">
            <span className="material-symbols-outlined navbar-locale-icon">
              language
            </span>
            IDR | ID
          </span>

          {isLoggedIn ? (
            <div className="navbar-account">
              <span className="navbar-account-label">👤 Akun</span>
              <button type="button" className="navbar-logout" onClick={handleLogout}>
                Logout
              </button>
            </div>
          ) : (
            <Link to="/login" className="navbar-login" onClick={() => setMenuOpen(false)}>
              Masuk / Login
            </Link>
          )}

          <button
            type="button"
            className="navbar-menu-toggle"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="material-symbols-outlined">
              {menuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <nav className="navbar-mobile-menu" aria-label="Kategori utama (mobile)">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                'navbar-mobile-link' + (isActive ? ' navbar-mobile-link-active' : '')
              }
            >
              {link.label}
            </NavLink>
          ))}

          {isLoggedIn ? (
            <button type="button" className="navbar-mobile-login navbar-mobile-logout" onClick={handleLogout}>
              Logout
            </button>
          ) : (
            <Link to="/login" className="navbar-mobile-login" onClick={() => setMenuOpen(false)}>
              Masuk / Login
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

export default Navbar;
