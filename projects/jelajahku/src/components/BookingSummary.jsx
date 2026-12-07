import './BookingSummary.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

// Shown on both the Booking form (with a live total) and the Booking
// Success page (as a fixed summary of what was booked).
function BookingSummary({ product, qty, total }) {
  return (
    <div className="card booking-summary">
      <h3 className="text-headline-sm booking-summary-title">Ringkasan Pesanan</h3>

      <div className="booking-summary-product">
        <p className="text-headline-sm booking-summary-product-name">{product.name}</p>
        {product.subtitle && (
          <p className="text-body-sm booking-summary-product-subtitle">{product.subtitle}</p>
        )}
      </div>

      <div className="booking-summary-row">
        <span className="text-body-md">Harga Satuan</span>
        <span className="text-body-md tabular-nums">{formatRupiah(product.unitPrice)}</span>
      </div>
      <div className="booking-summary-row">
        <span className="text-body-md">Jumlah</span>
        <span className="text-body-md tabular-nums">
          {qty} {product.type === 'flight' ? 'Penumpang' : 'Orang'}
        </span>
      </div>

      <div className="booking-summary-total-row">
        <span className="text-headline-sm">Total</span>
        <span className="text-headline-lg tabular-nums booking-summary-total">
          {formatRupiah(total)}
        </span>
      </div>
    </div>
  );
}

export default BookingSummary;
