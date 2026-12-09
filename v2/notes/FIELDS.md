# Detailed airfields: sources and simulator values

The detailed airfield code is `sim-kapa-field.js` (FKFIELD: runways, markings, taxiways, aprons, holds, signs, grass, lights) and `sim-kapa-bldg.js` (FBLDG: buildings by type, hangars, terminal, tower, windsock, segmented circle, parked airplanes). Each field is one entry in `FKFIELD.fields` and `FBLDG.fields` plus two data files in `terrain/airports/`. Centennial (KAPA) is documented in notes/SIM.md ("Centennial airfield surface" and "Centennial buildings, control tower and ramp"); its look is unchanged.

Fields with detail: all 20: KAPA, KBJC, KEIK, KCOS, KLXV, KFNL, KBDU, KFTG, KASE, KSBS, KHDN, KEGE, KGUC, KMTJ, KRIL, KANK, KGWS, KAEJ, KLMO, KGNB. Mountain fields show their real setting from the terrain and photo; the ground shaping below keeps the airplane on the drawn surface where the ground beside the runway slopes. Procedures and one-way operations from the Chart Supplement are noted per field.

## Common sources (all fields)
- Runway end coordinates and elevations, marking category per end (precision, nonprecision, basic), edge light intensity, displaced thresholds: FAA 5010 airport master record via AirNav.com (airnav.com/airport/XXXX), retrieved 2026-12-09. Exception: KFTG (see below).
- Runway lengths, widths, surface, edge lights (MIRL or HIRL), centerline lights (CL), touchdown zone lights (TDZL), displaced thresholds, approach lights, REIL, PAPI, ILS and LOC: FAA Chart Supplement South West, edition Oct 29 to Dec 24 2026 (gs-faa-airport-docs.json). Approach lights, REIL and PAPI are drawn by the existing code (sim-airports.js, sim-world.js).
- Layout check: FAA airport diagrams, d-TPP cycle 2612 (d-TPP files 05612AD KBJC, 00087AD KCOS, 05677AD KFNL, 06851AD KFTG, 05889AD KASE). KEIK, KLXV and KBDU have no FAA diagram; they were checked against the USGS photo only.
- Taxiways and taxilanes with their refs, holding positions, aprons, blast pads (aeroway=stopway), aerodrome boundary, windsocks, buildings with type, levels and height, control tower site, storage tanks, fuel points, terminal stands, roads and parking lots for street lights: OpenStreetMap contributors (ODbL), extract gs-airport-osm.json fetched 2026-12-04. Processed by `/home/claude/wt/fields-tests/tools/fields_proc.py` into `field-XXXX.json` and `detail-XXXX.json`. Company names (apron refs, fuel point names) are dropped.
- Marking dimensions: FAA AC 150/5340-1M with Change 1. Marking category per end follows the 5010 record: precision ends get threshold stripes, designation, aiming point, touchdown zone bars and side stripes; nonprecision ends threshold stripes, designation and aiming point; basic ends the designation only (and the centerline). Single digit runways are painted without the leading zero (3, not 03).
- Lighting colors and spacing: AC 150/5340-30 (edge lights at 200 ft or less, caution zone on the last 2,000 ft of instrument runways, centerline lights every 50 ft with the red and white coding on the last 3,000 ft).
- Pavement, taxiway and apron colors: sampled from the USGS orthophoto of each field.

## Simulator values (no source), all fields
- Hold lines where OSM has no hold node: `autoHold` in the field table, distance from the runway centerline at which a hold is drawn on every taxiway that enters the runway area: 125 ft (KEIK, KBDU), 200 ft (KBJC, KLXV, KFNL, KFTG, KASE), 250 ft (KCOS). These are typical airport design values for the airplane sizes each field serves, not measured. OSM hold nodes are always used first; OSM holds of type "intermediate" (taxiway to taxiway) are not drawn as runway holds.
- Mandatory hold signs show the runway designations from the runway data; a location sign is added only when the taxiway has an OSM ref. Direction signs come from OSM taxiway refs at junctions (as at KAPA); unnamed taxiways get no signs. The real sign plans may differ.
- Threshold light count on nonprecision and basic ends (groups of four each side), taxiway edge light spacing (60 m straight, 15 m on curves), touchdown zone light layout (three lights each side every 100 ft to 3,000 ft), sign sizes.
- Taxiway width where OSM has none: 15 m (taxiway) or 10 m (taxilane).
- Aerodrome boundary where OSM has none (KBJC, KCOS, KFTG): the hull of the runways and taxiways pushed out 90 m. It only limits the grass detail.
- Building heights where OSM has none, hangar forms, facades: as at KAPA (notes/SIM.md).
- Generic tower (`FBLDG.genericTower`): octagonal cab, shaft and base building proportions, colors. Only a sourced height is used where one exists.
- Segmented circle: 16 raised white panels on a 15 m radius around the OSM windsock nearest the airport reference point (or the generic windsock when OSM has none). The 5010 record says a segmented circle exists; its position and size are not sourced.
- Parked airplanes: count per field, placement on OSM aprons clear of taxi lanes.
- Airliners at KCOS: generic narrow-body shapes (about 36 m long), no airline colors, at OSM parking positions within 90 m of the terminal.

