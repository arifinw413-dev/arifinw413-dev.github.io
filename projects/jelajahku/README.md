# JelajahKu — Travel Website (MVP)

A lightweight travel booking MVP (flights, hotels, tours, activities) built
with React + React Router and dummy data only — no backend, database, auth,
or payment integration. Built to the JelajahKu PRD v1.0 and the Stitch
"Archipelago Horizon" UI design.

## Run locally

```bash
npm install
npm run dev
```

Open the printed local URL (usually http://localhost:5173).

## What's implemented

- **Navigation** — sticky navbar (desktop pill nav + mobile hamburger),
  footer with brand/links/payment badges
- **Homepage** — hero with a fully working search widget (4 tabs, each with
  its own validated form), Promo, Destinasi Populer, Paket Tour Pilihan,
  Aktivitas Populer, and a trust/contact banner
- **Flights** (`/flights`) — results driven by the homepage search,
  filter by maskapai / waktu keberangkatan / harga, sort by
  harga terendah/tertinggi/keberangkatan terawal, loading + empty states,
  "Pesan Tiket" goes straight to booking (flights have no detail page, per
  the PRD's route list)
- **Hotels** (`/hotels`, `/hotels/:id`) — listing with filters (harga,
  bintang, lokasi) and sorting, detail page with facilities + sticky
  booking card
- **Tours** (`/tours`, `/tours/:id`) — category filter (Semua/Indonesia/
  Asia), detail page with a day-by-day itinerary timeline, included/
  excluded lists, and a participant stepper that recalculates the total
- **Activities** (`/activities`, `/activities/:id`) — listing (with a
  simple keyword filter from the homepage search) + detail page
- **Booking flow** (`/booking` → `/success`) — one shared form for every
  product type, PRD-matching validation messages, dynamically computed
  total, generated Booking ID, and a "Menunggu Pembayaran" confirmation
  screen. Since there's no backend or cart, the selected product travels
  to `/booking` via React Router's navigation state — refreshing or
  visiting `/booking` or `/success` directly shows a friendly empty state
  instead of crashing.
- **Responsive** — mobile-first CSS throughout, checked against
  1440 / 1024 / 768 / 390px

## Known simplifications (see the conflicts list agreed with the user)

- Login, wishlist hearts, and the currency switcher are visual only —
  no auth, persistence, or real i18n
- Tour "reviews" section, hotel/tour map graphics, and the flight
  date-price carousel are static dummy content, not live systems
- Images are `placehold.co` placeholders (labelled by product name/color)
  instead of real photos — swap the `image`/`heroImage` fields in
  `src/data/*.js` whenever real photos are available
- Hotel listing shows all 6 dummy hotels on one page (no real pagination,
  since the dataset is capped at 6 per the PRD)

## Project structure

```
src/
├── components/   Navbar, Footer, Hero, SearchWidget, *Card, FilterBar,
│                 BookingSummary, Layout, Logo, TrustBanner
├── pages/        Home, Flights, Hotels, HotelDetail, Tours, TourDetail,
│                 Activities, ActivityDetail, Booking, BookingSuccess
├── data/         flights.js, hotels.js, tours.js, activities.js,
│                 destinations.js, promos.js, cities.js
├── App.jsx       route table (all pages nested under Layout)
├── main.jsx      React root + BrowserRouter
└── index.css     design tokens + base styles
```
