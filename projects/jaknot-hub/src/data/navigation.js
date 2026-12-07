/** Sidebar / mobile navigation. `ready: false` items render the "Coming soon" placeholder page. */
export const navSections = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', path: '/', icon: 'LayoutDashboard', ready: true },
      { label: 'AI Assistant', path: '/ai-assistant', icon: 'Bot', ready: true },
    ],
  },
  {
    title: 'Catalog',
    items: [
      { label: 'Supplier Catalog', path: '/catalog', icon: 'Boxes', ready: true },
      { label: 'My Products', path: '/products', icon: 'Package', ready: true },
      { label: 'Listings', path: '/listings', icon: 'Store', ready: true },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Pricing Rules', path: '/pricing', icon: 'Calculator', ready: true },
      { label: 'Inventory Sync', path: '/inventory', icon: 'Activity', ready: true },
      { label: 'Orders', path: '/orders', icon: 'Receipt', ready: false },
      { label: 'Shipping', path: '/shipping', icon: 'Truck', ready: false },
    ],
  },
  {
    title: 'Business',
    items: [
      { label: 'Analytics', path: '/analytics', icon: 'BarChart3', ready: false },
      { label: 'Finance', path: '/finance', icon: 'PiggyBank', ready: false },
      { label: 'Integrations', path: '/integrations', icon: 'Plug', ready: true },
      { label: 'Settings', path: '/settings', icon: 'Settings', ready: true },
    ],
  },
];

export const mobileTabs = [
  { label: 'Dashboard', path: '/', icon: 'LayoutDashboard' },
  { label: 'Catalog', path: '/catalog', icon: 'Boxes' },
  { label: 'Orders', path: '/orders', icon: 'Receipt' },
];

const allItems = navSections.flatMap((s) => s.items);

export function getPageTitle(pathname = '/') {
  if (/^\/catalog\/.+/.test(pathname)) return 'Product Details';
  const item = allItems.find((i) => i.path === pathname);
  return item ? item.label : 'JAKNOT HUB';
}
