import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ChevronRight, ArrowLeft, BadgeCheck, AlertTriangle, PenLine, RefreshCw, Bookmark, Rocket, PackageX } from 'lucide-react';
import ProductGallery from '../components/products/ProductGallery';
import ProductSpecs from '../components/products/ProductSpecs';
import ListingCopy from '../components/products/ListingCopy';
import ChannelRouting from '../components/products/ChannelRouting';
import TikTokExportCard from '../components/products/TikTokExportCard';
import PricingCalculator from '../components/pricing/PricingCalculator';
import PublishStatus from '../components/pricing/PublishStatus';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Skeleton from '../components/common/Skeleton';
import { useAsync } from '../hooks/useAsync';
import { useListings } from '../hooks/useListings';
import { useProductPricing } from '../hooks/useProductPricing';
import { usePublish } from '../hooks/usePublish';
import { supplierService } from '../services';
import { describeStock } from '../utils/catalog';
import { formatRupiah } from '../utils/format';

function StockBadge({ product }) {
  const d = describeStock(product);
  if (d.status === 'out') return <Badge tone="error" icon={AlertTriangle}>Stock: Out of stock</Badge>;
  if (d.status === 'low') return <Badge tone="error" icon={AlertTriangle}>Stock: {d.label}</Badge>;
  if (d.status === 'unknown') return <Badge tone="neutral">Stock unknown</Badge>;
  return <Badge tone="success">Stock: {d.label}</Badge>;
}

function Content({ product }) {
  const navigate = useNavigate();
  const listings = useListings();
  const listing = listings[product.sku] || product.shopeeStatus;
  const calc = useProductPricing(product);
  const publish = usePublish(product, calc.pricing);
  const [flags, setFlags] = useState({ autoAdjust: true, stockShield: true });
  const supplierId = product.live ? product.sku : product.sku.replace(/\D/g, '').padEnd(6, '0').slice(0, 6) || '000000';

  const actions = (
    <>
      <Button variant="secondary" icon={RefreshCw} loading={publish.busy === 'sync'} disabled={!!publish.busy && publish.busy !== 'sync'} onClick={publish.syncSupplier}>
        Sync JKN
      </Button>
      <Button variant="secondary" icon={Bookmark} loading={publish.busy === 'draft'} disabled={!!publish.busy && publish.busy !== 'draft'} onClick={publish.saveDraft}>
        Save Draft
      </Button>
      <Button icon={Rocket} loading={publish.busy === 'publish'} disabled={!!publish.busy && publish.busy !== 'publish'} onClick={publish.pushToShopee}>
        {publish.busy === 'publish' ? 'Publishing...' : 'Push Shopee'}
      </Button>
    </>
  );

  return (
    <div className="flex flex-col gap-5 pb-16 md:pb-0">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 font-label-sm text-[11px] text-on-surface-variant">
        <Link to="/catalog" className="hover:text-primary">Products</Link>
        <ChevronRight size={12} />
        <Link to="/catalog" className="hover:text-primary">Supplier Catalog</Link>
        <ChevronRight size={12} />
        <span className="rounded bg-primary-fixed px-1.5 py-0.5 font-semibold text-on-primary-fixed">{product.sku}</span>
      </nav>

      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 lg:max-w-3xl">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Back to catalog" onClick={() => navigate('/catalog')} className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low">
              <ArrowLeft size={17} />
            </button>
            <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">Product Details &amp; Sync Config</h2>
            <Badge tone="demo">Demo</Badge>
          </div>
          <p className="mt-1 text-body-sm text-on-surface-variant">{product.name}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone="success" icon={BadgeCheck}>JKN verified supplier</Badge>
            <StockBadge product={product} />
            <Badge tone="warning" icon={PenLine}>
              Shopee: {listing === 'listed' ? 'Active' : listing === 'published_demo' ? 'Published (demo)' : listing === 'draft' ? 'Draft ready' : 'Not listed'}
            </Badge>
          </div>
        </div>
        <div className="hidden items-center gap-2 md:flex">{actions}</div>
        <div className="grid grid-cols-3 gap-2 md:hidden">{actions}</div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <ProductGallery product={product} supplierId={supplierId} />
          <ProductSpecs product={product} />
          <ListingCopy product={product} />
        </div>
        <div className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
          <PricingCalculator product={product} calc={calc} flags={flags} onFlags={setFlags} />
          <TikTokExportCard product={product} currentSellingPrice={calc.pricing.sellingPrice} />
          <PublishStatus listing={listing} busy={publish.busy} stepIndex={publish.stepIndex} />
          <ChannelRouting />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[3.75rem] z-30 flex items-center gap-2 border-t border-outline-variant/50 bg-surface-container-lowest/95 p-2.5 backdrop-blur-xl md:hidden">
        <Button variant="secondary" onClick={() => navigate('/catalog')}>Cancel</Button>
        <Button className="flex-1" icon={Rocket} loading={publish.busy === 'publish'} disabled={!!publish.busy && publish.busy !== 'publish'} onClick={publish.pushToShopee}>
          Push Shopee ({formatRupiah(calc.pricing.sellingPrice, { compact: true })})
        </Button>
      </div>
    </div>
  );
}

export default function ProductDetail() {
  const { sku } = useParams();
  const { data: product, loading } = useAsync(() => supplierService.getProduct(sku), [sku]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-16" />
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
      </div>
    );
  }
  if (!product) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
        <PackageX size={32} className="text-outline" />
        <h2 className="font-headline-md text-headline-md font-semibold">Product not found</h2>
        <p className="text-body-sm text-on-surface-variant">No supplier product has the SKU <span className="font-currency-tabular">{sku}</span>.</p>
        <Link to="/catalog" className="rounded-lg bg-primary px-3.5 py-2 font-label-sm text-label-md font-semibold text-on-primary">Back to Supplier Catalog</Link>
      </div>
    );
  }
  // key resets calculator state when navigating between products
  return <Content key={product.sku} product={product} />;
}
