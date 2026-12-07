import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, ChevronRight, User, ShoppingCart, Truck, CheckCircle2, CheckCheck } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import Skeleton from '../common/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../common/Toast';
import { orderService } from '../../services';
import { formatRupiah } from '../../utils/format';
import { classNames } from '../../utils/format';

const STATUS = {
  needs_checkout: { label: 'Needs Checkout', cls: 'bg-error-container text-on-error-container' },
  processing: { label: 'Processing', cls: 'bg-primary-fixed text-on-primary-fixed' },
  shipped: { label: 'Shipped', cls: 'bg-secondary-container text-on-secondary-container', icon: Truck },
  completed: { label: 'Completed', cls: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant', icon: CheckCircle2 },
};

function OrderCard({ order, onCheckout, checkingOut, onTrack }) {
  const s = STATUS[order.status];
  const StatusIcon = s.icon;
  return (
    <Card className="flex flex-col gap-2 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-currency-tabular text-currency-tabular font-bold text-primary">{order.id}</span>
          <span className="block font-label-sm text-[11px] text-on-surface-variant">Shopee ID: {order.shopeeId}</span>
        </div>
        <span className={classNames('inline-flex items-center gap-1 rounded px-2 py-0.5 font-label-sm text-[11px] font-semibold', s.cls)}>
          {StatusIcon && <StatusIcon size={11} />}
          {s.label}
        </span>
      </div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-title-sm text-title-sm font-semibold text-on-surface">{order.product}</p>
          <p className="mt-0.5 flex items-center gap-1 font-label-sm text-[11px] text-on-surface-variant">
            <User size={11} /> {order.customer} · {order.city}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-currency-tabular text-currency-tabular font-semibold text-on-surface">{formatRupiah(order.total)}</p>
          <p className="font-currency-tabular text-[11px] font-semibold text-tertiary">+{formatRupiah(order.profit)} profit</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-outline-variant/30 pt-2">
        {order.status === 'needs_checkout' && (
          <>
            <span className="font-label-sm text-[11px] text-on-surface-variant">{order.time}</span>
            <Button size="sm" icon={ShoppingCart} loading={checkingOut} onClick={() => onCheckout(order)}>
              Instant JKN Checkout
            </Button>
          </>
        )}
        {order.status === 'processing' && (
          <>
            <span className="font-label-sm text-[11px] text-on-surface-variant">{order.note}</span>
            <span className="shrink-0 font-label-sm text-[11px] font-semibold text-primary">{order.action || 'Awaiting Resi'}</span>
          </>
        )}
        {order.status === 'shipped' && (
          <>
            <span className="font-label-sm text-[11px] text-on-surface-variant">
              {order.courier}: <span className="font-currency-tabular">{order.tracking}</span>
            </span>
            <button type="button" onClick={() => onTrack(order)} className="font-label-sm text-[11px] font-semibold text-primary underline underline-offset-2">
              Track
            </button>
          </>
        )}
        {order.status === 'completed' && (
          <>
            <span className="flex items-center gap-1 font-label-sm text-[11px] text-tertiary">
              <CheckCheck size={12} /> {order.note}
            </span>
            <span className="font-label-sm text-[11px] text-outline">{order.time}</span>
          </>
        )}
      </div>
    </Card>
  );
}

export default function RecentOrders() {
  const { data, loading } = useAsync(() => orderService.getRecentOrders(), []);
  const [overrides, setOverrides] = useState({});
  const [busyId, setBusyId] = useState(null);
  const toast = useToast();

  const orders = (data || []).map((o) => ({ ...o, ...(overrides[o.id] || {}) }));

  const checkout = async (order) => {
    setBusyId(order.id);
    await new Promise((r) => setTimeout(r, 900));
    setOverrides((s) => ({
      ...s,
      [order.id]: { status: 'processing', note: 'Supplier order simulated (demo)', action: 'Awaiting Resi' },
    }));
    setBusyId(null);
    toast.show({ tone: 'warning', title: 'DEMO: checkout simulated', body: `${order.id} was not sent to JakartaNotebook.` });
  };
  const track = (order) =>
    toast.show({ tone: 'info', title: `Tracking ${order.tracking} (demo)`, body: 'Courier tracking is not connected yet.' });

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Receipt size={17} className="text-secondary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Recent Orders Queue</h2>
        </div>
        <Link to="/orders" className="flex items-center font-label-sm text-label-sm font-semibold text-primary">
          View 24 All <ChevronRight size={14} />
        </Link>
      </div>
      <div className="mt-1 flex flex-col gap-2">
        {loading && <Skeleton className="h-32" />}
        {orders.map((o) => (
          <OrderCard key={o.id} order={o} onCheckout={checkout} checkingOut={busyId === o.id} onTrack={track} />
        ))}
      </div>
    </section>
  );
}
