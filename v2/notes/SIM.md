# Flight simulator: how it's built and what's verified

Added 2026-12-04. An original browser flight simulator inside the Ground School, flown over real Colorado terrain from Centennial (KAPA) and Rocky Mountain Metro (KBJC) out to the mountain airports.

## Files
- `sim-core.js`: flight model. Rigid body, six degrees of freedom, 240 Hz integration, tricycle gear with nosewheel steering and brakes, engine (power lapse with density, mixture, carb ice, failures), fixed pitch propeller, terrain-driven mountain wind (windward lift, lee sink and rotor turbulence), instrument errors and failures (pitot, static, vacuum), VOR receiver with terrain line-of-sight.
- `sim-world.js`: Three.js r128 renderer (loaded from cdnjs). Streams 4 km terrain chunks around the airplane at 62 to 250 m spacing over a coarse whole-region mesh. Runways, windsocks, airport labels, VORs, clouds and fog.
- `sim-panel.js`: six-pack, tachometer, VOR indicator, levers, flaps, trim.
- `sim-input.js`: keyboard, standard game controllers, axis binding for yokes, throttles and pedals (remembered per browser), touch.
- `sim-lessons.js`: 24 graded flight lessons in six groups.
- `sim-ui.js`: flight screen, coaching, moving map, sound, grading, debrief with altitude and terrain profile, free flight, lesson list.
- `terrain/elev.png`: elevation grid, quarter-meter units packed in R and G. 1476 by 1221 cells at 240 m (region), plus twenty 480 by 480 patches at 60 m around the airports.
- `terrain/colorado.json`: 20 airports with runways (ends, elevations, displaced thresholds, widths, surfaces), frequencies, 16 VORs, terrain metadata.

