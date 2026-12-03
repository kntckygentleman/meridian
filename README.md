# Meridian

Interactive celestial and personality almanac pairing tropical natal chart geometry with Myers-Briggs cognitive stacks and Enneagram drives in **Solo Mode** (single chart) and **Couple Mode** (two-chart synastry bi-wheel).

## Features

- **Solo & Couple Modes:** Switch cleanly between a personal three-tab almanac (`Interactive Chart`, `All 12 Houses`, `Personality & Drives`) and a two-person four-tab almanac with an interactive Synastry Bi-Wheel and per-placement partner mirrors.
- **Precession-Exact Client Ephemeris (`1920-2040`):** Uses vendored `astronomy-engine` rotated from J2000 (`EQJ`) to true tropical ecliptic of date (`ECT`), paired with 4-point Lagrange interpolation over NASA JPL Horizons 8-day `2060 Chiron` coordinates.
- **Progressive 4-Control Setup:** Supports exact birth time + 4,500-city offline GeoNames timezone search (with manual historical UTC offset override) or unknown-birth-time Solar Whole-Sign mode, plus optional Myers-Briggs (`16` types) and Enneagram (`1-9`, wings, and instinctual stacks).
- **Privacy-First Local State & Opt-In `#v1=` Sharing:** Display names stay strictly inside browser storage. Opt-in `#v1=` URL fragments let friends share charts without server database accounts.
- **KV-Cached Gemini Synthesis (`worker/index.js`):** Optional Cloudflare Worker calling the Gemini Interactions API (`gemini-4-hydrogen`, `store: false`) with 90-day Cloudflare KV caching and an immediate client-side compositional baseline.

## Verification

```bash
python3 scripts/ci_gate.py
node --test tests/test_ephemeris.mjs
```

## Credits & Data Licenses

- Planetary ephemeris math: [`astronomy-engine`](https://github.com/cosinekitty/astronomy) by Don Cross (MIT License).
- Minor planet `2060 Chiron` reference grid: NASA JPL Solar System Dynamics Horizons API.
- Offline city & timezone directory: GeoNames `cities15000` (CC-BY 4.0).
