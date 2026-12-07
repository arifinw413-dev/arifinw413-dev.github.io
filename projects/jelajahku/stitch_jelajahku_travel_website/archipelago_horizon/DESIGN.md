---
name: Archipelago Horizon
colors:
  surface: '#faf8ff'
  surface-dim: '#d2d9f4'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3ff'
  surface-container: '#eaedff'
  surface-container-high: '#e2e7ff'
  surface-container-highest: '#dae2fd'
  on-surface: '#131b2e'
  on-surface-variant: '#3f4850'
  inverse-surface: '#283044'
  inverse-on-surface: '#eef0ff'
  outline: '#707881'
  outline-variant: '#bfc7d2'
  surface-tint: '#006398'
  primary: '#006194'
  on-primary: '#ffffff'
  primary-container: '#007bb9'
  on-primary-container: '#fdfcff'
  inverse-primary: '#93ccff'
  secondary: '#9d4300'
  on-secondary: '#ffffff'
  secondary-container: '#fd761a'
  on-secondary-container: '#5c2400'
  tertiary: '#006948'
  on-tertiary: '#ffffff'
  tertiary-container: '#00855d'
  on-tertiary-container: '#f5fff7'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#cce5ff'
  primary-fixed-dim: '#93ccff'
  on-primary-fixed: '#001d31'
  on-primary-fixed-variant: '#004b73'
  secondary-fixed: '#ffdbca'
  secondary-fixed-dim: '#ffb690'
  on-secondary-fixed: '#341100'
  on-secondary-fixed-variant: '#783200'
  tertiary-fixed: '#85f8c4'
  tertiary-fixed-dim: '#68dba9'
  on-tertiary-fixed: '#002114'
  on-tertiary-fixed-variant: '#005137'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
  ocean-deep: '#0369A1'
  amber-sun: '#F59E0B'
  surface-bg: '#F8FAFC'
  surface-card: '#FFFFFF'
  surface-subtle: '#F1F5F9'
  border-soft: '#E2E8F0'
typography:
  display-hero:
    fontFamily: Plus Jakarta Sans
    fontSize: 44px
    fontWeight: '800'
    lineHeight: 52px
  display-hero-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 30px
    fontWeight: '800'
    lineHeight: 38px
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 10px
    fontWeight: '700'
    lineHeight: 14px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 0.75rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system projects clarity, warmth, and unshakeable operational dependability for modern travelers exploring the Indonesian archipelago and beyond. It serves leisure wanderers, family planners, and business travelers who require quick, stress-free bookings across flights, accommodations, tours, and activities. The interface prioritizes effortless discovery, transparent transaction flows, and cultural warmth without visual clutter.

The aesthetic blends **Modern Corporate Clarity** with **Inviting Consumer Softness**. It relies on generous whitespace, expansive surface layers, structured modular search components, and deeply saturated focal points to foster rapid trust and high conversion.

## Colors

- **Primary (`#0284C7`)**: The principal brand anchor, conveying maritime vastness, reliability, and security during checkout and navigational focal points.
- **Ocean Deep (`#0369A1`)**: High-contrast interaction state for interactive elements, hover depths, and primary button pressed states.
- **Secondary (`#F97316`)**: The dynamic warmth of tropical sunsets, designated strictly for high-urgency CTAs, promotional badges, flash sale deals, and active selection milestones.
- **Tertiary (`#059669`)**: Trust-building signal reserved for successful confirmations, instant booking validations, refundable tags, and positive inventory states.
- **Neutral (`#0F172A`)**: Deep navy-slate providing crisp, readable contrast for critical typographic hierarchies, preventing the eye fatigue caused by pure black.
- **Surfaces (`#F8FAFC`, `#F1F5F9`, `#FFFFFF`)**: Layered base foundation establishing luminous, breathable cards floating over an ultra-light slate base.

## Typography

Plus Jakarta Sans is utilized across display, reading, and UI control planes. Its contemporary geometric proportions paired with friendly humanist terminals deliver exceptional legibility across dense travel data sheets, booking receipts, and flight route listings.

