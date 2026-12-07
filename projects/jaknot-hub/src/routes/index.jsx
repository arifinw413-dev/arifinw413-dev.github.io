import { Route, Routes } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import Dashboard from '../pages/Dashboard';
import SupplierCatalog from '../pages/SupplierCatalog';
import ProductDetail from '../pages/ProductDetail';
import MyProducts from '../pages/MyProducts';
import Listings from '../pages/Listings';
import PricingRules from '../pages/PricingRules';
import InventorySync from '../pages/InventorySync';
import Integrations from '../pages/Integrations';
import Settings from '../pages/Settings';
import AIAssistant from '../pages/AIAssistant';
import ComingSoon from '../pages/ComingSoon';
import NotFound from '../pages/NotFound';
import { navSections } from '../data/navigation';

const placeholderPaths = navSections.flatMap((s) => s.items).filter((i) => !i.ready).map((i) => i.path);

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="catalog" element={<SupplierCatalog />} />
        <Route path="catalog/:sku" element={<ProductDetail />} />
        <Route path="products" element={<MyProducts />} />
        <Route path="listings" element={<Listings />} />
        <Route path="pricing" element={<PricingRules />} />
        <Route path="inventory" element={<InventorySync />} />
        <Route path="integrations" element={<Integrations />} />
        <Route path="settings" element={<Settings />} />
        <Route path="ai-assistant" element={<AIAssistant />} />
        {placeholderPaths.map((path) => (
          <Route key={path} path={path.slice(1)} element={<ComingSoon />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
