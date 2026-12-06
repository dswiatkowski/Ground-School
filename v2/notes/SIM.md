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


## Update 2026-12-04: real airport data, real airspace, graphics

Airport data. Runway ends for all 20 airports were checked against AirNav.com (FAA 5010 data): visual glide slope type, side and angle, traffic pattern direction, displaced thresholds and pattern altitude where published. Changes found: KAPA runway 10 has a 400 ft displaced threshold (was 0). Elevations matched within 15 ft except KLXV 16, KASE 33, KANK 06 and KGUC 35 (differences of 18 to 65 ft; the terrain-flattened runway is used). 45 PAPI or VASI units are drawn and light up red and white by your actual angle, using the published angle: Aspen 15 at 3.5 degrees, Steamboat 32 at 4.0, Gunnison 25 at 3.6, for example. The glidepath assist now uses the same published angle.

Airspace. FAA Class B, C, D and E2 polygons with floors and ceilings are drawn on the chart map (B solid blue, C solid magenta, D dashed blue, E2 dashed magenta). The tower check uses the real Class D shape and ceiling. Entering the Denver Class B shows a warning and is graded as a violation, since this sim never issues a Class B clearance; Class C entry is noted. Lessons moved out of the Class B: the practice area is now about 21 NM southeast of KAPA, engine failure in cruise is at 7,500 ft under the shelf, carb ice uses the practice area, the KBJC arrival starts at 7,500 ft, and the Erie CTAF lesson now enters from the northeast so it no longer crosses the KBJC Class D.

Graphics. Gradient sky dome with sun, instanced conifers in the 7,300 to 11,300 ft forest band on the nearest terrain, a contact shadow under the airplane, instrument cases with bezels, screws and glass, a frame-rate readout, and adaptive quality (pixel ratio, then trees, then terrain range) with a manual Quality button (Auto, High, Medium, Low).

GPU test. The headless test machine renders on the CPU (SwiftShader) at 4 to 9 fps, so adaptive quality correctly dropped to Low there. A real GPU test needs the artifact opened in the account that owns it; the Chrome profile available was signed in to a different account and could not open it.


## Update 2026-12-04 (evening): new airplane model and cockpit

The old placeholder airplane was replaced with an original Cessna 172 style model (sim-plane.js), built in code from published overall dimensions: 11.0 m span, about 8.2 m length, 2.72 m height, a NACA 2412 wing with 1.7 degree dihedral, constant chord inboard and a tapered outer panel. It has a lofted fuselage with the right cabin, cowl and tail cone shape; painted windows; a spinner and two-bladed propeller with a blur disc; lift struts; spring-steel main gear with wheel fairings; a nose oleo; a swept fin with dorsal fairing; navy wingtips and stripe; registration N172GS; antennas; nav lights, strobes and a beacon. No third-party model, texture or livery was used. Flaps, ailerons, elevator and rudder move with the controls, and other traffic uses the same model in a red scheme.

The cockpit view now has a cabin lining with real window openings, so you see the wing root, strut and cowl the way you would from the left seat. It also has a glareshield, a center windshield strip with the compass, and two ram's-horn yokes that move with pitch and roll. The cabin is drawn in a second pass with a 2 cm near clip, so nothing inside gets cut off.

To match the model, the sim's nose wheel moved forward to the real 1.65 m wheelbase, and the wingtip strike points were raised to the actual wingtip height. All 29 lessons load with zero errors after the change. Takeoff, turns and the cruise engine-failure lessons still pass with the scripted pilot.

## Update 2026-12-04 (night): real airport surroundings and airport briefings

Aerial imagery. Every one of the 20 airports now has USGS National Map orthoimagery (public domain, about 1.8 m per pixel, about 4.5 to 7 km across) draped exactly on the terrain mesh, feathered into the painted terrain at the edges (terrain/airports/K*.jpg, 44 MB in total, loaded only for fields within about 20 km). Trees inside the photos are placed only where the photo shows trees, with broadleaf trees below about 7,000 ft and conifers above.

Buildings and towers. About 35,000 OpenStreetMap building footprints (ODbL, attributed) are extruded near the fields, using tagged heights or levels where present and typical heights by building type otherwise. Roof colors are sampled from the photo. Control towers are modeled where OpenStreetMap marks them (KAPA, KBJC, KCFO/KFTG, KCOS, KEGE, KASE), using the tagged height (50 m at KCOS and KEGE) or about 25 m when untagged. Apron light poles are drawn, and at night they glow.