## KBJC Rocky Mountain Metropolitan
- Runways (Chart Supplement): 12L/30R 9,000 x 100 ft asphalt grooved, HIRL; 12R/30L 7,002 x 75 ft asphalt grooved, MIRL; 03/21 3,600 x 75 ft asphalt, MIRL. No displaced thresholds. MALSR 30R; REIL 12L, 12R, 30L; PAPI all ends.
- Markings (5010): 12L and 30R precision; 12R and 30L nonprecision; 3 and 21 basic.
- Instrument ends (caution zone edge lights): 12L (RNAV), 30R (ILS), 30L (VOR/DME 30L/R).
- Runway ends: 5010 via AirNav. They agree with the OSM runway ends within 2 m.
- OSM: 161 taxiways with refs, 65 hold nodes (about 45 named, the rest unnamed or intermediate), 29 aprons, 3 blast pads, 4 windsocks, the "Control Tower" footprint, 3,981 buildings.
- Tower: position from OSM. Height 32 m is a simulator value: no published height was found. The CBS Denver report of 8 Feb 2012 says the tower opened in 2012 and is about 50 ft taller than the 1966 tower it replaced.
- Segmented circle: listed in the 5010 record; drawn around the windsock nearest the airport reference point (position SIM).
- The FAA diagram shows an "APCH HOLD" near the runway 3 end; it is not drawn (no coordinates).

## KEIK Erie Municipal
- Runway 16/34, 4,700 x 60 ft concrete, MIRL, REIL 16, PAPI both ends (Chart Supplement). Markings nonprecision both ends (5010). No straight-in instrument approach (RNAV-B and VOR-A are circling), so no caution zone lights.
- OSM: 9 taxiways, 6 unnamed runway hold nodes, 4 aprons, 1 windsock. No tower (none exists).
- Segmented circle: listed in the 5010 record (position SIM).

## KCOS Colorado Springs
- Runways (Chart Supplement): 17L/35R 13,500 x 150 ft concrete grooved, HIRL, CL, TDZL on 17L and 35R; 17R/35L 11,022 x 150 ft asphalt grooved, HIRL; 13/31 8,270 x 150 ft asphalt grooved, MIRL; runway 31 threshold displaced 356 ft. MALSR 17L and 35L; REIL 35R, 17R, 13, 31.
- Markings (5010): 17L, 35R, 17R, 35L precision; 13 and 31 nonprecision. Instrument ends: 17L, 35R, 17R, 35L (ILS) and 31 (RNAV).
- Centerline lights on 17L/35R and touchdown zone lights on 17L and 35R are drawn (Chart Supplement).
- Tower: OSM footprint "Colorado Springs Airport/Peterson Space Force Base Control Tower", height tag 50 m (used). Cab and shaft shape are simulator values.
- Military side (Peterson SFB) uses the generic building rules only; no military aircraft or labels. Airliners: generic shapes at the terminal stands, High only.
- OSM: 166 taxiways and 73 taxilanes, 35 hold nodes, 16 aprons, 5 blast pads, 49 parking positions, 32 storage tanks, no windsock (the generic one stays), no aerodrome polygon.

## KLXV Lake County, Leadville
- Runway 16/34, 6,400 x 75 ft asphalt, MIRL, PAPI both ends (Chart Supplement). Markings nonprecision both ends (5010). Instrument end: 16 (RNAV). No tower.
- OSM: 6 taxiways, no hold nodes (all holds are autoHold, SIM distance), 2 aprons, no windsock (the generic one stays; the segmented circle is drawn around it, position SIM).

