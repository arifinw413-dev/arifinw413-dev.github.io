// Tourist activities — used by the Activities listing (/activities) and the
// homepage "Aktivitas Populer" section. Detail fields are used on the
// Activity Detail page (/activities/:id).
const activities = [
  {
    id: 'waterbom-bali',
    name: 'Waterbom Bali',
    tagline: 'Waterpark Terbaik di Asia',
    location: 'Kuta, Bali',
    rating: 4.7,
    reviewCount: 512,
    price: 250000,
    image: 'https://placehold.co/600x400/0284C7/FFFFFF?text=Waterbom+Bali',
    description:
      'Nikmati puluhan wahana seluncuran air kelas dunia di taman tropis seluas 3.8 hektar, cocok untuk keluarga maupun pencari adrenalin.',
    openingHours: '09:00 – 18:00',
  },
  {
    id: 'bali-zoo',
    name: 'Bali Zoo',
    tagline: 'Wisata Satwa Gianyar, Bali',
    location: 'Gianyar, Bali',
    rating: 4.5,
    reviewCount: 340,
    price: 150000,
    image: 'https://placehold.co/600x400/059669/FFFFFF?text=Bali+Zoo',
    description:
      'Berinteraksi langsung dengan beragam satwa dari Indonesia dan mancanegara dalam suasana taman hijau yang asri.',
    openingHours: '09:00 – 17:00',
  },
  {
    id: 'atv-bali-ride',
    name: 'ATV Bali Ride',
    tagline: 'Petualangan Offroad Seru',
    location: 'Ubud, Bali',
    rating: 4.8,
    reviewCount: 289,
    price: 350000,
    image: 'https://placehold.co/600x400/F97316/FFFFFF?text=ATV+Bali+Ride',
    description:
      'Pacu adrenalin menyusuri jalur sawah, sungai, dan hutan pedesaan Ubud dengan kendaraan ATV bersama instruktur berpengalaman.',
    openingHours: '08:00 – 16:00',
  },
  {
    id: 'candi-borobudur',
    name: 'Candi Borobudur',
    tagline: 'Tiket Masuk & Sunrise Tour',
    location: 'Magelang, Jawa Tengah',
    rating: 4.9,
    reviewCount: 890,
    price: 50000,
    image: 'https://placehold.co/600x400/0369A1/FFFFFF?text=Candi+Borobudur',
    description:
      'Saksikan matahari terbit dari candi Buddha terbesar di dunia, warisan budaya UNESCO yang megah dan penuh sejarah.',
    openingHours: '06:00 – 17:00',
  },
];

export default activities;
