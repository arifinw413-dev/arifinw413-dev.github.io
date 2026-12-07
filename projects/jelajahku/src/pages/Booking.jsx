import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import BookingSummary from '../components/BookingSummary.jsx';
import './Booking.css';

function generateBookingId() {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  const sequence = String(Math.floor(Math.random() * 900) + 100); // 3-digit
  return `JLK-${y}${m}${d}-${sequence}`;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function Booking() {
  const location = useLocation();
  const navigate = useNavigate();
  const passedState = location.state;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [qty, setQty] = useState(passedState?.qty || 1);
  const [errors, setErrors] = useState({});

  // No backend/cart — if someone lands here directly (refresh, back button,
  // typed URL) there's no product to book. Show a friendly way back instead
  // of crashing on a missing product.
  if (!passedState?.product) {
    return (
      <div className="container section booking-empty">
        <span className="booking-empty-emoji">🧳</span>
        <p className="text-headline-sm">Belum ada produk yang dipilih.</p>
        <p className="text-body-md">
          Silakan pilih penerbangan, hotel, tour, atau aktivitas terlebih dahulu.
        </p>
        <Link to="/" className="btn btn-primary">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const { product } = passedState;
  const total = product.unitPrice * qty;

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!fullName.trim()) nextErrors.fullName = 'Nama lengkap wajib diisi';
    if (!email.trim()) {
      nextErrors.email = 'Email wajib diisi';
    } else if (!isValidEmail(email.trim())) {
      nextErrors.email = 'Format email tidak valid';
    }
    if (!phone.trim()) nextErrors.phone = 'Nomor HP wajib diisi';
    if (!qty || qty < 1) nextErrors.qty = 'Jumlah orang minimal 1';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    navigate('/success', {
      state: {
        bookingId: generateBookingId(),
        product,
        qty,
        total,
        customer: { fullName: fullName.trim(), email: email.trim(), phone: phone.trim() },
      },
    });
  }

  return (
    <div className="container section booking-page">
      <h1 className="text-headline-lg booking-header">Data Pemesan</h1>
      <p className="text-body-md booking-subheader">
        Lengkapi data berikut untuk melanjutkan pemesanan.
      </p>

      <div className="booking-layout">
        <form className="card booking-form" onSubmit={handleSubmit} noValidate>
          <div className="booking-field">
            <label className="text-label-lg" htmlFor="fullName">
              Nama Lengkap
            </label>
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Sesuai identitas (KTP/Paspor)"
            />
            {errors.fullName && <p className="booking-error">⚠️ {errors.fullName}</p>}
          </div>

          <div className="booking-field">
            <label className="text-label-lg" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
            />
            {errors.email && <p className="booking-error">⚠️ {errors.email}</p>}
          </div>

          <div className="booking-field">
            <label className="text-label-lg" htmlFor="phone">
              Nomor HP
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
            />
            {errors.phone && <p className="booking-error">⚠️ {errors.phone}</p>}
          </div>

          <div className="booking-field">
            <label className="text-label-lg" htmlFor="qty">
              Jumlah Orang
            </label>
            <input
              id="qty"
              type="number"
              min="1"
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
            />
            {errors.qty && <p className="booking-error">⚠️ {errors.qty}</p>}
          </div>

          <button type="submit" className="btn btn-booking booking-submit">
            Lanjutkan →
          </button>
        </form>

        <BookingSummary product={product} qty={qty} total={total} />
      </div>
    </div>
  );
}

export default Booking;
