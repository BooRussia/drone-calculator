# Drone Job Pricer

Operator tool for quoting drone jobs from a map: draw a site, pick services, get a live total with drive time.

**Live site:** https://boorussia.github.io/drone-calculator/

## Local setup

1. Copy `.env.example` to `.env` and add your Mapbox public token (`pk.…`)
2. `npm install`
3. `npm run dev`

## GitHub Pages

Deploys automatically on push to `main` via Actions. The Mapbox token is stored as the repo secret `VITE_MAPBOX_TOKEN` (not in git).
