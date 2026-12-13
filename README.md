# Meridian

Interactive celestial and personality almanac pairing 4D tropical ephemeris geometry with plain-English Myers-Briggs cognitive functions and Enneagram drives in **Solo Mode** and **Couple Mode**.

Live application: [https://kntckygentleman.github.io/meridian/](https://kntckygentleman.github.io/meridian/)

## Features

| Capability | Details |
| :--- | :--- |
| Three Chart Systems (`Placidus \| Whole-Sign \| Magi Geometry`) | Switch live on the chart wheel between latitude-weighted Placidus houses, clean 30° Whole-Sign houses, or house-free 3D **Magi Geometry** (`<=3.0°` longitude orbs including `150°` Quincunx, `<=1.2°` North/South Declination `Parallels` & `Contra-Parallels`, `Geocentric \| Heliocentric` toggle with `Earth`, symmetrical 3- and 4-planet polygons, and supportive Chiron alignments + Saturn pacing checks). |
| Personal Transit Horoscope & 6-Month Timeline | Scrub any date (`1920-2040`), inspect applying/separating outer-planet chapters and short-term inner-planet weather, click exact/retrograde-station diamond markers on the 6-month timeline, and compare partner chapters in Couple `Shared Week` mode. |
| Plain-English Cognitive Functions Guide & 2-Step Finder | Includes an anti-mistyping 2-step Cognitive Function Finder in `Birth & Type`, a 4-Part Cognitive Habit Map, Couple Translation & Repair notes, and an always-available guide to all 8 functions (`Ni/Ne`, `Si/Se`, `Ti/Te`, `Fi/Fe`). |
| Deterministic Voice & Anti-Jargon Kernel (`src/voice-guard.js`) | Enforces conversational human prose (banning em/en dashes, contrast frames, AI filler, machine metaphors, therapy-speak, fortune-teller cliches, tabloid Magi labels, and mid-sentence astrological/MBTI shorthand) across client catalogs, Worker synthesis, and pre-push/CI gates. |
| 4-Channel Precession-Cached Ephemeris (`1920-2040`) | Pairs `astronomy-engine` (`EQJ -> EQD -> ECT`) with a 4-channel (`lons`, `decs`, `hlons`, `hlats`) NASA JPL Horizons `2060 Chiron` table (`5,527` 8-day steps) and a lazy-loaded `32,500`-city GeoNames offline timezone index (`cities5000`: `5,000+` pop in US/CA/GB/AU/NZ/IE and `25,000+` pop globally). |
| Privacy-First Local State, Opt-In `#v1=` Sharing, & Quota-Safe Worker (`worker/index.js`) | Display names stay strictly local in browser storage unless shared via opt-in `#v1=` URL fragments. Mode-namespaced KV caching (`90d` TTL) and per-field `voice-guard` filtering back `gemini-4-hydrogen` synthesis. |

## Verification

```bash
python3 scripts/ci_gate.py
node --test tests/test_ephemeris.mjs tests/test_v2_suite.mjs
```

## Credits & Data Licenses

- Planetary ephemeris math comes from [`astronomy-engine`](https://github.com/cosinekitty/astronomy) by Don Cross (MIT License).
- Minor planet `2060 Chiron` 4-channel reference grid uses the NASA JPL Solar System Dynamics Horizons API.
- Offline city and timezone directory uses GeoNames `cities5000` (CC-BY 4.0).