## Sources
- Aerodynamics: JSBSim `aircraft/c172p/c172p.xml` (JSBSim-Team, GNU LGPL 2.1, https://github.com/JSBSim-Team/jsbsim). Lift with stall hysteresis, drag by alpha and flap, side force, every roll, pitch and yaw derivative, flap and ground effect tables, control surface travel, inertias, geometry. The JSBSim engine itself is not used: it would need a WebAssembly build. The tables are re-implemented in `sim-core.js` with attribution, and the engine, propeller and gear models are this course's own.
- Terrain: Mapzen/AWS Terrain Tiles (terrarium encoding), zoom 9 region and zoom 11 airport patches, fetched 2026-12-04 through David's Chrome. Their sources include USGS.
- Airports, runways, frequencies, VORs: OurAirports public domain data, fetched 2026-12-04.
- Magnetic variation: each VOR's published station variation from the same data (about 9.3°E at Denver, about 10.3°E in the mountains). Current WMM variation is likely a degree or two less. Not computed here, because installing the magnetic model package was blocked in this session.

## Checks done
Flight model against approximate 172S book figures (book figures from memory, not from a POH in hand):

| Check | Sim | 172S approx. |
|---|---|---|
| Stall, clean, 2,550 lb | 50.6 KIAS | 48 |
| Stall, flaps 30 | 47 KIAS (elevator limited at mid CG) | 40 |
| Vy climb, sea level, 2,550 / 2,400 lb | 666 / 744 fpm | about 730 |
| Cruise, 75% power, 3,000 ft | 119 KTAS | 113 to 122 |
| Best glide | 8.4:1 near 72 KIAS | about 9:1 at 68 |
| Takeoff ground roll, sea level, gross | 713 ft | about 960 |
| Leadville, 25°C, gross, full rich vs leaned | 2,365 vs 1,861 ft (pre-JSBSim run) | n/a |

The ASI includes an approximate position error of up to about 5 kt near the stall, so indicated stall speeds land near the arc markings. That figure is an approximation, not POH calibration data.

Terrain against known elevations: Kenosha Pass 10,023 ft (actual 10,001), Pikes Peak 14,061 (14,115), Mt Elbert 14,321 (14,440). Airport reference points within 0 to 80 ft of published field elevation, where the published figure is the highest runway point. Runways are flattened to their published end elevations.

Browser: headless Chrome with software WebGL. Lesson brief, flight, coaching, map, instruments, crash, debrief, mastery write-back (topics into Re-teach on a miss, flights record saved), and the course page all ran with no script errors. Not tested: real GPU frame rate, iPad touch, a physical yoke or pedals, sound, the AI debrief (runs only inside Claude).

## Added 2026-12-04 (night): the eight improvements
1. ATC (sim-atc.js): simulated tower at KAPA, KBJC, KASE (and KCOS) on their data frequencies; ATIS or AWOS built from the sim's weather; CTAF self-announce elsewhere; standard calls offered by context (keys 1 to 6) with spoken replies (browser speech, toggle in the panel); other airplanes flying the pattern; tower sequencing (hold short for traffic on final, number two follow the Cessna); frequency change approved on departure. Lessons that ask for radio work grade takeoffs or landings without clearance and Class D entry without two-way contact. The Class D is generic (about 4 NM, 2,500 ft above the field). Phraseology is simplified AIM chapter 4, not any tower's local procedures. New lessons: towered closed traffic at KAPA, arrival at KBJC, CTAF pattern at KEIK.
2. Cross-country: KAPA, Bailey, Grant, Kenosha Pass, Fairplay, Trout Creek Pass, KAEJ, KLXV (about 125 NM). The route was chosen by a terrain search for the lowest path; Trout Creek Pass checked at 9,530 ft in the data (9,487 actual). Nav log with TC, WCA, WMM variation, MH, distance, groundspeed, ETE, fuel and recorded checkpoint times; NEXT checkpoint on the data strip; route on the map; time compression 1x, 2x, 4x. Fuel system: flow from the engine model (about 0.45 lb per hp per hour, more when rich; an approximation), weight burns off, exhaustion stops the engine. Diversion lesson: partial power north of Buena Vista; nearest airport with bearing and distance on the map.
3. Glidepath guide: a training 3 degree path to the 1,000 ft markers of the runway you're lined up on, clearly labeled as not the airport's real PAPI or VASI (no data source for those). Chart-style map: hypsometric tints by 1,000 ft, highways, rivers, lakes, city areas, towns, towered airports blue with CT, non-towered magenta. Toggle Chart or Relief.
4. Cockpit: dash, door frames, windshield center post, magnetic compass, and a yoke that moves with the inputs.
5. Ground detail from Natural Earth 1:10m (public domain): highways draped on the terrain, rivers, Lake Granby and Blue Mesa, urban areas, plus 222 towns (US-Cities-Database, MIT License) as labels. Smaller reservoirs are not in these sources.
6. Weather and night: METAR-format report built from the sim's weather in every brief (marked SIMULATED; the wind is given magnetic for simplicity, while a real METAR reports true); day, dusk and night with runway edge and threshold lights, airport beacons and city lights.
7. Replay: 10 Hz flight recorder; debrief "Watch the replay" with play, speed 1x, 4x, 10x, scrub and cockpit or outside view.
8. Fidelity: magnetic variation now from NOAA/CIRES WMM2025 evaluated for 2027.0 (KAPA 7.4 E, KLXV 8.1 E, KASE 8.4 E; cross-checked against LA, NY, Seattle, Miami). VOR radials still use each station's published variation, as real VORs do. Weight and balance loader in free flight with JSBSim c172p station arms (empty 1,500 lb at 41 in) and an approximate 35 to 47.3 in CG range, labeled as not your POH. Best glide stays about 72 KIAS from JSBSim's drag table (book 68); left as published, inside the ACS plus or minus 10 kt.

## Full test, 2026-12-04 (evening)
Headless Chrome, software WebGL. A scripted test pilot flew each lesson at accelerated time through `GS.sim._advance` (test hook in sim-ui.js).
- All 24 lessons load, start in a valid state (on the runway centerline and aligned, or airborne with terrain clearance ahead) and fly with zero script errors.
- Passed by the scripted pilot: takeoff, pattern (approach), turns, trim, power-off stall, power-on stall, Leadville takeoff, Kenosha, downdrafts, engine failure in cruise and after takeoff, carb ice, steep turns (left 96%, right 74%, leaned at 7,500 ft). Approaches at KBJC, KLXV, KASE and KEGE track 100% on centerline and speed with 60 to 350 fpm touchdowns; the robot flares early and lands 300 to 700 ft short of the aim point, a pilot limit. VOR, slow flight and spin recovery beat the robot pilot, not the lessons.
- Interface: desktop 1280, iPad 1024 with touch, phone 390. Free flight, controls, pause, exit, course "Fly it" links, debrief. No horizontal overflow, no errors.
- Bugs found and fixed by the test: VOR lesson crash on its first frame; tailwind starts set ground speed instead of airspeed; Aspen and Kenosha starts inside or toward terrain; stall flag held by lift hysteresis after recovery (false secondary stalls); g warning from runway bumps; ground roll measured at 10 ft instead of liftoff; time limits shorter than realistic climb and approach times; off-runway landings and timed-out steps could pass; carb ice passable without symptoms; cruise power settings too low for the speed targets at 8,500 ft; free flight ended at start; debrief topic links rendered as URLs; empty tolerance list scored Infinity.
- Physics findings kept as realistic: 45° steep turns at 8,500 ft can't hold 95 kt; Leadville at 25°C and gross weight climbs under 100 fpm (near the service ceiling); a 172 at forward CG with full flaps can run out of elevator before the stall.

## Known limits
- OurAirports data can lag FAA changes (Rocky Mountain Metro's runways have been reconfigured in recent years, for example). No PAPI or VASI is drawn, because their positions aren't in the data.
- No buildings, roads, lakes or imagery. Ground color comes from elevation, slope, farm sections and city areas.
- Lesson procedures at towered airports (KAPA, KBJC, KASE) are simplified. No ATC.
- Spin behavior is an approximation. Use the spin lesson for awareness, not technique.
- Not a substitute for a CFI, the POH or the current Chart Supplement.