Numerical values such as flight times, pricing tiers, and seat numbers should always leverage tabular figures (`font-variant-numeric: tabular-nums`) to ensure visual alignment in filter trees, date-range pickers, and cost breakdowns.

## Layout & Spacing

A 12-column fluid grid orchestrates desktop screens up to a max-width container of 1280px, maintaining balanced gutters of 24px (`gutter`) and responsive canvas margins of 32px (`margin`). For mobile devices (<768px), the layout compresses into a 4-column structure with 12px gutters (`gutter-mobile`) and 16px page margins (`margin-mobile`).

Content layout respects the rhythmic rhythm of `space-md` (16px) for interior component flow and `space-xl` (40px) between contextual booking modules (e.g., separating product categories like Pesawat, Hotel, and Tour).

## Elevation & Depth

Visual depth is achieved through an ambient, multi-layered elevation model rather than harsh drop shadows. Clean surfaces sit above the `#F8FAFC` foundation using delicate, blue-tinted ambient glows:

- **Surface Level 0 (Canvas):** Flat `#F8FAFC`.
- **Surface Level 1 (Resting Cards):** `#FFFFFF` paired with an ambient shadow: `0px 4px 20px -2px rgba(15, 23, 42, 0.05)`, encased in a delicate border (`1px solid #E2E8F0`).
- **Surface Level 2 (Floating Search Modules & Filters):** Elevated booking query engines and flyout sheets use `0px 12px 32px -4px rgba(2, 132, 199, 0.08), 0px 4px 12px -2px rgba(15, 23, 42, 0.04)`.
- **Surface Level 3 (Modals & Sticky Checkout Sheets):** `0px 24px 48px -8px rgba(15, 23, 42, 0.16)`.

## Shapes

The interface utilizes a rounded corner model (`roundedness: 2` with standard radii of 8px, 16px, and 24px):

- **Primary Cards & Booking Containers:** 16px (`rounded-lg`) border-radius, creating an approachable, soft silhouette.
- **Form Controls & Action Buttons:** 8px to 12px border-radius, preserving structural stability and touch affinity.
- **Category Navigational Anchors & Badges:** Full-pill styling (`rounded-full` / 9999px) for search filter tags, promo indicators, and status indicators.

## Components

### Buttons
- **Primary:** Background `#0284C7`, text `#FFFFFF`, 12px border-radius, medium padding (12px 24px), semi-bold label. Hover shifts to `#0369A1` with an elevated subtle ambient glow.
- **Conversion / Booking CTA:** Background `#F97316`, text `#FFFFFF`. Applied strictly to "Pesan Sekarang" (Book Now) or final payment confirmation actions.
- **Ghost / Tertiary:** Transparent background, text `#0284C7`, hover background `#F1F5F9`.

### Category Selector (Pesawat, Hotel, Tour, Aktivitas)
- Horizontal floating tab bar with 16px rounded surface containers. Selected category is accented with a rich primary blue background, pure white icon/text, and subtle blue glow. Inactive options display `#0F172A` with `#F1F5F9` on hover.

### Cards
- **Product Booking Card:** `#FFFFFF` background, 16px rounded corners, 1px border `#E2E8F0`. Features a 16:10 aspect ratio image container with 12px internal radius, bold pricing callouts in `#0F172A`, strikethrough original prices in subtle gray, and orange discount pills (`#F97316` 10% opacity background with bold orange text).

### Form Controls & Input Fields
- Inputs feature a light background (`#FFFFFF`), 10px rounded corners, and a 1px border (`#E2E8F0`). On focus, the field transitions to a crisp `#0284C7` border accompanied by an ocean-tinted ring (`0 0 0 3px rgba(2, 132, 199, 0.15)`).

### Chips & Filter Tags
- Fully rounded pill shapes (`border-radius: 9999px`) with 8px horizontal padding and 6px vertical padding. Active state features `#0284C7` fill with white text; inactive state features `#F1F5F9` background and `#0F172A` text.

### Checkboxes & Radio Controls
- Circular radios and squircle (4px radius) checkboxes in `#0284C7` active state with white tick icons. Default state features a 1.5px border in `#CBD5E1`.