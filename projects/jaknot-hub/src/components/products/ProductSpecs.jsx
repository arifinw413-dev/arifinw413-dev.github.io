import { Copy } from 'lucide-react';
import Card from '../common/Card';
import { useToast } from '../common/Toast';
import { copyText } from '../../utils/clipboard';
import { describeStock } from '../../utils/catalog';

function Field({ label, children, className = '' }) {
  return (
    <div className={`rounded-lg bg-surface-container-low p-3 ${className}`}>
      <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">{label}</span>
      <div className="mt-0.5 text-body-sm font-semibold text-on-surface">{children}</div>
    </div>
  );
}

export default function ProductSpecs({ product }) {
  const toast = useToast();
  const copyEndpoint = async () => {
    const ok = await copyText(product.endpoint);
    toast.show({ tone: ok ? 'success' : 'error', title: ok ? 'Endpoint copied' : 'Copy failed', body: ok ? product.endpoint : 'Select the text and copy it manually.' });
  };
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="grid grid-cols-2 gap-2">
        <Field label="Brand">{product.brand}</Field>
        <Field label="Supplier SKU"><span className="font-currency-tabular">{product.sku}</span></Field>
        {product.endpoint && (
          <Field label="Direct Jaknot Endpoint" className="col-span-2">
            <span className="flex items-center justify-between gap-2">
              {product.live ? (
                <a href={product.endpoint} target="_blank" rel="noopener noreferrer" className="truncate font-currency-tabular text-primary underline underline-offset-2">{product.endpoint.replace(/^https?:\/\//, '')}</a>
              ) : (
                <span className="truncate font-currency-tabular text-primary">{product.endpoint}</span>
              )}
              <button type="button" onClick={copyEndpoint} aria-label="Copy endpoint" className="text-outline hover:text-primary"><Copy size={14} /></button>
            </span>
          </Field>
        )}
        <Field label="Supplier Price"><span className="font-currency-tabular">Rp {product.supplierPrice.toLocaleString('id-ID')}</span></Field>
        <Field label="Supplier Stock">
          {(() => { const st = describeStock(product); return <span className={st.status === 'out' ? 'text-error' : st.status === 'low' ? 'text-amber-700' : st.status === 'unknown' ? 'text-outline' : 'text-tertiary'}>{st.label}</span>; })()}
        </Field>
        <Field label="Net Weight">{product.weightGrams != null ? `${product.weightGrams} grams` : 'Not provided'}</Field>
        <Field label="Form Factor">{product.dimensions}</Field>
        <Field label="Packaging Contents" className="col-span-2">
          <span className="font-normal">{[product.packaging || 'Retail box, bubble wrap', product.warranty].filter(Boolean).join(', ')}</span>
        </Field>
      </div>

      {Object.keys(product.specs).length > 0 && (
      <div>
        <h3 className="mb-1.5 font-label-sm text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">Specifications</h3>
        <dl className="divide-y divide-outline-variant/30 rounded-lg border border-outline-variant/40">
          {Object.entries(product.specs).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[8rem_1fr] gap-2 px-3 py-1.5 text-body-sm">
              <dt className="text-on-surface-variant">{k}</dt>
              <dd className="font-medium text-on-surface">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      )}
    </Card>
  );
}
