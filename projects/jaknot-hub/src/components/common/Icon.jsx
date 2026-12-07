import {
  LayoutDashboard, Boxes, Package, Store, Calculator, Activity, Receipt,
  Truck, BarChart3, PiggyBank, Plug, Settings, Bot,
} from 'lucide-react';

/** Resolves the icon names used in data/navigation.js. */
const MAP = { LayoutDashboard, Boxes, Package, Store, Calculator, Activity, Receipt, Truck, BarChart3, PiggyBank, Plug, Settings, Bot };

export default function Icon({ name, size = 18, className }) {
  const Cmp = MAP[name] || Package;
  return <Cmp size={size} className={className} />;
}