## KFNL Northern Colorado Regional
- Runways (Chart Supplement): 15/33 8,500 x 100 ft asphalt grooved, HIRL, MALSR 33, REIL 15, PAPI both ends; 06/24 2,189 x 40 ft asphalt, edge reflectors only (no lights drawn).
- Markings (5010): 15 and 33 precision, 6 and 24 basic. Instrument ends 15 (RNAV) and 33 (ILS).
- No tower model: the field has a tower frequency (NOCO TOWER) but OSM has no tower and the Colorado Remote Tower Project (codot.gov) does not give a building to place.
- OSM: 65 taxiways, 7 unnamed hold nodes, 3 aprons, 1 windsock, 2 terminals.

## KBDU Boulder Municipal
- Runway 08/26, 4,100 x 75 ft asphalt, MIRL, threshold 08 displaced 200 ft, PAPI 26; the Chart Supplement lists TDZL on both ends, which are drawn. Markings basic both ends (5010). The glider strip 08G/26G keeps the generic look.
- OSM: 31 taxiways and 15 taxilanes, 6 unnamed runway holds, 4 aprons, 3 windsocks, a terminal. No tower.

## KFTG Colorado Air and Space Port (Chart Supplement ident CFO)
- Runways (Chart Supplement): 08/26 8,002 x 100 ft asphalt, HIRL, MALSR 26, REIL 08; 17/35 8,000 x 100 ft asphalt, MIRL, MALSR 35, REIL 17. ILS on 17, 26 and 35.
- Runway ends: the AirNav page could not be opened from this session, so the OurAirports ends already in the sim are kept. Markings: precision on the three ILS ends, nonprecision on 8. This follows the Chart Supplement approach list; the 5010 marking type was not retrieved.
- Tower: OSM node "Colorado Air and Space Port Control Tower"; height 28 m is a simulator value.
- OSM: 82 taxiways, 16 holds, 8 aprons, no windsock.

## KASE Aspen-Pitkin County
- Runway 15/33, 8,006 x 100 ft asphalt grooved, MIRL, runway 33 threshold displaced 1,000 ft, MALSF and REIL 15, REIL 33, PAPI 15 (Chart Supplement). Markings nonprecision both ends (5010). Instrument end 15 (LOC/DME).
- Tower: OSM footprint tagged aircraft_control; height 26 m is a simulator value.
- OSM: 31 taxiways, 21 hold nodes, 5 windsocks (the Chart Supplement says the wind cones are 60 ft west of taxiway A).

## KSBS Steamboat Springs (Bob Adams Field)
- Runway 14/32, 4,452 x 100 ft asphalt grooved, HIRL; runway 32 threshold displaced 600 ft, REIL 32, PAPI 32 at 4.0 degrees, baffled (visible only within 5.5 degrees left of the centerline because of high terrain). Chart Supplement.
- Markings (5010): 14 basic, 32 nonprecision. Instrument end 32 (RNAV (GPS) Z RWY 32).
- Procedures and setting (Chart Supplement): runway 32 is the preferred runway; right traffic for 14; sharp dropoffs on the sides and ends of the runway, a 180 ft dropoff 2,000 ft from the pavement end; hang gliders on and near the field; cold temperature airport (altitude correction at or below minus 25 C). No tower.
- OSM: 4 taxiways and 9 taxilanes, 2 hold nodes, 1 apron, 1 windsock, 21 hangars. Segmented circle listed in the 5010 record (position SIM).

## KHDN Yampa Valley (Hayden)
- Runway 10/28, 10,000 x 150 ft asphalt grooved, HIRL; runway 10 threshold displaced 510 ft, MALSF and PAPI 10 (3.0 degrees), REIL and PAPI 28 (3.5 degrees; no obstacle clearance beyond 4 NM). Chart Supplement.
- Markings (5010): precision both ends. Instrument ends: 10 (ILS or LOC, RNAV), 28 (RNAV).
- Procedures (Chart Supplement): right traffic for 10; departures from 28 turn left or right as soon as safe to avoid the town of Hayden; severe winter conditions possible October to April; sandhill cranes in spring and fall. No tower.
- OSM: 15 taxiways, 9 hold nodes, 4 aprons, a terminal; no windsock (generic one kept; segmented circle around it, position SIM).