Lighting from the FAA Chart Supplement (SW, Oct 29 to Dec 24 2026), drawn at dusk and night:
- approach lights by type: MALSR, MALSF, ALSF-1 and ODALS, with sequenced flashers running toward the runway
- REIL strobes and touchdown zone lights
- blue taxiway edge lights along the OpenStreetMap taxiways
For example, KAPA 35R, KBJC 30R and KEGE 25 get MALSR, Aspen 15 gets MALSF, Boulder 26 gets touchdown zone lights and Rifle 26 gets ODALS.

Airport briefings. A new Airport button in the flight screen opens a briefing for any of the 20 fields. It has:
- field elevation and pattern altitude
- a runway table with edge lights, pattern direction, and approach and visual aids
- the FAA airport diagram (for the 9 fields that have one)
- the Chart Supplement pages and notices, including Centennial's Arrival Alert photos that show which runway is which on short final, plus the full Chart Supplement text
- links to local procedures (the Centennial noise guide and FAA tower pilot information, Aspen approach and departure procedures, and others) and to statewide references (CDOT Colorado Airport Directory, FAA WeatherCams, FAA charts including the Denver TAC and VFR Flyway Planning Chart)

The FAA documents are cycle-dated, so the briefing says to use current editions for real flight.

## Aircraft ladder (Dec 2026)
Types live in sim-types.js (FTYPES): c172 (calibrated c172p model in sim-core), c182, c182rg, t182, c310, dhc6. The non-172 types run the generic JSBSim expression evaluator (sim-jsb.js, converted from the LGPL c182, c310 and DHC6 XML) through sim-multi.js: constant-speed piston engines with optional turbo, PT6A turboprops with beta and reverse, retractable gear with squat switch and horn, cowl flaps, per-engine levers (T selects left, right or both), feathering, and twin asymmetric thrust with the left engine critical on the 310.
3D models: sim-plane.js build(T,{type}). The 182 family reuses the 172 model with a 3-blade prop (182, T182), retracting gear (R182), turbo inlet and own liveries. The 310 and Twin Otter are separate builders in body axes (BV maps body x,y,z to model space), reusing the 172 cockpit lining shifted to each type's eye point.
Panel: sim-panel.js draws an engine cluster (MP, RPM, CHT, fuel flow; or torque, ITT, prop RPM, Ng for turboprops), one needle per engine, lever bars, gear lever and lights, cowl flap state, and the Vmc red radial and Vyse blue line for twins.
Lessons: group "ladder" (hp182, lxv182, rg182, t182, vmc310, eft310, se310, ase6). Free flight has an aircraft selector with per-type weight check.
DHC-6 flaps: the JSBSim dCLflap and CDflap terms are overridden in sim-types.js (full flap adds about 0.8 CL and 0.095 CD), with a small flap interconnect (flapTrim -0.35). Full-flap approaches at 70 KIAS now trim.
Twin cockpits: sim-plane.js buildTwin builds its own cabin (inset loft of the fuselage with the lining cut to the painted windows, panel, glareshield, posts, yokes or floor columns, seats, a lever quadrant on the 310 and overhead levers on the DHC-6 that follow sim.ctl).
fuseGeo winding fixed 2026-12-05: twin skins were inside out.
Known gaps: V-speeds and power settings for the new types are simulator values, not POH numbers. Full analysis and roadmap: claude/sim-analysis.md in the Private Pilot project.

