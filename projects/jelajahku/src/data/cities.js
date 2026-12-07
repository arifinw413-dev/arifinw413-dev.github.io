// Shared list of cities used by the flight "Dari/Ke" selects. Kept separate
// from data/destinations.js since that file is homepage marketing content,
// not a form data source.
const CITIES = [
  { code: 'CGK', name: 'Jakarta (CGK)' },
  { code: 'DPS', name: 'Bali (DPS)' },
  { code: 'SUB', name: 'Surabaya (SUB)' },
  { code: 'JOG', name: 'Yogyakarta (JOG)' },
  { code: 'KNO', name: 'Medan (KNO)' },
  { code: 'UPG', name: 'Makassar (UPG)' },
  { code: 'NRT', name: 'Tokyo (NRT)' },
  { code: 'BKK', name: 'Bangkok (BKK)' },
];

export default CITIES;