## KEGE Eagle County Regional (Vail)
- Runway 7/25, 9,000 x 150 ft asphalt grooved, HIRL; runway 25 threshold displaced 1,000 ft, MALSR and PAPI 25, REIL 7. Chart Supplement.
- Markings (5010): 7 nonprecision, 25 precision. Instrument end: 25 (ILS/DME, LDA, RNAV). Runway 7 has no straight-in approach.
- Procedures and setting (Chart Supplement): in practice a one-way field: arrivals to 25 over the valley, and departures from 25 turn left as soon as altitude and safety permit to avoid high terrain; high unmarked terrain in all quadrants; night operations discouraged for pilots unfamiliar with the airport; right traffic for 7; cold temperature airport (minus 19 C). Tower 1400 to 0200Z.
- Tower: OSM aeroway=tower position; height 25 m is a simulator value.
- OSM: 13 taxiways, 9 holds, 2 aprons, 5 parking positions, 1 windsock. Segmented circle listed in the 5010 record (position SIM).

## KGUC Gunnison-Crested Butte Regional
- Runway 7/25, 9,400 x 150 ft asphalt grooved, HIRL; MALSF and PAPI 7 (3.2 degrees), REIL and PAPI 25 (3.6 degrees, unusable beyond 2.5 NM). Runway 17/35 is turf and gravel, 2,981 x 150 ft, closed Dec 1 to May 1; it keeps the generic look. Chart Supplement.
- Markings (5010): 7 precision, 25 nonprecision. Instrument ends: 7 (ILS or LOC, RNAV RNP), 25 (RNAV RNP).
- Procedures and setting (Chart Supplement): right traffic for 7; high terrain in all quadrants; runway lights operate 1300 to 0530Z; cold temperature airport (minus 25 C). No tower.
- OSM: 44 taxiways, 12 hold nodes, 2 aprons, no windsock (generic kept; segmented circle around it, position SIM).

## KMTJ Montrose Regional
- Runways (Chart Supplement): 17/35 10,000 x 150 ft asphalt grooved, HIRL, MALSR and PAPI 17, REIL and PAPI 35; 13/31 7,510 x 100 ft asphalt grooved, HIRL, VASI both ends (drawn by the existing code), REIL 31.
- Markings (5010): 17 and 35 precision, 13 and 31 nonprecision. Instrument ends: 17 (ILS or LOC, RNAV), 35 (RNAV), 13 (RNAV, VOR).
- Procedures (Chart Supplement): 13/31 recommended for approach speeds under 121 kt, 17/35 above; 13 and 17 preferred landing runways, 31 and 35 preferred takeoff runways; airliners use taxiway C to the terminal ramp and D outbound. No tower.
- OSM: 103 taxiways, 22 hold nodes, 4 aprons, 3 blast pads, 1 windsock. Segmented circle listed in the 5010 record (position SIM).

## KRIL Rifle Garfield County
- Runway 8/26, 7,000 x 100 ft asphalt grooved, HIRL, 1.0 percent up to the east; REIL and PAPI 8 (3.0 degrees), ODALS and PAPI 26 (3.5 degrees). Chart Supplement.
- Markings (5010): 8 nonprecision, 26 precision. Instrument ends: 8 (RNAV), 26 (ILS, RNAV).
- Procedures (Chart Supplement): right traffic for 26; glider operations near the field; touch and goes prohibited when 5 or more aircraft are in the pattern; snow removal equipment on the field October to May; cold temperature airport (minus 13 C). No tower.
- OSM: 12 taxiways, no hold nodes (all holds autoHold, SIM), 2 aprons, no windsock (generic kept; segmented circle around it, position SIM).

## KANK Salida (Harriet Alexander Field)
- Runway 6/24, 7,351 x 75 ft asphalt, MIRL, 1.9 percent up to the west; PAPI 6 (3.5 degrees) and 24 (3.0 degrees). Chart Supplement.
- Markings (5010): basic both ends. No straight-in instrument approach (RNAV (GPS)-A is circling).
- Procedures (Chart Supplement): runway 24 recommended for landing and 6 for departure, weather and traffic permitting; downdrafts approaching 24 in high winds; a 365 ft unlit smokestack 5,082 ft from the 24 threshold, 2,500 ft right of centerline. No tower.
- OSM: 6 taxiways, no hold nodes (autoHold, SIM), 1 apron, no windsock (generic kept; segmented circle around it, position SIM).

