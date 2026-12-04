# AfterFrame — Cinema Discovery Platform

> Every frame has a story.

AfterFrame is an editorial cinema-discovery web application designed for film enthusiasts. Built with React and Vite, powered by The Movie Database (TMDB) API, and styled with a cinematic dark editorial design system.

---

## Visual Direction & Design Tokens

AfterFrame’s design system balances deep charcoal atmospheres with editorial elegance:

- **Primary Canvas / Background**: `#111418`
- **Secondary Surfaces & Containers**: `#252B30` / `#1D2024`
- **Primary Typography**: Warm Ivory (`#E8E1D5`)
- **Secondary Typography**: Warm Cream (`#D5C4B4`) and Muted Stone (`#8E867B`)
- **Heritage Amber Accent**: `#C18B48` (ratings, badges, accolades)
- **Cinematic Noir Vermilion**: `#A64035` (primary CTAs, active indicators)
- **Typography Pairing**: *Playfair Display* for editorial headings & titles; *Inter* for navigation, labels, and metadata.
- **Architectural Framing**: 1px crisp hairlines, 4px corner radii, and reserved 2:3 cinematic poster ratios with fallback artwork handling.

---

## Technology Stack

- **Frontend Core**: React 19 (`^19.2.8`), JavaScript (ES modules)
- **Build Tool**: Vite 8 (`^8.2.0`)
- **Styling**: Vanilla CSS with cohesive design tokens, CSS variables, and responsive layout grids
- **API Integration**: Centralized TMDB client with serverless proxy
- **Deployment Platform**: Vercel Serverless Functions (`api/tmdb.js`) & Vite Dev Server Proxy

---

## Architecture Overview

```
movieSearchEngine/
├── api/
│   └── tmdb.js               # Vercel-compatible serverless proxy with path validation, watch/providers & token injection
├── src/
│   ├── components/
│   │   ├── Navbar.jsx              # Responsive header, routes navigation (Home, Explore, Genres, Watchlist), search
│   │   ├── HeroSpotlight.jsx       # Featured movie hero with real backdrop, genres, rating, and actions
│   │   ├── MovieCollection.jsx     # Horizontal carousel collection with smooth scroll controls and View All routing
│   │   ├── ExploreView.jsx         # Dedicated discovery grid with real TMDB keyword search, genre/year/rating filters & sorting
│   │   ├── GenreDiscoveryView.jsx  # Genre browsing with TMDB genre list, sorting, and pagination
│   │   ├── CategoryView.jsx        # Dedicated category pages (Trending, Latest Releases, In Theatres, Upcoming, Popular, Top Rated)
│   │   ├── Footer.jsx              # Directory, design philosophy, and required TMDB attribution
│   │   ├── TrailerModal.jsx        # Movie-specific YouTube trailer playback modal with buffering state & fallback
│   │   ├── MovieDetailsModal.jsx   # Full-screen cinematic dossier with progressive loading & Where to Watch streaming providers
│   │   ├── LoadingSkeleton.jsx     # Shimmer skeleton loader for hero and collections
│   │   └── ErrorState.jsx          # Accessible retry state for network or API errors
│   ├── services/
│   │   └── tmdb.js                 # Centralized TMDB client with caching, deduplication & latest release queries
│   ├── utils/
│   │   ├── date.js                 # Shared MM-DD-YYYY date presentation formatting utility
│   │   ├── genres.js               # Official TMDB genre mapping and helpers
│   │   ├── tmdbImages.js           # TMDB image size helpers, SVG poster fallbacks, and formatters
│   │   └── trailer.js              # Movie-specific trailer selection priority logic
│   ├── App.css                     # Page-level layout structure and responsive spacing
│   ├── App.jsx                     # Application root and routing orchestrator (Home, Explore, Genres, Categories, Watchlist)
│   ├── MovieCard.jsx               # Reusable 2:3 poster card with rating, genres, MM-DD-YYYY dates, and watchlist toggle
│   ├── index.css                   # Global design tokens, typography, hairlines, and resets
│   └── main.jsx                    # React entry point
├── .env.example                    # Template for required environment variables
├── vercel.json                     # Vercel serverless proxy route mapping & SPA fallback
└── vite.config.js                  # Vite configuration with integrated dev server proxy & keepAlive agent
```

---

## TMDB Integration & Security

1. **Zero Secret Leaks**: Bearer tokens and API keys are strictly accessed on the server side (`api/tmdb.js` in production, or Node middleware in `vite.config.js` during local development). Credentials are never bundled into client-side code, exposed in `VITE_*` variables, or stored in public repositories.
2. **Strict Route Whitelist**: The proxy permits only approved TMDB endpoints (such as `/trending/movie/*`, `/movie/*`, `/search/movie`, and `/genre/movie/list`).
3. **Parameter Sanitization**: Query parameters (`page`, `query`, `language`) are sanitized and validated against upstream manipulation.
4. **No Fabricated Fallbacks**: Real responses from TMDB are used throughout. When network connectivity or credentials are unavailable, clear user-facing error states with retry actions are rendered instead of silent fake movie catalogues.

---

## Local Development Setup

### 1. Prerequisites
- Node.js 18+ (tested on Node v22)
- npm or yarn

### 2. Installation
```bash
# Clone the repository
git clone <repo-url>
cd movieSearchEngine

# Install dependencies
npm install
```

### 3. Environment Configuration
Create a `.env.local` file in the project root:
```bash
cp .env.example .env.local
```

Add your TMDB credentials to `.env.local`:
```env
TMDB_READ_ACCESS_TOKEN=your_tmdb_read_access_token_here
```
*(Obtain a free TMDB Read Access Token from [TMDB API Settings](https://www.themoviedb.org/settings/api). Alternatively, `TMDB_API_KEY` v3 keys are also supported.)*

### 4. Running the Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 5. Running Lint & Production Build
```bash
# Run ESLint checks
npm run lint

# Build production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## Attribution & Disclaimers

This product uses the TMDB API but is not endorsed or certified by TMDB.

All film posters, backdrop artwork, and synopses are provided courtesy of [The Movie Database (TMDB)](https://www.themoviedb.org/).
