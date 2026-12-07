import './FilterBar.css';

function formatRupiah(amount) {
  return 'Rp' + amount.toLocaleString('id-ID');
}

// A titled group of checkboxes, e.g. "Maskapai" or "Bintang Hotel".
// `options` is [{ value, label, hint }], `selected` is an array of values.
export function FilterCheckboxGroup({ title, options, selected, onChange }) {
  function toggle(value) {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  }

  return (
    <div className="filter-group">
      <h4 className="text-label-lg filter-group-title">{title}</h4>
      <div className="filter-group-options">
        {options.map((option) => (
          <label key={option.value} className="filter-checkbox">
            <input
              type="checkbox"
              checked={selected.includes(option.value)}
              onChange={() => toggle(option.value)}
            />
            <span className="filter-checkbox-label">{option.label}</span>
            {option.hint && <span className="filter-checkbox-hint">{option.hint}</span>}
          </label>
        ))}
      </div>
    </div>
  );
}

// Single-thumb "up to Rp X" price slider (simplified from Stitch's two-thumb
// range for a beginner-friendly implementation with plain <input type="range">).
export function FilterPriceRange({ title = 'Rentang Harga', min, max, value, onChange }) {
  return (
    <div className="filter-group">
      <h4 className="text-label-lg filter-group-title">{title}</h4>
      <input
        type="range"
        min={min}
        max={max}
        step={5000}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="filter-price-slider"
      />
      <div className="filter-price-labels">
        <span className="text-body-sm">{formatRupiah(min)}</span>
        <span className="text-label-md filter-price-current">maks. {formatRupiah(value)}</span>
      </div>
    </div>
  );
}