## KGWS Glenwood Springs (Sumers Airpark)
- Runway 15/33, 3,309 x 50 ft asphalt, no runway lights (none listed in the Chart Supplement or 5010; none drawn). Markings basic both ends (5010). No instrument approach.
- Procedures (Chart Supplement): noise abatement, land on 33 and depart 15 when wind and weather permit; no touch and goes; mountains about 2,000 ft high surround the airport; gusty winds; buildings, trees and tie downs about 150 ft from the centerline on both sides. No tower, no segmented circle.
- OSM: 6 taxiways, 4 hold nodes, 3 aprons, no windsock (generic kept).

## KAEJ Central Colorado Regional (Buena Vista)
- Runway 15/33, 8,303 x 75 ft asphalt, MIRL; PAPI both ends. Chart Supplement.
- Markings (5010): nonprecision both ends. Instrument end 33 (RNAV).
- Procedures (Chart Supplement): right traffic for 15; deer on and near the field; a 3 ft drainage ditch 170 ft east of the centerline full length; cold temperature airport (minus 21 C). No tower.
- OSM: 10 taxiways, no hold nodes (autoHold, SIM), 3 aprons, 1 windsock. Segmented circle listed in the 5010 record (position SIM).

## KLMO Longmont (Vance Brand)
- Runway 11/29, 4,799 x 75 ft concrete, MIRL, VASI both ends (existing code). Chart Supplement.
- Markings (5010): 11 basic, 29 nonprecision. Instrument end 29 (RNAV).
- Procedures (Chart Supplement): noise abatement, use 29 when wind permits and avoid operations before 8 am and after 8 pm; parachute jumping on and near the field, avoid overflying midfield; ultralights and helicopters. No tower.
- OSM: 39 taxiways, no hold nodes (autoHold, SIM), 1 apron, 1 windsock, 113 hangars. Segmented circle listed in the 5010 record (position SIM).

## KGNB Granby-Grand County
- Runway 9/27, 5,001 x 75 ft asphalt, LIRL, 0.9 percent up to the east; REIL both ends, PAPI 9. Chart Supplement.
- Markings (5010): nonprecision both ends. No straight-in approach (RNAV (GPS)-C is circling), so no caution zone lights.
- Procedures (Chart Supplement): takeoffs to the east recommended only for experienced pilots, high ground rises quickly to the east; right traffic for 27; cold temperature airport (minus 24 C). Unattended. No tower.
- OSM: 18 taxiways, 6 hold nodes, 2 aprons, no windsock (generic kept), no aerodrome polygon. Segmented circle listed in the 5010 record (position SIM).

## What was not verified
- Real sign plans, taxiway widths and hold line distances where OSM has no data.
- Tower heights other than KAPA (NATCA) and KCOS (OSM tag).
- KFTG runway end positions (OurAirports) and its 5010 marking types.

## Ground shaping near the new fields (simulator)
- Within 75 m of a detailed runway the ground is kept no higher than the runway and ramps back up at 12 percent, out to 300 m (KAPA keeps its original 60 m).
- Near the new fields (not KAPA) the sim ground height follows the drawn 62.5 m terrain triangles where they are higher than the smooth height, so the airplane sits on the drawn surface (found at the KLXV hold, where the camera was under the drawn ground).

## Test screenshots
`/home/claude/wt/fields-tests/` (outside the repo): `XXXX-final.png` (1 NM final, cockpit), `XXXX-final-close.png` (0.35 NM final, no cockpit), `XXXX-hold.png` (holding short), `XXXX-pattern.png` (downwind at 1,000 ft AGL looking at the field), `XXXX-overview.png` (overhead, compare with the FAA diagram in `faa/`). KAPA before and after: `before/`, `after/`.

- A sign face sits a few cm in front of its frame; the gap grows with distance from the world origin (float precision at the western fields, 100 to 180 km out).
- Flat yellow-green patches on hillsides near some mountain fields (seen at KSBS, KEGE, KHDN, KMTJ) are already in flight-sim without this branch: the painted terrain at the edge of the photo, not part of the field detail.
