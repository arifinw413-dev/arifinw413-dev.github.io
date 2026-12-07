// Popular destinations shown on the homepage. Clicking one is meant to help
// the user find relevant products — per PRD this does not need its own
// destination detail page in the MVP, so DestinationCard just links out to
// a relevant listing page (e.g. Tours filtered, or Hotels).
const destinations = [
  {
    id: 'bali',
    name: 'Bali',
    tagline: 'Pulau Dewata, pantai & budaya',
    listingCount: '480+ Akomodasi',
    image: '/assets/destinasi populer/dewata.jpg',
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    tagline: 'Candi Borobudur & Malioboro',
    listingCount: '655+ Akomodasi',
    image: '/assets/destinasi populer/jogja.jpg', 
  },
  {
    id: 'lombok',
    name: 'Lombok',
    tagline: 'Gili Trawangan & Mandalika',
    listingCount: '540+ Akomodasi',
    image: '/assets/destinasi populer/lombok.jpg',
  },
  {
    id: 'bandung',
    name: 'Bandung',
    tagline: 'Wisata alam sejuk & kuliner',
    listingCount: '940+ Akomodasi',
    image: '/assets/destinasi populer/bandung.jpeg',
  },
  {
    id: 'jakarta',
    name: 'Jakarta',
    tagline: 'Metropolitan & hiburan modern',
    listingCount: '1.400+ Akomodasi',
    image: '/assets/destinasi populer/jakarta.jpeg',
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    tagline: 'Shibuya, sakura & pesona modern',
    listingCount: '2.100+ Akomodasi',
    image: '/assets/destinasi populer/tokyo.jpeg',
  },
];

export default destinations;
