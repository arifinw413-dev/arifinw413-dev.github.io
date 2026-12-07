import { Search, X, ChevronDown, Tag, ArrowUpDown, Percent, Package, RotateCcw, Download } from 'lucide-react';
import Card from '../common/Card';
import { CATEGORIES, STOCK_FILTERS, PROFIT_FILTERS, SORT_OPTIONS } from '../../utils/catalog';
import { TIKTOK_FILTERS } from '../../utils/tiktok';

export function Select({ icon: Icon, value, onChange, options, label }) {
  return (
    <label className="relative flex min-w-[9.5rem] flex-1 items-center sm:flex-none">
      <Icon size={14} className="pointer-events-none absolute left-2.5 text-primary" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full appearance-none rounded-lg border border-outline-variant bg-surface-container-low py-0 pl-8 pr-7 font-label-sm text-label-sm font-medium text-on-surface outline-none focus:border-primary-container focus:shadow-[0_0_0_3px_rgba(37,99,235,0.12)]"
      >
        {options.map((o) => (
          <option key={o.value ?? o} value={o.value ?? o}>
            {o.label ?? o}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2 text-outline" />
    </label>
  );
}

export default function CatalogFilters({ filters, onFilters, sort, onSort, onReset, categories = CATEGORIES }) {
  const dirty = filters.query || filters.category !== 'All Categories' || filters.stock !== 'all' || filters.minProfit > 0 || (filters.tiktok || 'all') !== 'all';
  return (
    <Card className="flex flex-col gap-3 p-3.5">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => onFilters({ query: e.target.value })}
          placeholder="Search product name, SKU, or brand..."
          aria-label="Search products"
          className="h-10 w-full rounded-lg border border-outline-variant bg-white pl-9 pr-9 text-body-sm outline-none placeholder:text-slate-400 focus:border-primary-container focus:shadow-[0_0_0_3px_rgba(37,99,235,0.12)] [&::-webkit-search-cancel-button]:hidden"
        />
        {filters.query && (
          <button type="button" aria-label="Clear search" onClick={() => onFilters({ query: '' })} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface">
            <X size={15} />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select icon={Tag} label="Category" value={filters.category} onChange={(v) => onFilters({ category: v })} options={categories} />
        <Select icon={Package} label="Stock" value={filters.stock} onChange={(v) => onFilters({ stock: v })} options={STOCK_FILTERS} />
        <Select icon={Percent} label="Minimum profit" value={filters.minProfit} onChange={(v) => onFilters({ minProfit: Number(v) })} options={PROFIT_FILTERS} />
        <Select icon={Download} label="TikTok status" value={filters.tiktok || 'all'} onChange={(v) => onFilters({ tiktok: v })} options={TIKTOK_FILTERS} />
        <Select icon={ArrowUpDown} label="Sort by" value={sort} onChange={onSort} options={SORT_OPTIONS} />
        {dirty && (
          <button type="button" onClick={onReset} className="flex h-9 items-center gap-1 rounded-lg px-2 font-label-sm text-label-sm font-semibold text-primary hover:bg-primary-fixed/50">
            <RotateCcw size={13} /> Reset
          </button>
        )}
      </div>
    </Card>
  );
}