## Realism and checkride pass (2026-12-05)
- sim-audio.js (FAUDIO): all sound synthesized with Web Audio. Per-engine voices panned left and right: piston firing pulse train (cylinders x RPM / 2), exhaust roar amplitude-modulated at the firing rate, propeller blade pass; turboprops get turbine whine tracking Ng, broadband roar tracking power and reverse. Wind and hiss by airspeed, ground rumble and bumps by groundspeed, tire chirp and thump on touchdown scaled by sink rate, stall horn, warbling gear horn, gear pump and down-lock clunk, flap motor, radio squelch and hiss around ATC speech, a cabin low-pass filter in the cockpit view. FAUDIO._rms and _spec are test hooks.
- sim-wx.js (FWX): METAR decoder with plain-English output and FAA flight category; eight Colorado scenarios written as METARs (calm, gusty Front Range, mountain wave, MVFR snow, IFR fog, thunderstorms, hot and high, smoke); toSim converts to wind (true), gusts, turbulence, temperature, altimeter, visibility, cloud layers (MSL) and precipitation. Free flight has a Weather picker that fills the fields and adds layers; a pasted METAR also becomes the METAR shown in the sim. A direct fetch of live METARs from aviationweather.gov is blocked by the browser (no CORS), so the dialog links to the page instead.
- sim-world.js: multiple cloud layers, solid decks for broken and overcast layers that follow the camera, cumulonimbus stacks, instrument conditions inside any broken or overcast band (R.imcBands, R.inCloud), rain and snow particles below the clouds, haze tint.
- Head-look: drag the outside view (mouse or finger) to look around; it stays put; wheel zooms (cockpit) or changes chase distance; double-click recenters. FINPUT.look.held stops the Q/E spring-back.
- Mock checkride (lesson "checkride", group "checkride"): METAR quiz, normal takeoff, repositioning to the practice area, steep turns both ways with rollouts, slow flight, power-off and power-on stalls, simulated engine failure, repositioning to the downwind, go-around, closed traffic approach and landing. Steps carry an `acs` spec ({task,name,tol,est,extra}); sim-ui samples only after `est`, records time within tolerance and the worst excursion, and grades Satisfactory if at least 85% within and never past 1.5x the tolerance (this course's reading of the ACS). Results go to GS.api.state().acs and show as "Checkride readiness" on the lessons page. Examiner summary in the debrief.
- Test: ft14.py flies the whole checkride with a scripted pilot (teleports onto final for the two approaches); ft15.py checks the readiness panel, the weather picker, a pasted METAR, head-look and recenter.

## Radio work (2026-12-05)
- radio-core.js (FRADIO): speech in through the page's dictation capability (push to talk: hold ` or the Talk button; Chromium and the Claude desktop app), typing as the fallback; speech out through the tts capability with one Claude voice per facility (tower glassy, ground and ATIS rounded, approach airy, other pilots buttery), browser speech as the fallback; R.norm turns phonetic letters and spoken numbers into compact tokens ("one seven two golf sierra" -> "172gs", "one one eight point niner" -> "118.9"); R.parse pulls out call sign, facility, runways, squawk, altimeter, frequency, ATIS letter, hold short, line up and wait, clearances, position, altitude, Mayday parts; R.checkReadback checks required items.
- sim-atc.js v2 (FATC): radio stack (COM1 and COM2 active and standby with flip, TX select, COM2 monitor, transponder code, IDENT). In radio:"full" lessons nothing answers on the wrong frequency and the ATIS plays when tuned. Ground issues taxi via the real parallel taxiway and hold point from OpenStreetMap (features.json now carries taxiway refs and named holding positions), Tower varies between cleared for takeoff, line up and wait and hold short, pattern entries, straight-ins, extend downwind, 360s, number two, ordered go-arounds and exits; Denver Approach does flight following (squawk, radar contact when the code is set, a traffic call with a real moving target, termination and squawk VFR). Readbacks are tracked; a missing hold short readback gets "read back hold short instructions". Party-line chatter includes another Skyhawk, Two Golf Foxtrot; answering its calls is flagged. Keying the mic over another transmission blocks your call. Lost comms: radio dead, squawk 7600, light gun signals from the tower cab (steady red, flashing green, steady green), wing rocks detected as acknowledgments. Mayday calls graded by part. Easy mode (other lessons): radios auto-tuned and suggestions shown, as before.
- Grading: A.commsResult gives ACS PA.III.A (initial calls complete, required readbacks, violations, blocked calls, hints used, squawk, lost comms, Mayday) and goes into the checkride readiness record.
- Lessons (group "radio"): radioapa (ramp to ramp at Centennial with ATIS card), radioff (flight following), radiobusy (busy pattern, similar call sign, spacing, go-around), radioeik (Erie CTAF), radiolost (lost comms, light guns), radiomayday.
- radio-lab.js (GS.radioLab, page #radio, rail link and Cmd+8): phonetics and numbers, listen and read back (speed control, show words), build the call (8 scenarios), copy the ATIS (random scenario, 7 fields), printable Centennial script with LiveATC link. Course topics on radio link to it. Progress in api.state().radioLab.
- Capabilities declared: dictation and tts (plus db, desktop, sample, user).
- Tests: ft16.py (ramp to ramp with typed calls), ft17.py (flight following, busy, Erie, lost comms, Mayday), ft18.py (Radio Lab).

## Electrical system and panel GPS (branch sim-electrical)
Files: `sim-elec.js` (window.FELEC), `sim-gps.js` (window.FGPS). Loaded after sim-ui.js in index.html. All electrical numbers are simulator values, not POH data.

FELEC. One DC bus per airplane: 172S, 182, R182, T182 have one 60 A alternator and a 25 Ah battery; the 310 has two 50 A alternators; the Twin Otter has two 200 A starter-generators and a 40 Ah battery (simplified). Alternator output ramps in between 900 and 1,400 RPM (generators on Ng), so idle gives little charge. Load is the sum of base, radios, transponder, GPS, landing, nav, strobe, beacon, pitot heat, panel lights (night only) and flap or gear motors while moving. Battery state of charge falls with net discharge; bus voltage comes from a simple open-circuit curve minus internal resistance. LOW VOLTS lights below 24.5 V; avionics drop out below 18 V (back at 20 V); motors need 16 V; the bus is dead below 14 V.
When the bus is dead: FATC radio goes to `failed` (with `elecDead`), transponder OFF, flaps stop (`sim.noFlapPwr` in sim-core), gear can only free-fall down slowly (`sim.noGearPwr` in sim-multi), GPS dark, panel dark at night.
Keys: B master (battery and alternator), Shift+B alternator only, U avionics master, Y pitot heat, Shift+Y reset alternator field breaker, ; electrical switch panel (all loads). The panel strip (top left of the panel canvas) shows volts, amps, MSTR and AVN buttons (clickable) and LOW VOLTS.
API: `FELEC.update(sim,dt)` (called from sim-ui next to FATC.update), `state(sim)`, `failure(sim,'alt'|'field'|'batt',i)`, `clearFailure`, `resetField`, `setLoads`, `setSoc`, `avionicsPowered`, `nonEssentialAmps`, `endurance` (minutes, simulator estimate), `drainScale` (test hook). Failures are registered with FFAIL if present, else queued in `window.FFAIL_Q`: ids `elec-alt`, `elec-field`, `elec-batt`. The sim object is reused across lessons, so FELEC wraps `sim.reset` to clear its state.
Simplifications: one bus, no breaker panel except the field breaker, battery half off kills the whole bus, no essential bus, turn coordinator and exterior 3D lights are not tied to power.

FGPS ("Kestrel", original design). `J` opens the window, `Shift+J` goes direct-to the nearest suitable airport, the list rows are clickable, and an ident box takes an airport (KAPA or APA) or VOR. Shows distance, magnetic bearing, desired track, track, ground speed, ETE, a CDI bar (full scale 2 NM, simulator value) and the five nearest airports with longest runway; a star marks a runway at least as long as a rough per-type minimum (simulator value, not a performance calculation). Goes dark without avionics power. API: `FGPS.nearest(sim,n)`, `directTo(sim,'KAPA')`, `directNearest`, `compute(sim)`, `dtoId()`, `cancel()`.

Lessons: `altfail` (group emer, "Alternator failure: load shedding": battery starts at 30 percent so the radios die before Centennial unless load is shed) and `gpsdivert` (group xc, "Diversion with GPS", north of Longmont, graded on using the GPS and landing at one of the two nearest suitable airports).

Tests (outside the repo, /home/claude/wt/electrical-tests): `ft_elec.py` (alternator failure, voltage fall, flat battery kills radios, xpdr, GPS and flaps, recovery, field breaker, keys, GPS distance and bearing against haversine, CDI side), `ft_les.py` (both lessons start and run, direct-to works), `ft1.py` (all lessons regression).

## Graphics pass (branch sim-graphics)
Files: new `sim-gfx.js` (global FGFX, loaded after sim-ui.js), plus edits in `sim-world.js`, `sim-airports.js` (photo material hook, shadow flags), `sim-ui.js` (season on restart, free flight Season selector, button now reads "Graphics: Auto/High/Medium/Low") and `index.html` (one script tag).

Quality. The existing button and the adaptive loop are reused. A new effects level `R.q.fx` sits beside pixel ratio, trees and radius: 0 = Low (renders as before, all shader uniforms zero), 1 = Medium, 2 = High. Auto starts at 1, drops effects first when the frame rate is under 28, and raises them last when it stays over 55. `R.setFx(n)` and `R.setQuality(level)` are public.
- Medium: aerial-perspective haze (fog replaced by an exponential, height-integrated extinction, scale height 2,400 m, strength from the weather visibility, tinted to the sky horizon color; inside a cloud layer the old fog is used), procedural terrain detail (patch noise, steep-slope rock, fake sun-lit relief at close range, fading with distance), Fresnel water with two scrolling ripples and a sun glint (frozen in winter), warm night city glow.
- High adds a real sun shadow: the sun light follows the airplane with an orthographic shadow camera that grows with height above ground, 2048 map, cast by the airplane, airport buildings and towers, received by terrain, photo patches and runways. The contact shadow is used below High.
- Haze mechanism: `FGFX.patchFog()` edits THREE.ShaderChunk fog once. A negative `scene.fog.near` means "haze mode" (value is minus the extinction per meter, `fog.far` carries camera height above ground); `R.frame` sets it each frame. Nothing outside sim-world reads fog near or far.

Season. `R.setSeason("summer"|"winter"|"auto")`, `R.seasonFor(lesson, o)` picks one: explicit `lesson.season`, `lesson.date` month, snow precipitation in the weather, or field temperature of -2 C or colder below 9,000 ft; otherwise "auto", the original look. Winter snows terrain by elevation, slope and a noise-broken snow line (patchy on plains, full above about 7,900 ft, steep rock stays bare), and tints the airport photos with a color rule that keeps pavement dark (low saturation, low luminance), reduces snow on trees, and leaves runways and roads untouched. Summer repaints the baked terrain colors (chunks rebuilt). Free flight has a Season selector.

Limits: shadows are cast by the player airplane only (not traffic); no shadow in the far terrain; snow does not change tree colors or add snow to buildings; water is flat shaded, no reflection of terrain or clouds.

Tests (`/home/claude/wt/graphics-tests/`): `shots2.py` takes screenshots (KAPA summer and winter, high and low, chase and cockpit, lakes, night); ft1 regression run against this worktree.

## Scenarios, failures and the weak-spot tracker (2026-12-05)
- sim-fail.js (FFAIL): failure registry and scheduler. Built in: engine (stops the engine the way failAt and failEng do), rough (partial 0.62, as in the diversion lesson), carbice (iceRate, 172 only), vacuum, pitot, static (sim.fail flags), radio (FATC radio.failed, recognized by squawk 7600), gear (retract types: freezes gearPos). `FFAIL.register(id,{label,group,apply,clear,check?,tick?,avail?})` works at any time; code that may load first can push `[id,def]` onto `window.FFAIL_Q`, which is drained on load and on every call. `FFAIL.schedule({pool,count,window:[tMin,tMax],seed,owner})` picks seeded failures; `FFAIL.update(sim,dt,Ls)` runs from globalWatch every frame and drops the plan when a new lesson run starts. Also `fire`, `active`, `events`, `clearAll`, `report`, `rng`.
- sim-scen.js (FSCEN): lesson group "Scenarios": scapa (Centennial local, one random failure), sccos (KAPA to KCOS; seeded variant: ceiling lowers over the Palmer Divide, or wind and gusts plus an instrument failure), scmtn (Buena Vista to Leadville, hot day, possible rough engine or carb ice, mixture leaning measured), scnight (night return to KAPA with a failure). The briefing shows the seed; `FSCEN.forceSeed` fixes it. In flight a "Report a problem" button lists the registered failures. Debrief rows: recognition (report or matching action; 60 s full marks, 3 min 70%), decision (landed at a suitable airport, compared with the nearest suitable airports when the problem began; suitable = paved runway of 3,500 ft or more, this course's threshold; off-airport after an engine failure gets credit when nothing was within an 8.4:1 glide), airspeed and terrain clearance away from airports, time in cloud (sccos), mixture leaning (scmtn). A note in each debrief says what was and wasn't measured.
- FWEAK (also in sim-scen.js): `GS.api.state().weak.tasks[code].att` keeps every graded attempt (date, pass, margin, source), one per ACS task per flight. Sources: checkride and comms acsTasks (margin = worst parameter's time-within-tolerance minus 85), scenarios (score minus 80), ACS lessons mapped by id (score minus 80), Radio Lab drills (new runs since the last look, as PA.III.A). The readiness record is imported once. "Practice next" on the simulator lessons page shows the three weakest tasks with a button to fly the matching lesson.
- Shared-file edits: sim-ui.js (four one-line hooks: FFAIL.update in globalWatch, FSCEN.onFinish and FWEAK.fromLesson in finish, FWEAK.panel in S.page), index.html (two script tags after sim-ui.js), sim-lessons.js (crWx picked its random scenario inside find(), so it sometimes found none and the checkride failed to start; fixed).
- Tests: scenarios-tests/ftscen.py (registry and queue, seeded schedule, a scheduled failure firing via _advance, report, debrief, weather change, tracker after reload, Practice next and its Fly button) 27 of 27; ft1 over all 48 lessons in chunks, 0 errors.
