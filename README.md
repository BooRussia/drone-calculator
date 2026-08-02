# Drone Job Pricer

Operator tool for quoting drone jobs from a map: draw a site, pick services, get a live total with drive time.

**Live site:** https://boorussia.github.io/drone-calculator/

## Local setup

1. Copy `.env.example` to `.env` and add your Mapbox public token (`pk.…`)
2. `npm install`
3. `npm run dev`

## Share / e-sign

Use **Share / e-sign** to create a client link (copy, email, or text). The client reviews the quote and approves with a typed name + drawn signature (same pattern as Anchor).

Optional Supabase setup for short permanent links: see [`SUPABASE_ESIGN.md`](SUPABASE_ESIGN.md).

## GitHub Pages

Deploys automatically on push to `main` via Actions. Secrets: `VITE_MAPBOX_TOKEN`, optional `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
