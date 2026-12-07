/**
 * Demo supplier catalog (MOCK). Used only when the backend is offline.
 * In live mode the same shape is produced by services/supplierMapper.js from the database.
 */
const base = (p) => ({
  live: false,
  availability: p.stock > 0 ? 'in_stock' : 'out_of_stock',
  additionalCosts: 0,
  isNewToday: false,
  images: [],
  endpoint: `demo.jaknot.local/products/${p.sku}`,
  packaging: 'Retail box, bubble wrap',
  ...p,
});

export const supplierProducts = [
  base({
    sku: 'JKN-BAS-7712', name: 'Baseus 7-in-1 USB-C Hub 4K HDMI', brand: 'Baseus', category: 'Computer Accessories', kind: 'hub',
    supplierPrice: 289000, stock: 48, shopeeStatus: 'listed', tagline: 'Best seller', weightGrams: 95, dimensions: '112 x 38 x 15 mm', warranty: '12 bulan',
    description: 'USB-C hub 7 port untuk laptop dan tablet dengan output HDMI 4K.',
    features: ['1x HDMI 4K@30Hz output', '2x USB 3.0 5Gbps', '1x USB-C PD 100W pass-through', 'SD dan microSD card reader', 'Bodi aluminium alloy'],
    specs: { Interface: 'USB-C', 'HDMI Output': '4K@30Hz', 'USB Ports': '2x USB 3.0', 'Power Delivery': 'Up to 100W', Material: 'Aluminium alloy' },
    keywords: ['usb c hub', 'hub hdmi 4k', 'baseus hub', 'hub laptop'],
  }),
  base({
    sku: 'JKN-LOG-3301', name: 'Logitech M331 Silent Plus Wireless Mouse', brand: 'Logitech', category: 'Computer Accessories', kind: 'mouse',
    supplierPrice: 215000, stock: 126, shopeeStatus: 'listed', tagline: 'Silent click', weightGrams: 91, dimensions: '105 x 68 x 38 mm', warranty: '12 bulan',
    description: 'Mouse wireless 2.4GHz dengan klik senyap dan baterai tahan hingga 24 bulan.',
    features: ['Klik senyap 90% lebih pelan', 'Wireless 2.4GHz receiver nano', 'Sensor optik 1000 DPI', 'Baterai hingga 24 bulan'],
    specs: { Connectivity: '2.4GHz wireless', DPI: '1000', Battery: '1x AA', Color: 'Black' },
    keywords: ['mouse wireless', 'mouse silent', 'logitech m331', 'mouse kantor'],
  }),
  base({
    sku: 'JKN-RXS-5520', name: 'Rexus Daxa Air Wireless Gaming Mouse', brand: 'Rexus', category: 'Gaming Gear', kind: 'mouse',
    supplierPrice: 189000, stock: 7, shopeeStatus: 'not_listed', tagline: 'Low stock', weightGrams: 78, dimensions: '118 x 62 x 38 mm', warranty: '6 bulan', additionalCosts: 2000,
    description: 'Mouse gaming wireless ringan dengan sensor presisi dan RGB.',
    features: ['Sensor optik hingga 10.000 DPI', 'Wireless 2.4GHz dan kabel', 'Lampu RGB', 'Bobot hanya 78 gram'],
    specs: { Connectivity: '2.4GHz / USB cable', DPI: 'Up to 10000', Weight: '78 g', Lighting: 'RGB' },
    keywords: ['mouse gaming', 'mouse wireless gaming', 'rexus daxa', 'mouse rgb'],
  }),
  base({
    sku: 'JKN-FTC-2048', name: 'Fantech MK856 RGB Mechanical Keyboard', brand: 'Fantech', category: 'Gaming Gear', kind: 'keyboard',
    supplierPrice: 465000, stock: 33, shopeeStatus: 'not_listed', tagline: 'Hot-swap', weightGrams: 820, dimensions: '355 x 125 x 38 mm', warranty: '12 bulan',
    description: 'Keyboard mekanikal 87 tombol dengan switch hot-swap dan lampu RGB.',
    features: ['Switch mekanikal hot-swap', 'Layout TKL 87 tombol', 'Lampu RGB per tombol', 'Kabel USB-C detachable'],
    specs: { Layout: 'TKL 87 keys', Switch: 'Red linear (hot-swap)', Connection: 'USB-C wired', Lighting: 'RGB' },
    keywords: ['keyboard mechanical', 'keyboard gaming', 'fantech mk856', 'keyboard rgb'],
  }),
  base({
    sku: 'JKN-TPL-4410', name: 'TP-Link Archer C6 AC1200 Dual Band Router', brand: 'TP-Link', category: 'Networking', kind: 'router',
    supplierPrice: 389000, stock: 2, shopeeStatus: 'listed', tagline: 'Critical stock', weightGrams: 310, dimensions: '230 x 135 x 30 mm', warranty: '36 bulan',
    description: 'Router WiFi dual band AC1200 dengan 4 antena dan MU-MIMO.',
    features: ['Dual band 2.4GHz + 5GHz', 'Kecepatan hingga 1200 Mbps', '4 antena eksternal', 'MU-MIMO'],
    specs: { Standard: 'WiFi 5 (802.11ac)', Speed: '1200 Mbps', Antennas: '4 external', Ports: '4x LAN + 1x WAN' },
    keywords: ['router wifi', 'router dual band', 'tp link archer c6', 'router ac1200'],
  }),
  base({
    sku: 'JKN-TND-4421', name: 'Tenda AC6 AC1200 Smart Dual Band Router', brand: 'Tenda', category: 'Networking', kind: 'router',
    supplierPrice: 329000, stock: 54, shopeeStatus: 'not_listed', tagline: 'Value router', weightGrams: 280, dimensions: '210 x 120 x 28 mm', warranty: '36 bulan',
    description: 'Router WiFi AC1200 untuk rumah dan kantor kecil dengan setup mudah via aplikasi.',
    features: ['Dual band AC1200', '4 antena 5dBi', 'Setup lewat aplikasi', 'Mode repeater'],
    specs: { Standard: 'WiFi 5 (802.11ac)', Speed: '1200 Mbps', Antennas: '4 x 5dBi', Ports: '3x LAN + 1x WAN' },
    keywords: ['router tenda', 'router ac6', 'router murah', 'wifi router'],
  }),
  base({
    sku: 'JKN-SAM-6105', name: 'Samsung 980 500GB NVMe M.2 SSD', brand: 'Samsung', category: 'Storage Hardware', kind: 'ssd',
    supplierPrice: 899000, stock: 3, shopeeStatus: 'listed', tagline: 'Fast NVMe', weightGrams: 9, dimensions: '80 x 22 x 2.3 mm', warranty: '60 bulan',
    description: 'SSD NVMe M.2 PCIe 3.0 dengan kecepatan baca hingga 3.100 MB/s.',
    features: ['Baca hingga 3.100 MB/s', 'Tulis hingga 2.600 MB/s', 'Form factor M.2 2280', 'Garansi resmi 5 tahun'],
    specs: { Capacity: '500 GB', Interface: 'PCIe 3.0 x4 NVMe', 'Form Factor': 'M.2 2280', 'Read Speed': '3100 MB/s' },
    keywords: ['ssd nvme', 'ssd samsung 980', 'ssd 500gb', 'ssd m2'],
  }),
  base({
    sku: 'JKN-WDC-6120', name: 'WD Blue SA510 1TB SATA SSD', brand: 'Western Digital', category: 'Storage Hardware', kind: 'ssd',
    supplierPrice: 1180000, stock: 21, shopeeStatus: 'listed', tagline: 'Upgrade laptop lama', weightGrams: 41, dimensions: '100 x 70 x 7 mm', warranty: '36 bulan',
    description: 'SSD SATA 2.5 inci 1TB untuk upgrade laptop dan PC lama.',
    features: ['Kapasitas 1TB', 'Baca hingga 560 MB/s', 'Form factor 2.5 inci', 'Hemat daya'],
    specs: { Capacity: '1 TB', Interface: 'SATA III 6Gb/s', 'Form Factor': '2.5 inch', 'Read Speed': '560 MB/s' },
    keywords: ['ssd sata', 'ssd 1tb', 'wd blue ssd', 'ssd laptop'],
  }),
  base({
    sku: 'JKN-LOG-7301', name: 'Logitech C270 HD Webcam 720p', brand: 'Logitech', category: 'Computer Accessories', kind: 'webcam',
    supplierPrice: 399000, stock: 0, shopeeStatus: 'listed', tagline: 'Out of stock', weightGrams: 75, dimensions: '71 x 32 x 67 mm', warranty: '24 bulan',
    description: 'Webcam HD 720p dengan mikrofon bawaan untuk meeting dan kelas online.',
    features: ['Video HD 720p 30fps', 'Mikrofon mono bawaan', 'Koreksi cahaya otomatis', 'Plug and play USB'],
    specs: { Resolution: '1280 x 720', 'Frame Rate': '30 fps', Microphone: 'Built-in mono', Connection: 'USB 2.0' },
    keywords: ['webcam hd', 'webcam logitech c270', 'webcam meeting', 'kamera laptop'],
  }),
  base({
    sku: 'JKN-BAS-8814', name: 'Baseus Bowie H1 Wireless ANC Headphones', brand: 'Baseus', category: 'Audio', kind: 'headset',
    supplierPrice: 459000, stock: 62, shopeeStatus: 'not_listed', tagline: 'ANC under 500K', weightGrams: 260, dimensions: '190 x 170 x 80 mm', warranty: '12 bulan', isNewToday: true,
    description: 'Headphone Bluetooth over-ear dengan noise cancelling dan baterai hingga 70 jam.',
    features: ['Active noise cancelling hingga 40 dB', 'Bluetooth 5.2', 'Baterai hingga 70 jam', 'Mode kabel 3.5mm'],
    specs: { Type: 'Over-ear', Bluetooth: '5.2', Battery: 'Up to 70 h', ANC: 'Up to 40 dB' },
    keywords: ['headphone anc', 'headphone bluetooth', 'baseus bowie h1', 'headphone wireless'],
  }),
  base({
    sku: 'JKN-RXS-8830', name: 'Rexus Thundervox HX1 Gaming Headset', brand: 'Rexus', category: 'Gaming Gear', kind: 'headset',
    supplierPrice: 279000, stock: 0, shopeeStatus: 'not_listed', tagline: 'Out of stock', weightGrams: 310, dimensions: '200 x 190 x 90 mm', warranty: '6 bulan',
    description: 'Headset gaming dengan mikrofon boom dan surround 7.1 virtual.',
    features: ['Surround 7.1 virtual', 'Mikrofon boom fleksibel', 'Lampu RGB', 'Koneksi USB'],
    specs: { Driver: '50 mm', Surround: 'Virtual 7.1', Connection: 'USB', Lighting: 'RGB' },
    keywords: ['headset gaming', 'headset rexus', 'headset 7.1', 'headset usb'],
  }),
  base({
    sku: 'JKN-CLM-9102', name: 'Cooler Master NotePal X-Slim Cooling Pad', brand: 'Cooler Master', category: 'Gadget Accessories', kind: 'cooling',
    supplierPrice: 329000, stock: 17, shopeeStatus: 'not_listed', tagline: 'Slim 200mm fan', weightGrams: 650, dimensions: '350 x 265 x 35 mm', warranty: '12 bulan', isNewToday: true,
    description: 'Cooling pad tipis untuk laptop hingga 17 inci dengan kipas 200 mm yang senyap.',
    features: ['Kipas 200 mm senyap', 'Muat laptop hingga 17 inci', 'Desain tipis', 'Daya dari port USB'],
    specs: { 'Fan Size': '200 mm', 'Max Laptop Size': '17 inch', Power: 'USB 5V', Material: 'Aluminium mesh' },
    keywords: ['cooling pad laptop', 'kipas laptop', 'cooler master notepal', 'pendingin laptop'],
  }),
  base({
    sku: 'JKN-UGR-3702', name: 'UGREEN HDMI to VGA Converter with Audio', brand: 'UGREEN', category: 'Cables & Converters', kind: 'cable',
    supplierPrice: 129000, stock: 89, shopeeStatus: 'listed', tagline: 'Plug and play', weightGrams: 48, dimensions: '60 x 30 x 14 mm', warranty: '12 bulan',
    description: 'Konverter HDMI ke VGA dengan output audio 3.5mm untuk proyektor dan monitor lama.',
    features: ['HDMI ke VGA 1080p', 'Output audio 3.5mm', 'Plug and play', 'Tanpa driver'],
    specs: { Input: 'HDMI', Output: 'VGA + 3.5mm audio', Resolution: '1920 x 1080', Cable: '15 cm' },
    keywords: ['converter hdmi vga', 'hdmi to vga', 'ugreen converter', 'kabel proyektor'],
  }),
  base({
    sku: 'JKN-BAS-3715', name: 'Baseus USB-C to USB-C 100W Cable 2m', brand: 'Baseus', category: 'Cables & Converters', kind: 'cable',
    supplierPrice: 79000, stock: 240, shopeeStatus: 'listed', tagline: 'Fast charge', weightGrams: 55, dimensions: '2000 mm', warranty: '6 bulan',
    description: 'Kabel USB-C ke USB-C 2 meter mendukung pengisian cepat hingga 100W.',
    features: ['Power Delivery hingga 100W', 'Panjang 2 meter', 'Transfer data 480 Mbps', 'Kabel anti kusut'],
    specs: { Connector: 'USB-C to USB-C', Power: 'Up to 100W', Length: '2 m', 'Data Speed': '480 Mbps' },
    keywords: ['kabel usb c', 'kabel 100w', 'baseus cable', 'kabel charger'],
  }),
  base({
    sku: 'JKN-BAS-9901', name: 'Baseus 65W GaN Fast Charger 3 Port', brand: 'Baseus', category: 'Gadget Accessories', kind: 'box',
    supplierPrice: 299000, stock: 71, shopeeStatus: 'not_listed', tagline: 'Compact GaN', weightGrams: 140, dimensions: '60 x 60 x 30 mm', warranty: '12 bulan',
    description: 'Charger GaN 65W dengan 2 port USB-C dan 1 port USB-A untuk laptop dan ponsel.',
    features: ['Daya total 65W', '2x USB-C + 1x USB-A', 'Teknologi GaN', 'Ukuran ringkas'],
    specs: { Output: '65W max', Ports: '2x USB-C, 1x USB-A', Technology: 'GaN', Input: '100-240V' },
    keywords: ['charger gan', 'charger 65w', 'baseus charger', 'charger laptop'],
  }),
];

export const getSupplierProductBySku = (sku) => supplierProducts.find((p) => p.sku === sku);

/** Supplier-wide figures shown in the demo "Catalog Metric Stream" (the sample above is only a small part). */
export const supplierCatalogMetrics = {
  totalSkus: 14820,
  availableStock: 12346,
  outOfStock: 2474,
  newToday: 38,
};
