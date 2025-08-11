# Shark Fishing Assistant — Vercel Ready

## Quick start
1. Clone or unzip.
2. Install deps
   npm install
3. Run locally
   npm run dev
4. Open
   http://localhost:3000

## Deploy on Vercel
- Push to GitHub.
- Import the repo in Vercel.
- Framework preset: Next.js.
- Click Deploy.

## What is included
- Next.js App Router.
- Ocean‑blue UI that matches your approved design.
- Pages: Near Me, Forecast, Trip Planner, Favorites, Settings in a single client page.
- Mock API routes
  - GET /api/nearme
  - GET /api/forecast?dt=...
  - GET /api/planner?q=...
- Favorites stored in localStorage. Cap 10.

## Next steps
- Replace mock API with live data.
- Add push alerts and iCloud sync in the native wrapper or via a backend service.


## Live wiring
This build uses:
- Open-Meteo Marine API for wave height and wind. No key needed.
- Optional NOAA tides if you set NOAA_STATION in env. If not set, we estimate the tide window.
- Optional Tomorrow.io for lightning. Set LIGHTNING_API_KEY to enable hard-stop lightning checks. If not set, lightning is treated as unknown and not a hard stop.

### Env vars
Create `.env` in the project root:
```
NOAA_STATION=8720030       # Example: Mayport, FL. Pick a local CO-OPS station you trust.
LIGHTNING_API_KEY=         # Tomorrow.io API key, optional but recommended for lightning
```

### Notes
- Near Me requests location from the browser and calls /api/nearme?lat=..&lon=..
- Trip Planner uses OpenStreetMap Overpass to find nearby piers.
- Forecast currently reuses current-hour marine data as a placeholder. Replace marineNow with a forecast-hour query when ready.

### Fallback location
If a user blocks geolocation, set a default coast in Vercel env:
```
DEFAULT_LAT=29.285
DEFAULT_LON=-81.055
```


### Fallback location
Add these env vars in Vercel to avoid empty results when location is blocked:
- DEFAULT_LAT=29.285
- DEFAULT_LON=-81.055
