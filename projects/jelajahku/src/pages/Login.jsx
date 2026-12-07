import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Login.css';

// Mock credentials — there's no backend yet, so this is the only "account"
// that can log in for now.
const DEMO_EMAIL = 'demo@jelajahku.com';
const DEMO_PASSWORD = '123456';

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showRegisterNote, setShowRegisterNote] = useState(false);

  // Protected behavior: if already logged in, /login just bounces to home.
  useEffect(() => {
    if (localStorage.getItem('jelajahku_is_logged_in') === 'true') {
      navigate('/', { replace: true });
    }
  }, [navigate]);

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};

    if (!email.trim()) {
      nextErrors.email = 'Tolong masukkan email.';
    } else if (!isValidEmail(email.trim())) {
      nextErrors.email = 'Format email tidak valid.';
    }

    if (!password) {
      nextErrors.password = 'Tolong masukkan password.';
    } else if (password.length < 6) {
      nextErrors.password = 'Password minimal 6 karakter.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);

    if (email.trim() === DEMO_EMAIL && password === DEMO_PASSWORD) {
      localStorage.setItem('jelajahku_is_logged_in', 'true');
      // Navbar lives in a different component (inside Layout), so it won't
      // know login state changed unless we tell it. A custom event lets
      // Navbar react immediately without a page reload or a Context.
      window.dispatchEvent(new Event('jelajahku-auth-change'));
      navigate('/');
    } else {
      setErrors({ form: 'Email atau password salah.' });
      setIsSubmitting(false);
    }
  }

  return (
    <div className="container login-page">
      <div className="card login-card">
        <h1 className="text-headline-lg login-title">Masuk ke JelajahKu</h1>
        <p className="text-body-md login-subtitle">Login untuk melanjutkan perjalananmu</p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="login-field">
            <label className="text-label-lg" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              placeholder="Masukkan email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {errors.email && <p className="login-error">⚠️ {errors.email}</p>}
          </div>

          <div className="login-field">
            <label className="text-label-lg" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errors.password && <p className="login-error">⚠️ {errors.password}</p>}
          </div>

          {errors.form && <p className="login-error login-error-form">⚠️ {errors.form}</p>}

          <button type="submit" className="btn btn-primary login-submit" disabled={isSubmitting}>
            {isSubmitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <p className="text-body-sm login-register-note">
          Belum punya akun?{' '}
          <button
            type="button"
            className="login-register-placeholder"
            onClick={() => setShowRegisterNote(true)}
          >
            Daftar
          </button>
        </p>
        {showRegisterNote && (
          <p className="text-body-sm login-register-hint">
            Fitur pendaftaran akun belum tersedia di versi ini.
          </p>
        )}

        <p className="text-body-sm login-demo-hint">Demo: demo@jelajahku.com / 123456</p>
      </div>
    </div>
  );
}

export default Login;
