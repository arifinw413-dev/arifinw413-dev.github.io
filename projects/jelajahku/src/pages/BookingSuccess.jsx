import { useLocation, Link } from 'react-router-dom';
import './BookingSuccess.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function BookingSuccess() {
  const location = useLocation();
  const state = location.state;

  // Same reasoning as Booking.jsx: no backend, so a direct/refreshed visit
  // to /success has nothing to show. Send the user back home instead of
  // rendering a broken confirmation.
  if (!state?.bookingId) {
    return (
      <div className="container section success-empty">
        <span className="success-empty-emoji">🧭</span>
        <p className="text-headline-sm">Tidak ada data booking untuk ditampilkan.</p>
        <Link to="/" className="btn btn-primary">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const { bookingId, product, qty, total, customer } = state;

  return (
    <div className="container section success-page">
      <div className="card success-card">
        <span className="success-emoji">🎉</span>
        <h1 className="text-headline-lg success-title">Booking Berhasil!</h1>
        <p className="text-body-md success-subtitle">
          Terima kasih, {customer.fullName}. Detail pemesananmu ada di bawah ini.
        </p>

        <div className="success-id-row">
          <span className="text-label-md">Booking ID</span>
          <span className="text-headline-sm tabular-nums success-id">{bookingId}</span>
        </div>

        <div className="success-details">
          <div className="success-detail-row">
            <span className="text-body-md">Produk</span>
            <span className="text-body-md success-detail-value">{product.name}</span>
          </div>
          <div className="success-detail-row">
            <span className="text-body-md">Jumlah</span>
            <span className="text-body-md success-detail-value tabular-nums">
              {qty} {product.type === 'flight' ? 'Penumpang' : 'Orang'}
            </span>
          </div>
          <div className="success-detail-row">
            <span className="text-body-md">Dipesan Atas Nama</span>
            <span className="text-body-md success-detail-value">{customer.fullName}</span>
          </div>
          <div className="success-detail-row">
            <span className="text-body-md">Email / No. HP</span>
            <span className="text-body-md success-detail-value">
              {customer.email} · {customer.phone}
            </span>
          </div>
        </div>

        <div className="success-total-row">
          <span className="text-headline-sm">Total</span>
          <span className="text-headline-lg tabular-nums success-total">
            {formatRupiah(total)}
          </span>
        </div>

        <div className="success-status">
          <span className="material-symbols-outlined success-status-icon">hourglass_top</span>
          Status: Menunggu Pembayaran
        </div>

        <p className="text-body-sm success-note">
          Ini adalah simulasi booking untuk keperluan pembelajaran. Belum ada transaksi atau
          pembayaran sungguhan yang diproses.
        </p>

        <Link to="/" className="btn btn-primary success-cta">
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}

export default BookingSuccess;
