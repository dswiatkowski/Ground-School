# Private Pilot Ground School v2, with flight simulator

Source of the Claude artifact "Private Pilot Ground School" (version 1796428904-5a2d, 2026-12-04).

- Course engine: `index.html`, `app.js`, units `deep-*.js`, diagrams `visuals*.js`, FAA sample and figure questions, ACS map.
- Flight simulator: `sim-*.js`, `terrain/`. How it's built, data sources and what's verified: `notes/SIM.md`.
- Not included here: `figs/` (FAA test supplement figure images, about 25 MB). They're served by the artifact.

Run locally: serve this folder (for example `python3 -m http.server`) and open `index.html`. Three.js loads from cdnjs. Cloud save and the AI instructor work only inside Claude.

Aerodynamic tables come from JSBSim's c172p model (JSBSim-Team, GNU LGPL 2.1). Terrain comes from Mapzen/AWS Terrain Tiles, airport data from OurAirports.
