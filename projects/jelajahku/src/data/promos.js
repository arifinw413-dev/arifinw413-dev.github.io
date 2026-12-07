// Homepage "Promo & Penawaran" section. Dummy only — no real voucher/coupon
// system (out of MVP scope per PRD).

const promos = [
  {
    id: 'promo-bali',
    badge: 'HEMAT 20%',
    title: 'Liburan ke Bali',
    description: 'Diskon hingga 20% untuk paket pantai putih, resort eksotis, dan wisata budaya Dewata.',
    footerNote: 'Berlaku s/d akhir bulan',
    linkLabel: 'Klaim Promo',
    linkTo: '/tours/explore-bali',
    //foto pada bar promo taruh disini
    image: '/assets/promo/P.jpg',
  },
  {
    id: 'promo-yogyakarta',
    badge: 'HARGA SPESIAL',
    title: 'Explore Yogyakarta',
    description: 'Paket tour keliling Candi Borobudur, Malioboro, dan kuliner legendaris.',
    footerNote: 'Slot terbatas',
    linkLabel: 'Lihat Paket',
    linkTo: '/tours/explore-yogyakarta',
    image: '/assets/promo/promo_liburan_jogja.jpg',
  },
  {
    id: 'promo-thailand',
    badge: 'BEST DEAL',
    title: 'Thailand Getaway',
    description: 'Eksplorasi pasar malam Chatuchak dan keindahan kuil ikonik Bangkok.',
    footerNote: 'Promo mingguan',
    linkLabel: 'Pesan Sekarang',
    linkTo: '/tours/bangkok-experience',
    image: '/assets/promo/promo_liburan_thailand.jpg',
  },
];

export default promos;
